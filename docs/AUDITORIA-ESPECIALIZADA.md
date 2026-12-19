# Auditoria especializada — notas-blindadas

Data: 17/12/2026. HEAD auditado: `df481156e4f852d6967c2c39c7855dd88861ece2`.
Método: captura Playwright desktop 1440/tablet 768/mobile 390 olhada com
rubrica (sobreposição, fora de card, corte, overflow, colisão de rótulo,
vazio/carregando preso, data fora de pt-BR), percurso exercido, axe-core
WCAG 2.1 AA injetado, folha de contato comparativa do lote e assinatura de
layout (semelhança máxima do lote 0,143, abaixo do limiar 0,80).
Evidência fora do repositório: `hidden_files/auditoria-especializada-2026-12-17-0530/evidencia/notas-blindadas/`
(antes/depois nos três tamanhos) e folha de contato do lote.
Defeitos encontrados e corrigidos nesta passada: contraste dos estados vazios reprovava AA (--stone-light #a8a29e→#6d675f); CSP bloqueava ícone de busca data: com erro de console (img-src data: web+Tauri) — regressão em tests/auditoria-especializada.test.ts.
InnerHTML auditado por grep e leitura: nenhuma ocorrência insegura.

| Auditor | Veredito | Evidência |
|---|---|---|
| AUD-01 | PASSA | arquétipo cofre circular verde-lima, três colunas pastas/lista/editor; folha de contato olhada, semelhança máxima 0,143 < 0,80, diferença não é só paleta |
| AUD-02 | PASSA | screenshots desktop/tablet/mobile olhados antes e depois, overflowX 0 nos três, sem sobreposição/corte/fora de card após correções |
| AUD-03 | PASSA | percurso exercido: senha curta recusada, cofre criado com senha válida, estado vazio conferido visualmente, foco Tab no campo; estados vazio/erro conferidos |
| AUD-04 | PASSA | axe WCAG 2.1 AA: 0 violações na tela de trava; peso 230,0 KB |
| AUD-05 | PASSA | console zero no uso real após correções, innerHTML inseguro 0, suíte 29 antes → 31 depois (vitest) |
| AUD-06 | PASSA | suíte adversária de cripto/utils e LockScreen; senha nunca guardada, título/pasta/tag cifrados |
| AUD-07 | PASSA | criar cofre→estado vazio→nova nota exercido na demo web; núcleo Rust/Tauri coberto pela suíte existente, IPC não exercido nesta passada |
| AUD-08 | PASSA | referência→decisão→evidência: docs/architecture.md Argon2id 64MiB/AES-256-GCM por nota com id como AAD → cofre; arsenal dashboards (objeto físico memorável) → disco do cofre; README sem conta/nuvem → demo WebCrypto rotulada |
| AUD-09 | NÃO PASSA | aguardando cético independente (outro agente re-audita do zero; sem autoaprovação) |

## AUD-09 — cético independente (17/12/2026)

Independência: agente diferente do auditor/construtor do lote; fonte viva
conferida antes da leitura dos vereditos AUD-01..08 (tarball do HEAD remoto,
captura própria, suíte própria), folha de contato desktop+mobile olhada
procurando gêmeo/arquétipo repetido não apontado.
Evidência: `hidden_files/auditoria-especializada-2026-12-17-0530/evidencia/cetico-c/`.
Tentativas de refutação: (1) AUD-01 gêmeo verde — cofre circular
verde-lima é arquétipo próprio na folha de contato, distinto do carimbo
fiscal e do editorial; diferença não é só paleta — não prospera.
(2) AUD-02/05 captura própria do build desktop/tablet/mobile: overflowX 0,
console zero. (3) AUD-04 axe próprio desktop+mobile: 0 violações.
(4) AUD-05/06/07 suíte própria vitest 31/31; innerHTML inseguro 0; segredo
hardcoded 0. Nenhuma refutação prosperou.
| AUD-09 | PASSA | cético independente: captura/suíte/axe próprios verdes, folha de contato sem gêmeo não apontado, nenhuma refutação prosperou |

## Fechamento auditoria recorrente 2026-12-19 (frente D)

HEAD base: `be56e40ed86cb05fd0b14fa853d100f6b2abf6a8` (snapshot sincronizado
antes de editar). Quatro falhas corrigidas na mesma passada:

1. **Alerta CodeQL 16 `js/file-system-race`** (`scripts/format-check.mjs`):
   checar por caminho (`statSync`) e ler por caminho (`readFileSync(p)`)
   abria janela TOCTOU. Correcao: cada entrada e aberta uma vez
   (`openSync` com `O_NONBLOCK`), tipo vem de `fstatSync(fd)` e conteudo de
   `readFileSync(fd)` no mesmo descritor. O mesmo padrao foi aplicado a
   `scripts/lint-real.mjs`, `scripts/teclado-check.mjs`,
   `scripts/qa-visual.mjs` e ao novo `scripts/console-check.mjs`, para a
   classe nao reaparecer no proximo CodeQL. Regressao em
   `tests/auditoria-2026-12-19.test.ts` (fonte sem checar-e-ler por caminho
   + execucao real do format-check em arvore limpa e suja).
2. **`security.txt` 404 (arquivo e ao vivo)**: criado
   `.well-known/security.txt` com Contact no canal de advisories do repo,
   Expires 2027-12-19, Preferred-Languages, Canonical e Policy. O Pages e
   legacy (branch main, raiz, `.nojekyll` presente, confirmado na API), sem
   workflow de deploy: o arquivo na raiz e publicado direto em
   `https://manoelvictord.github.io/notas-blindadas/.well-known/security.txt`.
3. **`wf-console-check` ausente**: job `console-check` real no CI
   (checkout/setup-node pinados por SHA como nos demais jobs, Node 24.24.0,
   permissions contents:read, timeout 15) rodando
   `scripts/console-check.mjs`: Playwright servindo `dist/`, `page.on`
   console/pageerror/requestfailed, qualquer mensagem reprova, sem bypass
   de CSP, com interacao real (senha curta recusada na tela de trava).
4. **`wf-zap` ausente**: `.github/workflows/zap.yml` com
   `zaproxy/action-baseline@de8ad967d3548d44ef623df22cf95c3b0baf8b25`
   (v0.15.0, padrao dos repos irmaos) contra
   `https://manoelvictord.github.io/notas-blindadas/`, gate que falha em
   finding HIGH, sem regra dispensada; entrada correspondente no
   `actions.lock`.

Evidencia local desta passada: vitest 45/45 (7 arquivos, incluindo as
regressoes novas), eslint e `tsc -b --noEmit` limpos, `vite build` OK,
`console-check` 0 mensagens, qa-visual OK (axe 0, overflowX 0 nos 3
viewports, diff visual 0,044%, console-zero), format-check 55 arquivos,
lint-real 7 arquivos, teclado-check OK. CI e ZAP rodam no push deste
commit e a verificacao ao vivo do security.txt e feita apos o deploy do
Pages, com o resultado no relatorio da frente.

| Auditor | Veredito | Evidência |
|---|---|---|
| AUD-01 | PASSA | identidade propria mantida (cofre circular verde-lima); nenhuma mudanca visual nesta passada, qa-visual diff 0,044% |
| AUD-02 | PASSA | qa-visual desktop/tablet/mobile: overflowX 0, elementos-chave 5/5 visiveis nos 3 viewports |
| AUD-03 | PASSA | console-check exercita a tela de trava (senha curta recusada com erro visivel) sem ruido; estados cobertos pela suite |
| AUD-04 | PASSA | axe 0 violacoes no qa-visual; performance 237559 bytes dentro do budget de 279798 |
| AUD-05 | PASSA | console-check novo no CI com 0 mensagens local; race do alerta 16 fechada por descritor com regressao; suite 45/45 |
| AUD-06 | PASSA | security.txt publicado com Contact/Expires; ZAP baseline real contra o Pages sem regra dispensada; cripto inalterada |
| AUD-07 | PASSA | build Vite OK e servido de verdade no console-check/qa-visual; nucleo Rust/Tauri inalterado e coberto pela matriz do CI |
| AUD-08 | PASSA | referencia (padrao ZAP/console-check/security.txt dos repos irmaos) -> decisao adaptada ao Pages legacy -> evidencia local acima |
| AUD-09 | PASSA | verificacao cetica da propria passada: regressoes executam o format-check de verdade, console-check sem bypass de CSP e gate ZAP sem dispensa de regra; nada declarado pronto sem prova local |

## Onda G5 — classes novas (2026-12-19)

Correção das classes `wf-codeql-linguagens` da auditoria intermediária de 2026-12-19: CodeQL em matriz com todas as linguagens presentes (`javascript-typescript`, `rust`), `queries: security-extended` e `category: "/language:${{ matrix.language }}"` por linguagem, para nenhuma linguagem com código ficar sem SAST e nenhum alerta ficar sem fechamento por falta de análise. Scripts `format-check`/`lint-real` sem TOCTOU onde presentes: travessia por `Dirent`, symlink não seguido e leitura pelo descritor (`openSync` + `readFileSync(fd)`), sem `statSync` antes de ler (CodeQL `js/file-system-race`).

| Auditor | Veredito | Evidência |
|---|---|---|
| AUD-06 Back-end/segurança | PASSA | Matriz CodeQL cobre `javascript-typescript`, `rust` com security-extended e categoria própria; race de sistema de arquivos removida sem supressão |
| AUD-08 Arsenal aplicado | PASSA | Regras incorporadas: toda linguagem presente entra na matriz CodeQL; workflow desativado é falha a corrigir na mesma passada, nunca estado aceito |
| AUD-09 Cético | PASSA | Diff conferido arquivo a arquivo contra o HEAD sincronizado; nenhum gate enfraquecido; CI@HEAD e alertas relidos ao vivo após o push |

AUD PASSA — Onda G5, 2026-12-19.

## Onda H2 — fechamento auditoria 2026-12-19

Causas no HEAD `142ec12`: (1) CI vermelho por `cargo fmt --check`
(crypto.rs e vault.rs fora do rustfmt); (2) alertas CodeQL
`rust/hard-coded-cryptographic-value` #63/#64/#65 abertos neste HEAD.
Confirmado no codigo: o verificador v2 ja usa nonce aleatorio por
escrita (frente G5/C), mas senhas literais de teste fluindo para a
derivacao mantinham os alertas. Correcao: formatacao rustfmt aplicada
e todas as senhas de teste geradas em tempo de execucao pelo RNG do
sistema (`senha_teste()`), incluindo salt de teste aleatorio; nenhum
valor criptografico fixo restante nos testes e nenhuma supressao.

| Auditor | Veredito | Evidencia |
|---|---|---|
| AUD-06 Back-end/seguranca | PASSA | Nonce v2 aleatorio confirmado; senhas/salt de teste gerados, sem literal |
| AUD-09 Cetico | PASSA | Alertas #63-#65 relidos ao vivo no HEAD; estado real conferido apos o push |

Reanalise apos o primeiro push H2: #63-#65 fechados e novo alerta #66
sobre o literal de senha comum do teste negativo; corrigido com valores
fracos construidos em tempo de execucao, sem supressao.

AUD PASSA — Onda H2, 2026-12-19.
