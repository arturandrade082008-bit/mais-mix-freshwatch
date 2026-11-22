DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['produtos','lotes','providencias','alertas','atividades','conferencias','conferencia_fotos',
    'conferencia_eventos','notificacoes_internas','whatsapp_responsaveis','whatsapp_envios','whatsapp_aberturas'] LOOP
    EXECUTE format('ALTER TABLE public.%I ALTER COLUMN store_id SET DEFAULT public.minha_loja()', t);
  END LOOP;
END $$;