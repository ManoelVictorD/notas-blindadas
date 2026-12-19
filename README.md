# Notas Blindadas

> **Suas notas sensíveis, cifradas — só no seu computador.**
> Sem conta, sem nuvem, sem telemetria. Se a nota vazar, ninguém lê.

Você guarda senha, ideia de negócio, dado de cliente ou segredo pessoal em
nota — em texto puro no Bloco de Notas, no Keep ou no Notion. Quem lê o
arquivo (ou a nuvem do fornecedor), lê tudo. Uma nota vazada pode ser uma
senha, um cliente ou um segredo de negócio.

O **Notas Blindadas** é um cofre de notas para desktop (Windows, macOS e
Linux): cada nota é cifrada com **AES-256-GCM**, a chave nasce da sua senha
mestra com **Argon2id**, e nada — nem o título, nem a pasta, nem a tag —
fica legível no disco. O cofre trava sozinho quando você se afasta. O backup
é o próprio cofre, cifrado.

## Captura de tela

![Captura de tela da interface do projeto](tests/visual/baseline.png)

## A dor (validada — 6 perguntas)

1. **Quem paga:** profissional que anota senha, ideia e dado sensível —
   autônomo, advogado, contador, dev, gestor.
2. **Qual dor:** "minhas anotações estão em texto puro ou na nuvem de um
   fornecedor — quem lê, lê tudo."
3. **O que ele usa hoje:** Bloco de Notas, Google Keep, Notion.
4. **Quanto vale resolver:** uma senha ou um segredo de negócio vazado
   custa cliente, contrato e reputação — o preço é o incidente.
5. **Como ele descobre:** busca por "notas criptografadas offline" e
   indicação de quem já sofreu vazamento.
6. **Menor entregável que prova o valor:** criar o cofre, escrever uma
   nota, fechar o app, abrir o arquivo do cofre e ver que não há um byte
   legível — em 5 minutos.

## Como funciona

1. **Crie o cofre** com uma senha mestra (mínimo de 12 caracteres). A senha
   nunca é guardada — nem em claro, nem como hash.
2. **Escreva notas** com título, corpo, pasta e tags. Tudo é cifrado antes
   de tocar o disco (AES-256-GCM, nonce único por nota).
3. **Busque** por título, corpo, pasta ou tag — a busca roda em memória,
   sem acento e sem diferenciar maiúscula de minúscula.
4. **Tranque quando quiser** — ou deixe o travamento automático por
   inatividade fazer isso (1 a 480 min). Ao travar, a chave sai da memória.
5. **Exporte o backup** (`.nbvault`): o cofre inteiro, cifrado. Importe em
   outra máquina com a mesma senha mestra.

## Segurança — o coração do projeto

| Camada | Como |
|---|---|
| Cifra por nota | AES-256-GCM (AEAD), nonce aleatório de 96 bits por nota, `id` como AAD |
| Chave mestra | Argon2id — 64 MiB, 3 iterações, paralelismo 1; salt aleatório por cofre |
| Senha mestra | Nunca armazenada; verificação por texto fixo cifrado; mínimo de 12 caracteres; senhas comuns recusadas; atraso progressivo após 5 falhas |
| Memória | Chave em `Zeroizing`, zerada no travamento; notas descartadas da memória |
| Integridade | Tag GCM + AAD rejeitam qualquer adulteração; destrave falha fechado |
| Persistência | Escrita atômica (temporário + rename + sync) — nunca deixa o cofre pela metade |
| Entrada | Limites validados no Rust e no front (título, corpo, tags, notas, arquivo); caminho de backup validado |
| Rede | **Zero.** O app não faz nenhuma requisição — não há o que interceptar |
| Logs/erros | Nada de senha, chave ou conteúdo em log; erros genéricos, sem stack trace |

**O que o app protege e o que NÃO protege** — leia `THREAT-MODEL.md` antes
de confiar o seu segredo mais importante a qualquer software. Resumo
honesto: protege contra roubo do arquivo, backup vazado e leitura do disco
sem a senha. **Não** protege contra keylogger, malware no computador ou
acesso físico com a senha — nada local protege. E **não há recuperação de
senha**: se esquecer a senha mestra, as notas estão perdidas por desenho.
- **Canary token (A49):** tripwire de detecção — https://canarytokens.com/traffic/tags/images/l77k0q5h4kj0e60b1jvzgp4rc/submit.aspx — se alguém acessar essa URL, um alerta vai para o e-mail de monitoramento do mantenedor.
## Como rodar

### Pré-requisitos

- Node.js 24.24.0+ e npm
- Rust estável (`rustup`)
- Linux: `libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev patchelf`
  (o CI instala sozinho)

### Desenvolvimento

```bash
npm ci
npm run tauri -- dev
```

### Testar a UI no navegador (modo demonstração)

```bash
npm run dev
```

Abre em `http://localhost:1420`. O modo demo usa WebCrypto (AES-256-GCM +
PBKDF2) e guarda o cofre no localStorage — **só para testar a interface**,
nunca para notas reais. A tela avisa isso.

### Build do app + instaladores

```bash
npm run tauri -- build
# instaladores em src-tauri/target/release/bundle/ (.deb/.rpm/.AppImage no Linux, .msi no Windows, .dmg no macOS)
```

> **Nota honesta sobre o AppImage:** o bundle AppImage usa o `linuxdeploy`,
> que precisa do FUSE para montar AppImages. Em VMs/contêineres sem o
> módulo FUSE, o passo do AppImage falha — o binário, o `.deb` e o `.rpm`
> são gerados normalmente. Nesse caso, rode só os outros bundles com
> `npm run tauri -- build --bundles deb,rpm`. O CI do GitHub Actions (com
> FUSE) gera os três bundles sem esse problema.

## Como testar

```bash
# Rust (criptografia + cofre): 20 testes
cargo test --manifest-path src-tauri/Cargo.toml

# Front-end (Vitest + Testing Library): 17 testes
npm test

# Lint + tipos + formatação
npm run lint
npm run typecheck
cargo fmt --manifest-path src-tauri/Cargo.toml --all -- --check
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings

# Auditoria de dependências
cargo audit --manifest-path src-tauri/Cargo.toml
npm audit --audit-level=high
```

**Verificação visual do app real (2026-12-07):** além dos testes, o binário
release foi executado num display virtual (Xvfb) e usado de verdade —
criação do cofre, criação de uma nota e salvamento. O cofre
`vault.nbvault` foi escrito com a nota cifrada (nenhum texto em claro no
arquivo) e a lista/editor renderizaram corretamente. Build release:
binário + `.deb` + `.rpm` gerados (o AppImage exige FUSE — ver nota acima).

## Stack

- **Tauri v2** + núcleo **Rust** (Argon2id, AES-256-GCM, Zeroizing)
- **React 19** + TypeScript + Vite 6
- **Vitest** + Testing Library (front) · testes nativos Rust (núcleo)
- **GitHub Actions**: lint + typecheck + testes + build nos 3 SOs,
  Gitleaks, `cargo audit` + `npm audit`, Trivy, Semgrep (SARIF),
  dependency review, OSSF Scorecard — Actions fixadas por SHA.

## Estrutura

```
src/                  # React: App, LockScreen, api (Tauri + demo), utils
src-tauri/
  src/crypto.rs       # Argon2id + AES-256-GCM (nenhuma cripto própria)
  src/vault.rs        # cofre, notas, busca, backup, travamento
  src/main.rs         # 16 comandos Tauri (IPC validado)
  tauri.conf.json     # CSP restritiva, janelas, bundle
  capabilities/       # só core:default — front sem arquivo e sem rede
docs/architecture.md  # decisões (ADRs), formato do cofre, roadmap
THREAT-MODEL.md       # o que protege, o que NÃO protege, teste adversário
SECURITY.md           # como reportar vulnerabilidade
```

## Licença

MIT — ver `LICENSE`.


Matriz de camadas de testes (baseline A65): [docs/MATRIZ-TESTES.md](docs/MATRIZ-TESTES.md).

## Como usar

```bash
npm ci --ignore-scripts
npm run dev
```

Testes: rode a suíte do repositório antes de qualquer mudança (comando no `package.json`/CI). Contribuição: veja `CONTRIBUTING.md`.
