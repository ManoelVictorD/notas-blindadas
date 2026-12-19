//! O cofre: notas, pastas, tags, busca, travamento e backup.
//!
//! **O que fica em disco (arquivo do cofre, JSON):**
//! versão, parâmetros do KDF, salt, verificador cifrado e os envelopes das
//! notas (id + nonce + ciphertext). Título, corpo, pasta e tags vivem
//! **dentro** do envelope cifrado — em disco não há um único byte legível
//! do conteúdo do usuário.
//!
//! **O que vive em memória (só com o cofre destravado):** a chave mestra
//! (Zeroizing) e as notas descriptografadas. No travamento, a chave é
//! zerada e as notas são descartadas.
//!
//! **Limites (D2 / A9 / A20):** título ≤ 200 caracteres, corpo ≤ 1 MiB,
//! pasta ≤ 80 caracteres, 20 tags por nota (cada uma ≤ 40 caracteres),
//! 5.000 notas por cofre, arquivo do cofre ≤ 64 MiB, backup ≤ 64 MiB.
//! Entrada fora do limite é rejeitada com erro — nunca truncada em silêncio.

use crate::crypto::{
    check_verifier, decrypt_note, derive_key, encrypt_note, make_verifier, random_bytes,
    CryptoError, Envelope, KEY_LEN, SALT_LEN,
};
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use jiff::Timestamp;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};
use zeroize::Zeroizing;

pub const VAULT_VERSION: u32 = 1;
/// Nome mágico do arquivo de backup/exportação.
pub const BACKUP_MAGIC: &str = "notas-blindadas-backup";
pub const MAX_TITLE_CHARS: usize = 200;
pub const MAX_BODY_BYTES: usize = 1_048_576; // 1 MiB
pub const MAX_FOLDER_CHARS: usize = 80;
pub const MAX_TAGS: usize = 20;
pub const MAX_TAG_CHARS: usize = 40;
pub const MAX_NOTES: usize = 5_000;
pub const MAX_VAULT_FILE_BYTES: u64 = 64 * 1_048_576; // 64 MiB
/// Senha mestra: mínimo 12 caracteres (B1 adaptado ao cofre local).
pub const MIN_PASSWORD_CHARS: usize = 12;
/// Tentativas de destrave antes do atraso progressivo.
pub const MAX_ATTEMPTS_BEFORE_DELAY: u32 = 5;

#[path = "vault_validacao.rs"]
mod validacao;
use validacao::{parse_vault_file, validate_vault_file_size, write_atomic};
pub use validacao::{validate_note, validate_password};

#[cfg(test)]
#[path = "vault_tests.rs"]
mod tests;

/// Senhas comuns que o cofre recusa na criação/troca — a lista é curta e
/// local de propósito: sem rede, sem telemetria, sem HIBP. É uma barreira
/// contra o óbvio, não uma promessa de força absoluta (ver THREAT-MODEL).
const COMMON_PASSWORDS: &[&str] = &[
    "123456789012",
    "1234567890123",
    "senha123456",
    "senha12345678",
    "password1234",
    "qwerty123456",
    "admin12345678",
    "1234567890ab",
    "notasblindadas",
    "master123456",
    "segredo12345",
    "cofre12345678",
    "brasil123456",
    "manoel123456",
];

#[derive(Debug, thiserror::Error)]
pub enum VaultError {
    #[error("cofre travado — destrave antes de continuar")]
    Locked,
    #[error("cofre já existe neste local")]
    AlreadyExists,
    #[error("nenhum cofre neste local")]
    NotFound,
    #[error("senha incorreta ou cofre corrompido")]
    WrongPasswordOrCorrupt,
    #[error("muitas tentativas — aguarde {0} segundos")]
    TooManyAttempts(u64),
    #[error("entrada inválida: {0}")]
    InvalidInput(String),
    #[error("nota não encontrada")]
    NoteNotFound,
    #[error("limite atingido: {0}")]
    Limit(String),
    #[error("arquivo do cofre inválido: {0}")]
    InvalidFile(String),
    #[error("falha de criptografia")]
    Crypto,
    #[error("falha de armazenamento: {0}")]
    Io(String),
}

impl From<CryptoError> for VaultError {
    fn from(_: CryptoError) -> Self {
        VaultError::Crypto
    }
}

impl From<std::io::Error> for VaultError {
    fn from(e: std::io::Error) -> Self {
        VaultError::Io(e.to_string())
    }
}

/// Uma nota descriptografada (só existe em memória, com o cofre aberto).
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct Note {
    pub id: String,
    pub title: String,
    pub body: String,
    pub folder: String,
    pub tags: Vec<String>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

/// Resumo de nota para a lista (sem o corpo — a lista não precisa dele).
#[derive(Debug, Clone, Serialize)]
pub struct NoteSummary {
    pub id: String,
    pub title: String,
    pub folder: String,
    pub tags: Vec<String>,
    pub updated_at: Timestamp,
    /// Prévia do corpo (primeiros 120 caracteres) para a lista.
    pub preview: String,
}

impl From<&Note> for NoteSummary {
    fn from(n: &Note) -> Self {
        let preview: String = n.body.chars().take(120).collect();
        Self {
            id: n.id.clone(),
            title: n.title.clone(),
            folder: n.folder.clone(),
            tags: n.tags.clone(),
            updated_at: n.updated_at,
            preview,
        }
    }
}

/// Arquivo do cofre em disco — nada aqui é legível sem a senha mestra.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VaultFile {
    pub magic: String,
    pub version: u32,
    pub salt_b64: String,
    pub verifier_b64: String,
    pub notes: Vec<Envelope>,
}

/// Configurações do app (não sensíveis — vivem em arquivo separado).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Settings {
    /// Minutos de inatividade até o travamento automático (0 = desligado).
    pub auto_lock_minutes: u32,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            auto_lock_minutes: 5,
        }
    }
}

/// O cofre em si: arquivo em disco + estado em memória.
pub struct Vault {
    path: PathBuf,
    settings_path: PathBuf,
    key: Option<Zeroizing<[u8; KEY_LEN]>>,
    salt: Option<[u8; SALT_LEN]>,
    notes: HashMap<String, Note>,
    settings: Settings,
    last_activity: Option<Instant>,
    failed_attempts: u32,
    last_failed_at: Option<Instant>,
}

/// Salt gravado no arquivo do cofre, com tamanho exato validado: arquivo
/// adulterado com salt curto ou longo reprova fechado, sem panico e sem
/// valor fixo fluindo para a derivacao (frente C, 19/12/2026).
fn salt_do_arquivo(file: &VaultFile) -> Result<[u8; SALT_LEN], VaultError> {
    let salt_vec = B64.decode(&file.salt_b64).map_err(|_| VaultError::Crypto)?;
    salt_vec
        .as_slice()
        .try_into()
        .map_err(|_| VaultError::Crypto)
}

impl Vault {
    pub fn new(path: PathBuf, settings_path: PathBuf) -> Self {
        let mut settings = fs::read_to_string(&settings_path)
            .ok()
            .and_then(|s| serde_json::from_str::<Settings>(&s).ok())
            .unwrap_or_default();
        settings.auto_lock_minutes = settings.auto_lock_minutes.min(480);
        Self {
            path,
            settings_path,
            key: None,
            salt: None,
            notes: HashMap::new(),
            settings,
            last_activity: None,
            failed_attempts: 0,
            last_failed_at: None,
        }
    }

    pub fn exists(&self) -> bool {
        self.path.exists()
    }

    pub fn is_locked(&self) -> bool {
        self.key.is_none()
    }

    pub fn settings(&self) -> &Settings {
        &self.settings
    }

    pub fn note_count(&self) -> usize {
        self.notes.len()
    }

    /// Atraso progressivo após falhas de destrave (anti-força-bruta local):
    /// a partir da 6ª falha, espera 2^(falhas-5) segundos, teto de 60 s.
    fn delay_for_failures(failures: u32) -> Duration {
        if failures <= MAX_ATTEMPTS_BEFORE_DELAY {
            Duration::ZERO
        } else {
            let secs = 1u64 << (failures - MAX_ATTEMPTS_BEFORE_DELAY).min(6);
            Duration::from_secs(secs.min(60))
        }
    }

    fn check_throttle(&self) -> Result<(), VaultError> {
        if self.failed_attempts > MAX_ATTEMPTS_BEFORE_DELAY {
            if let Some(last) = self.last_failed_at {
                let wait = Self::delay_for_failures(self.failed_attempts);
                let elapsed = last.elapsed();
                if elapsed < wait {
                    let remaining = wait.as_secs() - elapsed.as_secs();
                    return Err(VaultError::TooManyAttempts(remaining.max(1)));
                }
            }
        }
        Ok(())
    }

    fn touch(&mut self) {
        self.last_activity = Some(Instant::now());
    }

    /// Travamento por inatividade: se passou o tempo configurado desde a
    /// última atividade, trava (zera a chave e descarta as notas).
    pub fn check_auto_lock(&mut self) {
        if self.key.is_none() {
            return;
        }
        let minutes = self.settings.auto_lock_minutes;
        if minutes == 0 {
            return;
        }
        if let Some(last) = self.last_activity {
            if last.elapsed() > Duration::from_secs(u64::from(minutes) * 60) {
                self.lock();
            }
        }
    }

    fn require_unlocked(&mut self) -> Result<&Zeroizing<[u8; KEY_LEN]>, VaultError> {
        self.check_auto_lock();
        self.key.as_ref().ok_or(VaultError::Locked)
    }

    /// Cria um cofre novo (vazio) com a senha mestra.
    pub fn create(&mut self, password: &str) -> Result<(), VaultError> {
        validate_password(password)?;
        if self.exists() {
            return Err(VaultError::AlreadyExists);
        }
        let salt = random_bytes::<SALT_LEN>().map_err(|_| VaultError::Crypto)?;
        let key = derive_key(password.as_bytes(), &salt)?;
        let verifier = make_verifier(&key)?;
        let file = VaultFile {
            magic: BACKUP_MAGIC.to_string(),
            version: VAULT_VERSION,
            salt_b64: B64.encode(salt),
            verifier_b64: verifier,
            notes: Vec::new(),
        };
        let bytes = serde_json::to_vec(&file).map_err(|_| VaultError::Crypto)?;
        write_atomic(&self.path, &bytes)?;
        self.salt = Some(salt);
        self.key = Some(key);
        self.notes.clear();
        self.failed_attempts = 0;
        self.last_failed_at = None;
        self.touch();
        Ok(())
    }

    /// Destrava o cofre com a senha mestra (verifica o verificador e
    /// descriptografa todas as notas para a memória).
    pub fn unlock(&mut self, password: &str) -> Result<usize, VaultError> {
        self.check_throttle()?;
        if !self.exists() {
            return Err(VaultError::NotFound);
        }
        validate_vault_file_size(&self.path)?;
        let bytes = fs::read(&self.path)?;
        let file = parse_vault_file(&bytes)?;
        let salt = salt_do_arquivo(&file)?;
        let key = derive_key(password.as_bytes(), &salt)?;
        if check_verifier(&key, &file.verifier_b64).is_err() {
            self.failed_attempts += 1;
            self.last_failed_at = Some(Instant::now());
            return Err(VaultError::WrongPasswordOrCorrupt);
        }
        // Descriptografa todas as notas; qualquer envelope inválido trava o
        // destrave inteiro (falha fechada — A30: nunca abrir pela metade).
        let mut notes = HashMap::new();
        for env in &file.notes {
            let pt = decrypt_note(&key, env).map_err(|_| VaultError::WrongPasswordOrCorrupt)?;
            let note: Note =
                serde_json::from_slice(&pt).map_err(|_| VaultError::WrongPasswordOrCorrupt)?;
            if note.id != env.id {
                return Err(VaultError::WrongPasswordOrCorrupt);
            }
            validate_note(&note.title, &note.body, &note.folder, &note.tags)
                .map_err(|_| VaultError::WrongPasswordOrCorrupt)?;
            if notes.insert(note.id.clone(), note).is_some() {
                return Err(VaultError::WrongPasswordOrCorrupt);
            }
        }
        self.salt = Some(salt);
        self.key = Some(key);
        self.notes = notes;
        self.failed_attempts = 0;
        self.last_failed_at = None;
        self.touch();
        Ok(self.notes.len())
    }

    /// Trava o cofre: zera a chave e descarta as notas da memória.
    pub fn lock(&mut self) {
        self.key = None;
        self.notes.clear();
        self.last_activity = None;
    }

    fn persist(&self) -> Result<(), VaultError> {
        let key = self.key.as_ref().ok_or(VaultError::Locked)?;
        let salt = self.salt.ok_or(VaultError::Locked)?;
        self.persist_with(key, salt, &self.notes)
    }

    fn persist_with(
        &self,
        key: &Zeroizing<[u8; KEY_LEN]>,
        salt: [u8; SALT_LEN],
        notes_map: &HashMap<String, Note>,
    ) -> Result<(), VaultError> {
        let mut envelopes = Vec::with_capacity(notes_map.len());
        let mut notes: Vec<&Note> = notes_map.values().collect();
        notes.sort_by(|a, b| a.id.cmp(&b.id)); // ordem determinística no arquivo
        for note in notes {
            let pt = serde_json::to_vec(note).map_err(|_| VaultError::Crypto)?;
            envelopes.push(encrypt_note(key, &note.id, &pt)?);
        }
        let file = VaultFile {
            magic: BACKUP_MAGIC.to_string(),
            version: VAULT_VERSION,
            salt_b64: B64.encode(salt),
            verifier_b64: make_verifier(key)?,
            notes: envelopes,
        };
        let bytes = serde_json::to_vec(&file).map_err(|_| VaultError::Crypto)?;
        // Nunca gravar um cofre maior do que o próprio unlock aceita:
        // isso trancaria o usuário fora dos próprios dados.
        if bytes.len() as u64 > MAX_VAULT_FILE_BYTES {
            return Err(VaultError::Limit(
                "o cofre excederia 64 MiB — apague notas grandes antes de salvar".to_string(),
            ));
        }
        write_atomic(&self.path, &bytes)
    }

    pub fn list_notes(&mut self) -> Result<Vec<NoteSummary>, VaultError> {
        self.require_unlocked()?;
        self.touch();
        let mut list: Vec<NoteSummary> = self.notes.values().map(NoteSummary::from).collect();
        list.sort_by_key(|a| std::cmp::Reverse(a.updated_at));
        Ok(list)
    }

    pub fn folders(&mut self) -> Result<Vec<String>, VaultError> {
        self.require_unlocked()?;
        self.touch();
        let mut folders: Vec<String> = self.notes.values().map(|n| n.folder.clone()).collect();
        folders.sort();
        folders.dedup();
        Ok(folders)
    }

    pub fn all_tags(&mut self) -> Result<Vec<String>, VaultError> {
        self.require_unlocked()?;
        self.touch();
        let mut tags: Vec<String> = self.notes.values().flat_map(|n| n.tags.clone()).collect();
        tags.sort();
        tags.dedup();
        Ok(tags)
    }

    pub fn get_note(&mut self, id: &str) -> Result<Note, VaultError> {
        self.require_unlocked()?;
        self.touch();
        self.notes.get(id).cloned().ok_or(VaultError::NoteNotFound)
    }

    pub fn save_note(
        &mut self,
        id: Option<String>,
        title: String,
        body: String,
        folder: String,
        tags: Vec<String>,
    ) -> Result<Note, VaultError> {
        self.require_unlocked()?;
        let title = title.trim().to_string();
        let folder = if folder.trim().is_empty() {
            "Geral".to_string()
        } else {
            folder.trim().to_string()
        };
        // Tags são aparadas, mas NÃO filtradas antes da validação: tag vazia
        // é entrada inválida e deve ser rejeitada, não descartada em silêncio.
        let tags: Vec<String> = tags.into_iter().map(|t| t.trim().to_string()).collect();
        validate_note(&title, &body, &folder, &tags)?;
        let now = Timestamp::now();
        let note = match id {
            Some(existing_id) => {
                let old = self
                    .notes
                    .get(&existing_id)
                    .ok_or(VaultError::NoteNotFound)?;
                Note {
                    id: existing_id,
                    title,
                    body,
                    folder,
                    tags,
                    created_at: old.created_at,
                    updated_at: now,
                }
            }
            None => {
                if self.notes.len() >= MAX_NOTES {
                    return Err(VaultError::Limit(format!(
                        "o cofre comporta no máximo {MAX_NOTES} notas"
                    )));
                }
                Note {
                    id: uuid::Uuid::new_v4().to_string(),
                    title,
                    body,
                    folder,
                    tags,
                    created_at: now,
                    updated_at: now,
                }
            }
        };
        let mut novo_estado = self.notes.clone();
        novo_estado.insert(note.id.clone(), note.clone());
        let key = self.key.as_ref().ok_or(VaultError::Locked)?;
        let salt = self.salt.ok_or(VaultError::Locked)?;
        self.persist_with(key, salt, &novo_estado)?;
        self.notes = novo_estado;
        self.touch();
        Ok(note)
    }

    pub fn delete_note(&mut self, id: &str) -> Result<(), VaultError> {
        self.require_unlocked()?;
        let mut novo_estado = self.notes.clone();
        if novo_estado.remove(id).is_none() {
            return Err(VaultError::NoteNotFound);
        }
        let key = self.key.as_ref().ok_or(VaultError::Locked)?;
        let salt = self.salt.ok_or(VaultError::Locked)?;
        self.persist_with(key, salt, &novo_estado)?;
        self.notes = novo_estado;
        self.touch();
        Ok(())
    }

    /// Busca em memória (título, corpo, pasta e tags), sem acento e sem
    /// diferenciar maiúsculas/minúsculas. Nunca toca o disco.
    pub fn search(&mut self, query: &str) -> Result<Vec<NoteSummary>, VaultError> {
        self.require_unlocked()?;
        self.touch();
        let q = normalize(query);
        if q.is_empty() {
            return self.list_notes();
        }
        let mut hits: Vec<NoteSummary> = self
            .notes
            .values()
            .filter(|n| {
                normalize(&n.title).contains(&q)
                    || normalize(&n.body).contains(&q)
                    || normalize(&n.folder).contains(&q)
                    || n.tags.iter().any(|t| normalize(t).contains(&q))
            })
            .map(NoteSummary::from)
            .collect();
        hits.sort_by_key(|a| std::cmp::Reverse(a.updated_at));
        Ok(hits)
    }

    /// Troca a senha mestra: re-deriva com salt novo e re-cifra tudo.
    pub fn change_password(
        &mut self,
        old_password: &str,
        new_password: &str,
    ) -> Result<(), VaultError> {
        self.require_unlocked()?;
        self.check_throttle()?;
        validate_password(new_password)?;
        // Confere a senha atual contra o verificador em disco.
        let bytes = fs::read(&self.path)?;
        let file = parse_vault_file(&bytes)?;
        let old_salt = salt_do_arquivo(&file)?;
        let old_key = derive_key(old_password.as_bytes(), &old_salt)?;
        if check_verifier(&old_key, &file.verifier_b64).is_err() {
            self.failed_attempts += 1;
            self.last_failed_at = Some(Instant::now());
            return Err(VaultError::WrongPasswordOrCorrupt);
        }
        let new_salt = random_bytes::<SALT_LEN>().map_err(|_| VaultError::Crypto)?;
        let new_key = derive_key(new_password.as_bytes(), &new_salt)?;
        // Só troca a memória depois de persistir com a chave nova.
        self.persist_with(&new_key, new_salt, &self.notes)?;
        self.salt = Some(new_salt);
        self.key = Some(new_key);
        self.failed_attempts = 0;
        self.last_failed_at = None;
        self.touch();
        Ok(())
    }

    /// Exporta o cofre cifrado (backup) para o caminho informado.
    /// O arquivo exportado é o próprio cofre — já cifrado, nunca em claro.
    pub fn export_backup(&mut self, dest: &Path) -> Result<String, VaultError> {
        self.require_unlocked()?;
        validate_backup_path(dest)?;
        // Re-persiste para garantir que o arquivo em disco está atualizado.
        self.persist()?;
        let bytes = fs::read(&self.path)?;
        // Nunca exportar para dentro do próprio cofre (sobrescreveria o original).
        let canonical_dest = dest.canonicalize().unwrap_or_else(|_| dest.to_path_buf());
        let canonical_src = self
            .path
            .canonicalize()
            .unwrap_or_else(|_| self.path.clone());
        if canonical_dest == canonical_src {
            return Err(VaultError::InvalidInput(
                "o backup não pode sobrescrever o próprio cofre".to_string(),
            ));
        }
        write_atomic(dest, &bytes)?;
        self.touch();
        Ok(dest.to_string_lossy().to_string())
    }

    /// Importa um backup cifrado, substituindo o cofre atual — só depois
    /// de validar o arquivo E a senha do backup. Falha fechada: se a senha
    /// estiver errada ou o arquivo corrompido, o cofre atual fica intacto.
    pub fn import_backup(&mut self, src: &Path, password: &str) -> Result<usize, VaultError> {
        self.check_throttle()?;
        validate_backup_path(src)?;
        if !src.exists() {
            return Err(VaultError::NotFound);
        }
        validate_vault_file_size(src)?;
        let bytes = fs::read(src).map_err(|e| VaultError::Io(e.to_string()))?;
        let file = parse_vault_file(&bytes)?;
        let salt = salt_do_arquivo(&file)?;
        let key = derive_key(password.as_bytes(), &salt)?;
        if check_verifier(&key, &file.verifier_b64).is_err() {
            self.failed_attempts += 1;
            self.last_failed_at = Some(Instant::now());
            return Err(VaultError::WrongPasswordOrCorrupt);
        }
        let mut notes = HashMap::new();
        for env in &file.notes {
            let pt = decrypt_note(&key, env).map_err(|_| VaultError::WrongPasswordOrCorrupt)?;
            let note: Note =
                serde_json::from_slice(&pt).map_err(|_| VaultError::WrongPasswordOrCorrupt)?;
            if note.id != env.id {
                return Err(VaultError::WrongPasswordOrCorrupt);
            }
            validate_note(&note.title, &note.body, &note.folder, &note.tags)
                .map_err(|_| VaultError::WrongPasswordOrCorrupt)?;
            if notes.insert(note.id.clone(), note).is_some() {
                return Err(VaultError::WrongPasswordOrCorrupt);
            }
        }
        // Tudo validado: só agora substitui o cofre.
        write_atomic(&self.path, &bytes)?;
        self.salt = Some(salt);
        self.key = Some(key);
        self.notes = notes;
        self.failed_attempts = 0;
        self.last_failed_at = None;
        self.touch();
        Ok(self.notes.len())
    }

    pub fn set_auto_lock(&mut self, minutes: u32) -> Result<(), VaultError> {
        if minutes > 480 {
            return Err(VaultError::InvalidInput(
                "o travamento automático tem no máximo 480 minutos".to_string(),
            ));
        }
        self.settings.auto_lock_minutes = minutes;
        let bytes = serde_json::to_vec(&self.settings).map_err(|_| VaultError::Crypto)?;
        write_atomic(&self.settings_path, &bytes)?;
        Ok(())
    }
}

/// Normalização para busca: minúsculas + sem acento.
fn normalize(s: &str) -> String {
    s.to_lowercase()
        .chars()
        .map(|c| match c {
            'á' | 'à' | 'â' | 'ã' | 'ä' => 'a',
            'é' | 'è' | 'ê' | 'ë' => 'e',
            'í' | 'ì' | 'î' | 'ï' => 'i',
            'ó' | 'ò' | 'ô' | 'õ' | 'ö' => 'o',
            'ú' | 'ù' | 'û' | 'ü' => 'u',
            'ç' => 'c',
            'ñ' => 'n',
            other => other,
        })
        .collect()
}

/// Validação do caminho de backup (D2): apenas extensão `.nbvault` e
/// não ser diretório. Symlink do diretório-pai e tamanho de nome NÃO são
/// checados aqui — o caminho é escolha explícita do usuário local e a
/// escrita é atômica 0600 (ver exportação); comentário corrigido na
/// auditoria quíntupla 15/12 para não prometer controle inexistente.
fn validate_backup_path(path: &Path) -> Result<(), VaultError> {
    if path.is_dir() {
        return Err(VaultError::InvalidInput(
            "o caminho do backup não pode ser um diretório".to_string(),
        ));
    }
    match path.extension().and_then(|e| e.to_str()) {
        Some("nbvault") => Ok(()),
        _ => Err(VaultError::InvalidInput(
            "o backup precisa ter a extensão .nbvault".to_string(),
        )),
    }
}
