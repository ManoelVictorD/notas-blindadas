// Comandos Tauri do notas-blindadas.
//
// O front-end nunca recebe a senha mestra nem a chave derivada: cada
// comando valida os argumentos (tamanho, formato, caminho), chama o
// cofre e devolve só o resultado. Erros chegam como mensagens genéricas
// em pt-BR — sem stack trace, sem caminho interno (A8).

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use notas_blindadas::vault::{Note, NoteSummary, Settings, Vault, VaultError};
use serde::Serialize;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::{AppHandle, Manager, State};

struct AppState {
    vault: Mutex<Vault>,
}

fn vault_dir(app: &AppHandle) -> PathBuf {
    app.path()
        .app_data_dir()
        .unwrap_or_else(|_| PathBuf::from("."))
        .join("notas-blindadas")
}

fn map_err(e: VaultError) -> String {
    e.to_string()
}

#[derive(Serialize)]
struct VaultStatus {
    exists: bool,
    locked: bool,
    note_count: usize,
    auto_lock_minutes: u32,
}

#[tauri::command]
fn vault_status(app: AppHandle, state: State<AppState>) -> VaultStatus {
    let mut vault = state.vault.lock().unwrap_or_else(|e| e.into_inner());
    let _ = &app;
    vault.check_auto_lock();
    VaultStatus {
        exists: vault.exists(),
        locked: vault.is_locked(),
        note_count: if vault.is_locked() {
            0
        } else {
            vault.note_count()
        },
        auto_lock_minutes: vault.settings().auto_lock_minutes,
    }
}

#[tauri::command]
fn create_vault(password: String, state: State<AppState>) -> Result<(), String> {
    let mut vault = state.vault.lock().unwrap_or_else(|e| e.into_inner());
    vault.create(&password).map_err(map_err)
}

#[tauri::command]
fn unlock_vault(password: String, state: State<AppState>) -> Result<usize, String> {
    let mut vault = state.vault.lock().unwrap_or_else(|e| e.into_inner());
    vault.unlock(&password).map_err(map_err)
}

#[tauri::command]
fn lock_vault(state: State<AppState>) {
    let mut vault = state.vault.lock().unwrap_or_else(|e| e.into_inner());
    vault.lock();
}

#[tauri::command]
fn list_notes(state: State<AppState>) -> Result<Vec<NoteSummary>, String> {
    let mut vault = state.vault.lock().unwrap_or_else(|e| e.into_inner());
    vault.list_notes().map_err(map_err)
}

#[tauri::command]
fn search_notes(query: String, state: State<AppState>) -> Result<Vec<NoteSummary>, String> {
    if query.chars().count() > 500 {
        return Err("a busca tem no máximo 500 caracteres".to_string());
    }
    let mut vault = state.vault.lock().unwrap_or_else(|e| e.into_inner());
    vault.search(&query).map_err(map_err)
}

#[tauri::command]
fn get_note(id: String, state: State<AppState>) -> Result<Note, String> {
    if id.chars().count() > 64 {
        return Err("identificador inválido".to_string());
    }
    let mut vault = state.vault.lock().unwrap_or_else(|e| e.into_inner());
    vault.get_note(&id).map_err(map_err)
}

#[tauri::command]
fn save_note(
    id: Option<String>,
    title: String,
    body: String,
    folder: String,
    tags: Vec<String>,
    state: State<AppState>,
) -> Result<Note, String> {
    if let Some(ref i) = id {
        if i.chars().count() > 64 {
            return Err("identificador inválido".to_string());
        }
    }
    let mut vault = state.vault.lock().unwrap_or_else(|e| e.into_inner());
    vault
        .save_note(id, title, body, folder, tags)
        .map_err(map_err)
}

#[tauri::command]
fn delete_note(id: String, state: State<AppState>) -> Result<(), String> {
    if id.chars().count() > 64 {
        return Err("identificador inválido".to_string());
    }
    let mut vault = state.vault.lock().unwrap_or_else(|e| e.into_inner());
    vault.delete_note(&id).map_err(map_err)
}

#[tauri::command]
fn list_folders(state: State<AppState>) -> Result<Vec<String>, String> {
    let mut vault = state.vault.lock().unwrap_or_else(|e| e.into_inner());
    vault.folders().map_err(map_err)
}

#[tauri::command]
fn list_tags(state: State<AppState>) -> Result<Vec<String>, String> {
    let mut vault = state.vault.lock().unwrap_or_else(|e| e.into_inner());
    vault.all_tags().map_err(map_err)
}

#[tauri::command]
fn change_password(
    old_password: String,
    new_password: String,
    state: State<AppState>,
) -> Result<(), String> {
    let mut vault = state.vault.lock().unwrap_or_else(|e| e.into_inner());
    vault
        .change_password(&old_password, &new_password)
        .map_err(map_err)
}

#[tauri::command]
fn export_backup(path: String, state: State<AppState>) -> Result<String, String> {
    if path.chars().count() > 1024 {
        return Err("caminho muito longo".to_string());
    }
    let mut vault = state.vault.lock().unwrap_or_else(|e| e.into_inner());
    vault.export_backup(&PathBuf::from(path)).map_err(map_err)
}

#[tauri::command]
fn import_backup(path: String, password: String, state: State<AppState>) -> Result<usize, String> {
    if path.chars().count() > 1024 {
        return Err("caminho muito longo".to_string());
    }
    let mut vault = state.vault.lock().unwrap_or_else(|e| e.into_inner());
    vault
        .import_backup(&PathBuf::from(path), &password)
        .map_err(map_err)
}

#[tauri::command]
fn suggest_backup_path(app: AppHandle) -> String {
    let date = jiff::Timestamp::now().strftime("%Y-%m-%d");
    let dir = app
        .path()
        .document_dir()
        .unwrap_or_else(|_| PathBuf::from("."));
    dir.join(format!("notas-blindadas-backup-{date}.nbvault"))
        .to_string_lossy()
        .to_string()
}

#[tauri::command]
fn get_settings(state: State<AppState>) -> Settings {
    let vault = state.vault.lock().unwrap_or_else(|e| e.into_inner());
    vault.settings().clone()
}

#[tauri::command]
fn set_auto_lock(minutes: u32, state: State<AppState>) -> Result<(), String> {
    let mut vault = state.vault.lock().unwrap_or_else(|e| e.into_inner());
    vault.set_auto_lock(minutes).map_err(map_err)
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let dir = vault_dir(app.handle());
            let _ = std::fs::create_dir_all(&dir);
            let vault = Vault::new(dir.join("vault.nbvault"), dir.join("settings.json"));
            app.manage(AppState {
                vault: Mutex::new(vault),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            vault_status,
            create_vault,
            unlock_vault,
            lock_vault,
            list_notes,
            search_notes,
            get_note,
            save_note,
            delete_note,
            list_folders,
            list_tags,
            change_password,
            export_backup,
            import_backup,
            suggest_backup_path,
            get_settings,
            set_auto_lock
        ])
        .run(tauri::generate_context!())
        .expect("erro ao iniciar o notas-blindadas");
}
