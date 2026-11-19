CREATE OR REPLACE FUNCTION public.cadastrar_produto_lote(p_produto jsonb, p_lote jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE v_id uuid;
BEGIN
  IF NOT public.is_active_staff() THEN RAISE EXCEPTION 'Acesso permitido somente à equipe ativa.' USING ERRCODE = '42501'; END IF;
  IF length(trim(coalesce(p_produto->>'nome',''))) < 2 OR trim(coalesce(p_produto->>'marca','')) = '' OR trim(coalesce(p_produto->>'categoria','')) = '' OR coalesce(p_produto->>'ean','') !~ '^[0-9]{3,14}$' THEN
    RAISE EXCEPTION 'Dados do produto inválidos.';
  END IF;
  IF (p_lote->>'quantidade')::numeric <= 0 OR (p_lote->>'quantidade')::numeric > 1000000 OR (p_lote->>'quantidade') IS NULL THEN RAISE EXCEPTION 'Quantidade inválida.'; END IF;
  INSERT INTO public.produtos(nome,marca,categoria,ean,unidade_medida,setor_id,observacoes)
  VALUES(trim(p_produto->>'nome'),trim(p_produto->>'marca'),trim(p_produto->>'categoria'),p_produto->>'ean',coalesce(p_produto->>'unidade_medida','un'),(p_produto->>'setor_id')::uuid,nullif(trim(p_produto->>'observacoes'),'')) RETURNING id INTO v_id;
  INSERT INTO public.lotes(produto_id,codigo_lote,data_fabricacao,data_validade,quantidade,observacoes)
  VALUES(v_id,nullif(trim(p_lote->>'codigo_lote'),''),nullif(p_lote->>'data_fabricacao','')::date,(p_lote->>'data_validade')::date,(p_lote->>'quantidade')::numeric,nullif(trim(p_lote->>'observacoes'),''));
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.cadastrar_produto_lote(jsonb,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cadastrar_produto_lote(jsonb,jsonb) TO authenticated;
ALTER TABLE public.configuracoes ALTER COLUMN etapas_alerta SET DEFAULT ARRAY[30,15,7,3,1,0];
ALTER TABLE public.whatsapp_responsaveis ALTER COLUMN etapas SET DEFAULT ARRAY[30,15,7,3,1,0,-1];