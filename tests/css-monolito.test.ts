// ESP-17 (2026-12-21): nenhum CSS passa de 800 linhas e a entrada
// importa as fatias na ordem da cascata original. Regressao do
// monolito de 841 linhas fatiado nesta passada (a guarda de
// elevacao nao varria .css; agora varre, e este teste trava a ordem).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function cssEm(dir: string): string[] {
  const out: string[] = [];
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) out.push(...cssEm(caminho));
    else if (nome.endsWith(".css")) out.push(caminho);
  }
  return out;
}

describe("css sem monolito (ESP-17)", () => {
  it("teto de 800 linhas por arquivo CSS", () => {
    const arquivos = ["elevacao-a11y.css", ...cssEm("src")];
    expect(arquivos.length).toBeGreaterThan(2);
    for (const rel of arquivos) {
      const linhas = readFileSync(rel, "utf8").split("\n").length;
      expect(linhas, rel).toBeLessThanOrEqual(800);
    }
  });

  it("ordem dos imports e a da cascata original", () => {
    const entrada = readFileSync("src/index.css", "utf8");
    const ordem = [...entrada.matchAll(/@import "\.\/(css\/[^"]+)";/g)].map(
      (m) => m[1],
    );
    expect(ordem).toEqual(["css/base-e-cofre.css", "css/app-lista.css", "css/editor.css", "css/modal-e-toast.css"]);
  });
});
