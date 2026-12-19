// console-check (A39, auditoria recorrente 19/12/2026): console
// totalmente silencioso no build real. Serve dist/ num servidor local,
// abre no Chromium (playwright-core, devDependency ja fixada; binario do
// runner via CHROMIUM_EXECUTABLE/CHROME_PATH ou cache do Playwright) e
// reprova (exit 1) com a lista completa se houver qualquer mensagem de
// console, pageerror ou requestfailed no carregamento e na interacao
// basica da tela de trava (senha curta recusada com erro visivel).
// Sem bypass de CSP: o que o navegador bloquear de verdade reprova aqui.
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { closeSync, existsSync, openSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { extname, join, normalize } from "node:path";

const requireFrom = createRequire(join(process.cwd(), "package.json"));
const { chromium } = requireFrom("playwright-core");

function encontrarChromium() {
  if (process.env.CHROMIUM_EXECUTABLE && existsSync(process.env.CHROMIUM_EXECUTABLE)) {
    return process.env.CHROMIUM_EXECUTABLE;
  }
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const cache = join(homedir(), ".cache", "ms-playwright");
  if (existsSync(cache)) {
    for (const entrada of readdirSync(cache).sort().reverse()) {
      for (const rel of [
        "chrome-headless-shell-linux64/chrome-headless-shell",
        "chrome-linux/chrome",
        "chrome-linux64/chrome",
      ]) {
        const candidato = join(cache, entrada, rel);
        if (existsSync(candidato)) return candidato;
      }
    }
  }
  for (const nome of ["google-chrome-stable", "google-chrome", "chromium", "chromium-browser"]) {
    for (const dir of (process.env.PATH || "").split(":")) {
      const candidato = join(dir, nome);
      if (existsSync(candidato)) return candidato;
    }
  }
  throw new Error("Chromium nao encontrado (CHROMIUM_EXECUTABLE, cache do Playwright ou PATH).");
}

const MIME = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain",
};

// Leitura por descritor (openSync + readFileSync(fd)): sem checar
// existencia por caminho e ler por caminho depois (js/file-system-race).
function lerArquivo(caminho) {
  let fd;
  try {
    fd = openSync(caminho, "r");
  } catch {
    return null;
  }
  try {
    return readFileSync(fd);
  } finally {
    closeSync(fd);
  }
}

const servidor = createServer((req, res) => {
  const urlPath = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname);
  const rel = normalize(urlPath === "/" ? "index.html" : urlPath.slice(1));
  if (rel.startsWith("..")) {
    res.writeHead(403).end();
    return;
  }
  const conteudo = lerArquivo(join(process.cwd(), "dist", rel));
  if (conteudo === null) {
    res.writeHead(404, { "content-type": "application/json" }).end("{}");
    return;
  }
  res.writeHead(200, { "content-type": MIME[extname(rel)] || "application/octet-stream" });
  res.end(conteudo);
});
await new Promise((resolve) => servidor.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${servidor.address().port}/`;

const achados = [];
let navegador = null;
try {
  navegador = await chromium.launch({ executablePath: encontrarChromium() });
  const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
  pagina.on("console", (msg) => achados.push(`console.${msg.type()}: ${msg.text()}`));
  pagina.on("pageerror", (erro) => achados.push(`pageerror: ${erro.message}`));
  pagina.on("requestfailed", (req) =>
    achados.push(`requestfailed: ${req.method()} ${req.url()} (${req.failure()?.errorText ?? "sem detalhe"})`),
  );
  await pagina.goto(base, { waitUntil: "networkidle", timeout: 30000 });
  await pagina.waitForSelector(".lock-title", { timeout: 10000 });
  // Interacao basica: senha curta tem que ser recusada com erro visivel,
  // sem criar cofre e sem ruido no console.
  await pagina.fill("#master-password", "curta");
  const confirmacao = pagina.locator("#master-password-confirm");
  if ((await confirmacao.count()) > 0) await confirmacao.fill("curta");
  await pagina.click('button[type="submit"]');
  await pagina.waitForSelector(".lock-error", { timeout: 10000 });
  await pagina.waitForTimeout(400);
} finally {
  if (navegador) await navegador.close();
  servidor.close();
}

if (achados.length > 0) {
  console.error(`CONSOLE NAO SILENCIOSO (${achados.length} ${achados.length === 1 ? "mensagem" : "mensagens"}):`);
  for (const achado of achados) console.error(`- ${JSON.stringify(achado)}`);
  process.exit(1);
}
console.log("console silencioso: 0 mensagens (carregamento do build + senha curta recusada na tela de trava)");
