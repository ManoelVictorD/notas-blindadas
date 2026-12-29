# Produto — Notas Blindadas

Notas sensíveis criptografadas — só no seu computador, multiplataforma. Desktop (Tauri).

## Persona
Quem sente a dor que este projeto resolve, no contexto de uso real
descrito no README. Sem persona inventada além do uso documentado.

## Métrica de sucesso
A tarefa principal conclui sem erro e sem vazamento: suíte verde,
console limpo, demonstração abrindo e fluxo principal executável de
ponta a ponta por um usuário novo seguindo o "Como usar".

## Critérios de aceite
- Fluxo principal funciona como documentado, com estados de erro claros.
- Nenhum dado sai do dispositivo/serviço sem necessidade declarada
  (ver PRIVACY.md quando aplicável).
- Acessível por teclado, com foco visível e movimento reduzido.
- Regressão coberta por teste automatizado no CI.

## ESP-01 Produto: práticas vigentes (passada de 26/12/2026)

Registro de produto sem número inventado: hipótese aparece como hipótese, sem amostra, usuário ou métrica afirmada. Medição é local quando existir, sem telemetria de terceiros afirmada.

### Feature toggles com ciclo de vida

Fonte: Hodgson e Fowler, Feature Toggles. Todo toggle admitido tem tipo, dono, prazo ou condição de remoção e teste nos dois estados; experimento só liga com hipótese e métrica de guarda registradas antes.

| Toggle | Tipo | Dono | Remoção | Teste nos dois estados |
|---|---|---|---|---|
| travamento automático por inatividade configurável | ops | mantenedor | sem remoção, é proteção central revisada a cada faixa nova | trava no prazo escolhido e não trava com uso ativo |
| exportação e importação do cofre cifrado | liberação | mantenedor | remover se o formato de backup mudar com migração provada | backup importado com a mesma senha e recusado com outra |

### Árvore de oportunidade e solução (OST)

North Star (definição registrada, sem telemetria afirmada): notas sensíveis guardadas e reabertas só no computador do dono, cifradas por nota, sem conta, sem nuvem e sem telemetria. Definição registrada sem telemetria coletada hoje; medição local, sem inventar dado.

Oportunidades a partir da dor real:
- nota sensível em texto puro é lida por quem lê o arquivo
- nota na nuvem é lida pelo fornecedor e por quem invade a conta
- título, pasta e tag legíveis já entregam o assunto do segredo
- cofre aberto esquecido expõe tudo para quem passa

Soluções comparadas:

| Solução | Decisão | Motivo |
|---|---|---|
| cofre desktop com AES-256-GCM por nota e Argon2id da senha mestra | adotada | nem título nem tag ficam legíveis no disco |
| pasta com senha no sistema operacional | descartada | metadado e conteúdo seguem legíveis para quem tem acesso |
| sincronização em nuvem com conta | descartada | cria o fornecedor que o produto promete não ter |

Hipótese e teste de suposição com limiar antes de construir: ver o arquivo do cofre sem um byte legível convence quem guarda segredo a migrar da nota em texto puro. Teste: criar cofre, escrever nota, fechar e inspecionar o arquivo; limiar hipotético de nenhum trecho legível. Sem amostra coletada.

### Kano (hipótese, sem amostra)

Classificação hipotética com 2 itens por classe nas classes obrigatória, desempenho, atrativa, indiferente e reversa, sem questionário aplicado e sem coeficiente inventado. Regra de decisão: obrigatória incompleta reprova lançamento; indiferente e reversa só permanecem ou são recusadas com a justificativa registrada.

| Funcionalidade | Classe Kano | Justificativa |
|---|---|---|
| tudo cifrado, inclusive título, pasta e tag | obrigatória | metadado legível já vaza o segredo |
| senha mestra nunca guardada, nem como hash | obrigatória | guardar a senha anula o cofre |
| busca em memória sem acento e sem caixa | desempenho | quanto mais rápido achar a nota, maior o uso diário |
| travamento automático por inatividade | desempenho | protege o cofre esquecido aberto |
| backup que é o próprio cofre cifrado | atrativa | trocar de máquina sem expor texto puro |
| atraso progressivo após falhas de senha | atrativa | desacelera tentativa de adivinhar a senha |
| tema visual do cofre | indiferente | não protege segredo; justificativa registrada |
| contador decorativo de notas | indiferente | ajuda pouco; mantido só com custo baixo |
| recuperação de senha por e-mail | reversa | criaria caminho de entrada sem a senha; recusada |
| sincronização automática em nuvem | reversa | anula o só no seu computador; recusada |

### CD3: custo de atraso dividido pela duração

Custo de atraso por semana em ordem de grandeza declarada como estimativa de produto, unidade relativa de 1 a 10, sem dado financeiro medido. Duração até resultado utilizável em semanas. Fila ordenada da maior para a menor razão; dependência obrigatória e item de data fixa não são substituídos pela razão.

| Item candidato | Custo de atraso por semana (estimativa) | Duração até utilizável (semanas) | CD3 |
|---|---:|---:|---:|
| guia de migração de notas em texto puro para o cofre | 8 | 1 | 8,00 |
| lembrete local de backup cifrado antigo | 7 | 1 | 7,00 |
| importação guiada de arquivo de texto para nota cifrada | 6 | 2 | 3,00 |
| busca com destaque do trecho encontrado em memória | 5 | 2 | 2,50 |
| relatório local de saúde do cofre sem conteúdo | 4 | 2 | 2,00 |

### Pré-mortem

Premissa: daqui a um ano o produto fracassou de forma espetacular e pública. Causas plausíveis específicas, cada uma convertida em mitigação, sinal de alerta precoce ou decisão registrada, com dono:

- Causa: usuário esquece a senha mestra e perde o cofre. Resposta: mitigação: aviso claro de que não há recuperação e backup cifrado; dono: mantenedor.
- Causa: falha de escrita deixa o cofre pela metade. Resposta: mitigação: escrita atômica com temporário, rename e sync; dono: mantenedor.
- Causa: nota adulterada é aceita como íntegra. Resposta: sinal precoce: tag GCM com AAD rejeita adulteração em teste; decisão: destrave falha fechado; dono: mantenedor.
- Causa: chave fica na memória após travar. Resposta: mitigação: chave zerada no travamento e notas descartadas; dono: mantenedor.
- Causa: usuário confia segredo além do que o modelo de ameaça cobre. Resposta: mitigação: limites ditos no THREAT-MODEL e na entrada do app; dono: mantenedor.

### Mapeamento de suposições

Cada crença classificada em desejabilidade, viabilidade ou factibilidade e posicionada por importância e evidência observável. O quadrante importante e sem evidência é testado primeiro; opinião sem observação conta como ausência de evidência.

| Suposição | Tipo | Importância | Evidência | Teste do quadrante importante sem evidência | Decisão registrada |
|---|---|---|---|---|---|
| quem anota segredo prefere cofre local a nuvem de fornecedor | desejabilidade | alta | baixa | tarefa de guardar e reabrir uma nota sensível de exemplo | perseverar local; pivotar a mensagem se a nuvem for pedida |
| senha mestra de 12 caracteres é aceita sem abandono | desejabilidade | alta | baixa | criar cofre observando atrito na senha | perseverar; guiar melhor se houver abandono |
| Argon2id nos parâmetros atuais destrava sem espera sofrível | viabilidade | média | média | medir destrave local em máquina comum | perseverar; ajustar parâmetro com evidência |
| busca em memória basta para o volume de notas do dono | viabilidade | média | baixa | cofre sintético com muitas notas buscado localmente | perseverar; indexar em memória se travar |
| backup cifrado é entendido como cópia segura | desejabilidade | média | baixa | exportar e importar em outra pasta observando dúvidas | perseverar; reforçar guia se houver medo de vazar |
| manutenção cripto cabe sem depender de serviço externo | factibilidade | média | média | revisar dependência cripto e medir o esforço | perseverar se o ciclo for curto |

### Mapa de impacto

Objetivo mensurável no centro, atores que podem ajudar ou bloquear, impacto como mudança de comportamento observável, entregável ligado a impacto nomeado e suposição testável, sem entrega órfã. Fonte: Gojko Adzic, Impact Mapping. Replanejamento registrado quando o impacto for atingido ou a entrega não mover o comportamento.

Objetivo: notas sensíveis guardadas e reabertas só no computador do dono, cifradas por nota, sem conta, sem nuvem e sem telemetria.

| Ator | Impacto (comportamento observável) | Entregável | Suposição testável |
|---|---|---|---|
| profissional que anota segredo | migra a nota sensível do texto puro para o cofre | guia de migração | ver o arquivo ilegível convence |
| dono do cofre | trava o cofre ao se afastar, ou deixa o automático travar | travamento por inatividade | o prazo escolhido é respeitado |
| quem troca de máquina | leva o backup cifrado e importa com a mesma senha | exportação do cofre cifrado | importar não expõe texto puro |
| mantenedor | recusa atalho que enfraqueça a cifra | modelo de ameaça publicado | o limite dito evita confiança excessiva |

## Teste de porta falsa e sensibilidade de preço, 29/12/2026

### Teste de porta falsa

Candidata registrada para teste, sem demanda provada: anexo cifrado dentro da nota, para guardar a foto de um documento ou o arquivo de uma chave junto do texto, sem sair do cofre. Ponto de entrada escolhido: tela de edição da nota no aplicativo, onde a pessoa escreve título, corpo, pasta e tags, pois ali a pessoa sente a falta no fluxo atual; a porta sugere disponibilidade e não afirma existencia. Hipótese registrada antes da exposição: quem guarda segredo em nota também guarda o arquivo que prova ou destrava esse segredo, e hoje deixa o anexo fora do cofre. Limiar definido antes da exposição: construir somente se, numa janela de 21 dias, os pedidos de aviso forem pelo menos 30 e superarem metade dos cliques registrados, com as três contagens da janela, expostos, cliques e pedidos de aviso, anotadas nesta seção antes da decisão. O clique abre aviso honesto de que ainda não existe e oferece pedido de aviso opcional, sem cobrança por algo inexistente e sem coleta além do pedido. Resultado até 29/12/2026: não executado, e nenhum número de exposição, clique ou pedido aparece como fato. Encerrada a janela, retira-se a porta, construída ou não a funcionalidade, para não virar promessa permanente.

### Sensibilidade de preço de Van Westendorp

Conceito que seria precificado, declarado antes da coleta: sincronização cifrada entre os aparelhos da pessoa, com o servidor guardando somente o conteúdo cifrado e sem chave para ler. Cobrança pensada em reais por mês, por pessoa com cofre em mais de um aparelho. Perfil alvo de quem responde: pessoa que guarda senha, dado de cliente ou segredo pessoal em nota e usa mais de um computador. Amostra planejada, declarada como estimativa: estimativa de planejamento: 40 respostas válidas antes de ler qualquer faixa. Perguntas abertas da coleta: a que preço ele seria barato demais, a ponto de duvidar da qualidade; a que preço seria barato; a que preço seria caro; a que preço seria caro demais para considerar. Resposta fora da ordem crescente conta como inválida pelo critério aqui declarado, fica registrada com o motivo e não entra nas curvas. Com as válidas, as curvas acumuladas das quatro respostas delimitam a faixa aceitável entre o ponto de barateza marginal e o ponto de encarecimento marginal; ponto de indiferença e ponto ótimo são somente referência de percepção, nunca prova de demanda. A decisão cruza faixa, custo, margem e teste real de compra antes de publicar preço. Coleta não executada até 29/12/2026; quando rodar, inválidas, curvas, os quatro pontos e a decisão tomada são registrados nesta seção, sem preço ou demanda afirmados antes da prova.
