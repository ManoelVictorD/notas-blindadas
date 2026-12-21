// ESP-17 (2026-12-21): le a cascata completa do src/index.css, a
// entrada mais as fatias importadas na ordem dos imports, para os
// testes que antes liam o monolito inteiro num arquivo so.
import { readFileSync } from "node:fs";

export function lerCssCascata(): string {
  const entrada = readFileSync("src/index.css", "utf8");
  const fatias = [...entrada.matchAll(/@import "\.\/(css\/[^"]+)";/g)].map(
    (m) => m[1],
  );
  if (fatias.length === 0) throw new Error("src/index.css sem fatias importadas");
  return entrada + fatias.map((rel) => readFileSync("src/" + rel, "utf8")).join("");
}
