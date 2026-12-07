import { describe, expect, it } from "vitest";
import {
  formatDateTime,
  normalizeForSearch,
  parseTags,
  relativeTime,
  validateNoteClient,
  validatePasswordClient,
} from "../src/lib/utils";

describe("validatePasswordClient", () => {
  it("recusa senha curta", () => {
    expect(validatePasswordClient("curta")).not.toBeNull();
    expect(validatePasswordClient("onze-caract")).not.toBeNull();
  });

  it("aceita senha com 12 ou mais caracteres", () => {
    expect(validatePasswordClient("doze-caracteres")).toBeNull();
    expect(validatePasswordClient("uma-senha-bem-forte-99")).toBeNull();
  });
});

describe("validateNoteClient", () => {
  it("recusa título vazio", () => {
    expect(validateNoteClient("   ", "corpo", [])).not.toBeNull();
  });

  it("recusa título acima de 200 caracteres", () => {
    expect(validateNoteClient("t".repeat(201), "corpo", [])).not.toBeNull();
  });

  it("recusa mais de 20 tags", () => {
    expect(validateNoteClient("t", "corpo", Array.from({ length: 21 }, (_, i) => `tag${i}`))).not.toBeNull();
  });

  it("aceita nota válida", () => {
    expect(validateNoteClient("Título", "corpo da nota", ["banco", "urgente"])).toBeNull();
  });
});

describe("normalizeForSearch", () => {
  it("ignora acento e caixa", () => {
    expect(normalizeForSearch("Reunião com João")).toBe("reuniao com joao");
    expect(normalizeForSearch("CAFÉ")).toBe("cafe");
    expect(normalizeForSearch("CORAÇÃO")).toBe("coracao");
  });
});

describe("parseTags", () => {
  it("divide por vírgula e ponto-e-vírgula, remove duplicata", () => {
    expect(parseTags("banco, urgente; banco , pessoal")).toEqual(["banco", "urgente", "pessoal"]);
  });

  it("ignora vazias", () => {
    expect(parseTags("  , , a,,")).toEqual(["a"]);
    expect(parseTags("")).toEqual([]);
  });
});

describe("formatDateTime / relativeTime", () => {
  it("formata data em pt-BR", () => {
    const out = formatDateTime("2026-12-07T07:30:00.000Z");
    expect(out).toMatch(/07\/12\/2026/);
  });

  it("retorna vazio para data inválida", () => {
    expect(formatDateTime("não-é-data")).toBe("");
    expect(relativeTime("não-é-data")).toBe("");
  });

  it("descreve idade relativa", () => {
    const now = new Date("2026-12-07T10:30:00.000Z");
    expect(relativeTime("2026-12-07T10:29:30.000Z", now)).toBe("agora mesmo");
    expect(relativeTime("2026-12-07T10:00:00.000Z", now)).toBe("há 30 min");
    expect(relativeTime("2026-12-07T08:30:00.000Z", now)).toBe("há 2 h");
    expect(relativeTime("2026-12-05T10:30:00.000Z", now)).toBe("há 2 d");
  });
});
