-- Configuração global da automação; credenciais ficam fora do banco.
ALTER TABLE public.configuracoes
  ADD COLUMN whatsapp_grupo_ativo boolean NOT NULL DEFAULT false,
  ADD COLUMN whatsapp_grupo_id text,
  ADD COLUMN whatsapp_grupo_nome text,
  ADD COLUMN whatsapp_provedor text NOT NULL DEFAULT 'nao_configurado',
  ADD COLUMN whatsapp_conexao_status text NOT NULL DEFAULT 'desconectado',
  ADD COLUMN whatsapp_ultimo_erro text,
  ADD COLUMN whatsapp_ultima_mensagem_em timestamptz,
  ADD COLUMN cobranca_intervalo_horas integer NOT NULL DEFAULT 24 CHECK (cobranca_intervalo_horas BETWEEN 1 AND 720),
  ADD COLUMN escalacao_horas integer NOT NULL DEFAULT 48 CHECK (escalacao_horas BETWEEN 1 AND 720),
  ADD COLUMN whatsapp_individual_complementar boolean NOT NULL DEFAULT true;

ALTER TABLE public.whatsapp_envios
  ADD COLUMN pendencia_id uuid,
  ADD COLUMN destino_tipo text NOT NULL DEFAULT 'individual' CHECK (destino_tipo IN ('individual','grupo')),
  ADD COLUMN grupo_id text,
  ADD COLUMN grupo_nome text,
  ADD COLUMN provedor text NOT NULL DEFAULT 'meta',
  ADD COLUMN chave_dedupe text;
CREATE UNIQUE INDEX whatsapp_envios_dedupe_key ON public.whatsapp_envios(chave_dedupe) WHERE chave_dedupe IS NOT NULL;
CREATE INDEX whatsapp_envios_pendencia_idx ON public.whatsapp_envios(pendencia_id);
CREATE INDEX whatsapp_envios_grupo_idx ON public.whatsapp_envios(destino_tipo,status,created_at DESC);

CREATE TABLE public.alerta_pendencias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  alerta_id uuid NOT NULL UNIQUE REFERENCES public.alertas(id) ON DELETE CASCADE,
  store_id uuid NOT NULL REFERENCES public.lojas(id),
  status text NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta','resolvida')),
  responsavel_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  responsavel_nome text NOT NULL DEFAULT 'Não informado',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  resolvida_em timestamptz,
  resolvido_por uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  resolvido_por_nome text,
  acao_resolucao text CHECK (acao_resolucao IS NULL OR acao_resolucao IN ('retirada','transferencia','outra')),
  retirado boolean,
  transferido boolean,
  observacoes text,
  ultima_cobranca_em timestamptz,
  proxima_cobranca_em timestamptz,
  cobrancas integer NOT NULL DEFAULT 0,
  escalada_em timestamptz
);
CREATE INDEX alerta_pendencias_fila_idx ON public.alerta_pendencias(status,proxima_cobranca_em);
CREATE INDEX alerta_pendencias_loja_idx ON public.alerta_pendencias(store_id,created_at DESC);
CREATE INDEX alerta_pendencias_responsavel_idx ON public.alerta_pendencias(responsavel_id);
GRANT SELECT ON public.alerta_pendencias TO authenticated;
GRANT ALL ON public.alerta_pendencias TO service_role;
ALTER TABLE public.alerta_pendencias ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Equipe vê pendências da loja" ON public.alerta_pendencias FOR SELECT TO authenticated
  USING (public.pode_acessar_loja(store_id));

CREATE TABLE public.pendencia_eventos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pendencia_id uuid NOT NULL REFERENCES public.alerta_pendencias(id) ON DELETE CASCADE,
  store_id uuid NOT NULL REFERENCES public.lojas(id),
  tipo text NOT NULL,
  descricao text NOT NULL,
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  user_nome text,
  dados jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pendencia_eventos_pendencia_idx ON public.pendencia_eventos(pendencia_id,created_at DESC);
CREATE INDEX pendencia_eventos_loja_idx ON public.pendencia_eventos(store_id,created_at DESC);
GRANT SELECT ON public.pendencia_eventos TO authenticated;
GRANT ALL ON public.pendencia_eventos TO service_role;
ALTER TABLE public.pendencia_eventos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Equipe vê eventos de pendências da loja" ON public.pendencia_eventos FOR SELECT TO authenticated
  USING (public.pode_acessar_loja(store_id));

ALTER TABLE public.whatsapp_envios
  ADD CONSTRAINT whatsapp_envios_pendencia_fk FOREIGN KEY (pendencia_id) REFERENCES public.alerta_pendencias(id) ON DELETE SET NULL;

-- Deriva e protege a unidade também nas novas tabelas e nos envios de grupo.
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
  ELSIF v_t = 'alerta_pendencias' THEN
    SELECT store_id INTO v_pai FROM public.alertas WHERE id = new.alerta_id;
  ELSIF v_t = 'pendencia_eventos' THEN
    SELECT store_id INTO v_pai FROM public.alerta_pendencias WHERE id = new.pendencia_id;
  ELSIF v_t = 'whatsapp_envios' THEN
    SELECT store_id INTO v_pai FROM public.lotes WHERE id = new.lote_id;
    IF v_pai IS NULL THEN SELECT store_id INTO v_pai FROM public.alerta_pendencias WHERE id = new.pendencia_id; END IF;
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
CREATE TRIGGER a_definir_loja BEFORE INSERT OR UPDATE OF store_id ON public.alerta_pendencias
  FOR EACH ROW EXECUTE FUNCTION public.trg_definir_loja();
CREATE TRIGGER a_definir_loja BEFORE INSERT OR UPDATE OF store_id ON public.pendencia_eventos
  FOR EACH ROW EXECUTE FUNCTION public.trg_definir_loja();

CREATE OR REPLACE FUNCTION public.trg_criar_pendencia()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_responsavel uuid; v_nome text; v_horas integer;
BEGIN
  SELECT l.created_by, coalesce(p.nome_completo,'Não informado') INTO v_responsavel,v_nome
    FROM public.lotes l LEFT JOIN public.profiles p ON p.id=l.created_by WHERE l.id=new.lote_id;
  SELECT cobranca_intervalo_horas INTO v_horas FROM public.configuracoes WHERE id=1;
  INSERT INTO public.alerta_pendencias(alerta_id,store_id,responsavel_id,responsavel_nome,proxima_cobranca_em)
    VALUES(new.id,new.store_id,v_responsavel,coalesce(v_nome,'Não informado'),now()+make_interval(hours => coalesce(v_horas,24)))
    ON CONFLICT (alerta_id) DO NOTHING;
  RETURN new;
END $$;
CREATE TRIGGER a_criar_pendencia AFTER INSERT ON public.alertas FOR EACH ROW EXECUTE FUNCTION public.trg_criar_pendencia();

-- Preserva os alertas existentes e inicia sua cobrança somente após o intervalo configurado.
INSERT INTO public.alerta_pendencias(alerta_id,store_id,responsavel_id,responsavel_nome,proxima_cobranca_em)
SELECT a.id,a.store_id,l.created_by,coalesce(p.nome_completo,'Não informado'),now()+make_interval(hours => c.cobranca_intervalo_horas)
FROM public.alertas a
JOIN public.lotes l ON l.id=a.lote_id
LEFT JOIN public.profiles p ON p.id=l.created_by
CROSS JOIN public.configuracoes c
WHERE c.id=1
ON CONFLICT (alerta_id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.resolver_pendencia(
  p_id uuid,p_acao text,p_retirado boolean,p_transferido boolean,p_obs text
) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v record; v_total integer;
BEGIN
  IF NOT public.is_active_staff() THEN RAISE EXCEPTION 'Acesso permitido somente à equipe ativa.' USING ERRCODE='42501'; END IF;
  IF p_acao NOT IN ('retirada','transferencia','outra') THEN RAISE EXCEPTION 'Escolha uma providência válida.'; END IF;
  IF length(trim(coalesce(p_obs,''))) < 2 THEN RAISE EXCEPTION 'Descreva a providência tomada.'; END IF;
  SELECT p.id,p.store_id,a.lote_id INTO v FROM public.alerta_pendencias p JOIN public.alertas a ON a.id=p.alerta_id
    WHERE p.id=p_id FOR UPDATE OF p;
  IF v.id IS NULL THEN RAISE EXCEPTION 'Pendência não encontrada.'; END IF;
  IF NOT public.pode_acessar_loja(v.store_id) THEN
    PERFORM public._acesso_negado('resolver_outra_loja','alerta_pendencias',p_id::text,v.store_id);
    RAISE EXCEPTION 'Pendência não encontrada.';
  END IF;
  WITH resolvidas AS (
    UPDATE public.alerta_pendencias p SET status='resolvida',resolvida_em=now(),resolvido_por=auth.uid(),
      resolvido_por_nome=public._ator_nome(),acao_resolucao=p_acao,retirado=p_retirado,transferido=p_transferido,
      observacoes=trim(p_obs),proxima_cobranca_em=NULL,updated_at=now()
    FROM public.alertas a
    WHERE a.id=p.alerta_id AND a.lote_id=v.lote_id AND p.status='aberta'
    RETURNING p.id,p.store_id
  ), eventos AS (
    INSERT INTO public.pendencia_eventos(pendencia_id,store_id,tipo,descricao,user_id,user_nome,dados)
    SELECT id,store_id,'resolucao','Pendência resolvida: '||trim(p_obs),auth.uid(),public._ator_nome(),
      jsonb_build_object('acao',p_acao,'retirado',p_retirado,'transferido',p_transferido)
    FROM resolvidas RETURNING pendencia_id
  ) SELECT count(*) INTO v_total FROM resolvidas;
  IF v_total=0 THEN RAISE EXCEPTION 'Esta pendência já foi resolvida.'; END IF;
  RETURN v_total;
END $$;
REVOKE ALL ON FUNCTION public.resolver_pendencia(uuid,text,boolean,boolean,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.resolver_pendencia(uuid,text,boolean,boolean,text) TO authenticated;
