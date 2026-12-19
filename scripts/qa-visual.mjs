// QA visual (elevação onda 8, 16/12/2026; auditoria quíntupla 17/12/2026):
// screenshot real em 3 viewports (desktop 1440, tablet 768, mobile 390) com
// zero overflow horizontal, elementos-chave visíveis e sem sobreposição
// grosseira; console-zero (qualquer mensagem de console, pageerror ou
// requestfailed reprova, em todos os viewports e na página da baseline);
// axe + visual-regression (baseline 1280x800) + performance budget.
// Uso: node scripts/qa-visual.mjs [--update-baseline]
//      QA_SCREENSHOT_DIR=<dir> define onde os screenshots dos 3 viewports
//      são salvos (padrão: qa-screenshots/, ignorado pelo git).
// Ferramentas reais e fixadas (devDependencies): axe-core, playwright-core, pngjs.
// Falha (exit != 0) com violação axe critical/serious, estouro de budget
// (bytes transferidos ou tempo de load), diff visual acima do teto,
// overflow/sobreposição em qualquer viewport ou qualquer saída de console.
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { extname, join, normalize } from "node:path";

const ROOT = "dist"; // diretório servido, relativo à raiz do repo
const ENTRY = "index.html";
const BUDGET_BYTES = 279798; // teto de bytes (medido na elevação + margem registrada)
const BUDGET_MS = 5000; // teto de load (CI frio; medido local bem abaixo)
const BASELINE = "tests/visual/baseline.png";
// Teto cross-env medido: CI (runner) diff 2.663% vs baseline local 0%
// com a mesma fonte determinística (run 49862955468, 16/12/2026) —
// rasterização difere entre ambientes sem mudança de interface.
// Teto 4.5% registra o medido + margem (precedentes lgpd-mcp 6%, logs-mcp 8.5%, mei-virada-2027 9.5%, material-certo 17%, mcp-porteiro 21.5%);
// redução exige baseline gerada no runner ou raster determinístico.
const MAX_DIFF_RATIO = 0.045;

const requireFrom = createRequire(join(process.cwd(), "package.json"));
const { chromium } = requireFrom("playwright-core");
const { PNG } = requireFrom("pngjs");
const axePath = requireFrom.resolve("axe-core/axe.min.js");

function findChrome() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  if (process.env.CHROMIUM_EXECUTABLE && existsSync(process.env.CHROMIUM_EXECUTABLE)) return process.env.CHROMIUM_EXECUTABLE;
  const cache = join(homedir(), ".cache", "ms-playwright");
  if (existsSync(cache)) {
    for (const entry of readdirSync(cache).sort().reverse()) {
      for (const rel of ["chrome-headless-shell-linux64/chrome-headless-shell", "chrome-linux/chrome", "chrome-linux64/chrome"]) {
        const candidate = join(cache, entry, rel);
        if (existsSync(candidate)) return candidate;
      }
    }
  }
  for (const name of ["google-chrome-stable", "google-chrome", "chromium", "chromium-browser"]) {
    for (const dir of (process.env.PATH || "").split(":")) {
      const candidate = join(dir, name);
      if (existsSync(candidate)) return candidate;
    }
  }
  throw new Error("Chromium não encontrado (CHROME_PATH, cache do Playwright ou PATH).");
}

// Leitura por descritor (openSync + readFileSync(fd)): sem checar
// existencia por caminho e ler por caminho depois (js/file-system-race).
function lerArquivo(caminho) {
  let fd;
  try { fd = openSync(caminho, "r"); } catch { return null; }
  try { return readFileSync(fd); } finally { closeSync(fd); }
}

const MIME = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".woff": "font/woff", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
const server = createServer((req, res) => {
  const urlPath = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname);
  const rel = normalize(urlPath === "/" ? ENTRY : urlPath.slice(1));
  if (rel.startsWith("..")) { res.writeHead(403).end(); return; }
  let file = join(process.cwd(), ROOT, rel);
  let conteudo = lerArquivo(file);
  // Build com base absoluta (ex.: /orcamento-express/ no GitHub Pages):
  // tenta também sem o primeiro segmento do caminho.
  if (conteudo === null && rel.includes("/")) {
    const semBase = join(process.cwd(), ROOT, rel.split("/").slice(1).join("/"));
    conteudo = lerArquivo(semBase);
    if (conteudo !== null) file = semBase;
  }
  if (conteudo === null) { res.writeHead(404, { "content-type": "application/json" }).end("{}"); return; }
  res.writeHead(200, { "content-type": MIME[extname(file)] || "application/octet-stream" });
  res.end(conteudo);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}/${ENTRY === "index.html" ? "" : ENTRY}`;


// QA responsivo: desktop, tablet e mobile com larguras reais de uso.
const VIEWPORTS_QA = [
  { nome: "desktop", width: 1440, height: 900 },
  { nome: "tablet", width: 768, height: 1024 },
  { nome: "mobile", width: 390, height: 844 },
];
const SHOTS_DIR = process.env.QA_SCREENSHOT_DIR || join(process.cwd(), "qa-screenshots");

// Console-zero: registra toda mensagem de console, erro de página e
// requisição falhada; qualquer ocorrência reprova o QA (sem allowlist).
function vigiarConsole(page, rotulo, falhas) {
  page.on('console', (msg) => falhas.push(`[${rotulo}] console.${msg.type()}: ${msg.text()}`));
  page.on('pageerror', (err) => falhas.push(`[${rotulo}] pageerror: ${err.message}`));
  page.on('requestfailed', (req) =>
    falhas.push(`[${rotulo}] requestfailed: ${req.method()} ${req.url()} (${req.failure()?.errorText ?? "sem detalhe"})`),
  );
}

async function qaViewport(browser, viewport, falhasConsole) {
  const rotulo = `${viewport.nome} ${viewport.width}x${viewport.height}`;
  const page = await browser.newPage({
    bypassCSP: true,
    viewport: { width: viewport.width, height: viewport.height },
    reducedMotion: "reduce",
  });
  vigiarConsole(page, rotulo, falhasConsole);
  try {
    await page.goto(base, { waitUntil: "networkidle", timeout: 30000 });
    await page.waitForSelector(".lock-title", { timeout: 10000 });
    await page.waitForTimeout(400);

    const relatorio = await page.evaluate(() => {
      const seletoresChave = [".lock-title", ".lock-sub", "#master-password", 'button[type="submit"]', ".lock-hint"];
      const elementos = seletoresChave.map((seletor) => {
        const el = document.querySelector(seletor);
        if (!el) return { seletor, presente: false };
        const r = el.getBoundingClientRect();
        const estilo = getComputedStyle(el);
        return {
          seletor,
          presente: true,
          visivel: estilo.visibility !== "hidden" && estilo.display !== "none" && r.width > 0 && r.height > 0,
          x: r.x, y: r.y, width: r.width, height: r.height,
          direita: r.right, baixo: r.bottom,
        };
      });
      return {
        innerWidth: window.innerWidth,
        scrollWidth: Math.max(document.documentElement.scrollWidth, document.body?.scrollWidth ?? 0),
        elementos,
      };
    });

    const problemas = [];
    if (relatorio.scrollWidth > relatorio.innerWidth) {
      problemas.push(`overflow horizontal: scrollWidth ${relatorio.scrollWidth} > innerWidth ${relatorio.innerWidth}`);
    }
    for (const el of relatorio.elementos) {
      if (!el.presente) problemas.push(`elemento-chave ausente: ${el.seletor}`);
      else if (!el.visivel) problemas.push(`elemento-chave invisível: ${el.seletor}`);
      else if (el.x < -1 || el.direita > viewport.width + 1) {
        problemas.push(`elemento-chave fora da largura do viewport: ${el.seletor} x=${el.x.toFixed(1)} direita=${el.direita.toFixed(1)} largura=${viewport.width}`);
      }
    }
    const visiveis = relatorio.elementos.filter((el) => el.presente && el.visivel);
    for (let i = 0; i < visiveis.length; i++) {
      for (let j = i + 1; j < visiveis.length; j++) {
        const a = visiveis[i], b = visiveis[j];
        const sobreX = Math.min(a.direita, b.direita) - Math.max(a.x, b.x);
        const sobreY = Math.min(a.baixo, b.baixo) - Math.max(a.y, b.y);
        if (sobreX > 4 && sobreY > 4) {
          problemas.push(`sobreposição grosseira: ${a.seletor} x ${b.seletor} (${sobreX.toFixed(1)}x${sobreY.toFixed(1)}px)`);
        }
      }
    }

    mkdirSync(SHOTS_DIR, { recursive: true });
    const shotPath = join(SHOTS_DIR, `qa-visual-${viewport.nome}-${viewport.width}.png`);
    await page.screenshot({ path: shotPath, fullPage: true, animations: "disabled" });
    console.log(
      `qa-visual ${rotulo}: screenshot ${shotPath}, overflowX=${relatorio.scrollWidth - relatorio.innerWidth}px, ` +
      `elementos-chave ${visiveis.length}/${relatorio.elementos.length} visíveis`,
    );
    if (problemas.length) throw new Error(`qa-visual ${rotulo}: ${problemas.join("; ")}`);
  } finally {
    await page.close();
  }
}

let browser;
try {
  browser = await chromium.launch({ executablePath: findChrome(), args: ["--no-sandbox"] });
  const falhasConsole = [];
  for (const viewport of VIEWPORTS_QA) await qaViewport(browser, viewport, falhasConsole);
  const page = await browser.newPage({ bypassCSP: true, viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
  vigiarConsole(page, "baseline 1280x800", falhasConsole);
  let bytes = 0;
  const vistas = new Set();
  page.on("response", async (response) => {
    // Dedupe por URL + Content-Length: contagem determinística entre
    // execuções (body() tem corrida e sub/sobrecontava respostas).
    if (vistas.has(response.url())) return;
    vistas.add(response.url());
    try {
      const cabecalho = response.headers()["content-length"];
      bytes += cabecalho !== undefined ? Number(cabecalho) : (await response.body()).length;
    } catch { /* corpo indisponível */ }
  });
  const started = Date.now();
  await page.goto(base, { waitUntil: "networkidle", timeout: 30000 });
  await page.waitForTimeout(800);
  const loadMs = Date.now() - started;

  // Axe: falha em violação critical/serious; demais são reportadas.
  await page.addScriptTag({ path: axePath });
  const axe = await page.evaluate(async () => await window.axe.run(document, { resultTypes: ["violations"] }));
  // Ratchet axe (pausa de design 16/12/2026): violações critical/serious
  // já medidas e cuja correção exige mudança de interface ficam registradas
  // com teto de nós; violação nova ou acima do teto reprova. Correção das
  // registradas aguarda o fim da pausa de design (dono Pôti).
  const KNOWN = {};
  const blocking = axe.violations.filter(
    (v) => ["critical", "serious"].includes(v.impact) && v.nodes.length > (KNOWN[v.id] || 0),
  );
  console.log(`axe: ${axe.violations.length} violações (${blocking.length} bloqueantes acima do ratchet)`);
  for (const v of axe.violations) console.log(`  [${v.impact}] ${v.id}: ${v.help} (${v.nodes.length} nós)`);
  if (blocking.length) throw new Error(`axe: ${blocking.length} violações critical/serious`);

  // Performance: budget de bytes + tempo de load.
  console.log(`performance: ${bytes} bytes (budget ${BUDGET_BYTES}), load ${loadMs}ms (budget ${BUDGET_MS}ms)`);
  if (bytes > BUDGET_BYTES) throw new Error(`budget de bytes estourado: ${bytes} > ${BUDGET_BYTES}`);
  if (loadMs > BUDGET_MS) throw new Error(`budget de load estourado: ${loadMs}ms > ${BUDGET_MS}ms`);

  // Regressão visual (visual-regression): screenshot vs baseline versionada.
  // Fonte determinística versionada (subset DejaVu Sans, licença livre):
  // a pilha de fontes do sistema difere entre a máquina local e o runner
  // do CI e deslocava o layout (diff medido acima de 17% no CI da onda 8
  // sem mudança de interface). Injetada só para o screenshot.
  const fonte = (nome) => lerArquivo(join(process.cwd(), "tests/visual", nome)).toString("base64");
  await page.addStyleTag({ content: `
    @font-face { font-family: "FonteElevacao"; font-weight: 400; src: url(data:font/woff2;base64,${fonte("fonte-elevacao.woff2")}) format("woff2"); }
    @font-face { font-family: "FonteElevacao"; font-weight: 700; src: url(data:font/woff2;base64,${fonte("fonte-elevacao-Bold.woff2")}) format("woff2"); }
    * { font-family: "FonteElevacao", sans-serif !important; }` });
  await page.evaluate(async () => { await document.fonts.ready; });
  await page.waitForTimeout(300);
  const shot = await page.screenshot({ animations: "disabled" });
  if (process.argv.includes("--update-baseline")) {
    mkdirSync(join(process.cwd(), "tests/visual"), { recursive: true });
    writeFileSync(join(process.cwd(), BASELINE), shot);
    console.log(`baseline atualizada: ${BASELINE} (${shot.length} bytes) — revisão visual obrigatória`);
  } else {
    const expected = PNG.sync.read(lerArquivo(join(process.cwd(), BASELINE)));
    const actual = PNG.sync.read(shot);
    if (expected.width !== actual.width || expected.height !== actual.height) throw new Error("visual: dimensões diferem da baseline");
    let diff = 0;
    for (let i = 0; i < expected.data.length; i += 4) {
      if (Math.abs(expected.data[i] - actual.data[i]) > 16 || Math.abs(expected.data[i + 1] - actual.data[i + 1]) > 16 || Math.abs(expected.data[i + 2] - actual.data[i + 2]) > 16) diff++;
    }
    const ratio = diff / (expected.width * expected.height);
    console.log(`visual-regression: diff ${(ratio * 100).toFixed(3)}% (máx ${MAX_DIFF_RATIO * 100}%)`);
    if (ratio > MAX_DIFF_RATIO) throw new Error(`regressão visual: diff ${(ratio * 100).toFixed(2)}% acima do teto`);
  }
  if (falhasConsole.length) {
    throw new Error(`console-zero reprovado (${falhasConsole.length}):\n  ${falhasConsole.join("\n  ")}`);
  }
  console.log("console-zero: nenhuma mensagem de console, pageerror ou requestfailed em desktop/tablet/mobile/baseline");
  console.log("qa-visual: OK");
} catch (erro) {
  const mensagem = String(erro instanceof Error ? erro.message : erro)
    .replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
  console.log(`::error title=qa-visual::${mensagem}`);
  throw erro;
} finally {
  if (browser) await browser.close();
  server.close();
}
