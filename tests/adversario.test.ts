// Teste adversário (A21) — notas-blindadas (front-end).
//
// Vetores tentados contra as validações do cliente (`src/lib/utils.ts`).
// O front-end é a primeira barreira — o Rust revalida tudo no
// back-end — mas a barreira do cliente não pode aceitar dado que o
// Rust rejeitaria (nem travar, nem devolver dado errado para a tela).
// Os 10 vetores de criptografia do cofre (Rust) estão documentados em
// `docs/TESTE-ADVERSARIO.md` e rodam em `cargo test` no CI.
//
// Executado com `npm test` (inclui este arquivo).
import { describe, expect, it } from "vitest";
import {
  formatDateTime,
  MAX_BODY_BYTES,
  normalizeForSearch,
  parseTags,
  relativeTime,
  validateNoteClient,
  validatePasswordClient,
} from "../src/lib/utils";

describe("vetores 1–2: senha mestra hostil", () => {
  it("senha vazia e com 11 caracteres são recusadas; 12 e 256 passam", () => {
    expect(validatePasswordClient("")).not.toBeNull();
    expect(validatePasswordClient("onze-caract")).not.toBeNull();
    expect(validatePasswordClient("cofre-forte1")).toBeNull(); // 12 caracteres
    expect(validatePasswordClient("Ab3!xY9z".repeat(32))).toBeNull(); // 256 caracteres
    // Senha comum ou repetida e recusada mesmo com tamanho valido.
    expect(validatePasswordClient("senha123456")).not.toBeNull();
    expect(validatePasswordClient("s".repeat(256))).not.toBeNull();
  });

  it("senha com 257 ou 10.000 caracteres é recusada, sem travar", () => {
    expect(validatePasswordClient("s".repeat(257))).not.toBeNull();
    expect(validatePasswordClient("s".repeat(10_000))).not.toBeNull();
  });
});

describe("vetores 3–5: nota hostil (título, corpo, tags)", () => {
  it("título com marcação fica como dado (o React escapa na renderização)", () => {
    const hostil = '<img src=x onerror=alert(1)>';
    expect(validateNoteClient(hostil, "corpo", [])).toBeNull();
    expect(validateNoteClient("<script>alert(1)</script>", "corpo", [])).toBeNull();
    expect(validateNoteClient("t".repeat(200), "corpo", [])).toBeNull();
    expect(validateNoteClient("t".repeat(201), "corpo", [])).not.toBeNull();
  });

  it("corpo no limite de 1 MiB em BYTES (não caracteres) — emoji conta 4", () => {
    expect(validateNoteClient("t", "a".repeat(MAX_BODY_BYTES), [])).toBeNull();
    expect(validateNoteClient("t", "a".repeat(MAX_BODY_BYTES + 1), [])).not.toBeNull();
    expect(validateNoteClient("t", "🔒".repeat(MAX_BODY_BYTES / 4), [])).toBeNull();
    expect(validateNoteClient("t", "🔒".repeat(MAX_BODY_BYTES / 4 + 1), [])).not.toBeNull();
    expect(validateNoteClient("t", "🔒".repeat(1_000_000), [])).not.toBeNull();
  });

  it("tag __proto__ é só uma string; 20 passam, 21 não; tag de 41 não", () => {
    expect(validateNoteClient("t", "corpo", ["__proto__"])).toBeNull();
    expect(validateNoteClient("t", "corpo", Array.from({ length: 20 }, (_, i) => `tag${i}`))).toBeNull();
    expect(validateNoteClient("t", "corpo", Array.from({ length: 21 }, (_, i) => `tag${i}`))).not.toBeNull();
    expect(validateNoteClient("t", "corpo", ["a".repeat(40)])).toBeNull();
    expect(validateNoteClient("t", "corpo", ["a".repeat(41)])).not.toBeNull();
    expect(validateNoteClient("t", "corpo", [""])).not.toBeNull();
    expect(validateNoteClient("t", "corpo", ["   "])).not.toBeNull();
  });
});

describe("vetores 6–7: tags e busca com __proto__", () => {
  it("parseTags trata __proto__ como tag normal e dedup é case-insensitive", () => {
    expect(parseTags("__proto__, constructor")).toEqual(["__proto__", "constructor"]);
    expect(parseTags("A, a, A")).toEqual(["A"]);
    expect(parseTags("a,,b;;c")).toEqual(["a", "b", "c"]);
    expect(({} as Record<string, unknown>).poluido).toBeUndefined();
  });

  it("parseTags sem teto próprio: o teto de 20 vive no validateNoteClient", () => {
    const cem = Array.from({ length: 100 }, (_, i) => `tag${i}`).join(", ");
    expect(parseTags(cem)).toHaveLength(100);
    expect(validateNoteClient("t", "corpo", parseTags(cem))).not.toBeNull();
  });

  it("normalizeForSearch não quebra com __proto__ nem com texto gigante", () => {
    expect(normalizeForSearch("__proto__")).toBe("__proto__");
    expect(normalizeForSearch("CORAÇÃO Ñandú")).toBe("coracao nandu");
    expect(normalizeForSearch("")).toBe("");
    expect(normalizeForSearch("a".repeat(100_000))).toHaveLength(100_000);
  });
});

describe("vetores 8–9: datas hostis", () => {
  it("formatDateTime com data inválida devolve string vazia, nunca 'Invalid Date'", () => {
    expect(formatDateTime("invalid")).toBe("");
    expect(formatDateTime("2026-13-45T99:99")).toBe("");
    expect(formatDateTime("")).toBe("");
    expect(formatDateTime("2026-12-07T07:26:00")).toContain("07/12/2026");
  });

  it("relativeTime com data futura ou inválida não devolve negativo nem NaN", () => {
    expect(relativeTime("2099-01-01T00:00:00")).toBe("agora");
    expect(relativeTime("invalid")).toBe("");
    const noventaMinAtras = new Date(Date.now() - 90 * 60_000).toISOString();
    expect(relativeTime(noventaMinAtras)).toBe("há 1 h");
    const doisDiasAtras = new Date(Date.now() - 2 * 24 * 60 * 60_000).toISOString();
    expect(relativeTime(doisDiasAtras)).toBe("há 2 d");
  });
});
