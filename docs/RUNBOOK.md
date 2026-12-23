# Runbook de operacao: Notas Blindadas

Procedimento derivado do README, dos workflows em `.github/workflows/`
e de `docs/SLO.md` e `docs/ROLLBACK.md` deste repositorio. Nada aqui
foi inventado: sem endpoint, contato ou etapa que o repositorio nao
tenha.

## Escopo

Cofre de notas para desktop (Windows, macOS e Linux) com Tauri:
cada nota cifrada com AES-256-GCM, chave da senha mestra com
Argon2id, 100% offline, sem conta, sem nuvem e sem telemetria. O
backup e o proprio cofre cifrado. Ha tambem a demonstracao web
publicada no GitHub Pages.

## Subida local

Pre-requisitos e comandos do README: Node.js 24.24.0 ou maior,
Rust estavel e, no Linux, as bibliotecas de sistema ali listadas.

```bash
npm ci --ignore-scripts
npm run dev
```

`npm run dev` sobe a interface em desenvolvimento. O aplicativo
desktop usa `npm run tauri`. A suite roda com `npm test`.

## Publicacao

A demonstracao web publica pelo workflow `pages.yml`. O aplicativo
segue o workflow `release.yml`, com `ci.yml` verde no commit.
Nenhuma publicacao pode introduzir conta, nuvem ou telemetria: o
desenho offline e o produto.

## Saude e verificacao

- Uptime da demonstracao: `uptime.yml`. DAST: `zap.yml`.
- CI de push: `ci.yml`, `fuzz.yml`, `secret-scan.yml`,
  `scorecard.yml`, `socket.yml` e `pre-commit.yml`.
- Mutacao agendada: `mutacao.yml`.
- Cofre do usuario nunca e tocado por verificacao: teste sempre
  com cofre de teste, nunca com nota real.
- Objetivo de `docs/SLO.md`: demonstracao ou servico disponivel e
  integro, com orcamento de erro mensal de 1% das verificacoes de
  uptime quando ha uptime. Falha de deteccao so fecha com recuperacao
  verificada, nunca por silencio.
- Nunca acesse a URL do canario A49, em nenhuma hipotese: ela existe
  para detectar acesso indevido, nao para teste.

## Incidente

- Suspeita de vazamento ou de cifra quebrada: pare de distribuir
  a versao afetada, preserve o relato e siga
  `docs/INCIDENT-RESPONSE.md`; o cofre do usuario continua cifrado
  no disco dele.
- Reporte de seguranca: e-mail publicado em `SECURITY.md`, com
  primeiro retorno em ate 5 dias uteis e correcao critica em ate
  24 horas apos a confirmacao.
- Senha mestra esquecida nao tem recuperacao por desenho: nao
  prometa recuperacao que o produto nao entrega.
- Registre o observado, o commit em producao e o horario antes de
  corrigir. Correcao entra pelo fluxo normal, com CI verde, nunca por
  edicao direta no artefato publicado.
- Vulnerabilidade ou segredo exposto nunca vai para issue publica:
  siga o canal privado de `SECURITY.md`. Duvida de uso e bug sem
  detalhe exploravel seguem os templates citados em `SUPPORT.md`.

## Rollback

1. Identifique a ultima release ou tag boa em GitHub Releases.
2. Restaure o artefato dela sem tocar dado do usuario.
3. Verifique a demonstracao abrindo, o console limpo e a suite verde
   no commit restaurado.
4. Registre causa e correcao no CHANGELOG antes de nova release.
Aplicativo: reinstalar a release anterior por cima, sem apagar o
cofre cifrado do usuario.
Drill: exercitar este roteiro a cada release maior, como manda
`docs/ROLLBACK.md`.
