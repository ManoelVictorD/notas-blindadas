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

## Escolha, prazo, pontuação, metas e jornada, 02/01/2027

### Análise conjunta de escolha

Decisão que esta análise sustenta: montar o cofre de notas mantido sem adivinhar o que o profissional que guarda segredo valoriza entre cifra, sincronização, plataforma e recuperação de acesso. Em vez de perguntar atributo por atributo, a pessoa escolhe entre perfis completos combinados, e a troca aceita em cada escolha revela o peso de cada atributo.
Quem escolhe: autônomo, advogado, contador, desenvolvedor e gestor que anotam senha, ideia de negócio e dado de cliente hoje em texto puro ou na nuvem de um fornecedor. Só entra na amostra quem vive a situação descrita, com triagem registrada junto das respostas.
Atributos e níveis, tirados do produto real e das candidatas registradas neste documento:

- proteção do conteúdo: tudo cifrado, título, pasta e tag inclusive, com AES-256-GCM e Argon2id; ou só o corpo cifrado; ou pasta protegida por senha do sistema.
- onde o cofre vive: só no computador, com backup cifrado manual; ou sincronização cifrada entre aparelhos; ou nuvem do fornecedor com conta.
- plataformas atendidas: Windows, macOS e Linux com o mesmo cofre; ou só o sistema principal da pessoa; ou só navegador.
- recuperação de acesso: sem recuperação, senha esquecida perde o cofre; ou código de recuperação guardado pela pessoa; ou recuperação pelo fornecedor.
- preço do cofre mantido por ano: menor, intermediário ou maior dentro da faixa que a coleta de sensibilidade de preço indicar, sem valor fechado antes dela.

Proibição declarada antes de montar os perfis: nenhum perfil guarda nota em texto puro, armazena a senha mestra em claro ou como hash, ou oferece recuperação que enfraqueça a cifra, porque um byte legível no arquivo derruba o produto inteiro. Combinação proibida não entra em perfil nenhum, nem para testar limite.
Tarefa de escolha: em cada tarefa, dois ou três perfis completos lado a lado, mais a opção de não escolher nenhum. Estimativa de planejamento: 10 tarefas por pessoa, ordem dos perfis variando entre pessoas e perfil repetido de conferência no meio, sem aviso.
Hipótese declarada antes da coleta: nada legível no disco e nenhuma nuvem pesam mais que sincronização cômoda, e o travamento automático é tratado como obrigação, não diferencial. Hipótese é aposta registrada, não resultado.
Amostra alvo: estimativa de planejamento de 24 pessoas válidas do perfil acima, antes de ler qualquer utilidade. Não é contagem de gente já ouvida.
Leitura, só depois da coleta: utilidades parciais por nível e importância relativa de cada atributo, com a incerteza declarada ao lado. Simulação de perfil novo só dentro dos níveis testados, nunca extrapolando nível que ninguém escolheu. A decisão final cruza utilidade e importância com o custo de construir e manter cada nível e com teste real de uso ou de compra, porque escolha declarada em tarefa não é compra.
Registro: análise não executada até 02/01/2027, sem coleta, sem respondente e sem utilidade calculada. Nenhum número de demanda, preferência ou preço é afirmado aqui. Quando a coleta rodar, amostra real, tarefas aplicadas, utilidades parciais, importância relativa, simulações dentro dos níveis testados e a decisão tomada entram nesta seção, e a hipótese acima é conferida contra o resultado.

### Priorização MoSCoW por prazo fixo

Prazo fechado nomeado: a primeira versão pública do cofre fechada em seis semanas contadas da abertura do ciclo de entrega. A data não se move quando o trabalho aperta; quem cede é o escopo, rebaixando ou cortando requisito pelas categorias abaixo. Nenhuma data de cliente, demanda, usuário, métrica ou preço é afirmada como fato: o marco é do próprio produto e a classificação vale para esse prazo.
Repartição do esforço do prazo, como estimativa de planejamento: Must Have com 55 por cento, no teto de sessenta por cento ou abaixo dele; Should Have com 25 por cento; Could Have com 20 por cento, em torno de vinte por cento como contingência que absorve atraso sem tocar no núcleo. Must Have só entra quando, sem o item, a entrega perde o sentido ou fica ilegal, insegura ou inviável.

#### Must Have, sem o qual a entrega não sai neste prazo

- cada nota cifrada com AES-256-GCM e nonce único, chave derivada da senha mestra com Argon2id e senha nunca guardada: é a promessa central: quem lê o arquivo não lê nada.
- travamento automático por inatividade com a chave zerada da memória: cofre aberto esquecido na mesa anula a cifra mais forte.
- backup como o próprio cofre cifrado, importável em outra máquina com a mesma senha: sem cópia cifrada, um disco morto leva todos os segredos junto.

#### Should Have, importante e cortável se o prazo apertar

- busca em memória por título, corpo, pasta e tag, sem acento e sem diferenciar caixa: segredo guardado que não se acha volta para o bloco de notas em texto puro.
- escrita atômica do cofre, nunca deixando o arquivo pela metade: queda de energia no meio da gravação não pode custar o cofre inteiro.

#### Could Have, contingência em torno de vinte por cento do esforço

- importação de notas em Markdown e de exportações do Keep e do Notion, cifrando na entrada: facilita a mudança de quem sai da nuvem e entra com folga no prazo.
- anexo cifrado junto da nota, com limite de tamanho declarado: documento sensível costuma acompanhar a anotação, depois do núcleo pronto.

#### Won't Have this time, exclusão registrada para este prazo

- conta em nuvem com sincronização pelo servidor do fornecedor: nuvem com conta é exatamente o risco que este cofre existe para tirar.
- recuperação de senha esquecida pelo suporte ou por e-mail: se o suporte abre, quem invadir o suporte também abre; a perda é declarada na criação.

Item novo que aparecer no meio do prazo entra na fila e não empurra a data: quem cede é o escopo, nunca o prazo nomeado acima. Mudança de categoria só com registro datado nesta seção e motivo escrito, para a exclusão registrada não voltar por conversa informal.

### Pontuação RICE das iniciativas candidatas

Quem guarda segredo em nota decide pela confiança de que nada vaza, nem no disco, nem na memória, nem no backup. As candidatas foram ordenadas por fechar caminho de vazamento e de perda.

Período nomeado: primeiro trimestre de 2027. Alcance em cofres criados estimados no cenário de planejamento: número declarado como estimativa de planejamento para comparar candidatas, nunca métrica de usuário, demanda ou receita afirmada como fato, porque não há medição de uso registrada neste documento. Impacto por pessoa na escala fixa de 3 maciço, 2 alto, 1 médio, 0,5 baixo e 0,25 mínimo. Confiança em 100, 80 ou 50 por cento conforme a evidência da estimativa. Esforço total de produto, design e engenharia em pessoas-mês, com mínimo de meio mês. Fórmula refeita em cada linha: pontuação igual a alcance vezes impacto vezes confiança, dividido pelo esforço.

| Iniciativa candidata | Alcance estimado | Impacto | Confiança | Esforço em pessoas-mês | Pontuação RICE |
|---|---|---|---|---|---|
| código de recuperação gerado na criação e guardado fora do computador | 650 | 2 | 80 por cento | 1 | 1040 |
| trava ao bloquear a tela do sistema operacional, além da inatividade | 500 | 1 | 80 por cento | 0,5 | 800 |
| importação cifrada de Markdown, Keep e Notion com conferência do que entrou | 700 | 2 | 80 por cento | 1,5 | 746,7 |
| documentação pública do formato do cofre para auditoria independente | 400 | 2 | 50 por cento | 1 | 400 |
| anexos cifrados com o mesmo desenho das notas e limite declarado | 550 | 1 | 80 por cento | 1,5 | 293,3 |

Motivo de cada estimativa, na mesma ordem da tabela:

- código de recuperação gerado na criação e guardado fora do computador: senha esquecida hoje significa perder tudo, e isso afasta quem mais precisa.
- trava ao bloquear a tela do sistema operacional, além da inatividade: levantar da mesa e bloquear a tela precisa trancar o cofre junto.
- importação cifrada de Markdown, Keep e Notion com conferência do que entrou: a mudança da nuvem para o cofre é onde a pessoa desiste no meio.
- documentação pública do formato do cofre para auditoria independente: confiança em cifra pede formato aberto para quem quiser conferir.
- anexos cifrados com o mesmo desenho das notas e limite declarado: contrato e documento sensível moram ao lado da anotação.

Ordenação resultante: 1º código de recuperação gerado na criação e guardado fora do computador (1040); 2º trava ao bloquear a tela do sistema operacional, além da inatividade (800); 3º importação cifrada de Markdown, Keep e Notion com conferência do que entrou (746,7); 4º documentação pública do formato do cofre para auditoria independente (400); 5º anexos cifrados com o mesmo desenho das notas e limite declarado (293,3). Limiar de corte deste ciclo: pontuação de 300 ou mais entra no próximo ciclo, o que seleciona 4 de 5 candidatas; abaixo do limiar, a iniciativa fica na fila e só sobe com estimativa nova registrada. A ordem não é regra rígida diante de dependência obrigatória ou item indispensável: item fora da ordem exige motivo escrito e datado nesta seção, e a tabela é reavaliada quando qualquer estimativa mudar.

### OKR do ciclo

O rumo do ciclo é simples de provar e difícil de fingir: abrir o arquivo do cofre e não encontrar um byte legível. Recurso novo que deixe título ou tag em claro reprova o objetivo.

Ciclo declarado: primeiro trimestre de 2027. Objetivo qualitativo: nota sensível guardada sem nenhum byte legível no disco, sem conta, sem nuvem e sem telemetria.
Resultados-chave mensuráveis, cada um com valor de partida verificável no estado atual do produto, meta do ciclo e evidência fácil de conferir. Nenhum cliente, demanda ou métrica de uso é inventado como fato: partida é o que o repositório mostra hoje e meta é compromisso de produto, não promessa a terceiro.

- Resultado-chave 1: campos legíveis no arquivo do cofre depois de fechar o aplicativo. Partida: título, corpo, pasta e tag cifrados, sem rede nenhuma no produto. Meta: 0 campos legíveis em teste que lê o arquivo bruto do cofre. Evidência: teste automatizado que procura os textos plantados no arquivo.
- Resultado-chave 2: cenários de adulteração do cofre recusados sem abrir nenhuma nota. Partida: tag GCM e dado associado rejeitam adulteração, com destrave falhando fechado. Meta: 20 cenários de adulteração recusados e contados na suíte. Evidência: cenários versionados com o veredito esperado de cada um.
- Resultado-chave 3: plataformas com o mesmo cofre abrindo e travando igual. Partida: Windows, macOS e Linux declarados como alvo do aplicativo desktop. Meta: 3 de 3 plataformas provadas com o mesmo arquivo de cofre. Evidência: registro de execução por plataforma amarrado à versão.

Conferência ao longo do ciclo registrada e datada nesta seção, sem transformar a lista em lista de tarefas: resultado-chave descreve resultado, não atividade. Ao fim do ciclo, nota de 0 a 1 por resultado a partir da evidência, com média em torno de 0,6 a 0,7 tratada como sinal de ambição saudável e nota cheia repetida tratada como meta pouco ambiciosa para o ciclo seguinte. A nota nunca avalia pessoa.

### Mapeamento de histórias do usuário (story mapping, A206)

Pessoa da história: advogada que anota dado de cliente e senha de sistema no mesmo lugar, com medo de vazamento. Começo nomeado: perceber que as anotações estão em texto puro e na nuvem de um fornecedor. Fim nomeado: guardar, achar e levar os segredos num cofre que ninguém lê sem a senha mestra. A espinha dorsal abaixo conta os passos na ordem em que a pessoa os vive, da esquerda para a direita, cada passo com frase curta de verbo e não nome de funcionalidade. Os detalhes pendurados em cada passo vão de cima para baixo, do indispensável ao refinamento, e os cortes horizontais formam fatias de entrega que atravessam a jornada inteira em vez de entregar uma parte perfeita com o resto faltando.

1. Criar o cofre com a senha mestra:
   - escolher senha de pelo menos 12 caracteres fora das comuns.
   - entender que senha esquecida não tem recuperação.
2. Escrever e organizar as notas:
   - separar por pasta e tag sem nada legível no disco.
   - buscar em memória sem acento e sem caixa.
3. Trancar ao se afastar:
   - deixar o travamento automático por inatividade agir.
   - ver a chave sair da memória ao travar.
4. Provar que nada vaza:
   - abrir o arquivo do cofre e não ler um byte.
   - tentar adulterar e ver o destrave falhar fechado.
5. Levar o cofre para outra máquina:
   - exportar o backup cifrado.
   - importar com a mesma senha mestra e conferir as notas.

Cortes de entrega, do esqueleto que anda ao refinamento:
- Esqueleto que anda: criar o cofre, escrever uma nota, fechar e provar que o arquivo não tem byte legível.
- Fatia seguinte: busca em memória, pastas, tags e travamento automático configurável.
- Fatia posterior: importação da nuvem, código de recuperação e anexos cifrados.

Lacuna nomeada no mapa: a senha esquecida ainda perde o cofre inteiro; o código de recuperação guardado fora do computador é a lacuna nomeada. Lacuna escrita é trabalho visível na fila, nunca passo escondido da jornada. Quando um passo mudar de lugar ou uma fatia for cortada, o mapa é atualizado nesta seção com data e motivo, e a fatia entregue continua atravessando a história do começo ao fim.
