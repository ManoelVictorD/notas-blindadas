// Regressão auditoria especializada 17/12/2026: (1) --stone-light #a8a29e
// reprovava contraste AA nos estados vazios; (2) ícone de busca data: era
// bloqueado pela CSP (img-src sem data:) gerando erro de console.
import { readFileSync } from "node:fs";
import { lerCssCascata } from "./ler-css";
import { describe, expect, it } from "vitest";

describe("auditoria especializada 17/12 — contraste e CSP", () => {
  it("stone-light não volta ao tom que reprovava AA", () => {
    const css = lerCssCascata();
    expect(css).not.toContain("--stone-light: #a8a29e");
  });
  it("CSP permite o ícone data: da busca (web e Tauri)", () => {
    const html = readFileSync("index.html", "utf8");
    const tauri = readFileSync("src-tauri/tauri.conf.json", "utf8");
    expect(html).toContain("img-src 'self' data:");
    expect(tauri).toContain("img-src 'self' data:");
  });
});
