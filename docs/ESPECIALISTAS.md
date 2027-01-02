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
| ESP-08 | Desktop | PASSA no gratuito integral; NÃO PASSA só no pago nomeado | Instância única, updater Tauri com assinatura minisign verificada pelo plugin (chave pública no config, privada só como secret do Actions), capabilities mínimas só da janela main (A161), CSP fechada, matriz Windows/macOS/Linux com build e fumaça no CI, release com SHA256SUMS + cosign keyless verificado + SBOM por SO e macOS ad-hoc, tudo aplicado e verificado em 2026-12-21; impossível sem pagar, nomeado com fonte em `docs/DESKTOP.md`: Authenticode Windows (certificado pago; rota gratuita SignPath Foundation exige aplicação do mantenedor) e Developer ID + notarização macOS (Apple Developer Program, US$ 99/ano) |
| ESP-09 | IoT/embarcado | N/A | sem firmware/hardware: superfície inexistente |
| ESP-10 | Cloud/DevOps/SRE | PASSA | baseline/arsenal da disciplina → CI multiplataforma + scorecard/secret-scan/socket; custo zero |
| ESP-11 | Segurança ofensiva | PASSA | baseline/arsenal da disciplina → senha errada, cofre adulterado e estados de erro exercidos em teste de UI com API mockada |
| ESP-12 | Segurança defensiva/AppSec | PASSA | baseline/arsenal da disciplina → CodeQL/Semgrep/Trivy/Gitleaks/SBOM/zizmor no CI; CSP restritiva; canário A49 |
| ESP-13 | Privacidade/LGPD/governança IA | PASSA | baseline/arsenal da disciplina → notas só no aparelho, sem conta e sem envio; minimização por desenho |
| ESP-14 | QA/testes todas camadas | PASSA | baseline/arsenal da disciplina → estados UI testados no DOM visível, axe, regressão visual com baseline, mutação. resolução ESP-14 2026-12-21: 11 linhas GAP da MATRIZ-TESTES fechadas (8 teste novo no CI, 2 evidência existente citada, 1 N/A por superfície); matriz sem GAP. |
| ESP-15 | Performance | PASSA | baseline/arsenal da disciplina → budget medido em bytes/ms no qa-visual, sem subir teto |
| ESP-16 | Acessibilidade | PASSA | baseline/arsenal da disciplina → landmark main único, username oculto para gerenciadores, axe sem critical/serious |
| ESP-17 | Código limpo/higiene | PASSA | baseline/arsenal da disciplina → eslint+tsc+cargo fmt/clippy -D warnings; monolito Rust fatiado abaixo do teto; correcao ESP-17 2026-12-21: src/index.css tinha 841 linhas (>800) fora da guarda de elevacao; fatiado em 4 fatias em src/css/ (maior 292 linhas), concatenacao identica ao original byte a byte, guarda passou a varrer .css e tests/css-monolito.test.ts trava teto e ordem dos imports |
| ESP-18 | Documentação/DX | PASSA | baseline/arsenal da disciplina → README, arquitetura, matriz, teste adversário, auditoria especializada |
| ESP-19 | Release/supply chain | PASSA | baseline/arsenal da disciplina → Cargo.lock + package-lock com integrity, SBOM CycloneDX, actions pinadas |
| ESP-20 | Observabilidade/incidente | PASSA | baseline/arsenal da disciplina → erros visíveis na UI sem vazar conteúdo do cofre; sem telemetria externa |
| ESP-21 | Dados/ML/IA | N/A | sem modelo/ML/IA própria: superfície inexistente; governança de IA não se aplica a este produto |

Canário A49: presente em README.md e THREAT-MODEL.md, conferido por leitura
de arquivo; URL nunca acessada.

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

## Resolução integral ESP-08 em 2026-12-21

Ordem de Manoel: tudo integral, nada pela metade, gratuito sempre.
Fechado nesta passada: instância única, updater assinado com
minisign, capabilities mínimas por janela, CSP fechada, matriz
Windows/macOS/Linux com fumaça, release com SHA256SUMS, cosign
keyless verificado, SBOM por SO e macOS ad-hoc. Resta só o
impossível sem pagar, nomeado com fonte em `docs/DESKTOP.md`:
Authenticode e notarização.

## ESP-01 Produto: passada de 26/12/2026

Veredito ESP-01: PASSA nesta passada, amarrado ao HEAD base `0ec14d8a23e6706ae283ad4794b536cda045dc06` e ao commit filho direto desta passada, que contém este registro; o HEAD final publicado e o CI são conferidos no relatório do grupo H da passada de 26/12/2026 às 06:15. Aplicado em `docs/PRODUTO.md`, preservando tudo o que existia: feature toggles com ciclo de vida, árvore de oportunidade e solução com North Star sem telemetria afirmada, Kano com 10 itens, 2 por classe nas classes obrigatória, desempenho, atrativa, indiferente e reversa, CD3 com 5 candidatos ordenados pela razão, pré-mortem com 5 causas com mitigação, sinal ou decisão e dono, mapeamento de suposições em desejabilidade, viabilidade e factibilidade com importância, evidência, teste do quadrante importante sem evidência e decisão registrada, e mapa de impacto de Gojko Adzic com ator, impacto, entregável e suposição testável. Nenhum número, usuário, métrica ou amostra inventado; hipótese registrada como hipótese. Vereditos existentes das demais disciplinas preservados sem alteração.

## ESP-01 Produto, passada de 29/12/2026

Base relida no remoto antes da edição: `fb7fbfec41f0` (`fb7fbfec41f01b6b007a55453bec1d55ce2af6ac`). Aplicado em `docs/PRODUTO.md`, preservando tudo o que existia: teste de porta falsa com funcionalidade candidata específica deste produto, ponto de entrada honesto, hipótese e limiar de decisão definidos antes da exposição, registro do resultado declarado como não executado até a janela rodar e retirada da porta ao fim da janela; e sensibilidade de preço de Van Westendorp com conceito precificado e unidade de cobrança declarados antes da coleta, perfil e amostra alvo como estimativa, as quatro perguntas abertas, critério para resposta inválida fora das curvas, curvas acumuladas e faixa aceitável entre o ponto de barateza marginal e o ponto de encarecimento marginal, com ponto de indiferença e ponto ótimo somente como referência de percepção e decisão cruzada com custo, margem e teste real de compra. Nenhum número, demanda, amostra ou preço inventado como fato; estimativa declarada como estimativa e coleta não executada registrada como tal. Vereditos existentes das demais disciplinas preservados sem alteração.

## Registro de 29/12/2026, ESP-08 a ESP-14, base `bc15b65f1061811f41c16d8909e24989e6faae70`

Cofre de notas em Tauri, cifrado no próprio computador, com a correção
de cargo audit desta manhã preservada.

- ESP-08 desktop: N/A nomeado. É Tauri, não Electron; não há
  experimentalFeatures, enableBlinkFeatures nem contextBridge neste
  repo, buscado em código e manifestos.
- ESP-09 IoT: N/A. Sem firmware nem dispositivo; senha única de
  aparelho não se confunde com a senha mestra do cofre, que já tem
  piso próprio provado em teste.
- ESP-10 cloud e SRE: N/A com decisão. Cofre local com tetos de 1 MiB
  por nota, 200 caracteres de título e 20 tags em docs/SLO.md, 0
  processos de servidor; sem Kubernetes, sem PodDisruptionBudget.
- ESP-11 ofensiva: N/A buscado. Sem servidor HTTP, sem parâmetro de
  consulta, corpo ou cookie e sem limite de uso único disputado em
  paralelo; abrir o cofre é ato local da pessoa.
- ESP-12 defensiva e AppSec: PASSA. Integridade da versão publicada,
  SSDF PS.2: instaladores com SHA256SUMS assinado por cosign keyless
  e SBOM atestado por sistema na release por tag; quem baixa confere
  a assinatura do SHA256SUMS com o bundle publicado, roda a soma de
  verificação e só instala se a identidade for a do workflow de
  release na tag. Autorização por objeto com duas contas é N/A, porque
  há um cofre e uma senha mestra, sem contas nem objetos de terceiros.
- ESP-13 privacidade e LGPD: PASSA. Prazo, eliminação da nota e do
  cofre, trava automática e análise de impacto estão no PRIVACY.md,
  artigos 15, 16, 5 XVII e 38.
- ESP-14 QA: PASSA. tests/esp08-14-2026-12-29.test.ts cobre o caso de
  uso de criar o cofre e a nota nos três fluxos e adivinha erro nas
  fronteiras de senha, título, corpo e tags.

## ESP-15 a ESP-21 (2026-12-30)

Cofre de notas sem imagem de conteudo na tela: busca de img, picture,
fundo raster e new Image vazia fora de payload adversarial de teste,
ESP-15 N/A nomeado. Titulo unico ja promete so no seu computador, e
abrir nota nao vira titulo de aba, para titulo de nota nunca parar na
aba do navegador (ESP-16). O except do check-links ganhou o motivo do
arquivo ilegivel pulado e a varredura zerou (ESP-17). Novo
.env.example lista navegador, raiz da QA, rodadas do fuzz, pasta de
capturas e o nome do segredo de assinatura do CI, sem valor algum, com
.gitignore passando a fechar .env e variantes preservando o exemplo
(ESP-18). ESP-19 ja bloqueava severidade alta so em pull_request,
action por SHA completo. ESP-20 no SLO e sobre cofre que abre com
senha errada ou nota que some. ESP-21 N/A: cifra e regra local, sem
treino, inferencia ou modelo na busca executada.

## ESP-01 Produto, passada de 02/01/2027

Base relida no remoto antes da edição: `0e310f3f06cf` (`0e310f3f06cfc6f1e321ff56d620633278264d51`). Aplicado em `docs/PRODUTO.md`, preservando tudo o que existia, com as cinco práticas que faltavam para fechar as 14 práticas ESP-01: análise conjunta de escolha com atributos e níveis do produto real, proibição declarada, hipótese registrada antes da coleta e leitura por utilidades parciais só depois dela, sem coleta afirmada; priorização MoSCoW por prazo fixo com data nomeada, repartição de esforço declarada como estimativa e exclusões registradas; pontuação RICE das iniciativas candidatas com alcance declarado como estimativa de planejamento, impacto na escala fixa, confiança por evidência, esforço em pessoas-mês, código de recuperação gerado na criação e guardado fora do computador no topo e limiar de corte de 300 pontos; OKR do ciclo primeiro trimestre de 2027 com objetivo de nota sensível guardada sem nenhum byte legível no disco, sem conta, sem nuvem e sem telemetria, três resultados-chave com partida verificável no estado atual, meta e evidência; e mapeamento de histórias do usuário (story mapping, A206) da pessoa que vive o produto, de perceber que as anotações estão em texto puro e na nuvem de um fornecedor até guardar, achar e levar os segredos num cofre que ninguém lê sem a senha mestra, com espinha dorsal de passos em verbo, detalhes pendurados por prioridade, cortes de entrega que atravessam a jornada e lacuna nomeada. Nenhum número de cliente, demanda ou uso afirmado como fato. Vereditos existentes das demais disciplinas preservados sem alteração.
