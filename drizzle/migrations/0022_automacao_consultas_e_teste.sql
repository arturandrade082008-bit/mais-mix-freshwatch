ALTER TABLE public.configuracoes ADD COLUMN whatsapp_teste_aceito_em timestamptz;
CREATE INDEX alerta_pendencias_resolvido_idx ON public.alerta_pendencias(resolvido_por);
CREATE INDEX pendencia_eventos_user_idx ON public.pendencia_eventos(user_id);

CREATE VIEW public.v_automacao_pendencias WITH (security_invoker = true) AS
SELECT p.id,p.alerta_id,p.store_id,lj.nome AS loja_nome,p.status,p.responsavel_id,p.responsavel_nome,
  p.created_at,p.updated_at,p.resolvida_em,p.resolvido_por,p.resolvido_por_nome,p.acao_resolucao,
  p.retirado,p.transferido,p.observacoes,p.ultima_cobranca_em,p.proxima_cobranca_em,p.cobrancas,p.escalada_em,
  a.lote_id,a.etapa,a.data_validade,a.dias_restantes,a.produto_nome,a.marca,a.setor_id,a.setor_nome,a.quantidade,
  l.codigo_lote,pr.ean,pr.unidade_medida
FROM public.alerta_pendencias p
JOIN public.alertas a ON a.id=p.alerta_id
JOIN public.lotes l ON l.id=a.lote_id
JOIN public.produtos pr ON pr.id=l.produto_id
JOIN public.lojas lj ON lj.id=p.store_id;
GRANT SELECT ON public.v_automacao_pendencias TO authenticated;
GRANT ALL ON public.v_automacao_pendencias TO service_role;

CREATE VIEW public.v_automacao_envios WITH (security_invoker = true) AS
SELECT e.id,e.alerta_id,e.lote_id,e.pendencia_id,e.store_id,lj.nome AS loja_nome,e.responsavel_id,
  coalesce(e.responsavel_nome,p.responsavel_nome) AS responsavel_nome,e.telefone,e.produto_nome,e.etapa,e.tipo,e.modo,
  e.mensagem,e.status,e.wa_message_id,e.erro,e.tentativas,e.enviado_em,e.sent_at,e.delivered_at,e.read_at,e.failed_at,
  e.created_at,e.updated_at,e.proximo_envio_em,e.destino_tipo,e.grupo_id,e.grupo_nome,e.provedor,e.chave_dedupe,
  a.setor_id,a.setor_nome,a.data_validade
FROM public.whatsapp_envios e
LEFT JOIN public.alerta_pendencias p ON p.id=e.pendencia_id
LEFT JOIN public.alertas a ON a.id=e.alerta_id
JOIN public.lojas lj ON lj.id=e.store_id;
GRANT SELECT ON public.v_automacao_envios TO authenticated;
GRANT ALL ON public.v_automacao_envios TO service_role;
