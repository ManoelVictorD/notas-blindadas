# Arquitetura — Notas Blindadas

## Visão geral

App desktop (Tauri v2) de notas cifradas, 100% local. Um único usuário, um
único cofre por máquina, sem conta, sem servidor, sem nuvem, sem telemetria.

```
┌─────────────────────────────────────────────────────────┐
│  Front-end React (webview Tauri)                        │
│  LockScreen · lista · editor · busca · pastas/tags      │
│  → chama comandos Tauri (IPC) — nunca vê senha ou chave │
└──────────────────────┬──────────────────────────────────┘
                       │ invoke (16 comandos validados)
┌──────────────────────┴──────────────────────────────────┐
│  Núcleo Rust — src-tauri/src/main.rs (comandos)         │
│  src-tauri/src/vault.rs  — cofre, notas, backup, travas │
│  src-tauri/src/crypto.rs — Argon2id + AES-256-GCM       │
└──────────────────────┬──────────────────────────────────┘
                       │ escrita atômica (temp + rename)
┌──────────────────────┴──────────────────────────────────┐
│  Disco local — vault.nbvault (JSON cifrado)             │
│  settings.json (só o timeout de travamento)             │
└─────────────────────────────────────────────────────────┘
```

## Decisões (ADRs)

### 1. Tauri v2 + Rust + React

Desktop multiplataforma (Windows/macOS/Linux) com binário pequeno e
webview do sistema — em vez de Electron (pesado) ou app nativo por SO
(três bases de código). O núcleo de segurança é Rust; a UI é React.

### 2. Argon2id (64 MiB, t=3, p=1) para derivar a chave

Vencedor do Password Hashing Competition; custo de memória alto encarece
força bruta offline. Parâmetros na faixa alta recomendada para desktop.
A senha mestra nunca é armazenada — nem como hash.

### 3. AES-256-GCM por nota, com o `id` como AAD

Cada nota tem seu nonce aleatório de 96 bits. O `id` como dado autenticado
associado impede trocar envelopes entre notas. A tag GCM detecta qualquer
adulteração. Título, corpo, pasta e tags vivem dentro do envelope — em
disco não há um byte legível do conteúdo.

### 4. Verificador cifrado em vez de hash da senha

O cofre guarda um texto fixo cifrado com a chave derivada. Destravar =
derivar a chave e abrir o verificador. Isso prova a senha sem armazenar
nada que a revele — e sem um hash que possa ser atacado diretamente.

### 5. Tudo descriptografado vive só em memória

Ao destravar, todas as notas vão para a memória (HashMap). Busca, lista e
filtros rodam em memória — o disco nunca é lido em claro. Ao travar, a
chave é zerada (`Zeroizing`) e as notas descartadas.

### 6. Falha fechada em destrave e importação

Qualquer envelope inválido, arquivo malformado ou senha errada falha o
destrave/importação inteiro — nunca abre "o que deu certo". A importação
só substitui o cofre atual depois de validar arquivo + senha.

### 7. Escrita atômica do cofre

Grava em arquivo temporário no mesmo diretório, sincroniza e renomeia por
cima. Queda de energia no meio da escrita não deixa o cofre pela metade.

### 8. Sem rede, sem exceção

O app não faz nenhuma requisição de rede. Isso elimina uma classe inteira
de riscos (SSRF, vazamento por telemetry, update malicioso) e é o
argumento central do produto: "nada sai da máquina".

### 9. Modo demo no navegador (WebCrypto + PBKDF2)

Só para testar a UI com `vite dev`. Implementa a mesma interface
(`src/lib/api.ts`) com AES-256-GCM + PBKDF2-SHA-256 (600 mil iterações) e
persiste no localStorage. É claramente sinalizado na UI e documentado no
README. Nunca usar para notas reais.

## Formato do cofre (`vault.nbvault`, JSON)

```json
{
  "magic": "notas-blindadas-backup",
  "version": 1,
  "salt_b64": "<16 bytes, base64>",
  "verifier_b64": "<texto fixo cifrado com a chave, base64>",
  "notes": [
    { "id": "<uuid>", "nonce_b64": "<96 bits>", "ciphertext_b64": "<nota JSON cifrada + tag GCM>" }
  ]
}
```

A nota cifrada é o JSON `{id, title, body, folder, tags, created_at,
updated_at}`. O backup de exportação (`.nbvault`) é exatamente este arquivo.

## Limites (validados no Rust e no front)

| Campo | Limite |
|---|---|
| Senha mestra | 12–256 caracteres; fora da lista local de comuns |
| Título | 1–200 caracteres |
| Corpo | até 1 MiB |
| Pasta | até 80 caracteres |
| Tags | até 20 por nota, 1–40 caracteres cada |
| Notas | até 5.000 por cofre |
| Arquivo do cofre / backup | até 64 MiB |
| Travamento automático | 0 (desligado) a 480 minutos |

## Comandos IPC (Tauri)

`vault_status`, `create_vault`, `unlock_vault`, `lock_vault`,
`list_notes`, `search_notes`, `get_note`, `save_note`, `delete_note`,
`list_folders`, `list_tags`, `change_password`, `export_backup`,
`import_backup`, `suggest_backup_path`, `get_settings`, `set_auto_lock`.

Cada comando valida os argumentos e devolve erro genérico em pt-BR.
Capabilities: só `core:default` — o front não acessa arquivos nem rede.

## Testes

- **Rust** (`cargo test`): criptografia (round-trip, nonce aleatório, AAD,
  adulteração, chave errada, verificador), cofre (criar/destravar,
  CRUD + persistência, busca sem acento, validação, export/import,
  troca de senha, travamento, arquivo corrompido).
- **Front** (`npm test`, Vitest + Testing Library): validação de senha e
  nota, normalização de busca, parse de tags, datas e a tela de
  travamento.

## Próximos passos / Roadmap

- [ ] Assinatura de código dos instaladores (certificado) — ver THREAT-MODEL.
- [ ] Anexos cifrados por nota (imagens/documentos, com limite de tamanho).
- [ ] Senha mestra com segundo fator local (ex.: chave de hardware) — estudo.
- [ ] Importação de notas de Bloco de Notas/Keep/Notion (CSV/Markdown) para
      dentro do cofre.
- [ ] Verificação ortográfica de backup (integridade do `.nbvault` sem abrir).
