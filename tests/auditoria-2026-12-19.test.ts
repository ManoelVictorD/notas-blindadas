// Regressao auditoria recorrente 19/12/2026 (frente D):
// (1) alerta CodeQL 16 js/file-system-race em scripts/format-check.mjs:
//     checar por caminho e ler por caminho depois abria janela TOCTOU.
//     A correcao le pelo mesmo descritor (openSync + fstatSync +
//     readFileSync(fd)); o mesmo padrao foi aplicado a lint-real,
//     teclado-check, qa-visual e console-check.
// (2) security.txt ausente (arquivo e ao vivo 404): .well-known/
//     security.txt na raiz, que o Pages legacy (branch main, raiz,
//     .nojekyll) publica em /.well-known/security.txt.
// (3) wf-console-check e wf-zap ausentes: job console-check real no CI
//     e workflow zap.yml com zaproxy/action-baseline pinada por SHA.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const SCRIPTS_POR_DESCRITOR = [
  "scripts/format-check.mjs",
  "scripts/lint-real.mjs",
  "scripts/teclado-check.mjs",
  "scripts/qa-visual.mjs",
  "scripts/console-check.mjs",
];

describe("auditoria 19/12 — file-system-race (alerta 16)", () => {
  it.each(SCRIPTS_POR_DESCRITOR)("%s le pelo descritor, sem checar-e-ler por caminho", (caminho) => {
    const fonte = readFileSync(caminho, "utf8");
    expect(fonte).toContain("openSync(");
    expect(fonte).toContain("readFileSync(fd");
    expect(fonte).not.toMatch(/(?<!f)statSync\(/);
    // Nenhuma leitura por caminho: readFileSync so recebe descritor.
    expect(fonte).not.toMatch(/readFileSync\((?!fd)/);
  });

  it("format-check usa fstatSync no mesmo descritor que le", () => {
    const fonte = readFileSync("scripts/format-check.mjs", "utf8");
    expect(fonte).toContain("fstatSync(fd)");
  });

  it("format-check aprova arvore limpa e reprova espaco no fim de linha", () => {
    const dir = mkdtempSync(join(tmpdir(), "format-check-"));
    const script = resolve("scripts/format-check.mjs");
    try {
      writeFileSync(join(dir, "ok.md"), "linha limpa\n");
      const limpo = spawnSync(process.execPath, [script], { cwd: dir, encoding: "utf8" });
      expect(limpo.status).toBe(0);
      expect(limpo.stdout).toContain("format ok: 1 arquivos");
      writeFileSync(join(dir, "sujo.md"), "linha com espaco no fim \n");
      const sujo = spawnSync(process.execPath, [script], { cwd: dir, encoding: "utf8" });
      expect(sujo.status).toBe(1);
      expect(sujo.stderr).toContain("espaco no fim");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("auditoria 19/12 — security.txt", () => {
  it("tem Contact valido e Expires futuro em ISO", () => {
    const texto = readFileSync(".well-known/security.txt", "utf8");
    expect(texto).toContain(
      "Contact: https://github.com/ManoelVictorD/notas-blindadas/security/advisories/new",
    );
    const expires = /^Expires: (.+)$/m.exec(texto)?.[1];
    expect(expires).toBeTruthy();
    expect(new Date(expires as string).getTime()).toBeGreaterThan(Date.now());
    expect(texto).toContain(
      "Canonical: https://manoelvictord.github.io/notas-blindadas/.well-known/security.txt",
    );
  });
});

describe("auditoria 19/12 — workflows console-check e zap", () => {
  it("CI tem job console-check real sobre o build", () => {
    const ci = readFileSync(".github/workflows/ci.yml", "utf8");
    expect(ci).toContain("console-check:");
    expect(ci).toContain("npm run console-check");
    const script = readFileSync("scripts/console-check.mjs", "utf8");
    expect(script).toContain('pagina.on("console"');
    expect(script).toContain('pagina.on("pageerror"');
  });

  it("zap.yml roda ZAP baseline pinada por SHA contra o Pages", () => {
    const zap = readFileSync(".github/workflows/zap.yml", "utf8");
    expect(zap).toMatch(/zaproxy\/action-baseline@[0-9a-f]{40}/);
    expect(zap).toContain("target: 'https://manoelvictord.github.io/notas-blindadas/'");
  });
});

describe("auditoria 19/12 frente C — Pages publica o artefato buildado", () => {
  it("pages.yml builda com base do projeto e nunca serve o fonte", () => {
    const pages = readFileSync(".github/workflows/pages.yml", "utf8");
    expect(pages).toContain("vite build --base=/notas-blindadas/");
    expect(pages).toContain("path: dist");
    expect(pages).toContain("cp .well-known/security.txt dist/.well-known/security.txt");
    expect(pages).toContain("! grep -q '/src/main.tsx' dist/index.html");
    expect(pages).toMatch(/actions\/deploy-pages@[0-9a-f]{40}/);
  });
});
