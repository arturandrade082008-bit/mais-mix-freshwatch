CREATE TABLE public.importacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.lojas(id),
  user_id uuid,
  user_nome text NOT NULL,
  texto_original text,
  total_linhas integer NOT NULL DEFAULT 0,
  importados integer NOT NULL DEFAULT 0,
  produtos_novos integer NOT NULL DEFAULT 0,
  ignorados integer NOT NULL DEFAULT 0,
  erros integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.importacao_itens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  importacao_id uuid NOT NULL REFERENCES public.importacoes(id),
  store_id uuid NOT NULL REFERENCES public.lojas(id),
  produto_id uuid REFERENCES public.produtos(id) ON DELETE SET NULL,
  lote_id uuid REFERENCES public.lotes(id) ON DELETE SET NULL,
  ean text, produto_nome text, marca text,
  data_validade date, quantidade numeric, codigo_lote text,
  status text NOT NULL, mensagem text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX importacao_itens_dup ON public.importacao_itens(store_id, produto_id, data_validade) WHERE status = 'importado';
CREATE INDEX importacoes_loja ON public.importacoes(store_id, created_at DESC);
GRANT SELECT ON public.importacoes, public.importacao_itens TO authenticated;
GRANT ALL ON public.importacoes, public.importacao_itens TO service_role;
ALTER TABLE public.importacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.importacao_itens ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Equipe vê importações da loja" ON public.importacoes FOR SELECT TO authenticated
  USING (public.is_active_staff() AND public.pode_acessar_loja(store_id));
CREATE POLICY "Equipe vê itens importados da loja" ON public.importacao_itens FOR SELECT TO authenticated
  USING (public.is_active_staff() AND public.pode_acessar_loja(store_id));

CREATE OR REPLACE FUNCTION public.importar_produtos(p_itens jsonb, p_texto text DEFAULT NULL, p_forcar boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_loja uuid; v_imp uuid; it jsonb; v_prod uuid; v_ean text; v_val date; v_qtd numeric; v_cod text;
  v_res jsonb; n_imp int := 0; n_novo int := 0; n_ign int := 0; n_err int := 0; v_total int;
BEGIN
  IF NOT public.is_active_staff() THEN RAISE EXCEPTION 'Acesso permitido somente à equipe ativa.' USING ERRCODE = '42501'; END IF;
  v_loja := public.minha_loja();
  IF v_loja IS NULL THEN RAISE EXCEPTION 'Escolha a unidade antes de importar.'; END IF;
  IF jsonb_typeof(p_itens) <> 'array' THEN RAISE EXCEPTION 'Lista inválida.'; END IF;
  v_total := jsonb_array_length(p_itens);
  IF v_total = 0 OR v_total > 1000 THEN RAISE EXCEPTION 'Envie entre 1 e 1000 linhas.'; END IF;
  INSERT INTO public.importacoes(store_id, user_id, user_nome, texto_original, total_linhas)
  VALUES (v_loja, auth.uid(), public._ator_nome(), left(p_texto, 100000), v_total) RETURNING id INTO v_imp;

  FOR it IN SELECT * FROM jsonb_array_elements(p_itens) LOOP
    v_ean := regexp_replace(coalesce(it->>'ean',''), '\D', '', 'g');
    v_cod := nullif(trim(coalesce(it->>'codigo_lote','')), '');
    v_prod := NULL; v_val := NULL; v_qtd := NULL;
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
        n_novo := n_novo + 1;
      ELSIF NOT p_forcar AND EXISTS (
        SELECT 1 FROM public.importacao_itens i WHERE i.store_id = v_loja AND i.status = 'importado' AND i.produto_id = v_prod
          AND i.data_validade = v_val AND i.quantidade = v_qtd AND i.codigo_lote IS NOT DISTINCT FROM v_cod
          AND i.created_at > now() - interval '30 days') THEN
        INSERT INTO public.importacao_itens(importacao_id, store_id, produto_id, ean, produto_nome, marca, data_validade, quantidade, codigo_lote, status, mensagem)
        VALUES (v_imp, v_loja, v_prod, v_ean, it->>'nome', it->>'marca', v_val, v_qtd, v_cod, 'ignorado', 'Mesma linha já importada nos últimos 30 dias.');
        n_ign := n_ign + 1;
        CONTINUE;
      END IF;
      v_res := public.registrar_entrada(v_prod, v_val, v_qtd, v_cod, NULL, 'Importação em massa');
      IF v_res ? 'erro' THEN RAISE EXCEPTION '%', v_res->>'erro'; END IF;
      INSERT INTO public.importacao_itens(importacao_id, store_id, produto_id, lote_id, ean, produto_nome, marca, data_validade, quantidade, codigo_lote, status, mensagem)
      VALUES (v_imp, v_loja, v_prod, (v_res->>'lote_id')::uuid, v_ean, it->>'nome', it->>'marca', v_val, v_qtd, v_cod, 'importado',
        CASE WHEN (v_res->>'novo')::boolean THEN 'Novo lote' ELSE 'Somado à validade existente' END);
      n_imp := n_imp + 1;
    EXCEPTION WHEN OTHERS THEN
      INSERT INTO public.importacao_itens(importacao_id, store_id, ean, produto_nome, marca, data_validade, quantidade, codigo_lote, status, mensagem)
      VALUES (v_imp, v_loja, nullif(v_ean,''), it->>'nome', it->>'marca', v_val, v_qtd, v_cod, 'erro', SQLERRM);
      n_err := n_err + 1;
    END;
  END LOOP;
  UPDATE public.importacoes SET importados = n_imp, produtos_novos = n_novo, ignorados = n_ign, erros = n_err WHERE id = v_imp;
  RETURN jsonb_build_object('importacao_id', v_imp, 'importados', n_imp, 'produtos_novos', n_novo, 'ignorados', n_ign, 'erros', n_err);
END $$;
REVOKE ALL ON FUNCTION public.importar_produtos(jsonb, text, boolean) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.importar_produtos(jsonb, text, boolean) TO authenticated;