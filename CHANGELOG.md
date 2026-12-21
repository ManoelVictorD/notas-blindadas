# Changelog

## [Não publicado]

### Corrigido
- ESP-17 (2026-12-21): `src/index.css` de 841 linhas fatiado por responsabilidade em `src/css/` (4 fatias, maior com 292 linhas), cascata identica byte a byte; guarda anti-monolito passou a varrer `.css` e teste novo trava teto de 800 linhas e ordem dos imports.

### Adicionado
- Elevações ESP-01–21 aplicadas (especialistas 2026-12-18): documentação de produto/arquitetura/privacidade/SLO/rollback, release fechada com SBOM e atestação, acessibilidade de teclado, lint/format reais e dependências vigiadas.

## Fechamento da quíntupla — 2026-12-17

- `vault.rs` fatiado (validação e testes em submódulos, sem mudar
  comportamento) e glifo do cofre em SVG inline (não depende de fonte).
- `docs/ESPECIALISTAS.md` ESP-01–21 (A110/F93); CI macOS reexecutado
  até verde real, sem remover a matriz.

## 1.0.0 — 2026-12-16

- Cofre local com Argon2id + AES-256-GCM no Rust (Tauri), notas, pastas,
  tags, busca, travamento automático e backup cifrado.
