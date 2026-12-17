//! Validação de entrada e do arquivo do cofre + escrita atômica.
//! Fatiado de `vault.rs` no fechamento da quíntupla de 17/12/2026
//! (higiene A107: nenhum monolito acima de 800 linhas), sem mudar
//! comportamento: mesmos limites, mesmos erros, mesma ordem.

use super::{
    VaultError, VaultFile, BACKUP_MAGIC, COMMON_PASSWORDS, MAX_BODY_BYTES, MAX_FOLDER_CHARS,
    MAX_NOTES, MAX_TAG_CHARS, MAX_TAGS, MAX_TITLE_CHARS, MAX_VAULT_FILE_BYTES,
    MIN_PASSWORD_CHARS, VAULT_VERSION,
};
use crate::crypto::{random_bytes, SALT_LEN};
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use std::fs;
use std::path::Path;

/// Validação da senha mestra: tamanho mínimo + fora da lista de comuns.
pub fn validate_password(password: &str) -> Result<(), VaultError> {
    let len = password.chars().count();
    if len < MIN_PASSWORD_CHARS {
        return Err(VaultError::InvalidInput(format!(
            "a senha mestra precisa de pelo menos {MIN_PASSWORD_CHARS} caracteres"
        )));
    }
    if len > 256 {
        return Err(VaultError::InvalidInput(
            "a senha mestra tem no máximo 256 caracteres".to_string(),
        ));
    }
    let lower = password.to_lowercase();
    // Repetição de um mesmo caractere ou sequência óbvia não é senha forte.
    let chars: Vec<char> = password.chars().collect();
    if chars.iter().all(|c| *c == chars[0])
        || password == "abcdefghijkl"
        || password == "123456789012"
    {
        return Err(VaultError::InvalidInput(
            "essa senha é comum demais — escolha outra".to_string(),
        ));
    }
    let base = lower.trim_end_matches(|c: char| c.is_ascii_digit() || c == '!' || c == '@');
    if COMMON_PASSWORDS.contains(&lower.as_str())
        || COMMON_PASSWORDS
            .iter()
            .any(|c| base == c.trim_end_matches(|ch: char| ch.is_ascii_digit()))
    {
        return Err(VaultError::InvalidInput(
            "essa senha é comum demais — escolha outra".to_string(),
        ));
    }
    Ok(())
}

/// Validação de uma nota antes de cifrar (A9).
pub fn validate_note(
    title: &str,
    body: &str,
    folder: &str,
    tags: &[String],
) -> Result<(), VaultError> {
    if title.trim().is_empty() {
        return Err(VaultError::InvalidInput(
            "o título não pode ficar vazio".to_string(),
        ));
    }
    if title.chars().count() > MAX_TITLE_CHARS {
        return Err(VaultError::InvalidInput(format!(
            "o título tem no máximo {MAX_TITLE_CHARS} caracteres"
        )));
    }
    if body.len() > MAX_BODY_BYTES {
        return Err(VaultError::InvalidInput(format!(
            "a nota tem no máximo {} KiB",
            MAX_BODY_BYTES / 1024
        )));
    }
    if folder.chars().count() > MAX_FOLDER_CHARS {
        return Err(VaultError::InvalidInput(format!(
            "a pasta tem no máximo {MAX_FOLDER_CHARS} caracteres"
        )));
    }
    if tags.len() > MAX_TAGS {
        return Err(VaultError::InvalidInput(format!(
            "no máximo {MAX_TAGS} tags por nota"
        )));
    }
    for tag in tags {
        let t = tag.trim();
        if t.is_empty() || t.chars().count() > MAX_TAG_CHARS {
            return Err(VaultError::InvalidInput(
                "cada tag tem de 1 a 40 caracteres".to_string(),
            ));
        }
        if t.chars().any(|c| c.is_control()) {
            return Err(VaultError::InvalidInput(
                "a tag não pode conter caracteres de controle".to_string(),
            ));
        }
    }
    if title.chars().any(|c| c.is_control() && c != '\t') || body.chars().any(|c| c == '\0') {
        return Err(VaultError::InvalidInput(
            "o texto não pode conter caracteres de controle".to_string(),
        ));
    }
    Ok(())
}

pub(super) fn validate_vault_file_size(path: &Path) -> Result<(), VaultError> {
    let meta = fs::metadata(path).map_err(|_| VaultError::NotFound)?;
    if meta.len() > MAX_VAULT_FILE_BYTES {
        return Err(VaultError::Limit(
            "o arquivo do cofre excede 64 MiB".to_string(),
        ));
    }
    Ok(())
}

pub(super) fn parse_vault_file(bytes: &[u8]) -> Result<VaultFile, VaultError> {
    if bytes.len() as u64 > MAX_VAULT_FILE_BYTES {
        return Err(VaultError::Limit(
            "o arquivo do cofre excede 64 MiB".to_string(),
        ));
    }
    let file: VaultFile = serde_json::from_slice(bytes)
        .map_err(|e| VaultError::InvalidFile(format!("JSON inválido: {e}")))?;
    if file.magic != BACKUP_MAGIC {
        return Err(VaultError::InvalidFile(
            "assinatura do arquivo inválida".to_string(),
        ));
    }
    if file.version != VAULT_VERSION {
        return Err(VaultError::InvalidFile(format!(
            "versão {} não suportada (esperada {})",
            file.version, VAULT_VERSION
        )));
    }
    if file.notes.len() > MAX_NOTES {
        return Err(VaultError::Limit(format!(
            "o cofre tem mais de {MAX_NOTES} notas"
        )));
    }
    // Salt tem que decodificar para 16 bytes.
    let salt = B64
        .decode(&file.salt_b64)
        .map_err(|_| VaultError::InvalidFile("salt inválido".to_string()))?;
    if salt.len() != SALT_LEN {
        return Err(VaultError::InvalidFile(
            "salt com tamanho errado".to_string(),
        ));
    }
    Ok(file)
}

/// Escrita atômica: grava em arquivo temporário no mesmo diretório e
/// renomeia por cima (A22 — nunca deixar o cofre pela metade).
pub(super) fn write_atomic(path: &Path, bytes: &[u8]) -> Result<(), VaultError> {
    let parent = path
        .parent()
        .ok_or_else(|| VaultError::Io("caminho do cofre sem diretório".to_string()))?;
    fs::create_dir_all(parent)?;
    // Temp com nome aleatório, create_new (não segue symlink pré-plantado)
    // e 0600 no Unix: o cofre nunca nasce legível por outros usuários.
    let suffix = random_bytes::<8>().map_err(|_| VaultError::Crypto)?;
    let tmp_name = format!(
        ".{}.tmp-{}-{}",
        path.file_name().unwrap_or_default().to_string_lossy(),
        std::process::id(),
        suffix
            .iter()
            .map(|b| format!("{b:02x}"))
            .collect::<String>()
    );
    let tmp_path = parent.join(tmp_name);
    {
        let mut opts = fs::OpenOptions::new();
        opts.write(true).create_new(true);
        #[cfg(unix)]
        {
            use std::os::unix::fs::OpenOptionsExt;
            opts.mode(0o600);
        }
        let mut f = opts.open(&tmp_path)?;
        use std::io::Write;
        f.write_all(bytes)?;
        f.sync_all()?;
    }
    fs::rename(&tmp_path, path).map_err(|e| {
        let _ = fs::remove_file(&tmp_path);
        VaultError::Io(e.to_string())
    })?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(path, fs::Permissions::from_mode(0o600));
        if let Ok(dir) = fs::File::open(parent) {
            let _ = dir.sync_all();
        }
    }
    Ok(())
}
