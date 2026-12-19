# Roadmap – Mais Mix Controle de Validades

- [x] Monitoramento sem 2FA: OWNER acessa diretamente; administrador sem OWNER e funcionário bloqueados pela página e RLS; consulta do servidor também testada com funcionário. Histórico preservado; 63 testes passaram.

- [ ] Automação WhatsApp OWNER: pendências com resolução, cobranças, escalonamento, fila para grupo e painel com filtros.
- [ ] Conexão real com o grupo de reposição existente: o usuário já possui um provedor; aguarda o nome do serviço, credenciais, seleção do grupo e teste aceito pelo provedor.
- [ ] Validar callbacks, entrega, desconexão e envio real após publicação; não ativar a automação antes disso.

- [ ] Aprimorar cadastro inteligente e câmera, criação atômica de produto/lote, filtros, relatórios por lote e etapa de 1 dia; validar com dados reais sem alterar os cadastros existentes.

- [x] Reformular envio manual por wa.me, seleção de responsável, teste de abertura e histórico persistente sem confirmação fictícia de envio; validado com sessão real, sem enviar mensagem.

- [x] Banco de dados, permissões e histórico automático
- [x] Login por usuário/senha + criação do primeiro administrador
- [x] Corrigir abertura do sistema e limites entre código público e servidor
- [x] Painel, produtos, lotes, leitor de código de barras implementados
- [x] Próximos do vencimento, vencidos, perdas/providências implementados
- [x] Histórico de atividades, relatórios (PDF/Excel/impressão) implementados
- [x] Funcionários, responsáveis WhatsApp, configurações implementados
- [x] Verificação diária agendada para 08h de São Paulo (ativa após publicação)
- [x] Automação oficial: credenciais Meta próprias, disparo imediato, novas tentativas progressivas, webhook Meta e painel de automação.
- [ ] Envio real pelo WhatsApp — aguarda as 5 credenciais da Meta, modelo aprovado, webhook configurado na Meta e publicação.
- [ ] (antigo) Ativar envio automático Business opcional e confirmar entrega — faltam conexão autorizada, modelo aprovado, destino e publicação; não bloqueia envio manual.
- [ ] Validar relatórios com usuário real — cadastro e histórico manual validados; relatórios aguardam revisão específica.
- [x] WhatsApp comum por envio manual; Business apenas para automação opcional.
- [x] Usar o logo oficial enviado pelo usuário (limpar ícone sobreposto)
- [x] Comprovação de Conferência por foto (câmera, várias fotos, compressão, armazenamento privado, comparação).
- [x] Análise de fotos com IA (sem inventar datas; decisão humana).
- [x] Previsão de Perdas IA (perdas confirmadas × estimativas, aviso de baixa confiança, recomendações).
- [x] Auditoria de conferências (aprovar, pedir correção, solicitar nova, observações, histórico, avisos internos).
- [ ] Cadastrar o custo unitário dos produtos para a previsão mostrar valores em R$ — depende do mercado.
- [ ] Painel do Owner: monitoramento real, sessões/eventos, auditoria, MFA e testes de acesso.
- [ ] Aplicar retenção de 180 dias aos registros de monitoramento, conforme escolha do proprietário.
