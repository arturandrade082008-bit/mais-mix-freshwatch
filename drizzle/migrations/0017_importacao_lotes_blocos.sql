ALTER TABLE public.importacoes
  ADD COLUMN IF NOT EXISTS lotes_novos integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS lotes_atualizados integer NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.importar_produtos(
  p_itens jsonb,
  p_texto text DEFAULT NULL,
  p_forcar boolean DEFAULT false,
  p_importacao_id uuid DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_loja uuid;
  v_imp uuid;
  it jsonb;
  v_idx int := 0;
  v_prod uuid;
  v_ean text;
  v_val date;
  v_qtd numeric;
  v_cod text;
  v_criado boolean;
  v_res jsonb;
  n_imp int := 0;
  n_novo int := 0;
  n_lote_novo int := 0;
  n_lote_atu int := 0;
  n_ign int := 0;
  n_err int := 0;
  v_total int;
  v_resultados jsonb := '[]'::jsonb;
  v_msg text;
BEGIN
  IF NOT public.is_active_staff() THEN
    RAISE EXCEPTION 'Acesso permitido somente à equipe ativa.' USING ERRCODE = '42501';
  END IF;
  v_loja := public.minha_loja();
  IF v_loja IS NULL THEN
    RAISE EXCEPTION 'Escolha a unidade antes de importar.';
  END IF;
  IF jsonb_typeof(p_itens) <> 'array' THEN
    RAISE EXCEPTION 'Lista inválida.';
  END IF;
  v_total := jsonb_array_length(p_itens);
  IF v_total = 0 OR v_total > 1000 THEN
    RAISE EXCEPTION 'Envie entre 1 e 1000 linhas por bloco.';
  END IF;

  IF p_importacao_id IS NOT NULL THEN
    SELECT id INTO v_imp
    FROM public.importacoes
    WHERE id = p_importacao_id AND store_id = v_loja AND user_id = auth.uid();
    IF v_imp IS NULL THEN
      RAISE EXCEPTION 'Importação não encontrada para esta unidade.' USING ERRCODE = '42501';
    END IF;
    UPDATE public.importacoes
    SET total_linhas = total_linhas + v_total
    WHERE id = v_imp;
  ELSE
    INSERT INTO public.importacoes(store_id, user_id, user_nome, texto_original, total_linhas)
    VALUES (v_loja, auth.uid(), public._ator_nome(), left(p_texto, 100000), v_total)
    RETURNING id INTO v_imp;
  END IF;

  FOR it IN SELECT * FROM jsonb_array_elements(p_itens) LOOP
    v_ean := regexp_replace(coalesce(it->>'ean',''), '\D', '', 'g');
    v_cod := nullif(trim(coalesce(it->>'codigo_lote','')), '');
    v_prod := NULL; v_criado := false; v_val := NULL; v_qtd := NULL;
    BEGIN
      v_val := (it->>'validade')::date;
      v_qtd := (it->>'quantidade')::numeric;
      IF v_ean !~ '^\d{8,14}$' THEN RAISE EXCEPTION 'Código de barras ausente ou inválido.'; END IF;
      IF v_val IS NULL THEN RAISE EXCEPTION 'Validade ausente.'; END IF;
      IF v_qtd IS NULL OR v_qtd <= 0 THEN RAISE EXCEPTION 'Quantidade ausente ou inválida.'; END IF;

      SELECT id INTO v_prod FROM public.produtos WHERE store_id = v_loja AND ean = v_ean;
      IF v_prod IS NULL THEN
        IF coalesce(trim(it->>'nome'),'') = '' OR coalesce(trim(it->>'marca'),'') = '' OR coalesce(it->>'setor_id','') = ''
           OR coalesce(trim(it->>'categoria'),'') = '' OR coalesce(trim(it->>'unidade_medida'),'') = '' THEN
          RAISE EXCEPTION 'Produto novo precisa de nome, marca, setor, categoria e unidade.';
        END IF;
        INSERT INTO public.produtos(store_id, nome, marca, categoria, ean, unidade_medida, setor_id)
        VALUES (v_loja, trim(it->>'nome'), trim(it->>'marca'), trim(it->>'categoria'), v_ean, trim(it->>'unidade_medida'), (it->>'setor_id')::uuid)
        RETURNING id INTO v_prod;
        v_criado := true;
      ELSIF NOT p_forcar AND EXISTS (
        SELECT 1 FROM public.importacao_itens i
        WHERE i.store_id = v_loja AND i.status = 'importado' AND i.produto_id = v_prod
          AND i.data_validade = v_val AND i.quantidade = v_qtd AND i.codigo_lote IS NOT DISTINCT FROM v_cod
          AND i.created_at > now() - interval '30 days'
          AND i.importacao_id <> v_imp
      ) THEN
        v_msg := 'Mesma linha já importada nos últimos 30 dias.';
        INSERT INTO public.importacao_itens(importacao_id, store_id, produto_id, ean, produto_nome, marca, data_validade, quantidade, codigo_lote, status, mensagem)
        VALUES (v_imp, v_loja, v_prod, v_ean, it->>'nome', it->>'marca', v_val, v_qtd, v_cod, 'ignorado', v_msg);
        n_ign := n_ign + 1;
        v_resultados := v_resultados || jsonb_build_array(jsonb_build_object('idx', v_idx, 'status', 'ignorado', 'mensagem', v_msg));
        v_idx := v_idx + 1;
        CONTINUE;
      END IF;

      v_res := public.registrar_entrada(v_prod, v_val, v_qtd, v_cod, NULL, 'Importação em massa');
      IF v_res ? 'erro' THEN RAISE EXCEPTION '%', v_res->>'erro'; END IF;

      IF (v_res->>'novo')::boolean THEN
        n_lote_novo := n_lote_novo + 1;
        v_msg := 'Novo lote';
      ELSE
        n_lote_atu := n_lote_atu + 1;
        v_msg := 'Somado à validade existente';
      END IF;

      INSERT INTO public.importacao_itens(importacao_id, store_id, produto_id, lote_id, ean, produto_nome, marca, data_validade, quantidade, codigo_lote, status, mensagem)
      VALUES (v_imp, v_loja, v_prod, (v_res->>'lote_id')::uuid, v_ean, it->>'nome', it->>'marca', v_val, v_qtd, v_cod, 'importado', v_msg);
      n_imp := n_imp + 1;
      IF v_criado THEN n_novo := n_novo + 1; END IF;
      v_resultados := v_resultados || jsonb_build_array(jsonb_build_object(
        'idx', v_idx, 'status', 'importado', 'mensagem', v_msg, 'produto_id', v_prod, 'lote_id', (v_res->>'lote_id')::uuid, 'lote_novo', (v_res->>'novo')::boolean
      ));
    EXCEPTION WHEN OTHERS THEN
      INSERT INTO public.importacao_itens(importacao_id, store_id, ean, produto_nome, marca, data_validade, quantidade, codigo_lote, status, mensagem)
      VALUES (v_imp, v_loja, nullif(v_ean,''), it->>'nome', it->>'marca', v_val, v_qtd, v_cod, 'erro', SQLERRM);
      n_err := n_err + 1;
      v_resultados := v_resultados || jsonb_build_array(jsonb_build_object('idx', v_idx, 'status', 'erro', 'mensagem', SQLERRM));
    END;
    v_idx := v_idx + 1;
  END LOOP;

  UPDATE public.importacoes
  SET importados = importados + n_imp,
      produtos_novos = produtos_novos + n_novo,
      lotes_novos = lotes_novos + n_lote_novo,
      lotes_atualizados = lotes_atualizados + n_lote_atu,
      ignorados = ignorados + n_ign,
      erros = erros + n_err
  WHERE id = v_imp;

  RETURN jsonb_build_object(
    'importacao_id', v_imp,
    'importados', n_imp,
    'produtos_novos', n_novo,
    'lotes_novos', n_lote_novo,
    'lotes_atualizados', n_lote_atu,
    'ignorados', n_ign,
    'erros', n_err,
    'itens', v_resultados
  );
END $$;

REVOKE ALL ON FUNCTION public.importar_produtos(jsonb, text, boolean, uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.importar_produtos(jsonb, text, boolean, uuid) TO authenticated;