CREATE OR REPLACE FUNCTION public.importar_produtos(p_itens jsonb, p_texto text DEFAULT NULL, p_forcar boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  RETURN public.importar_produtos(p_itens, p_texto, p_forcar, NULL);
END $$;