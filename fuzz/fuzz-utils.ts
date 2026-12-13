// A46 — fuzzing dos parsers/validadores do cliente (baseline v2.15).
// Entrada não confiável: título, corpo, tags e senha vindos da interface e
// do backup importado (.nbvault) passam por estas funções antes do Rust
// revalidar. O harness gera entradas aleatórias determinísticas (seed fixa,
// reproduzível) e falha se alguma função quebrar (exceção) ou violar o
// contrato (retorno fora do tipo, tag duplicada, teto estourado).
// Roda só no workflow fuzz.yml, via fuzz/vitest.fuzz.config.ts.
// FUZZ_RUNS escala as execuções (padrão 1000; o job usa 5000).
import { describe, expect, it } from "vitest";
import {
  formatDateTime,
  normalizeForSearch,
  parseTags,
  relativeTime,
  validateNoteClient,
  validatePasswordClient,
} from "../src/lib/utils";

const RUNS = Number(process.env.FUZZ_RUNS ?? "1000");

// PRNG determinístico (mulberry32): falha reproduz com a mesma seed.
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ALPHABET =
  "abcXYZ019 ,;çãéñ<>/\\\"'`\n\t\r\0\u{1F600}\u0301\uFFFD\u202E\uD800";

function randomString(rand: () => number, maxLen: number): string {
  const len = Math.floor(rand() * maxLen);
  let s = "";
  for (let i = 0; i < len; i++) {
    s += ALPHABET[Math.floor(rand() * ALPHABET.length)];
  }
  return s;
}

describe("fuzz A46 — parsers do cliente nunca quebram", () => {
  it("validatePasswordClient/validateNoteClient/parseTags/normalizeForSearch", () => {
    const rand = rng(20261213);
    for (let i = 0; i < RUNS; i++) {
      const password = randomString(rand, 300);
      const pw = validatePasswordClient(password);
      expect(pw === null || typeof pw === "string").toBe(true);

      const title = randomString(rand, 260);
      const body = randomString(rand, 2000);
      const tags = Array.from({ length: Math.floor(rand() * 30) }, () =>
        randomString(rand, 60),
      );
      const note = validateNoteClient(title, body, tags);
      expect(note === null || typeof note === "string").toBe(true);

      const parsed = parseTags(randomString(rand, 500));
      const lowered = parsed.map((t) => t.toLowerCase());
      expect(new Set(lowered).size).toBe(parsed.length);
      for (const tag of parsed) {
        expect(tag.trim().length).toBeGreaterThan(0);
        expect(tag).not.toContain(",");
        expect(tag).not.toContain(";");
      }

      const normalized = normalizeForSearch(randomString(rand, 500));
      expect(typeof normalized).toBe("string");
      expect(normalized).toBe(normalized.toLowerCase());
    }
  });

  it("formatDateTime/relativeTime com datas aleatórias e lixo", () => {
    const rand = rng(42);
    for (let i = 0; i < RUNS; i++) {
      const iso =
        rand() < 0.5
          ? new Date(Math.floor(rand() * 4_102_444_800_000)).toISOString()
          : randomString(rand, 40);
      expect(typeof formatDateTime(iso)).toBe("string");
      expect(typeof relativeTime(iso)).toBe("string");
    }
  });
});
