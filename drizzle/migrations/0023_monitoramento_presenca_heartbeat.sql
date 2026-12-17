-- Registra a primeira entrada de cada sessão e mantém a presença enquanto o usuário estiver autenticado.
CREATE OR REPLACE FUNCTION public.registrar_presenca(
 p_dispositivo text,
 p_navegador text,
 p_sistema text,
 p_sair boolean DEFAULT false
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
 sid uuid := (auth.jwt()->>'session_id')::uuid;
 uid uuid := auth.uid();
 exp timestamptz := to_timestamp((auth.jwt()->>'exp')::double precision);
 nome text;
 sessao_nova uuid;
BEGIN
 IF uid IS NULL OR sid IS NULL OR NOT public.is_active_staff() THEN
  RAISE EXCEPTION 'Acesso não autorizado';
 END IF;
 SELECT usuario INTO nome FROM public.profiles WHERE id=uid;
 INSERT INTO public.acesso_sessoes(id,user_id,expira_em,dispositivo,navegador,sistema)
 VALUES(sid,uid,exp,left(p_dispositivo,40),left(p_navegador,40),left(p_sistema,40))
 ON CONFLICT(id) DO NOTHING
 RETURNING id INTO sessao_nova;

 IF sessao_nova IS NOT NULL THEN
  INSERT INTO public.acesso_eventos(user_id,identificacao,evento,session_id,dispositivo,navegador,sistema)
  VALUES(uid,coalesce(nome,''),'login_sucesso',sid,left(p_dispositivo,40),left(p_navegador,40),left(p_sistema,40));
 ELSE
  UPDATE public.acesso_sessoes SET ultima_presenca=now(),expira_em=exp
  WHERE id=sid AND user_id=uid AND saida_em IS NULL;
  IF NOT FOUND THEN RETURN; END IF;
 END IF;

 IF p_sair THEN
  UPDATE public.acesso_sessoes SET saida_em=now(),motivo_saida='logout'
  WHERE id=sid AND user_id=uid AND saida_em IS NULL;
  IF FOUND THEN
   INSERT INTO public.acesso_eventos(user_id,identificacao,evento,session_id)
   VALUES(uid,coalesce(nome,''),'logout',sid);
  END IF;
 END IF;
END $$;
