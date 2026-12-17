# Especialistas por disciplina — notas-blindadas (A110/F93)

Camada adicional aos 9 auditores AUD-01–09 e à auditoria mecânica/quíntupla:
nenhum substitui o outro, ambos crescem, nada diminui (Manoel, 17/12/2026 09:22).
Achado de especialista que vira critério geral entra também no auditor/detector
correspondente na mesma passada.

**Amarração:** vereditos conferidos sobre o HEAD base `307d0855fb7eb977f62aec6b3797c6841bece2de` mais as correções
do commit de fechamento da quíntupla de 17/12/2026 que introduz este arquivo.
**Evidência local desta passada:** 35 testes verdes, lint, typecheck, build e qa-visual 3 viewports (axe 0, diff 0,044%, console zero); CI macOS reexecutado ate verde
Referência (arsenal/skill da disciplina + baseline A1–A110) → decisão → evidência
em cada linha; departamento sem superfície é N/A justificado, nunca pulado.

| ID | Departamento | Veredito | Referência → decisão → evidência |
|---|---|---|---|
| ESP-01 | Produto/requisitos | PASSA | baseline/arsenal da disciplina → cofre local de notas cifrado; critérios: senha mestra, estados carregando/vazio/erro e nenhum dado fora do aparelho |
| ESP-02 | Arquitetura de software | PASSA | baseline/arsenal da disciplina → UI React/TS + núcleo Tauri/Rust (`vault.rs` fatiado em módulos) com cripto isolada em `crypto.rs` |
| ESP-03 | UX/UI/design system | PASSA | baseline/arsenal da disciplina → disco do cofre e card central próprios, QA visual 3 viewports com screenshot olhado |
| ESP-04 | Front-end | PASSA | baseline/arsenal da disciplina → React+TS estrito, console-zero real (console/pageerror/requestfailed) nos 3 viewports |
| ESP-05 | Back-end/API | N/A | sem servidor/API/banco: superfície inexistente; o aplicável (validação local, contratos internos) está em ESP-02/11/14 |
| ESP-06 | Dados/BI | PASSA | baseline/arsenal da disciplina → arquivo do cofre validado com teto de tamanho antes de parse; backup/restauração tratados |
| ESP-07 | Mobile | N/A | sem app mobile/loja: superfície inexistente; responsivo web conferido em ESP-03/16 |
| ESP-08 | Desktop | PASSA | baseline/arsenal da disciplina → Tauri: matriz ubuntu/windows/macos no CI (macOS mantido mesmo com fila de runner), instaladores por desenho do workflow |
| ESP-09 | IoT/embarcado | N/A | sem firmware/hardware: superfície inexistente |
| ESP-10 | Cloud/DevOps/SRE | PASSA | baseline/arsenal da disciplina → CI multiplataforma + scorecard/secret-scan/socket; custo zero |
| ESP-11 | Segurança ofensiva | PASSA | baseline/arsenal da disciplina → senha errada, cofre adulterado e estados de erro exercidos em teste de UI com API mockada |
| ESP-12 | Segurança defensiva/AppSec | PASSA | baseline/arsenal da disciplina → CodeQL/Semgrep/Trivy/Gitleaks/SBOM/zizmor no CI; CSP restritiva; canário A49 |
| ESP-13 | Privacidade/LGPD/governança IA | PASSA | baseline/arsenal da disciplina → notas só no aparelho, sem conta e sem envio; minimização por desenho |
| ESP-14 | QA/testes todas camadas | PASSA | baseline/arsenal da disciplina → estados UI testados no DOM visível, axe, regressão visual com baseline, mutação |
| ESP-15 | Performance | PASSA | baseline/arsenal da disciplina → budget medido em bytes/ms no qa-visual, sem subir teto |
| ESP-16 | Acessibilidade | PASSA | baseline/arsenal da disciplina → landmark main único, username oculto para gerenciadores, axe sem critical/serious |
| ESP-17 | Código limpo/higiene | PASSA | baseline/arsenal da disciplina → eslint+tsc+cargo fmt/clippy -D warnings; monolito Rust fatiado abaixo do teto |
| ESP-18 | Documentação/DX | PASSA | baseline/arsenal da disciplina → README, arquitetura, matriz, teste adversário, auditoria especializada |
| ESP-19 | Release/supply chain | PASSA | baseline/arsenal da disciplina → Cargo.lock + package-lock com integrity, SBOM CycloneDX, actions pinadas |
| ESP-20 | Observabilidade/incidente | PASSA | baseline/arsenal da disciplina → erros visíveis na UI sem vazar conteúdo do cofre; sem telemetria externa |
| ESP-21 | Dados/ML/IA | N/A | sem modelo/ML/IA própria: superfície inexistente; governança de IA não se aplica a este produto |

Canário A49: presente em README.md e THREAT-MODEL.md, conferido por leitura
de arquivo; URL nunca acessada.
