# Teste adversário — notas-blindadas (baseline A21)

Vetores tentados contra o cofre (Rust, `src-tauri/src/crypto.rs` e
`vault.rs`) e contra as validações do cliente (`src/lib/utils.ts`).
Os vetores Rust rodam em `cargo test` no CI (não há toolchain Rust
neste ambiente de correção); os vetores de front-end rodam em
`tests/adversario.test.ts` (`npm test`).

## Resultado

**20 vetores, 20 passam.** Os 10 vetores Rust já estavam documentados
no THREAT-MODEL §5 (pré-v1.0.0) e continuam passando no CI. Os 10
vetores de front-end são novos (2026-12-07) e nenhum exigiu correção
de código — confirmam os limites que já existiam.

## Vetores Rust (cofre) — via `cargo test` no CI

| # | Vetor | Resultado |
|---|---|---|
| 1 | Ciphertext adulterado (1 bit) | **BLOQUEADO** — rejeitado pela tag GCM |
| 2 | Envelope com `id` trocado (AAD) | **BLOQUEADO** — rejeitado |
| 3 | Chave errada (senha errada) | **BLOQUEADO** — o verificador rejeita |
| 4 | Cofre com JSON quebrado / assinatura errada | **BLOQUEADO** — rejeitado |
| 5 | Nota com título vazio / 201 caracteres / 21 tags / corpo > 1 MiB | **BLOQUEADO** — rejeitada |
| 6 | Backup com senha errada | **BLOQUEADO** — importação recusada, cofre atual intacto |
| 7 | Backup com extensão `.txt` / diretório como destino | **BLOQUEADO** — rejeitado |
| 8 | Backup tentando sobrescrever o próprio cofre | **BLOQUEADO** — rejeitado |
| 9 | 6ª tentativa de destrave seguida | **BLOQUEADO** — atraso progressivo (2 s, 4 s, …) |
| 10 | Leitura do arquivo do cofre em disco | **BLOQUEADO** — nenhum byte legível de título, corpo, tag ou senha |

## Vetores de front-end (novos, 2026-12-07) — `tests/adversario.test.ts`

| # | Vetor | Resultado |
|---|---|---|
| 1 | Senha vazia, 11 caracteres | **REJEITADO** — mínimo de 12 |
| 2 | Senha com 257 e 10.000 caracteres | **REJEITADO** — máximo de 256, sem travar |
| 3 | Título com `<img src=x onerror=...>` / `<script>` | **TRATADO** — aceito como dado; a renderização é JSX (`{n.title}`), que escapa — não há `innerHTML` nem `dangerouslySetInnerHTML` no `src/` |
| 4 | Corpo no limite de 1 MiB em BYTES | **TRATADO** — 1.048.576 bytes passa; +1 byte não; emoji conta 4 bytes (262.144 emojis passam, 262.145 não) |
| 5 | Tag `__proto__`, 20 tags, tag de 41 caracteres, tag vazia | **TRATADO/REJEITADO** — `__proto__` é só uma string; 20 passam, 21 não; 40 passam, 41 não |
| 6 | `parseTags` com `__proto__`/`constructor`, dedup case-insensitive | **TRATADO** — viram tags normais; sem poluição de protótipo |
| 7 | `parseTags` com 100 tags | **TRATADO** — devolve as 100; o teto de 20 vive no `validateNoteClient`, que rejeita |
| 8 | `normalizeForSearch` com `__proto__`, texto gigante | **TRATADO** — devolve a string normalizada; sem teto próprio (a entrada já é limitada a 1 MiB pela validação da nota) |
| 9 | `formatDateTime` com data inválida | **TRATADO** — string vazia, nunca "Invalid Date" na tela |
| 10 | `relativeTime` com data futura ou inválida | **TRATADO** — "agora" / string vazia, nunca valor negativo |

## Notas

- O front-end é a primeira barreira; o Rust revalida tudo (senha,
  título, corpo, tags) antes de tocar no cofre — nenhuma validação do
  cliente é confiável sozinha.
- A senha mestra nunca vai para log nem para o estado persistente
  (só para a memória do processo, zerada no travamento).
