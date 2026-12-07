# Resposta a incidente — notas-blindadas (baseline A26)

Plano curto para quando uma vulnerabilidade ou incidente for encontrado
neste repositório. O projeto é um app desktop (Tauri) 100% offline —
sem servidor, sem conta, sem dado enviado a lugar nenhum. O plano é
proporcional a esse escopo — e mais sério que o de um site estático,
porque o app guarda notas sensíveis criptografadas no computador do
usuário.

## 1. Quem age

- **Mantenedor:** Manoel Victor Duarte (victorduarterabelo@gmail.com).
- Reportes chegam por GitHub Security Advisory ou pelo e-mail acima
  (ver `SECURITY.md` — resposta em até 7 dias, correção em até 30 dias).

## 2. Como conter

| Situação | Contenção imediata |
|---|---|
| Segredo commitado por engano | Revogar/girar o segredo no provedor; remover do histórico com `git filter-repo` + force-push via API (nunca só `git revert`); Gitleaks + push protection bloqueiam a reentrada |
| Falha criptográfica (GCM/Argon2id) | Orientar os usuários a trocar a senha mestra e re-exportar o backup; corrigir o código Rust com teste de regressão no teste adversário; publicar release com os instaladores corrigidos |
| Dependência vulnerável (HIGH/CRITICAL) | Travar a versão no lockfile ou subir para a corrigida (`cargo audit` e `npm audit` bloqueiam o CI); se não houver fix, registrar exceção no THREAT-MODEL e monitorar o advisory |
| Instalador adulterado fora do GitHub | Os instaladores só saem do CI do repositório oficial; avisar os usuários para baixar só de lá e conferir os hashes do release (os instaladores não são assinados — exceção D5 no THREAT-MODEL) |
| Cofre corrompido / backup que não abre | O app nunca abre parcialmente: destrave ou importação com erro resulta em negação, com o cofre atual intacto; orientar o usuário a restaurar o backup mais recente |
| Site/docs fora do ar | O app não depende do site; a documentação é secundária — republicar a partir do `main` verde |

## 3. Prazos

- **P0 (falha criptográfica, vazamento de segredo, RCE):** conter em até **24 h**.
- **P1 (HIGH/CRITICAL em dependência):** corrigir na próxima janela de trabalho.
- **P2 (demais):** próximo ciclo, com registro no THREAT-MODEL.

## 4. Como comunicar

- Usuários do app: release notes + `SECURITY.md` + issue no
  repositório (sem detalhar o exploit antes da correção).
- Quem reportou: resposta no canal do reporte (Advisory/e-mail), com
  crédito se desejar, após a correção (divulgação coordenada — ver
  `SECURITY.md`).
- Se houver dado de usuário envolvido (só no computador dele, nunca
  em servidor nosso), orientar o usuário sobre a troca de senha e a
  re-exportação do backup — não há base de dados nossa a notificar.

## 5. Como registrar

- Post-mortem curto no fim de `THREAT-MODEL.md`: o que aconteceu,
  o que foi feito, o que mudou para não repetir (e no teste
  adversário, `docs/TESTE-ADVERSARIO.md`). O CI tem que estar verde
  após a correção (A12) antes de qualquer declaração de resolvido.
