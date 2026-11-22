CREATE OR REPLACE FUNCTION public.trg_definir_loja()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_pai uuid; v_uid uuid := auth.uid(); v_req uuid; v_t text := tg_table_name;
BEGIN
  IF tg_op = 'UPDATE' THEN
    IF new.store_id IS DISTINCT FROM old.store_id THEN
      IF v_uid IS NOT NULL THEN PERFORM public._acesso_negado('alterar_loja', v_t, old.id::text, new.store_id); END IF;
      new.store_id := old.store_id;
    END IF;
    RETURN new;
  END IF;
  v_req := new.store_id;
  IF v_t = 'lotes' THEN
    SELECT store_id INTO v_pai FROM public.produtos WHERE id = new.produto_id;
  ELSIF v_t = 'providencias' OR v_t = 'alertas' THEN
    SELECT store_id INTO v_pai FROM public.lotes WHERE id = new.lote_id;
  ELSIF v_t = 'whatsapp_envios' THEN
    SELECT store_id INTO v_pai FROM public.lotes WHERE id = new.lote_id;
    IF v_pai IS NULL THEN SELECT store_id INTO v_pai FROM public.whatsapp_responsaveis WHERE id = new.responsavel_id; END IF;
  ELSIF v_t = 'whatsapp_aberturas' THEN
    SELECT store_id INTO v_pai FROM public.whatsapp_responsaveis WHERE id = new.responsavel_id;
  ELSIF v_t = 'conferencia_fotos' OR v_t = 'conferencia_eventos' THEN
    SELECT store_id INTO v_pai FROM public.conferencias WHERE id = new.conferencia_id;
  ELSIF v_t = 'notificacoes_internas' THEN
    IF new.conferencia_id IS NOT NULL THEN SELECT store_id INTO v_pai FROM public.conferencias WHERE id = new.conferencia_id; END IF;
    IF v_pai IS NULL THEN SELECT store_id INTO v_pai FROM public.profiles WHERE id = new.user_id; END IF;
  ELSIF v_t = 'atividades' THEN
    IF new.produto_id IS NOT NULL THEN SELECT store_id INTO v_pai FROM public.produtos WHERE id = new.produto_id; END IF;
    IF v_pai IS NULL AND v_req IS NOT NULL THEN v_pai := v_req; END IF;
  ELSIF v_t = 'conferencias' THEN
    IF NOT public.has_role(new.user_id, 'owner') THEN SELECT store_id INTO v_pai FROM public.profiles WHERE id = new.user_id; END IF;
  END IF;
  IF v_pai IS NOT NULL THEN new.store_id := v_pai;
  ELSIF new.store_id IS NULL OR (v_uid IS NOT NULL AND NOT public.is_owner()) THEN new.store_id := public.minha_loja();
  END IF;
  IF v_uid IS NOT NULL AND v_req IS NOT NULL AND v_req IS DISTINCT FROM new.store_id THEN
    PERFORM public._acesso_negado('gravar_outra_loja', v_t, NULL, v_req);
  END IF;
  IF new.store_id IS NULL THEN RAISE EXCEPTION 'Selecione uma unidade antes de registrar.' USING ERRCODE = '22023'; END IF;
  IF v_uid IS NOT NULL AND public.is_active_staff() AND NOT public.pode_acessar_loja(new.store_id) THEN
    RAISE EXCEPTION 'Operação não permitida para esta unidade.' USING ERRCODE = '42501';
  END IF;
  RETURN new;
END $$;