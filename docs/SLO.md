# SLO e recuperação — Notas Blindadas

- **Objetivo:** demonstração/serviço disponível e íntegro; orçamento
  de erro mensal de 1% das verificações de uptime (quando há uptime).
- **Detecção:** workflow de uptime/console do CI; falha abre alerta e
  só fecha com recuperação verificada, nunca por silêncio.
- **Recuperação:** rollback pela release anterior (docs/ROLLBACK.md);
  dado local do usuário não é tocado pela recuperação.
- **Revisão:** SLO e orçamento revistos a cada rotação de especialistas.

## Capacidade do cofre local (29/12/2026)

Sem serviço hospedado: 0 processos de servidor, 0 conexões e o cofre
no disco da pessoa. Os tetos que protegem memória e abertura são nota
de até 1 MiB, título de até 200 caracteres e até 20 tags por nota.
Demanda variável, margem de pico, perda de instância e orçamento de
interrupção de pods não têm superfície, porque não há instância nem
Kubernetes. Revisar se o cofre ganhar sincronização ou acesso por
rede.
