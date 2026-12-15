CREATE TABLE public.acesso_eventos (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now(),
 user_id uuid, identificacao text NOT NULL DEFAULT '', evento text NOT NULL,
 session_id uuid, dispositivo text, navegador text, sistema text, recurso text, referencia text
);
CREATE INDEX acesso_eventos_data_idx ON public.acesso_eventos(created_at DESC,id);
CREATE INDEX acesso_eventos_user_idx ON public.acesso_eventos(user_id,created_at DESC);
CREATE INDEX acesso_eventos_session_idx ON public.acesso_eventos(session_id);
GRANT SELECT ON public.acesso_eventos TO authenticated;
GRANT ALL ON public.acesso_eventos TO service_role;
ALTER TABLE public.acesso_eventos ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.owner_monitoramento_autorizado() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public.is_owner() AND coalesce(auth.jwt()->>'aal','')='aal2'
$$;
REVOKE ALL ON FUNCTION public.owner_monitoramento_autorizado() FROM public,anon;
GRANT EXECUTE ON FUNCTION public.owner_monitoramento_autorizado() TO authenticated,service_role;
CREATE POLICY "Owner com dois fatores consulta acessos" ON public.acesso_eventos FOR SELECT TO authenticated USING ((select public.owner_monitoramento_autorizado()));
CREATE TABLE public.acesso_sessoes (
 id uuid PRIMARY KEY, user_id uuid NOT NULL, entrada_em timestamptz NOT NULL DEFAULT now(),
 ultima_presenca timestamptz NOT NULL DEFAULT now(), expira_em timestamptz NOT NULL,
 saida_em timestamptz, motivo_saida text, dispositivo text, navegador text, sistema text
);
CREATE INDEX acesso_sessoes_user_idx ON public.acesso_sessoes(user_id,entrada_em DESC);
CREATE INDEX acesso_sessoes_presenca_idx ON public.acesso_sessoes(ultima_presenca DESC);
GRANT SELECT ON public.acesso_sessoes TO authenticated;
GRANT ALL ON public.acesso_sessoes TO service_role;
ALTER TABLE public.acesso_sessoes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner com dois fatores consulta sessoes" ON public.acesso_sessoes FOR SELECT TO authenticated USING ((select public.owner_monitoramento_autorizado()));
CREATE FUNCTION public.registrar_presenca(p_dispositivo text,p_navegador text,p_sistema text,p_sair boolean DEFAULT false) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE sid uuid := (auth.jwt()->>'session_id')::uuid; uid uuid := auth.uid(); exp timestamptz := to_timestamp((auth.jwt()->>'exp')::double precision); nome text;
BEGIN
 IF uid IS NULL OR sid IS NULL OR NOT public.is_active_staff() THEN RAISE EXCEPTION 'Acesso não autorizado'; END IF;
 SELECT usuario INTO nome FROM public.profiles WHERE id=uid;
 INSERT INTO public.acesso_sessoes(id,user_id,expira_em,dispositivo,navegador,sistema)
 VALUES(sid,uid,exp,left(p_dispositivo,40),left(p_navegador,40),left(p_sistema,40))
 ON CONFLICT(id) DO UPDATE SET ultima_presenca=now(),expira_em=excluded.expira_em
 WHERE acesso_sessoes.user_id=uid AND acesso_sessoes.saida_em IS NULL;
 IF p_sair THEN
  UPDATE public.acesso_sessoes SET saida_em=now(),motivo_saida='logout' WHERE id=sid AND user_id=uid AND saida_em IS NULL;
  IF FOUND THEN INSERT INTO public.acesso_eventos(user_id,identificacao,evento,session_id) VALUES(uid,nome,'logout',sid); END IF;
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.registrar_presenca(text,text,text,boolean) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.registrar_presenca(text,text,text,boolean) TO authenticated;
CREATE FUNCTION public.trg_auditoria_owner() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); nome text; alvo text;
BEGIN
 IF uid IS NOT NULL AND public.is_owner() THEN
 SELECT usuario INTO nome FROM public.profiles WHERE id=uid;
 alvo:=coalesce(to_jsonb(NEW)->>'id',to_jsonb(OLD)->>'id');
 INSERT INTO public.acesso_eventos(user_id,identificacao,evento,recurso,referencia) VALUES(uid,nome,'acao_administrativa',TG_TABLE_NAME||':'||TG_OP,alvo);
 END IF;
 RETURN coalesce(NEW,OLD);
END $$;
CREATE TRIGGER audit_owner_lojas AFTER UPDATE ON public.lojas FOR EACH ROW EXECUTE FUNCTION public.trg_auditoria_owner();
CREATE TRIGGER audit_owner_config AFTER UPDATE ON public.configuracoes FOR EACH ROW EXECUTE FUNCTION public.trg_auditoria_owner();
CREATE TRIGGER audit_owner_profiles AFTER UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.trg_auditoria_owner();
CREATE FUNCTION public.manter_monitoramento() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 WITH expiradas AS (
 UPDATE public.acesso_sessoes SET saida_em=expira_em,motivo_saida='expiracao' WHERE saida_em IS NULL AND expira_em<now() RETURNING *
 ) INSERT INTO public.acesso_eventos(user_id,evento,session_id,created_at) SELECT user_id,'expiracao',id,saida_em FROM expiradas;
 DELETE FROM public.acesso_eventos WHERE created_at < now()-interval '180 days';
 DELETE FROM public.acesso_sessoes WHERE entrada_em < now()-interval '180 days';
END $$;
REVOKE ALL ON FUNCTION public.manter_monitoramento() FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.manter_monitoramento() TO service_role;
SELECT cron.schedule('monitoramento-retencao-180d','17 * * * *','select public.manter_monitoramento()');