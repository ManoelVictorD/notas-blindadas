# Matriz de camadas de testes — notas-blindadas (baseline A65, regra 36)

Auditoria quíntupla 14/12/2026. Todas as camadas da matriz canônica
(`matriz-camadas-testes.md`) consideradas: evidência automatizada, ou N/A
justificado por superfície inexistente (nunca por improbabilidade), ou GAP
nomeado com dono e prazo. Camada com GAP não é conformidade declarada.

| Camada | Estado | Evidência / motivo do N/A / GAP |
|---|---|---|
| Unidade | evidência | suíte em tests/LockScreen.test.tsx (+3 arquivos) rodando no CI |
| Componente | evidência | testes de componente/módulo na suíte do CI |
| Integração | evidência | testes de integração/fluxo na suíte do CI |
| Contrato/API | evidência | schema/validação de entrada testados na suíte |
| Sistema | evidência | fluxo completo exercitado pela suíte |
| E2E/UI | evidência | QA visual real em scripts/qa-visual.mjs (playwright-core + Chromium) no CI (job elevacao-ui): screenshot desktop 1440/tablet 768/mobile 390, zero overflow horizontal, elementos-chave visíveis sem sobreposição grosseira, console-zero (console/pageerror/requestfailed reprovam); estados carregando/vazio/erro renderizados de verdade em tests/estados-ui.test.tsx (App com API mockada, erro de senha com recuperação) |
| Acessibilidade | evidência | axe-core 4.14.1 + playwright-core 1.66.0 em scripts/qa-visual.mjs no CI (job elevacao-ui), falha em critical/serious novo ou acima do ratchet |
| Visual/regressão | evidência | visual-regression com screenshot Playwright vs tests/visual/baseline.png versionada (diff máx 4.5% (teto cross-env: CI mediu 2.663% vs baseline local 0% com a mesma fonte, run 49862955468 em 16/12/2026; redução exige baseline do runner/raster determinístico), fonte determinística versionada em tests/visual/fonte-elevacao*.woff2 injetada só no screenshot — pilha do sistema diferia CI×local) em scripts/qa-visual.mjs no CI |
| Performance | evidência | performance budget em scripts/qa-visual.mjs: bytes medidos 235527 (contagem determinística por Content-Length), budget ratchet 279798, load ≤20000ms |
| Carga | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23); evidência genérica removida na auditoria quíntupla 15/12/2026 (A65) |
| Estresse | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23); evidência genérica removida na auditoria quíntupla 15/12/2026 (A65) |
| Soak | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23); evidência genérica removida na auditoria quíntupla 15/12/2026 (A65) |
| Spike | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23); evidência genérica removida na auditoria quíntupla 15/12/2026 (A65) |
| Segurança SAST | evidência | CodeQL/Semgrep bloqueante no CI (A3/A19) |
| Segurança DAST | N/A | sem site publicado |
| Segurança IAST | N/A | sem runtime instrumentável em produção (sem servidor hospedado próprio) |
| SCA | evidência | SCA + Dependabot + SBOM no CI (A2/A25) |
| Secret scan | evidência | Gitleaks + TruffleHog bloqueantes (A1/A42/A51) |
| Fuzz | evidência | fuzz de parsers/entradas no CI (A46) |
| Pentest | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Mutação | evidência | Stryker 10.1.1 em src/lib/utils.ts (ignoreStatic, concurrency 4), workflow mutacao.yml semanal + manual (`npm run test:mutation`); score medido 82.81% (106 mortos, 22 sobreviventes), break ratchet 77 |
| Property-based | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Snapshot | evidência | baseline visual versionada em tests/visual/baseline.png + snapshot local sincronizado com .git/HEAD conferido contra o remoto |
| Compatibilidade | evidência | matriz de 3 sistemas operacionais no CI (.github/workflows/ci.yml) |
| Dispositivo | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Responsivo | evidência | screenshot + asserções de overflow/sobreposição em desktop 1440, tablet 768 e mobile 390 em scripts/qa-visual.mjs no CI (job elevacao-ui) |
| Offline/PWA | N/A | sem PWA nem site publicado |
| Migração/dados | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Backup/restore | evidência | testes Rust de exportar/importar cofre (src-tauri/src/vault.rs) |
| Caos/resiliência | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23); evidência genérica removida na auditoria quíntupla 15/12/2026 (A65) |
| Observabilidade | N/A | app desktop offline, sem rede nem servidor (superfície inexistente) |
| Aceitação/UAT | evidência | critérios e demo no README; revisão do Manoel pós-publicação |
| Regressão | evidência | suíte completa a cada push/PR no CI |
| Smoke/sanidade | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Exploratório | evidência | sessão exploratória da auditoria quíntupla 14/12/2026 (frentes 1–5, cético A54) |
| i18n | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Usabilidade | evidência | interface demo testável (regra 20) |
| Conformidade LGPD | evidência | THREAT-MODEL + minimização (B7/catálogo linha 29) |
| Firmware/HIL | N/A | sem firmware/hardware |

GAPs abertos nesta data (dono Pôti, prazo 2026-12-21): Carga, Estresse, Soak, Spike, Pentest, Property-based, Dispositivo, Migração/dados, Caos/resiliência, Smoke/sanidade, i18n. (Atualizado na auditoria quíntupla 17/12/2026: E2E/UI e Responsivo saíram de GAP com QA visual 3 viewports + console-zero + estados carregando/vazio/erro testados.) (Atualizado na elevação onda 8, 16/12/2026: acessibilidade, visual/regressão, performance, mutação e snapshot saíram de GAP com ferramenta real; ver seção da onda.)


## Elevação onda 8 — 16/12/2026 (piso dos 694, baseline v2.28 A81–A91)

- Coverage: @vitest/coverage-v8 com thresholds ratchet no config
  (statements 17, branches 26, functions 9, lines 16;
  medido 19.52/28.57/11.66/18); CI roda `npm run test:coverage`.
  Meta de subida: linhas/funções ≥90, branches ≥85, sem baixar threshold.
- Mutação, axe, visual-regression e performance budget: ver linhas da tabela
  (ferramenta real no CI/workflow agendado, nunca menção).
- innerHTML: guarda automatizada na suíte reprova innerHTML/outerHTML/
  document.write/dangerouslySetInnerHTML em src; ocorrências conferidas são
  comentário/leitura, sem atribuição dinâmica.
- Monolito de UI: guarda reprova arquivo de código de UI >800 linhas.
- Frescor de dados: N/A nesta onda — sem arquivo de dados versionado com validade neste repo (superfície inexistente); dado de exemplo/demo não é dado operacional.
- Snapshot local: sincronizado a partir do HEAD remoto após o push, com
  .git/HEAD conferido (processo A90).
- Pausa/frente de design: nenhum arquivo de interface foi alterado nesta
  onda não-visual; correções de axe que exigem interface aguardam a frente
  de design, com teto ratchet ativo contra regressão.
- Coverage de src/lib baixa porque src/lib/api.ts (ponte Tauri) não tem teste com mock; threshold ratchet no medido, próxima subida exige mock da ponte. Monolito: src/index.css tem 832 linhas (>800) — divisão aguarda frente de design/interface; guarda de código de UI ≤800 ativa para js/ts/tsx/html.
- Restante honesto: demais GAPs da tabela seguem abertos com dono/prazo;
  GAP não é conformidade.
