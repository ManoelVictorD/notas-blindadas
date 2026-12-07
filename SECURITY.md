# Política de Segurança — Notas Blindadas

## Como reportar uma vulnerabilidade

**Não abra uma issue pública** para vulnerabilidade de segurança.

Reporte por e-mail para **victorduarterabelo@gmail.com** com o assunto
`[notas-blindadas] vulnerabilidade`, descrevendo:

1. O que você encontrou e onde (arquivo/linha, versão);
2. Como reproduzir (passo a passo);
3. O impacto que você avalia.

**Prazo de resposta:** até 5 dias úteis para o primeiro retorno.
**Prazo de correção:** vulnerabilidade crítica (P0) em até 24 h após a
confirmação; alta (P1) na próxima janela de trabalho. O reporte é
reconhecido no CHANGELOG (se você quiser) e nunca gera retaliação.

## O que este projeto faz com os seus dados

- **Nada sai da sua máquina.** O app não tem conta, não tem servidor, não
  tem nuvem e não tem telemetria. Não há analytics, não há envio de erro
  para terceiros, não há atualização automática que telefone para casa.
- **Suas notas são cifradas em repouso** com AES-256-GCM, uma chave por
  cofre, derivada da sua senha mestra com Argon2id (64 MiB, 3 iterações).
  A senha mestra **nunca** é armazenada — nem em texto claro, nem como
  hash. O que fica em disco é o salt + um verificador cifrado.
- **A chave vive só na memória** enquanto o cofre está destravado e é
  apagada (zerada) no travamento — manual ou automático por inatividade.
- **O backup (.nbvault) é o próprio cofre, cifrado.** Ele só abre com a
  sua senha mestra. Guarde-o onde você confia; quem tiver o arquivo e a
  senha, lê as notas.
- **Sem senha mestra, não há recuperação.** Não existe "esqueci a senha",
  não existe chave de recuperação, não existe backdoor. Se você esquecer
  a senha, as notas estão perdidas — por desenho. Anote a senha num lugar
  seguro (fora do computador, se possível).

## O que este projeto NÃO protege

Ver `THREAT-MODEL.md` — a lista honesta: keylogger, acesso físico com a
senha, memória RAM com o cofre destravado, e outros. Leia antes de confiar
o segredo mais importante da sua vida a qualquer software, incluindo este.

## Dependências e auditoria

- O CI roda, a cada push: Gitleaks (histórico completo), `cargo audit` +
  `npm audit --audit-level=high` (bloqueantes), Trivy (filesystem),
  Semgrep (SAST, ERROR bloqueia, SARIF enviado ao code scanning) e
  dependency review em PRs.
- Dependabot alerts + security updates habilitados; secret scanning +
  push protection habilitados no repositório.
- Todas as Actions do CI são fixadas por SHA.
