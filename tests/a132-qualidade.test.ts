// @vitest-environment node
// A132 (20/12/2026): qualidade executavel gerada da superficie real do repo.
// Inventario de API reconciliado contra API sombra: a superficie real deste
// app desktop Tauri sao os comandos invoke(...) de src/lib/api.ts contra os
// comandos registrados em tauri::generate_handler![...] e anotados com
// #[tauri::command] em src-tauri/src/main.rs (padrao nao coberto pelo
// aplicador, que so procura diretorios api/routes/endpoints/controllers).
// Comando novo em qualquer um dos lados sem reconciliar reprova aqui.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const CLASSES = ["piso-api-sombra"];
const INVENTARIO_API = [
  "TAURI change_password",
  "TAURI create_vault",
  "TAURI delete_note",
  "TAURI export_backup",
  "TAURI get_note",
  "TAURI get_settings",
  "TAURI import_backup",
  "TAURI instalar_atualizacao",
  "TAURI list_folders",
  "TAURI list_notes",
  "TAURI list_tags",
  "TAURI lock_vault",
  "TAURI save_note",
  "TAURI search_notes",
  "TAURI set_auto_lock",
  "TAURI suggest_backup_path",
  "TAURI unlock_vault",
  "TAURI vault_status",
  "TAURI verificar_atualizacao",
];

function comandosInvocados(): string[] {
  const t = readFileSync(join(RAIZ, "src/lib/api.ts"), "utf8")
    + readFileSync(join(RAIZ, "src/components/AvisoAtualizacao.tsx"), "utf8");
  const eps = new Set<string>();
  for (const m of t.matchAll(/\binvoke(?:<[^>]*>)?\(\s*"([a-z_]+)"/g)) {
    eps.add("TAURI " + m[1]);
  }
  return [...eps].sort();
}

function comandosRegistrados(): string[] {
  const t = readFileSync(join(RAIZ, "src-tauri/src/main.rs"), "utf8");
  const bloco = t.match(/generate_handler!\[([\s\S]*?)\]/);
  if (!bloco) throw new Error("generate_handler nao encontrado em src-tauri/src/main.rs");
  const registrados = bloco[1]
    .split(",")
    .map((s) => s.trim())
    .filter((s) => /^[a-z_]+$/.test(s))
    .map((s) => "TAURI " + s)
    .sort();
  const anotados = new Set<string>();
  for (const m of t.matchAll(/#\[tauri::command\]\s*(?:pub\s+)?(?:async\s+)?fn\s+([a-z_]+)\s*\(/g)) {
    anotados.add("TAURI " + m[1]);
  }
  expect([...anotados].sort()).toEqual(registrados);
  return registrados;
}

describe("A132 inventario de API contra API sombra", () => {
  it("inventario de comandos Tauri reconciliado com o codigo, sem api sombra", () => {
    if (!CLASSES.includes("piso-api-sombra")) return;
    expect(comandosInvocados()).toEqual(INVENTARIO_API);
    expect(comandosRegistrados()).toEqual(INVENTARIO_API);
  });
});
