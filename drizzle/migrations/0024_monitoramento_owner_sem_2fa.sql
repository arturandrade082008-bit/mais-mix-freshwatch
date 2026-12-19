CREATE OR REPLACE FUNCTION public.owner_monitoramento_autorizado() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.is_owner() $$;
REVOKE ALL ON FUNCTION public.owner_monitoramento_autorizado() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.owner_monitoramento_autorizado() TO authenticated, service_role;
ALTER POLICY "Owner com dois fatores consulta acessos" ON public.acesso_eventos RENAME TO "Owner ativo consulta acessos";
ALTER POLICY "Owner com dois fatores consulta sessoes" ON public.acesso_sessoes RENAME TO "Owner ativo consulta sessoes";
CREATE OR REPLACE FUNCTION public.monitoramento_resumo(p_busca text DEFAULT '',p_inicio timestamptz DEFAULT NULL,p_fim timestamptz DEFAULT NULL,p_pagina integer DEFAULT 0) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE resultado jsonb;
BEGIN
 IF NOT public.owner_monitoramento_autorizado() THEN RAISE EXCEPTION 'Somente o OWNER ativo pode consultar o monitoramento'; END IF;
 WITH usuarios AS (
 SELECT p.id,p.nome_completo,p.usuario,p.email,p.created_at,p.ativo,l.nome as loja_nome,
 s.entrada_em,s.saida_em,s.motivo_saida,s.ultima_presenca,s.dispositivo,s.navegador,s.sistema,
 (s.saida_em IS NULL AND s.ultima_presenca>now()-interval '2 minutes' AND s.expira_em>now()) AS online
 FROM public.profiles p LEFT JOIN public.lojas l ON l.id=p.store_id
 LEFT JOIN LATERAL (SELECT * FROM public.acesso_sessoes ss WHERE ss.user_id=p.id ORDER BY entrada_em DESC,id DESC LIMIT 1) s ON true
 WHERE (p_busca='' OR p.nome_completo ILIKE '%'||p_busca||'%' OR p.usuario ILIKE '%'||p_busca||'%')
 AND (p_inicio IS NULL OR s.entrada_em>=p_inicio) AND (p_fim IS NULL OR s.entrada_em<=p_fim)
 ), pagina AS (SELECT * FROM usuarios ORDER BY nome_completo,id LIMIT 25 OFFSET least(greatest(p_pagina,0),10000)*25)
 SELECT jsonb_build_object('usuarios',coalesce((SELECT jsonb_agg(to_jsonb(pagina)) FROM pagina),'[]'::jsonb),'total_filtrado',(SELECT count(*) FROM usuarios),
 'total',(SELECT count(*) FROM public.profiles),'ativos',(SELECT count(*) FROM public.profiles WHERE ativo),
 'online',(SELECT count(DISTINCT user_id) FROM public.acesso_sessoes WHERE saida_em IS NULL AND ultima_presenca>now()-interval '2 minutes' AND expira_em>now()),
 'acessos_hoje',(SELECT count(*) FROM public.acesso_eventos WHERE evento='login_sucesso' AND (created_at AT TIME ZONE 'America/Sao_Paulo')::date=(now() AT TIME ZONE 'America/Sao_Paulo')::date),
 'falhas_hoje',(SELECT count(*) FROM public.acesso_eventos WHERE evento='login_falha' AND (created_at AT TIME ZONE 'America/Sao_Paulo')::date=(now() AT TIME ZONE 'America/Sao_Paulo')::date)) INTO resultado;
 RETURN resultado;
END $$;
REVOKE ALL ON FUNCTION public.monitoramento_resumo(text,timestamptz,timestamptz,integer) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.monitoramento_resumo(text,timestamptz,timestamptz,integer) TO authenticated;