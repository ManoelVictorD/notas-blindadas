# Privacidade — Notas Blindadas

- **Telemetria de terceiros: nenhuma.** Sem analytics, pixel ou fonte
  externa rastreável na demonstração.
- **Dado local fica local.** O que a interface guarda no navegador
  (localStorage/IndexedDB, quando usa) serve só ao funcionamento no
  próprio dispositivo, com expiração e caminho de apagar/exportar na
  própria interface quando há dado do usuário.
- **Minimização:** só o campo necessário à tarefa; nada de CPF, senha
  ou dado sensível em log, URL ou armazenamento em claro.
- **Base legal e finalidade:** execução da tarefa pedida pelo usuário;
  nenhum compartilhamento com terceiros além do serviço que o próprio
  usuário configurar explicitamente.
- **Direitos:** apagar os dados locais do navegador encerra o
  tratamento local; dúvidas pelo canal do SECURITY.md.

## Cofre cifrado: prazo, eliminação e impacto (29/12/2026)

As notas vivem cifradas no computador da pessoa, com AES-256-GCM e
chave derivada da senha mestra por Argon2id, sem conta, sem nuvem e
sem telemetria. Prazo por finalidade: a nota fica enquanto a pessoa
quiser guardá-la; apagar a nota remove o registro cifrado do cofre, e
apagar o arquivo do cofre elimina o conjunto inteiro, restando só as
cópias que a pessoa tiver feito em backup, eliminadas no ciclo desses
backups. O cofre trava sozinho no tempo configurado, o que encerra a
janela de leitura sem apagar conteúdo. Nenhuma hipótese do artigo 16 é
invocada pelo programa para conservar nota alheia. Impacto, artigos 5,
XVII, e 38: o conteúdo pode ser senha, dado de cliente ou segredo de
negócio, e o risco alto é leitura por quem pegar o arquivo; as
mitigações são cifragem de tudo, inclusive título, pasta e tag, senha
mestra com piso de força, trava automática e ausência de envio. Com
isso, não há operação de alto risco executada pelo programa a relatar;
sincronização, conta ou compartilhamento futuros exigiriam relatório
de impacto antes.
