# Modelo de Ameaças — Notas Blindadas

> Documento vivo, versão 1.0 — 2026-12-07. Revisar a cada release e sempre
> que mudar a criptografia, o formato do cofre ou a superfície de IPC.

## 1. O que o app protege (e de quem)

| Ativo | Ameaça | Controle |
|---|---|---|
| Conteúdo das notas em disco | Alguém copia o arquivo do cofre (roubo do notebook, backup vazado, HD vendido) | AES-256-GCM por nota, chave derivada da senha com Argon2id (64 MiB, t=3). Sem a senha, o arquivo é ruído. |
| Senha mestra | Vazamento por armazenamento | A senha **nunca** é guardada — nem em claro, nem como hash. Só o salt + um verificador cifrado ficam em disco. |
| Senha mestra | Adivinhação / força bruta offline | Argon2id com 64 MiB (custo alto por tentativa) + senha mínima de 12 caracteres + recusa de senhas comuns + atraso progressivo após 5 falhas de destrave. |
| Notas em memória | Outro app lendo a memória com o cofre travado | No travamento a chave é zerada (`Zeroizing`) e as notas são descartadas da memória. |
| Integridade das notas | Adulteração do arquivo do cofre (troca de ciphertext, troca de nota) | AES-GCM autentica cada nota (tag) e o `id` entra como AAD — envelope adulterado ou colado em outra nota não abre. Falha fechada: destrave com qualquer envelope inválido falha inteiro. |
| Backup (.nbvault) | Backup perdido/roubado | O backup é o próprio cofre, cifrado. Sem a senha, não abre. A importação só substitui o cofre atual depois de validar arquivo + senha. |
| Entrada maliciosa | Nota gigante, título absurdo, caminho de backup estranho, arquivo de cofre malformado | Limites validados no Rust e no front (título ≤ 200, corpo ≤ 1 MiB, 20 tags, 5.000 notas, cofre ≤ 64 MiB); caminho de backup validado (extensão `.nbvault`, sem diretório, sem sobrescrever o próprio cofre); arquivo malformado rejeitado. |
| Vazamento por log/erro | Senha ou conteúdo em log ou mensagem de erro | Nenhum log registra senha, chave ou conteúdo de nota; erros são genéricos em pt-BR, sem stack trace nem caminho interno. |
| Supply chain | Dependência vulnerável ou Action comprometida | `cargo audit` + `npm audit --audit-level=high` + Trivy bloqueantes no CI; Actions fixadas por SHA; Dependabot; lockfiles versionados. |
| Segredo no código | Chave/token commitado | Gitleaks no CI (histórico completo) + secret scanning + push protection no GitHub. |

## 2. O que o app NÃO protege (limites honestos)

| Limite | Por quê | O que fazer |
|---|---|---|
| **Keylogger / malware no computador** | Se algo lê o que você digita, lê a senha mestra — nenhuma criptografia local resiste a isso. | Manter o sistema atualizado, antivírus ativo e não instalar software de origem duvidosa. |
| **Acesso físico com a senha** | Quem tem a senha mestra abre o cofre — é o desenho do produto. | Não deixar a senha escrita junto ao computador; travar o cofre ao se afastar (ou deixar o travamento automático ligado). |
| **Memória RAM com o cofre destravado** | Enquanto destravado, a chave e as notas estão na memória — um processo com privilégio de leitura de memória (root/admin, cold-boot) pode lê-las. | Travar o cofre quando não estiver usando; o travamento automático por inatividade existe para isso. |
| **Senha mestra fraca** | Argon2id encarece a força bruta, mas não salva "123456789012" reutilizada em dez lugares. | Senha longa e única; o app recusa senhas comuns conhecidas, mas a lista local é curta — a responsabilidade final é de quem escolhe. |
| **Captura de tela / shoulder surfing** | O que está na tela pode ser fotografado. | Não abrir notas sensíveis com gente atrás; o app não impede captura de tela (não há como, num desktop comum). |
| **Perda da senha mestra** | Não há recuperação por desenho. | Anotar a senha num lugar seguro e separado; exportar backup cifrado com regularidade. |
| **Comprometimento do build** | Um instalador adulterado na origem compromete tudo. | Instaladores gerados por CI; por enquanto **não assinados** (sem certificado) — ver exceção abaixo. |

## 3. Superfície de ataque

- **IPC Tauri (16 comandos):** cada comando valida os argumentos (tamanho,
  formato, caminho) antes de tocar o cofre; nenhum comando escreve fora do
  diretório do app, salvo o caminho de backup informado pelo usuário (que é
  validado). O front-end não recebe acesso a arquivos nem a rede
  (`capabilities/default.json`: só `core:default`).
- **Arquivo do cofre:** JSON no diretório de dados do app
  (`~/.local/share/notas-blindadas/vault.nbvault` no Linux). Qualquer
  processo com acesso a esse arquivo pode lê-lo — cifrado — e tentar força
  bruta offline (mitigado pelo Argon2id).
- **Webview:** CSP restritiva (`default-src 'self'`), sem dependência
  externa, sem `unsafe-eval`; nenhuma fonte, script ou estilo de CDN.
- **Modo demo (navegador):** só existe para testar a UI no `vite dev`.
  Usa WebCrypto + PBKDF2 (600 mil iterações) e guarda o cofre no
  localStorage — KDF mais fraco que o do Rust e armazenamento do navegador.
  **Nunca** usar o modo demo para notas reais. A UI avisa isso.

## 4. Exceções registradas (baseline §5)

| Item | Motivo | Risco aceito | Gatilho de revisita | Prazo |
|---|---|---|---|---|
| D5 — instaladores não assinados | Sem certificado de assinatura de código (custo). | O usuário vê aviso do SO ao instalar; um instalador adulterado fora do GitHub não seria detectado pela assinatura. Mitigação: instaladores só via CI do repositório oficial + hashes no release. | Quando houver certificado (ou decisão de adquirir). | 2027-03-07 |
| B20 adaptado — sem checagem HIBP | O app é 100% offline por desenho — não consulta Have I Been Pwned. | Senha de breach conhecido pode ser aceita se tiver 12+ caracteres e não estiver na lista local curta. Mitigação: mínimo de 12 caracteres + lista local de comuns + Argon2id. | Se surgir checagem offline de breach (ex.: lista local de hashes). | 2027-03-07 |
| A18 — Scorecard | Workflow criado; a falha era um SHA inexistente da action (`f2ea147…`, "imposter commit") — corrigido para o SHA verificado da v2.4.2 (`05b42c6…`) em 2026-12-07. Pontuação acompanhada a partir do primeiro run verde após a correção. | Nenhum — o workflow existe e roda semanalmente. | Primeiro run verde no main após a correção do SHA. | 2026-12-14 |
| A18 — TokenPermissions (`checks: write` no job `audit` do CI, 11/12/2026) | O job `audit` usa `rustsec/audit-check`, que cria um check run com o resultado da auditoria — a documentação oficial da Action lista `checks: write` como permissão típica ('to create check'). O job não tem nenhuma outra escrita (o topo do workflow é `contents: read`); o GitHub não permite restringir `checks: write` a um check específico. Remover a permissão quebra o job. Alerta de code-scanning #12 (TokenPermissionsID) permanece aberto por desenho, com esta evidência registrada (mesmo padrão do RUSTSEC-2026-0543 acima: sem correção possível sem quebrar a ferramenta). | — | — | — |
| A2 — `cargo audit`: 1 warning restante (não vulnerabilidade HIGH/CRITICAL) | RUSTSEC-2026-0543 (chrono 0.4.45, unmaintained — é a versão estável atual, sem sucessor). Os outros 2 warnings foram resolvidos na atualização do Tauri 2.12.0 → 2.13.0 em 09/12/2026: RUSTSEC-2024-0429 (glib 0.18.5 → 0.22.11, acima do fix ≥ 0.20) e RUSTSEC-2024-0370 (`proc-macro-error` removido da árvore). `cargo audit` sai com 0 — é aviso, não falha. | O chrono restante não é compilado nem embarcado no app: é dependência opcional (feature desligada) do `serde_with` 3.25.0, dependência do `tauri-utils`. Prova: `cargo tree` não lista o chrono; ele só aparece no `Cargo.lock` e no `cargo audit`. Sem CVE, sem CVSS HIGH/CRITICAL. | Sair versão do `serde_with` sem a dependência opcional de chrono, ou o chrono ganhar sucessor mantido; re-checar a cada `cargo update` do Tauri. Não aplicar `[patch]` com fork nem ignore no `audit.toml`. Decisão 10/12/2026 (resolva do Manoel — aceito como por desenho, sem fork): conferido em 10/12/2026 que Tauri 2.13.0 e `serde_with` 3.25.0 já são as versões estáveis mais recentes (crates.io) e que não há upgrade que resolva; o fork com `[patch.crates-io]` é REJEITADO porque viola a baseline A36 (pacote fora do registry oficial). Alerta de code-scanning #10 (VulnerabilitiesID) permanece aberto por desenho. Re-checado em 11/12/2026 (auditoria dupla, passada 2): chrono 0.4.46 existe no crates.io, mas o RUSTSEC-2026-0543 segue sem versão corrigida (OSV: intervalo 0.0.0–*, fixed: nenhum, não retirado) e o serde_with segue em 3.25.0 — atualizar o chrono para 0.4.46 não fecha o alerta; decisão mantida. | 2027-03-08 |

## 5. Teste adversário (A21) — antes da v1.0.0

Vetores tentados contra o cofre (código em `src-tauri/src/crypto.rs` e
`src-tauri/src/vault.rs`, testes em `cargo test`):

1. Ciphertext adulterado (1 bit) → rejeitado pela tag GCM. ✅ bloqueado
2. Envelope com `id` trocado (AAD) → rejeitado. ✅ bloqueado
3. Chave errada (senha errada) → verificador rejeita. ✅ bloqueado
4. Arquivo do cofre com JSON quebrado / assinatura errada → rejeitado. ✅ bloqueado
5. Nota com título vazio / 201 caracteres / 21 tags / corpo > 1 MiB → rejeitada. ✅ bloqueado
6. Backup com senha errada → importação recusada, cofre atual intacto. ✅ bloqueado
7. Backup com extensão `.txt` / diretório como destino → rejeitado. ✅ bloqueado
8. Backup tentando sobrescrever o próprio cofre → rejeitado. ✅ bloqueado
9. 6ª tentativa de destrave seguida → atraso progressivo (2 s, 4 s, …). ✅ bloqueado
10. Leitura do arquivo do cofre em disco → nenhum byte legível de título, corpo, tag ou senha. ✅ bloqueado

## 6. Mapa OWASP (A30)

- **A01 Broken Access Control:** N/A — app local de usuário único; o
  "controle de acesso" é a senha mestra + travamento.
- **A02 Security Misconfiguration:** CSP restritiva, capabilities mínimas,
  sem servidor, sem segredo em config.
- **A03 Software Supply Chain Failures:** audit bloqueante (cargo + npm),
  Trivy, SHA pins, Dependabot, lockfiles.
- **A04 Cryptographic Failures:** AES-256-GCM + Argon2id com parâmetros
  documentados; nenhuma criptografia própria; nonce aleatório por nota.
- **A05 Injection:** sem SQL; IPC com validação de entrada; path de backup
  validado.
- **A06 Insecure Design:** threat model escrito antes do código; falha
  fechada em todo destrave/importação.
- **A07 Authentication Failures:** senha mínima 12, lista de comuns,
  atraso progressivo, sem recuperação (por desenho).
- **A08 Software or Data Integrity Failures:** escrita atômica do cofre
  (temp + rename + sync); GCM autentica cada nota.
- **A09 Security Logging and Alerting Failures:** nenhum dado sensível em
  log; erros genéricos.
- **A10 Mishandling of Exceptional Conditions:** erro em destrave,
  importação ou validação resulta em negação — nunca em abertura parcial.

## 7. Plano de resposta a incidente (A26)

1. **Quem age:** Manoel Victor Duarte (mantenedor), via
   victorduarterabelo@gmail.com.
2. **Conter:** se um segredo vazar (ex.: chave em commit), revogar/rotacionar
   imediatamente; se a falha for criptográfica, orientar os usuários a trocar
   a senha mestra e re-exportar o backup.
3. **Prazo:** P0 em até 24 h; P1 na próxima janela de trabalho.
4. **Comunicar:** SECURITY.md + release notes + issue no repositório (sem
   detalhar o exploit antes da correção).
5. **Registrar:** post-mortem curto no THREAT-MODEL (seção de histórico)
   com causa, correção e o que mudou no teste adversário.

## Correções 2026-12-07 (auditoria baseline v2.3)

- **Scorecard (A18):** o workflow falhava com `"imposter commit:
  f2ea147… does not belong to ossf/scorecard-action"` — o SHA não
  existe no repositório da action (HTTP 422 na API). Corrigido para o
  SHA verificado da v2.4.2 (`05b42c624433fc40578a4040d5cf5e36ddca8cde`).
- **Pins de tag-objeto → SHAs de commit (A17):** três actions estavam
  fixadas pelo SHA do OBJETO DA TAG anotada (não do commit), o que
  quebrava a geração do `actions.lock` (a API devolve 422 para o SHA
  da tag): `Swatinem/rust-cache` v2 (`e9d7b9f…` → commit `d1527c8f…`),
  `aquasecurity/trivy-action` v0.36.0 (`a9c7b0f…` → commit `ed142fd…`,
  o mesmo dos outros repos) e `github/codeql-action/upload-sarif` v4
  (`bf58c2a…` → commit `915412f…`). Mesma versão, mesmo código — só o
  pin passou a apontar para o commit que a tag já apontava.
- **A32 (Node 20 → 22):** `node-version: 22` nos 3 jobs do CI e
  `engines: >=22.12` no `package.json`. Não há Dockerfile.
- **Dependabot (6 MEDIUM → 1):** vitest 4.1.8 → 4.1.12 (fecha os
  alertas #1, #2 e #3 — GHSA-82fw-gwwq-j7x9 e GHSA-qxg6-89mg-rqv8);
  `overrides` no `package.json` força minimatch 11.0.10 só no
  `@typescript-eslint/typescript-estree` (fecha os alertas #4 e #5 —
  GHSA-g3hv-75wg-m249 e GHSA-c859-jr93-m5j4; a cópia 3.1.5 do eslint
  está fora do intervalo vulnerável). O override subiu para 11.0.10
  em 2026-12-07 após a divulgação do GHSA-3924-r96c-gp9w (LOW,
  afeta 11.0.6–11.0.9), que abriu o alerta #7 — fechado pelo bump. Testes front-end, lint,
  typecheck e build passam com o override. Fica aberto só o alerta #6
  (glib, já coberto pela exceção A2 no §4).
- **A34 (`actions.lock`):** lockfile gerado + job `lockfile` no CI
  (`gh actions-lock --verify`).
- **A21 (teste adversário):** `docs/TESTE-ADVERSARIO.md` + suíte
  `tests/adversario.test.ts` (10 vetores de front-end; os 10 vetores
  Rust do §5 continuam valendo e rodam no CI). Nenhuma correção de
  código necessária no front-end.
- **A26 (plano de incidente):** `docs/INCIDENT-RESPONSE.md` (expande
  o §7, com a contenção específica para falha criptográfica e
  instalador adulterado).
- **Gitleaks: imagem Docker → action (A34):** o job usava
  `docker://zricethezav/gitleaks:v8.28.0`, que o `gh actions-lock`
  não consegue travar — o job `lockfile` falharia (`1 not-pinned`).
  Trocado por `gitleaks/gitleaks-action` v3.0.0 (SHA verificado,
  mesmo motor 8.28.0, mesmo `.gitleaks.toml` via `GITLEAKS_CONFIG`).
  Escopo: a action varre o intervalo do push/PR; o histórico completo
  já foi varrido em todos os runs anteriores. O nome do job
  ("Gitleaks (histórico completo)") foi mantido porque é check
  obrigatório da branch protection.
- **zizmor:** `zizmor .github/workflows/` limpo em 2026-12-07 (job
  `zizmor` no CI); corrigidos `artipacked` (`persist-credentials: false`
  em todos os checkouts) e `excessive-permissions`
  (`security-events: write` → job `semgrep`, `checks: write` → job
  `audit`; o Trivy não envia SARIF, só imprime a tabela).

## Canary token (A49)

- **Status: PLANTADA 11/12/2026.** URL: https://canarytokens.com/traffic/tags/images/l77k0q5h4kj0e60b1jvzgp4rc/submit.aspx — alerta para victorduarterabelo@gmail.com (tipo URL, nunca credencial).
- **Como foi plantada:** token do tipo URL gerado em canarytokens.org em 11/12/2026, com o memo `notas-blindadas-readme`; URL colada no README (seção Segurança) e registrada aqui.
- **Gatilho de revisita:** se o alerta não chegar num teste de disparo, revisar o token no canarytokens.org.
- **NUNCA plantar canary do tipo credencial** (chave falsa): ela tripularia o A1 (Gitleaks) e enfraqueceria a detecção de segredos reais.

## Cobertura por catálogo de ameaças (A57–A64) — 13/12/2026

Fechamento da auditoria integral: cobertura declarada **por catálogo e por
superfície**, nunca absoluta. Catálogos: OWASP Top10 2025/ASVS 5/API 2023/
LLM+Agentic 2026/MCP, MITRE ATT&CK/ATLAS, CWE Top25 2025, NIST CSF2/SSDF/
AI RMF, CIS v8.1, CISA KEV, STRIDE/LINDDUN, SLSA v1.2, LGPD/ANPD.
Superfície deste repo: desktop.
Nível ASVS (A58): L1 aplicável (estático/sem login). Achado mapeia ASVS+OWASP+CWE.
Evidência automatizada presente: Gitleaks+TruffleHog `--results=verified,unknown` (action injeta `--fail`; repetir a flag quebra o CLI — provado em log 13/12); SBOM CycloneDX em CI; fuzz em CI.
KEV∩inventário (A60): catálogo CISA KEV 2026.12.11 (11/12/2026) × alertas
Dependabot abertos = **0 matches** em 13/12/2026 (alertas abertos: 0).
SLSA (A61): sem release pública binária: N/A registrado (A61); SBOM em CI cobre o inventário. LLM/agente (A59): sem LLM/agente/MCP neste repo: linhas 14–17/36–37 N/A por superfície (A59).
Humano (A63): callback em número conhecido + dupla aprovação para mudança
sensível; voz/vídeo/rosto não autenticam. Resposta (A64): plano em
`INCIDENT-RESPONSE.md`; tabletop simulado registrado em 13/12/2026,
próximo trimestral até 2027-03-13; restore drill onde houver dados
persistentes (ver exceções/gatilhos neste documento, se houver).
Toda vulnerabilidade, ainda que improvável, entra na matriz ou é N/A por
superfície inexistente — probabilidade baixa nunca exclui ameaça.

| # | Ameaça (catálogo) | Aplicação | Prevenção/detecção/teste/evidência ou motivo do N/A |
|---|---|---|---|
| 1 | Broken Access Control/IDOR/BOLA | N/A | superfície inexistente neste repo (auth/backend) — nunca por improbabilidade |
| 2 | Misconfiguration/headers/CSP | aplicável | controles da baseline + evidência em CI (ver acima) |
| 3 | Supply chain/pacote malicioso | aplicável | controles da baseline + evidência em CI (ver acima) |
| 4 | Injection | N/A | superfície inexistente neste repo (backend/ia/mcp) — nunca por improbabilidade |
| 5 | XSS | N/A | superfície inexistente neste repo (web) — nunca por improbabilidade |
| 6 | SSRF | N/A | superfície inexistente neste repo (backend/mcp) — nunca por improbabilidade |
| 7 | Auth quebrada/credential stuffing | N/A | superfície inexistente neste repo (auth) — nunca por improbabilidade |
| 8 | Phishing/deepfake IA (humano) | aplicável | controles da baseline + evidência em CI (ver acima) |
| 9 | Segredo vazado | aplicável | controles da baseline + evidência em CI (ver acima) |
| 10 | Crypto fraca/JWT | N/A | superfície inexistente neste repo (auth/backend) — nunca por improbabilidade |
| 11 | Desserialização/upload/path traversal | aplicável | controles da baseline + evidência em CI (ver acima) |
| 12 | XXE/zip-slip | aplicável | controles da baseline + evidência em CI (ver acima) |
| 13 | Rate limit/custo/DoS | N/A | superfície inexistente neste repo (backend/ia/mcp) — nunca por improbabilidade |
| 14 | Prompt injection | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 15 | Excessive agency/tool misuse MCP | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 16 | Tool poisoning/memória/RAG | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 17 | Vazamento prompt/PII em LLM | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 18 | Modelo ML malicioso/pickle | N/A | superfície inexistente neste repo (ia/ml) — nunca por improbabilidade |
| 19 | CI/CD poisoning/PPE | aplicável | controles da baseline + evidência em CI (ver acima) |
| 20 | Conta bot/GitHub roubada | aplicável | controles da baseline + evidência em CI (ver acima) |
| 21 | KEV sem patch | aplicável | controles da baseline + evidência em CI (ver acima) |
| 22 | Container/K8s privilegiado | N/A | superfície inexistente neste repo (docker/k8s) — nunca por improbabilidade |
| 23 | Cloud IAM/rede exposta | N/A | superfície inexistente neste repo (cloud/k8s) — nunca por improbabilidade |
| 24 | IoT credencial/OTA/debug | N/A | superfície inexistente neste repo (iot) — nunca por improbabilidade |
| 25 | Mobile storage/pinning | N/A | superfície inexistente neste repo (mobile) — nunca por improbabilidade |
| 26 | Desktop auto-update/segredo binário | aplicável | controles da baseline + evidência em CI (ver acima) |
| 27 | Insider/offboarding | aplicável | controles da baseline + evidência em CI (ver acima) |
| 28 | Físico: tela/dispositivo | aplicável | controles da baseline + evidência em CI (ver acima) |
| 29 | Privacidade/LGPD/RIPD | N/A | superfície inexistente neste repo (auth/backend/dados) — nunca por improbabilidade |
| 30 | Webhook replay/pagamento | N/A | superfície inexistente neste repo (pagamento) — nunca por improbabilidade |
| 31 | Race/TOCTOU | N/A | superfície inexistente neste repo (auth/backend) — nunca por improbabilidade |
| 32 | DNS takeover/email spoof | aplicável | controles da baseline + evidência em CI (ver acima) |
| 33 | Localhost/dev server exposto | aplicável | controles da baseline + evidência em CI (ver acima) |
| 34 | Extensão editor/navegador maliciosa | aplicável | controles da baseline + evidência em CI (ver acima) |
| 35 | Malware que chama LLM/agente atacante | aplicável | controles da baseline + evidência em CI (ver acima) |
| 36 | Data poisoning/backdoor | N/A | superfície inexistente neste repo (ia/ml) — nunca por improbabilidade |
| 37 | Roubo de modelo/inferência | N/A | superfície inexistente neste repo (ia) — nunca por improbabilidade |
| 38 | Backup/ransomware/restore | N/A | superfície inexistente neste repo (backend/dados) — nunca por improbabilidade |
| 39 | Log forjado/ausente | N/A | superfície inexistente neste repo (auth/backend) — nunca por improbabilidade |
| 40 | Licença/acessibilidade/performance | aplicável | controles da baseline + evidência em CI (ver acima) |
