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
