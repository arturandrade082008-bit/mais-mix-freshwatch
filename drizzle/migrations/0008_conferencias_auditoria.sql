ALTER TABLE public.produtos ADD COLUMN IF NOT EXISTS custo_unitario numeric CHECK (custo_unitario IS NULL OR custo_unitario >= 0);

CREATE TABLE public.conferencias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id),
  user_nome text NOT NULL DEFAULT '',
  setor_id uuid NOT NULL REFERENCES public.setores(id),
  setor_nome text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'em_andamento' CHECK (status IN ('pendente','em_andamento','aguardando_aprovacao','aprovada','necessita_correcao')),
  solicitada_por uuid,
  origem_id uuid REFERENCES public.conferencias(id),
  iniciada_em timestamptz,
  finalizada_em timestamptz,
  observacoes text,
  revisado_por uuid,
  revisado_por_nome text,
  revisado_em timestamptz,
  observacao_gestor text,
  ia_resumo jsonb,
  ia_analisada_em timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX conferencias_setor_idx ON public.conferencias(setor_id, created_at DESC);
CREATE INDEX conferencias_user_idx ON public.conferencias(user_id, created_at DESC);
-- Uma única conferência em andamento por funcionário e setor
CREATE UNIQUE INDEX conferencias_uma_ativa ON public.conferencias(user_id, setor_id) WHERE status = 'em_andamento';

CREATE TABLE public.conferencia_fotos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conferencia_id uuid NOT NULL REFERENCES public.conferencias(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  storage_path text NOT NULL UNIQUE,
  tamanho_bytes integer,
  largura integer,
  altura integer,
  ia_analise jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX conferencia_fotos_conf_idx ON public.conferencia_fotos(conferencia_id);

CREATE TABLE public.conferencia_eventos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conferencia_id uuid NOT NULL REFERENCES public.conferencias(id) ON DELETE CASCADE,
  user_id uuid,
  user_nome text NOT NULL DEFAULT '',
  acao text NOT NULL,
  detalhes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX conferencia_eventos_conf_idx ON public.conferencia_eventos(conferencia_id, created_at);

CREATE TABLE public.notificacoes_internas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  titulo text NOT NULL,
  mensagem text NOT NULL,
  conferencia_id uuid REFERENCES public.conferencias(id) ON DELETE CASCADE,
  lida boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notificacoes_internas_user_idx ON public.notificacoes_internas(user_id, lida, created_at DESC);

GRANT SELECT ON public.conferencias TO authenticated;
GRANT SELECT, INSERT ON public.conferencia_fotos TO authenticated;
GRANT SELECT ON public.conferencia_eventos TO authenticated;
GRANT SELECT, UPDATE (lida) ON public.notificacoes_internas TO authenticated;
GRANT ALL ON public.conferencias, public.conferencia_fotos, public.conferencia_eventos, public.notificacoes_internas TO service_role;

ALTER TABLE public.conferencias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conferencia_fotos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conferencia_eventos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notificacoes_internas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Ver própria conferência ou gestor" ON public.conferencias FOR SELECT TO authenticated
  USING ((SELECT public.is_active_staff()) AND (user_id = (SELECT auth.uid()) OR public.is_gestor((SELECT auth.uid()))));

CREATE POLICY "Ver fotos da própria conferência ou gestor" ON public.conferencia_fotos FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.conferencias c WHERE c.id = conferencia_id
    AND (SELECT public.is_active_staff()) AND (c.user_id = (SELECT auth.uid()) OR public.is_gestor((SELECT auth.uid())))));
CREATE POLICY "Enviar foto na própria conferência aberta" ON public.conferencia_fotos FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND (SELECT public.is_active_staff())
    AND storage_path LIKE (SELECT auth.uid())::text || '/%'
    AND EXISTS (SELECT 1 FROM public.conferencias c WHERE c.id = conferencia_id AND c.user_id = (SELECT auth.uid()) AND c.status = 'em_andamento'));

CREATE POLICY "Ver histórico da própria conferência ou gestor" ON public.conferencia_eventos FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.conferencias c WHERE c.id = conferencia_id
    AND (c.user_id = (SELECT auth.uid()) OR public.is_gestor((SELECT auth.uid())))));

CREATE POLICY "Ver próprios avisos" ON public.notificacoes_internas FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "Marcar próprio aviso como lido" ON public.notificacoes_internas FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));

-- Registro interno de eventos
CREATE OR REPLACE FUNCTION public._conf_evento(p_conf uuid, p_acao text, p_det text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.conferencia_eventos(conferencia_id, user_id, user_nome, acao, detalhes)
  VALUES (p_conf, auth.uid(), public._ator_nome(), p_acao, p_det);
$$;
REVOKE ALL ON FUNCTION public._conf_evento(uuid, text, text) FROM PUBLIC, anon, authenticated;

-- Iniciar conferência (ou retomar uma pendente/solicitada)
CREATE OR REPLACE FUNCTION public.iniciar_conferencia(p_setor uuid, p_pendente uuid DEFAULT NULL) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid; v_setor text; v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT public.is_active_staff() THEN RAISE EXCEPTION 'Acesso não autorizado.'; END IF;
  SELECT nome INTO v_setor FROM public.setores WHERE id = p_setor;
  IF v_setor IS NULL THEN RAISE EXCEPTION 'Setor inválido.'; END IF;
  SELECT id INTO v_id FROM public.conferencias WHERE user_id = v_uid AND setor_id = p_setor AND status = 'em_andamento';
  IF v_id IS NOT NULL THEN RETURN v_id; END IF;
  IF p_pendente IS NOT NULL THEN
    UPDATE public.conferencias SET status = 'em_andamento', iniciada_em = now(), updated_at = now()
      WHERE id = p_pendente AND user_id = v_uid AND setor_id = p_setor AND status = 'pendente' RETURNING id INTO v_id;
    IF v_id IS NULL THEN RAISE EXCEPTION 'Conferência pendente não encontrada.'; END IF;
  ELSE
    INSERT INTO public.conferencias(user_id, user_nome, setor_id, setor_nome, status, iniciada_em)
      VALUES (v_uid, public._ator_nome(), p_setor, v_setor, 'em_andamento', now()) RETURNING id INTO v_id;
  END IF;
  PERFORM public._conf_evento(v_id, 'iniciada', 'Conferência iniciada no setor ' || v_setor);
  RETURN v_id;
END $$;

-- Finalizar: só com pelo menos uma foto armazenada
CREATE OR REPLACE FUNCTION public.finalizar_conferencia(p_id uuid, p_obs text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_fotos int;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.conferencias WHERE id = p_id AND user_id = auth.uid() AND status = 'em_andamento') THEN
    RAISE EXCEPTION 'Conferência não está em andamento.';
  END IF;
  SELECT count(*) INTO v_fotos FROM public.conferencia_fotos f
    JOIN storage.objects o ON o.bucket_id = 'conferencias' AND o.name = f.storage_path
    WHERE f.conferencia_id = p_id;
  IF v_fotos = 0 THEN RAISE EXCEPTION 'Envie pelo menos uma foto antes de finalizar.'; END IF;
  UPDATE public.conferencias SET status = 'aguardando_aprovacao', finalizada_em = now(),
    observacoes = nullif(trim(coalesce(p_obs, '')), ''), updated_at = now() WHERE id = p_id;
  PERFORM public._conf_evento(p_id, 'finalizada', v_fotos || ' foto(s) enviada(s)');
END $$;

-- Gerência: aprovar, pedir correção
CREATE OR REPLACE FUNCTION public.revisar_conferencia(p_id uuid, p_decisao text, p_obs text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.conferencias;
BEGIN
  IF NOT public.is_gestor(auth.uid()) OR NOT public.is_active_staff() THEN RAISE EXCEPTION 'Apenas a gerência pode revisar conferências.'; END IF;
  IF p_decisao NOT IN ('aprovada', 'necessita_correcao') THEN RAISE EXCEPTION 'Decisão inválida.'; END IF;
  IF p_decisao = 'necessita_correcao' AND length(trim(coalesce(p_obs, ''))) < 3 THEN RAISE EXCEPTION 'Explique o que precisa ser corrigido.'; END IF;
  SELECT * INTO c FROM public.conferencias WHERE id = p_id FOR UPDATE;
  IF c.id IS NULL OR c.status NOT IN ('aguardando_aprovacao', 'aprovada', 'necessita_correcao') THEN RAISE EXCEPTION 'Esta conferência ainda não foi finalizada.'; END IF;
  UPDATE public.conferencias SET status = p_decisao, revisado_por = auth.uid(), revisado_por_nome = public._ator_nome(),
    revisado_em = now(), observacao_gestor = nullif(trim(coalesce(p_obs, '')), ''), updated_at = now() WHERE id = p_id;
  PERFORM public._conf_evento(p_id, CASE WHEN p_decisao = 'aprovada' THEN 'aprovada' ELSE 'reprovada' END, nullif(trim(coalesce(p_obs, '')), ''));
  IF p_decisao = 'necessita_correcao' THEN
    INSERT INTO public.notificacoes_internas(user_id, titulo, mensagem, conferencia_id)
      VALUES (c.user_id, 'Conferência precisa de correção', 'Setor ' || c.setor_nome || ': ' || trim(p_obs), p_id);
  END IF;
END $$;

-- Gerência: solicitar nova conferência a um funcionário
CREATE OR REPLACE FUNCTION public.solicitar_conferencia(p_setor uuid, p_funcionario uuid, p_obs text, p_origem uuid DEFAULT NULL) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid; v_setor text; v_nome text;
BEGIN
  IF NOT public.is_gestor(auth.uid()) OR NOT public.is_active_staff() THEN RAISE EXCEPTION 'Apenas a gerência pode solicitar conferências.'; END IF;
  SELECT nome INTO v_setor FROM public.setores WHERE id = p_setor;
  SELECT nome_completo INTO v_nome FROM public.profiles WHERE id = p_funcionario AND ativo;
  IF v_setor IS NULL OR v_nome IS NULL THEN RAISE EXCEPTION 'Setor ou funcionário inválido.'; END IF;
  SELECT id INTO v_id FROM public.conferencias WHERE user_id = p_funcionario AND setor_id = p_setor AND status = 'pendente';
  IF v_id IS NOT NULL THEN RAISE EXCEPTION 'Já existe uma conferência pendente deste setor para este funcionário.'; END IF;
  INSERT INTO public.conferencias(user_id, user_nome, setor_id, setor_nome, status, solicitada_por, origem_id, observacao_gestor)
    VALUES (p_funcionario, v_nome, p_setor, v_setor, 'pendente', auth.uid(), p_origem, nullif(trim(coalesce(p_obs, '')), '')) RETURNING id INTO v_id;
  PERFORM public._conf_evento(v_id, 'solicitada', nullif(trim(coalesce(p_obs, '')), ''));
  IF p_origem IS NOT NULL THEN PERFORM public._conf_evento(p_origem, 'nova_conferencia_solicitada', 'Nova conferência solicitada'); END IF;
  INSERT INTO public.notificacoes_internas(user_id, titulo, mensagem, conferencia_id)
    VALUES (p_funcionario, 'Nova conferência solicitada', 'Setor ' || v_setor || coalesce(': ' || nullif(trim(coalesce(p_obs, '')), ''), ''), v_id);
  RETURN v_id;
END $$;

-- Gerência: observação sem mudar status
CREATE OR REPLACE FUNCTION public.comentar_conferencia(p_id uuid, p_obs text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_gestor(auth.uid()) THEN RAISE EXCEPTION 'Apenas a gerência pode comentar.'; END IF;
  IF length(trim(coalesce(p_obs, ''))) < 2 THEN RAISE EXCEPTION 'Escreva a observação.'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.conferencias WHERE id = p_id) THEN RAISE EXCEPTION 'Conferência não encontrada.'; END IF;
  PERFORM public._conf_evento(p_id, 'observacao', trim(p_obs));
END $$;

REVOKE ALL ON FUNCTION public.iniciar_conferencia(uuid, uuid), public.finalizar_conferencia(uuid, text),
  public.revisar_conferencia(uuid, text, text), public.solicitar_conferencia(uuid, uuid, text, uuid), public.comentar_conferencia(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.iniciar_conferencia(uuid, uuid), public.finalizar_conferencia(uuid, text),
  public.revisar_conferencia(uuid, text, text), public.solicitar_conferencia(uuid, uuid, text, uuid), public.comentar_conferencia(uuid, text) TO authenticated;

-- Fotos privadas: pasta = id do funcionário
CREATE POLICY "Funcionário envia fotos na própria pasta" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'conferencias' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text AND (SELECT public.is_active_staff()));
CREATE POLICY "Ver fotos próprias ou gestor" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'conferencias' AND (SELECT public.is_active_staff())
    AND ((storage.foldername(name))[1] = (SELECT auth.uid())::text OR public.is_gestor((SELECT auth.uid()))));