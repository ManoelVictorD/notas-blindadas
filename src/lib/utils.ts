// Utilitários puros do front-end (testados em Vitest).
// Nada aqui toca em senha, chave ou conteúdo de nota.

export const MIN_PASSWORD_CHARS = 12;
export const MAX_TITLE_CHARS = 200;
export const MAX_BODY_BYTES = 1_048_576;
export const MAX_TAGS = 20;
export const MAX_TAG_CHARS = 40;

/** Validação da senha mestra no cliente (o Rust revalida — nunca confiar só no cliente). */
// Lista pública de senhas comuns recusadas — não é segredo.
const COMMON_PASSWORDS = [ // gitleaks:allow — mesma lista do Rust (vault.rs)
  "123456789012", "1234567890123", "senha123456", "senha12345678", // gitleaks:allow
  "password1234", "qwerty123456", "admin12345678", "1234567890ab", // gitleaks:allow
  "notasblindadas", "master123456", "segredo12345", "cofre12345678", // gitleaks:allow
  "brasil123456", "manoel123456", // gitleaks:allow
];

export function validatePasswordClient(password: string): string | null {
  const chars = [...password]; // code points, igual ao Rust (chars().count())
  if (chars.length < MIN_PASSWORD_CHARS) {
    return `A senha mestra precisa de pelo menos ${MIN_PASSWORD_CHARS} caracteres.`;
  }
  if (chars.length > 256) {
    return "A senha mestra tem no máximo 256 caracteres.";
  }
  if (chars.every((c) => c === chars[0]) || COMMON_PASSWORDS.includes(password.toLowerCase())) {
    return "Essa senha é comum demais — escolha outra.";
  }
  return null;
}

/** Validação de nota no cliente (o Rust revalida). */
export function validateNoteClient(
  title: string,
  body: string,
  tags: string[],
): string | null {
  if (title.trim().length === 0) return "O título não pode ficar vazio.";
  if (title.length > MAX_TITLE_CHARS) {
    return `O título tem no máximo ${MAX_TITLE_CHARS} caracteres.`;
  }
  if (new TextEncoder().encode(body).length > MAX_BODY_BYTES) {
    return "A nota tem no máximo 1 MiB.";
  }
  if (tags.length > MAX_TAGS) return `No máximo ${MAX_TAGS} tags por nota.`;
  for (const tag of tags) {
    if (tag.trim().length === 0 || tag.length > MAX_TAG_CHARS) {
      return "Cada tag tem de 1 a 40 caracteres.";
    }
  }
  return null;
}

/** Normalização para busca: minúsculas + sem acento (espelha o Rust). */
export function normalizeForSearch(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ç/g, "c")
    .replace(/ñ/g, "n");
}

/** Divide a string de tags do campo de texto ("a, b c" → ["a","b","c"]). */
export function parseTags(input: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of input.split(/[,;]+/)) {
    const tag = raw.trim();
    if (tag.length > 0 && !seen.has(tag.toLowerCase())) {
      seen.add(tag.toLowerCase());
      out.push(tag);
    }
  }
  return out;
}

/** Data curta em pt-BR para a lista ("07/12/2026 07:26"). */
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** "há 3 min" — idade relativa da última edição. */
export function relativeTime(iso: string, now = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const diffMs = now.getTime() - d.getTime();
  if (diffMs < 0) return "agora";
  const min = Math.floor(diffMs / 60_000);
  if (min < 1) return "agora mesmo";
  if (min < 60) return `há ${min} min`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `há ${days} d`;
  return formatDateTime(iso);
}
