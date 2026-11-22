# Plano — Mais Mix FreshWatch Multiunidade

Evolução do sistema atual, sem recriar nada. Executado em 5 etapas, cada uma testada antes da próxima.

## Análise da estrutura atual
- Dados de loja hoje: produtos, lotes, providências (perdas), alertas, atividades, conferências (+ fotos, eventos), notificações internas, responsáveis e envios de WhatsApp, aberturas de WhatsApp, setores, configurações.
- Perfis atuais: admin, gerência, funcionário (tabela de permissões separada). Conta `artur` é admin.
- Situação dos dados: poucos registros (0 produtos/lotes ativos no último levantamento, 1 perda, conferências de teste). Fotos ficam em pasta privada `<funcionário>/<conferência>/`.
- Inconsistências a verificar: código de barras hoje é único no sistema inteiro (precisa passar a ser único por loja); lotes podem ter a mesma validade duplicada (precisa unificar antes da nova regra); setores e configurações são globais.

## Etapa 1 — Backup e lojas
- Exportar cópia de todas as tabelas para Arquivos (backup-AAAA-MM-DD) e contar registros por tabela.
- Criar tabela `lojas` com exatamente: Mais Mix Bosque dos Eucaliptos, Mais Mix União, Nova Mania Centro, Nova Mania Jacareí.
- Novo perfil `owner`. A conta `artur` passa a ser OWNER por procedimento administrativo no banco (não existe cadastro público).

## Etapa 2 — Vínculo de loja em tudo (migração controlada)
- Adicionar `store_id` em todas as tabelas de dados da loja, preencher com Bosque dos Eucaliptos, e só depois tornar obrigatório.
- Funcionários (`profiles.store_id`): obrigatório para todos exceto OWNER; o funcionário não consegue alterar o próprio vínculo.
- Gatilhos no banco preenchem `store_id` automaticamente a partir da loja do usuário e rejeitam qualquer tentativa de gravar ou mudar para outra loja (inclusive em edições).
- Setores e configurações passam a ser por loja (cópia dos atuais para cada loja, sem apagar os originais).
- Validação: contagem antes/depois igual, nenhum registro sem loja.

## Etapa 3 — Segurança (RLS, fotos, auditoria)
- Função `minha_loja()` e `is_owner()`; todas as regras de leitura/escrita passam a exigir `store_id = minha_loja()` ou OWNER.
- Funções do banco (conferências, cadastro, painel) validam a loja internamente.
- Fotos: novas fotos em `<loja>/<funcionário>/<conferência>/`; regra de acesso confere a loja da conferência (fotos antigas continuam acessíveis pela conferência vinculada).
- Tabela `acessos_negados`: registra tentativas bloqueadas (ex.: abrir conferência/produto de outra loja pela URL).
- Funções de servidor (IA, funcionários, WhatsApp, relatórios) checam loja/perfil no servidor.

## Etapa 4 — Produtos e lotes com agrupamento
- Código de barras único por loja (mesmo produto pode existir nas 4).
- Lote único por (loja, produto, validade). Função atômica `registrar_entrada`: mesma validade soma quantidade; validade nova cria lote; com bloqueio para operações simultâneas.
- Tabela `lote_movimentos`: histórico individual de cada lote (entrada, soma, baixa, edição) com funcionário.
- Leitor: produto existente mostra as validades com quantidades e permite "Somar a esta validade" ou "Nova validade". Estoque total = soma dos lotes.
- Perdas: incluir valor financeiro (custo × quantidade no momento), loja e proteção contra registro duplicado.

## Etapa 5 — Previsão, Central de Controle, relatórios
- Previsão por loja com 3 níveis: Dados insuficientes / Experimental / Confiável; critérios configuráveis por loja (padrão: experimental ≥ 3 perdas em ≥ 1 mês; confiável ≥ 5 perdas, ≥ 2 meses e lotes vencidos medidos).
- Indicador de evolução ("1 de 5 perdas", "1 de 2 meses").
- Duas áreas separadas: **Exposição real** (em estoque, próximos, unidades e R$ em risco, atenção imediata, vencidos ainda no estoque) e **Previsão de perdas**. Nunca mistura lojas; visão consolidada marcada como "dados das quatro unidades".
- **Central de Controle Mais Mix** (somente OWNER): totais por loja e consolidados, perdas, conferências feitas/pendentes, funcionários com tarefas atrasadas, nível de previsão por loja, comparação.
- Seletor de loja no topo apenas para OWNER; demais veem o nome da sua loja fixo.
- Relatórios PDF/Excel com filtros de loja (OWNER), funcionário, produto e período, incluindo histórico mensal e confiabilidade.

## Testes obrigatórios
- Usuários temporários em 2 lojas + OWNER: login, acesso restrito, URL de outra loja, tentativa de trocar `store_id`, consulta direta ao banco de outra loja, foto de outra loja, cadastro, soma mesma validade (10+15=25), validade diferente (12 separado, total 37), duas entradas simultâneas, relatórios individuais e consolidados, exposição e níveis de confiabilidade, histórico de perdas por loja, contagens preservadas.
- Testes automáticos para as regras de agrupamento e confiabilidade.
- Qualquer falha de isolamento bloqueia a conclusão. Usuários e dados de teste removidos ao final.

## Detalhes técnicos
- Migrações aditivas (nada removido); `store_id uuid not null references lojas` após backfill; índices `(store_id, ean)` e `(store_id, produto_id, data_validade)`.
- Lotes duplicados existentes com mesma validade: não serão fundidos automaticamente — serão listados para você decidir antes do índice único.
- O agendamento diário de alertas e WhatsApp passa a agrupar por loja; responsáveis de WhatsApp por loja.
