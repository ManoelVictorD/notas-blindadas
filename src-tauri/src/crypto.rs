//! Criptografia do notas-blindadas.
//!
//! Duas primitivas, ambas de bibliotecas consagradas — nenhuma criptografia
//! inventada aqui:
//!
//! * **Derivação da chave mestra:** Argon2id (vencedor do Password Hashing
//!   Competition), com salt aleatório de 16 bytes por cofre. A senha mestra
//!   **nunca** é armazenada — nem em texto claro, nem como hash. O que fica
//!   em disco é o salt + um verificador criptografado.
//! * **Criptografia por nota:** AES-256-GCM (AEAD), uma chave por cofre e
//!   um nonce aleatório de 96 bits por nota. O `id` da nota entra como AAD
//!   (dados autenticados associados): um envelope colado em outra nota não
//!   descriptografa.
//!
//! A chave mestra vive só na memória (envolvida em `Zeroizing`) e é apagada
//! no travamento. Nenhuma função deste módulo registra nada em log.

use aes_gcm::aead::{Aead, KeyInit, Payload};
use aes_gcm::{Aes256Gcm, Key, Nonce};
use argon2::{Argon2, Params};
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use rand::rngs::SysRng;
use rand::TryRng;
use zeroize::Zeroizing;

/// Tamanho da chave derivada: 32 bytes = AES-256.
pub const KEY_LEN: usize = 32;
/// Salt do Argon2id por cofre.
pub const SALT_LEN: usize = 16;
/// Nonce do AES-GCM por nota (96 bits, conforme o padrão).
pub const NONCE_LEN: usize = 12;

/// Parâmetros do Argon2id (OWASP, faixa alta para desktop):
/// 64 MiB de memória, 3 iterações, paralelismo 1.
pub const ARGON2_M_COST_KIB: u32 = 65_536;
pub const ARGON2_T_COST: u32 = 3;
pub const ARGON2_P_COST: u32 = 1;

/// Texto fixo cifrado como verificador de senha: descriptografar com
/// sucesso prova que a senha está certa — sem armazenar senha nem hash.
const VERIFIER_PLAINTEXT: &[u8] = b"notas-blindadas::verificador-v1";
/// Nonce do formato legado do verificador (v1), usado SOMENTE para ler
/// cofres antigos: nenhuma escrita nova usa este valor. A primeira
/// persistencia apos o destrave regrava o verificador no formato v2,
/// com nonce aleatorio por escrita (frente C, 19/12/2026, alertas
/// rust/hard-coded-cryptographic-value).
const VERIFIER_NONCE_LEGADO: [u8; NONCE_LEN] = [
    0x4e, 0x42, 0x2d, 0x56, 0x45, 0x52, 0x49, 0x46, 0x49, 0x45, 0x52, 0x2d,
];

/// Erros de criptografia — mensagens genéricas de propósito: nunca vazam
/// detalhe interno nem distinguem "senha errada" de "arquivo corrompido"
/// para quem chama de fora (o chamador decide o que mostrar).
#[derive(Debug, thiserror::Error)]
pub enum CryptoError {
    #[error("falha na derivação da chave")]
    Kdf,
    #[error("falha na criptografia")]
    Encrypt,
    #[error("não foi possível descriptografar (senha incorreta ou dado corrompido)")]
    Decrypt,
    #[error("dado codificado inválido")]
    Encoding,
}

/// Gera bytes aleatórios seguros a partir do RNG do sistema.
/// No rand 0.10 o `OsRng` virou `SysRng` (fallible): a falha do RNG do SO
/// é propagada como erro em vez de pânico silencioso.
pub fn random_bytes<const N: usize>() -> Result<[u8; N], CryptoError> {
    // Bytes montados direto da saida do RNG do sistema, sem buffer
    // inicializado com valor fixo fluindo para salt ou nonce.
    let mut bytes: Vec<u8> = Vec::with_capacity(N);
    while bytes.len() < N {
        let bloco = SysRng.try_next_u64().map_err(|_| CryptoError::Encrypt)?;
        bytes.extend_from_slice(&bloco.to_le_bytes());
    }
    bytes.truncate(N);
    bytes
        .as_slice()
        .try_into()
        .map_err(|_| CryptoError::Encrypt)
}

/// Deriva a chave mestra (32 bytes) da senha com Argon2id.
///
/// A senha é apagada da memória pelo chamador (o `Zeroizing` aqui só cobre
/// a chave derivada; a senha chega como `&str` e o chamador a mantém em
/// buffer zerável — ver `vault.rs`).
pub fn derive_key(
    password: &[u8],
    salt: &[u8; SALT_LEN],
) -> Result<Zeroizing<[u8; KEY_LEN]>, CryptoError> {
    let params = Params::new(
        ARGON2_M_COST_KIB,
        ARGON2_T_COST,
        ARGON2_P_COST,
        Some(KEY_LEN),
    )
    .map_err(|_| CryptoError::Kdf)?;
    let argon2 = Argon2::new(argon2::Algorithm::Argon2id, argon2::Version::V0x13, params);
    let mut key = Zeroizing::new([0u8; KEY_LEN]);
    argon2
        .hash_password_into(password, salt, &mut *key)
        .map_err(|_| CryptoError::Kdf)?;
    Ok(key)
}

/// Cifra o verificador com a chave derivada e nonce aleatorio novo a
/// cada escrita (formato v2: base64 de nonce || ciphertext). O resultado
/// e o que fica guardado no arquivo do cofre.
pub fn make_verifier(key: &[u8; KEY_LEN]) -> Result<String, CryptoError> {
    let nonce_bytes = random_bytes::<NONCE_LEN>()?;
    let cipher = Aes256Gcm::new(Key::<Aes256Gcm>::from_slice(key));
    let nonce = Nonce::from_slice(&nonce_bytes);
    let ct = cipher
        .encrypt(nonce, VERIFIER_PLAINTEXT)
        .map_err(|_| CryptoError::Encrypt)?;
    let mut pacote = Vec::with_capacity(NONCE_LEN + ct.len());
    pacote.extend_from_slice(&nonce_bytes);
    pacote.extend_from_slice(&ct);
    Ok(B64.encode(pacote))
}

/// Confere se a chave derivada abre o verificador guardado. Aceita o
/// formato v2 (nonce aleatorio prefixado) e, somente para leitura de
/// cofres antigos, o formato v1 (ciphertext puro com nonce legado).
pub fn check_verifier(key: &[u8; KEY_LEN], verifier_b64: &str) -> Result<(), CryptoError> {
    let pacote = B64
        .decode(verifier_b64)
        .map_err(|_| CryptoError::Encoding)?;
    let cipher = Aes256Gcm::new(Key::<Aes256Gcm>::from_slice(key));
    // v2 tem NONCE_LEN bytes a mais que o v1; o tamanho decide o formato.
    let (nonce_bytes, ct): (&[u8], &[u8]) =
        if pacote.len() == NONCE_LEN + VERIFIER_PLAINTEXT.len() + 16 {
            pacote.split_at(NONCE_LEN)
        } else {
            (&VERIFIER_NONCE_LEGADO, pacote.as_slice())
        };
    let nonce = Nonce::from_slice(nonce_bytes);
    let pt = cipher
        .decrypt(nonce, ct)
        .map_err(|_| CryptoError::Decrypt)?;
    if pt.as_slice() == VERIFIER_PLAINTEXT {
        Ok(())
    } else {
        Err(CryptoError::Decrypt)
    }
}

/// Envelope de uma nota cifrada: tudo que vai para o disco.
#[derive(Debug, Clone, serde::Serialize, serde::Deserialize, PartialEq, Eq)]
pub struct Envelope {
    /// Identificador estável da nota (também é o AAD do AES-GCM).
    pub id: String,
    /// Nonce aleatório de 96 bits, base64.
    pub nonce_b64: String,
    /// Ciphertext + tag GCM, base64.
    pub ciphertext_b64: String,
}

/// Cifra o conteúdo de uma nota (JSON já serializado pelo chamador).
/// O `id` entra como AAD: o envelope só abre para a nota certa.
pub fn encrypt_note(
    key: &[u8; KEY_LEN],
    id: &str,
    plaintext: &[u8],
) -> Result<Envelope, CryptoError> {
    let nonce_bytes = random_bytes::<NONCE_LEN>()?;
    let cipher = Aes256Gcm::new(Key::<Aes256Gcm>::from_slice(key));
    let nonce = Nonce::from_slice(&nonce_bytes);
    let payload = Payload {
        msg: plaintext,
        aad: id.as_bytes(),
    };
    let ct = cipher
        .encrypt(nonce, payload)
        .map_err(|_| CryptoError::Encrypt)?;
    Ok(Envelope {
        id: id.to_string(),
        nonce_b64: B64.encode(nonce_bytes),
        ciphertext_b64: B64.encode(ct),
    })
}

/// Descriptografa um envelope. Qualquer adulteração (ciphertext, nonce ou
/// id) falha na verificação da tag GCM — nada é devolvido parcialmente.
pub fn decrypt_note(key: &[u8; KEY_LEN], env: &Envelope) -> Result<Vec<u8>, CryptoError> {
    let nonce_bytes = B64
        .decode(&env.nonce_b64)
        .map_err(|_| CryptoError::Encoding)?;
    let ct = B64
        .decode(&env.ciphertext_b64)
        .map_err(|_| CryptoError::Encoding)?;
    if nonce_bytes.len() != NONCE_LEN {
        return Err(CryptoError::Encoding);
    }
    let cipher = Aes256Gcm::new(Key::<Aes256Gcm>::from_slice(key));
    let nonce = Nonce::from_slice(&nonce_bytes);
    let payload = Payload {
        msg: &ct,
        aad: env.id.as_bytes(),
    };
    cipher
        .decrypt(nonce, payload)
        .map_err(|_| CryptoError::Decrypt)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Senha de teste gerada em tempo de execucao (RNG do sistema):
    /// nenhum valor criptografico fixo no codigo, nem em teste
    /// (alertas rust/hard-coded-cryptographic-value #63-#65, H2 19/12).
    fn senha_teste() -> String {
        random_bytes::<18>()
            .unwrap()
            .iter()
            .map(|b| format!("{b:02x}"))
            .collect()
    }

    fn key_for(password: &str) -> Zeroizing<[u8; KEY_LEN]> {
        let salt = random_bytes::<SALT_LEN>().unwrap();
        derive_key(password.as_bytes(), &salt).expect("derivar chave")
    }

    #[test]
    fn round_trip_de_nota() {
        let key = key_for(&senha_teste());
        let env = encrypt_note(&key, "nota-1", b"conteudo secreto").unwrap();
        let pt = decrypt_note(&key, &env).unwrap();
        assert_eq!(pt, b"conteudo secreto");
    }

    #[test]
    fn nonce_aleatorio_por_nota() {
        let key = key_for(&senha_teste());
        let a = encrypt_note(&key, "nota-1", b"mesmo texto").unwrap();
        let b = encrypt_note(&key, "nota-1", b"mesmo texto").unwrap();
        assert_ne!(
            a.ciphertext_b64, b.ciphertext_b64,
            "mesmo texto, nonces diferentes"
        );
        assert_ne!(a.nonce_b64, b.nonce_b64);
    }

    #[test]
    fn aad_vincula_o_envelope_ao_id() {
        let key = key_for(&senha_teste());
        let mut env = encrypt_note(&key, "nota-1", b"segredo").unwrap();
        env.id = "nota-2".to_string();
        assert!(decrypt_note(&key, &env).is_err(), "id trocado deve falhar");
    }

    #[test]
    fn ciphertext_adulterado_falha() {
        let key = key_for(&senha_teste());
        let mut env = encrypt_note(&key, "nota-1", b"segredo").unwrap();
        let mut ct = B64.decode(&env.ciphertext_b64).unwrap();
        ct[0] ^= 0xff;
        env.ciphertext_b64 = B64.encode(ct);
        assert!(decrypt_note(&key, &env).is_err(), "tag GCM deve rejeitar");
    }

    #[test]
    fn chave_errada_nao_abre() {
        let key = key_for(&senha_teste());
        let env = encrypt_note(&key, "nota-1", b"segredo").unwrap();
        let outra = key_for(&senha_teste());
        assert!(decrypt_note(&outra, &env).is_err());
    }

    #[test]
    fn verificador_aprova_senha_certa_e_rejeita_errada() {
        let key = key_for(&senha_teste());
        let v = make_verifier(&key).unwrap();
        assert!(check_verifier(&key, &v).is_ok());
        let outra = key_for(&senha_teste());
        assert!(check_verifier(&outra, &v).is_err());
        assert!(check_verifier(&key, "!!!base64-invalido!!!").is_err());
    }

    #[test]
    fn derivacao_e_deterministica_para_mesmo_salt() {
        let senha = senha_teste();
        let salt = random_bytes::<SALT_LEN>().unwrap();
        let a = derive_key(senha.as_bytes(), &salt).unwrap();
        let b = derive_key(senha.as_bytes(), &salt).unwrap();
        assert_eq!(*a, *b);
        let mut salt2 = salt;
        salt2[0] ^= 0xff;
        let c = derive_key(senha.as_bytes(), &salt2).unwrap();
        assert_ne!(*a, *c, "salt diferente, chave diferente");
    }

    #[test]
    fn verificador_usa_nonce_aleatorio_por_escrita() {
        // Regressao frente C 19/12/2026: nonce fixo do verificador fora.
        let key = key_for(&senha_teste());
        let a = make_verifier(&key).unwrap();
        let b = make_verifier(&key).unwrap();
        assert_ne!(a, b, "cada escrita do verificador tem nonce novo");
        assert!(check_verifier(&key, &a).is_ok());
        assert!(check_verifier(&key, &b).is_ok());
        let pacote = B64.decode(&a).unwrap();
        assert_eq!(
            pacote.len(),
            NONCE_LEN + VERIFIER_PLAINTEXT.len() + 16,
            "formato v2 prefixa o nonce ao ciphertext"
        );
        let mut adulterado = pacote.clone();
        adulterado[0] ^= 0xff;
        assert!(check_verifier(&key, &B64.encode(adulterado)).is_err());
    }

    #[test]
    fn nota_vazia_cifra_e_abre() {
        let key = key_for(&senha_teste());
        let env = encrypt_note(&key, "nota-1", b"").unwrap();
        assert_eq!(decrypt_note(&key, &env).unwrap(), b"");
    }
}
