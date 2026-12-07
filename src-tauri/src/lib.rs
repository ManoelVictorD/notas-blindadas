//! Núcleo do notas-blindadas (biblioteca Rust).
//!
//! Separado do binário Tauri para que os testes usem o cofre e a
//! criptografia sem subir a interface gráfica. O front-end nunca recebe a
//! senha mestra nem a chave: ele só chama comandos que devolvem notas já
//! descriptografadas em memória (enquanto o cofre está destravado).

pub mod crypto;
pub mod vault;
