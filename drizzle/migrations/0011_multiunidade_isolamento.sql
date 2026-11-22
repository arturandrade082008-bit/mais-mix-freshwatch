-- ===== Perfis: vínculo de loja =====
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS store_id uuid REFERENCES public.lojas(id);
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS loja_atual_id uuid REFERENCES public.lojas(id);
UPDATE public.profiles SET store_id = (SELECT id FROM public.lojas WHERE codigo = 'bosque') WHERE store_id IS NULL;

-- ===== Funções de acesso =====
CREATE OR REPLACE FUNCTION public.is_owner()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles r JOIN public.profiles p ON p.id = r.user_id
    WHERE r.user_id = auth.uid() AND r.role = 'owner'::public.app_role AND p.ativo)
$$;

CREATE OR REPLACE FUNCTION public.is_active_staff()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles p JOIN public.user_roles r ON r.user_id = p.id
    WHERE p.id = auth.uid() AND p.ativo = true
      AND r.role IN ('owner'::public.app_role,'admin'::public.app_role,'gerencia'::public.app_role,'funcionario'::public.app_role))
$$;

CREATE OR REPLACE FUNCTION public.is_gestor(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role in ('owner','admin','gerencia'))
$$;

CREATE OR REPLACE FUNCTION public.minha_loja()
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN public.is_owner() THEN p.loja_atual_id ELSE p.store_id END
  FROM public.profiles p WHERE p.id = auth.uid()
$$;

CREATE OR REPLACE FUNCTION public.pode_acessar_loja(p_loja uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p_loja IS NOT NULL AND public.is_active_staff() AND (
    CASE WHEN public.is_owner()
      THEN (SELECT loja_atual_id IS NULL OR loja_atual_id = p_loja FROM public.profiles WHERE id = auth.uid())
      ELSE (SELECT store_id = p_loja FROM public.profiles WHERE id = auth.uid())
    END)
$$;

-- ===== Auditoria de acesso negado =====
CREATE TABLE public.acessos_negados (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  user_id uuid,
  user_nome text NOT NULL,
  store_id uuid REFERENCES public.lojas(id),
  loja_alvo uuid REFERENCES public.lojas(id),
  acao text NOT NULL,
  recurso text NOT NULL,
  referencia text
);
GRANT SELECT ON public.acessos_negados TO authenticated;
GRANT ALL ON public.acessos_negados TO service_role;
ALTER TABLE public.acessos_negados ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Proprietário consulta acessos negados" ON public.acessos_negados FOR SELECT TO authenticated USING (public.is_owner());

CREATE OR REPLACE FUNCTION public._acesso_negado(p_acao text, p_recurso text, p_ref text, p_alvo uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.acessos_negados(user_id, user_nome, store_id, loja_alvo, acao, recurso, referencia)
  VALUES (auth.uid(), public._ator_nome(), (SELECT store_id FROM public.profiles WHERE id = auth.uid()), p_alvo, p_acao, p_recurso, p_ref);
$$;

-- ===== store_id nas tabelas da loja =====
DO $$
DECLARE t text; v_bosque uuid := (SELECT id FROM public.lojas WHERE codigo = 'bosque');
BEGIN
  FOREACH t IN ARRAY ARRAY['produtos','lotes','providencias','alertas','atividades','conferencias','conferencia_fotos',
    'conferencia_eventos','notificacoes_internas','whatsapp_responsaveis','whatsapp_envios','whatsapp_aberturas'] LOOP
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS store_id uuid REFERENCES public.lojas(id)', t);
    EXECUTE format('UPDATE public.%I SET store_id = %L WHERE store_id IS NULL', t, v_bosque);
    EXECUTE format('ALTER TABLE public.%I ALTER COLUMN store_id SET NOT NULL', t);
    EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I(store_id)', t || '_store_idx', t);
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.trg_definir_loja()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_pai uuid; v_uid uuid := auth.uid(); v_req uuid;
BEGIN
  IF tg_op = 'UPDATE' THEN
    IF new.store_id IS DISTINCT FROM old.store_id THEN
      IF v_uid IS NOT NULL THEN PERFORM public._acesso_negado('alterar_loja', tg_table_name, old.id::text, new.store_id); END IF;
      new.store_id := old.store_id;
    END IF;
    RETURN new;
  END IF;
  v_req := new.store_id;
  IF tg_table_name = 'lotes' THEN SELECT store_id INTO v_pai FROM public.produtos WHERE id = new.produto_id;
  ELSIF tg_table_name IN ('providencias','alertas') THEN SELECT store_id INTO v_pai FROM public.lotes WHERE id = new.lote_id;
  ELSIF tg_table_name = 'whatsapp_envios' THEN
    SELECT store_id INTO v_pai FROM public.lotes WHERE id = new.lote_id;
    IF v_pai IS NULL THEN SELECT store_id INTO v_pai FROM public.whatsapp_responsaveis WHERE id = new.responsavel_id; END IF;
  ELSIF tg_table_name = 'whatsapp_aberturas' THEN SELECT store_id INTO v_pai FROM public.whatsapp_responsaveis WHERE id = new.responsavel_id;
  ELSIF tg_table_name IN ('conferencia_fotos','conferencia_eventos') THEN SELECT store_id INTO v_pai FROM public.conferencias WHERE id = new.conferencia_id;
  ELSIF tg_table_name = 'notificacoes_internas' THEN
    IF new.conferencia_id IS NOT NULL THEN SELECT store_id INTO v_pai FROM public.conferencias WHERE id = new.conferencia_id; END IF;
    IF v_pai IS NULL THEN SELECT store_id INTO v_pai FROM public.profiles WHERE id = new.user_id; END IF;
  ELSIF tg_table_name = 'atividades' AND new.store_id IS NULL AND new.produto_id IS NOT NULL THEN
    SELECT store_id INTO v_pai FROM public.produtos WHERE id = new.produto_id;
  ELSIF tg_table_name = 'conferencias' AND NOT public.has_role(new.user_id, 'owner') THEN
    SELECT store_id INTO v_pai FROM public.profiles WHERE id = new.user_id;
  END IF;
  IF v_pai IS NOT NULL THEN new.store_id := v_pai;
  ELSIF new.store_id IS NULL OR (v_uid IS NOT NULL AND NOT public.is_owner()) THEN new.store_id := public.minha_loja();
  END IF;
  IF v_uid IS NOT NULL AND v_req IS NOT NULL AND v_req IS DISTINCT FROM new.store_id THEN
    PERFORM public._acesso_negado('gravar_outra_loja', tg_table_name, NULL, v_req);
  END IF;
  IF new.store_id IS NULL THEN RAISE EXCEPTION 'Selecione uma unidade antes de registrar.' USING ERRCODE = '22023'; END IF;
  IF v_uid IS NOT NULL AND public.is_active_staff() AND NOT public.pode_acessar_loja(new.store_id) THEN
    RAISE EXCEPTION 'Operação não permitida para esta unidade.' USING ERRCODE = '42501';
  END IF;
  RETURN new;
END $$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['produtos','lotes','providencias','alertas','atividades','conferencias','conferencia_fotos',
    'conferencia_eventos','notificacoes_internas','whatsapp_responsaveis','whatsapp_envios','whatsapp_aberturas'] LOOP
    EXECUTE format('CREATE TRIGGER a_definir_loja BEFORE INSERT OR UPDATE OF store_id ON public.%I FOR EACH ROW EXECUTE FUNCTION public.trg_definir_loja()', t);
  END LOOP;
END $$;

-- Perfis: vínculo só muda pelo proprietário; loja atual só pelo próprio proprietário
CREATE OR REPLACE FUNCTION public.trg_profiles_loja()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN new; END IF;
  IF new.store_id IS DISTINCT FROM old.store_id AND NOT public.is_owner() THEN
    PERFORM public._acesso_negado('alterar_vinculo', 'profiles', old.id::text, new.store_id);
    new.store_id := old.store_id;
  END IF;
  IF new.loja_atual_id IS DISTINCT FROM old.loja_atual_id AND NOT (public.is_owner() AND old.id = auth.uid()) THEN
    new.loja_atual_id := old.loja_atual_id;
  END IF;
  RETURN new;
END $$;
CREATE TRIGGER a_profiles_loja BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.trg_profiles_loja();

-- ===== Unicidade por loja =====
ALTER TABLE public.produtos DROP CONSTRAINT IF EXISTS produtos_ean_key;
CREATE UNIQUE INDEX produtos_loja_ean_key ON public.produtos(store_id, ean);
CREATE UNIQUE INDEX lotes_loja_produto_validade_key ON public.lotes(store_id, produto_id, data_validade);

-- ===== Perdas: valor financeiro =====
ALTER TABLE public.providencias ADD COLUMN IF NOT EXISTS custo_unitario numeric;
ALTER TABLE public.providencias ADD COLUMN IF NOT EXISTS valor_total numeric;
UPDATE public.providencias pv SET custo_unitario = p.custo_unitario, valor_total = p.custo_unitario * pv.quantidade
  FROM public.produtos p WHERE p.id = pv.produto_id AND pv.custo_unitario IS NULL AND p.custo_unitario IS NOT NULL;

CREATE OR REPLACE FUNCTION public.trg_providencias_before()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
declare v record;
begin
  select l.id, l.quantidade, l.data_validade, p.id as pid, p.nome, p.marca, p.ean, p.setor_id, p.custo_unitario, s.nome as setor into v
    from public.lotes l join public.produtos p on p.id = l.produto_id left join public.setores s on s.id = p.setor_id
    where l.id = new.lote_id for update of l;
  if v.id is null then raise exception 'Lote não encontrado.'; end if;
  if new.quantidade > v.quantidade then
    raise exception 'Quantidade retirada (%) maior que a disponível no lote (%).', trim_scale(new.quantidade), trim_scale(v.quantidade);
  end if;
  if new.data > public.hoje_sp() then raise exception 'A data da providência não pode estar no futuro.'; end if;
  if exists (select 1 from public.providencias x where x.lote_id = new.lote_id and x.motivo = new.motivo
      and x.quantidade = new.quantidade and x.data = new.data and x.user_id is not distinct from auth.uid()
      and x.created_at > now() - interval '2 minutes') then
    raise exception 'Este registro de perda acabou de ser feito. Verifique o histórico para não duplicar.';
  end if;
  new.produto_id := v.pid; new.produto_nome := v.nome; new.marca := v.marca; new.ean := v.ean;
  new.setor_id := v.setor_id; new.setor_nome := v.setor; new.data_validade := v.data_validade;
  new.custo_unitario := v.custo_unitario; new.valor_total := case when v.custo_unitario is null then null else v.custo_unitario * new.quantidade end;
  new.user_id := auth.uid(); new.user_nome := public._ator_nome();
  return new;
end $$;

-- ===== Lotes: entrada atômica (mesma validade soma) =====
CREATE OR REPLACE FUNCTION public.trg_lotes_before()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
begin
  if new.data_fabricacao is not null and new.data_fabricacao > new.data_validade then
    raise exception 'A data de fabricação não pode ser posterior à data de validade.';
  end if;
  if new.data_fabricacao is not null and new.data_fabricacao > public.hoje_sp() then
    raise exception 'A data de fabricação não pode estar no futuro.';
  end if;
  if new.data_validade < date '2000-01-01' or new.data_validade > date '2100-12-31' then
    raise exception 'Data de validade inválida.';
  end if;
  if tg_op = 'INSERT' then
    if auth.uid() is not null then new.created_by := auth.uid(); end if;
    new.quantidade_inicial := new.quantidade;
  else
    new.created_by := old.created_by;
    new.produto_id := old.produto_id;
    if coalesce(current_setting('app.entrada_lote', true), 'off') = 'on' then
      new.quantidade_inicial := old.quantidade_inicial + greatest(new.quantidade - old.quantidade, 0);
    else
      new.quantidade_inicial := old.quantidade_inicial;
    end if;
    new.updated_at := now();
    if auth.uid() is not null then new.updated_by := auth.uid(); end if;
  end if;
  return new;
end $$;

CREATE OR REPLACE FUNCTION public.trg_lotes_audit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
begin
  if tg_op = 'INSERT' then
    perform public._log('lote_cadastrado',
      'Cadastrou lote de {produto}: ' || trim_scale(new.quantidade) || ' un. com validade ' || to_char(new.data_validade,'DD/MM/YYYY'),
      new.produto_id, new.id, new.data_validade, new.quantidade,
      jsonb_build_object('codigo_lote', new.codigo_lote, 'data_fabricacao', new.data_fabricacao));
    return new;
  elsif tg_op = 'UPDATE' then
    if coalesce(current_setting('app.skip_lote_audit', true), 'off') = 'on' then return new; end if;
    if coalesce(current_setting('app.entrada_lote', true), 'off') = 'on' then
      perform public._log('entrada_somada',
        'Somou ' || trim_scale(new.quantidade - old.quantidade) || ' un. ao lote de {produto} com validade ' || to_char(new.data_validade,'DD/MM/YYYY') || ' (de ' || trim_scale(old.quantidade) || ' para ' || trim_scale(new.quantidade) || ')',
        new.produto_id, new.id, new.data_validade, new.quantidade,
        jsonb_build_object('de', old.quantidade, 'para', new.quantidade, 'adicionado', new.quantidade - old.quantidade));
      return new;
    end if;
    if new.data_validade is distinct from old.data_validade then
      perform public._log('validade_alterada',
        'Alterou a validade de {produto} de ' || to_char(old.data_validade,'DD/MM/YYYY') || ' para ' || to_char(new.data_validade,'DD/MM/YYYY'),
        new.produto_id, new.id, new.data_validade, new.quantidade, jsonb_build_object('de', old.data_validade, 'para', new.data_validade));
    end if;
    if new.quantidade is distinct from old.quantidade then
      perform public._log('quantidade_alterada',
        'Alterou a quantidade de {produto} de ' || trim_scale(old.quantidade) || ' para ' || trim_scale(new.quantidade),
        new.produto_id, new.id, new.data_validade, new.quantidade, jsonb_build_object('de', old.quantidade, 'para', new.quantidade));
    end if;
    if new.codigo_lote is distinct from old.codigo_lote or new.data_fabricacao is distinct from old.data_fabricacao or new.observacoes is distinct from old.observacoes then
      perform public._log('lote_editado', 'Editou dados do lote de {produto}', new.produto_id, new.id, new.data_validade, new.quantidade,
        jsonb_build_object('codigo_lote', jsonb_build_array(old.codigo_lote, new.codigo_lote),
                           'data_fabricacao', jsonb_build_array(old.data_fabricacao, new.data_fabricacao),
                           'observacoes', jsonb_build_array(old.observacoes, new.observacoes)));
    end if;
    return new;
  else
    perform public._log('lote_excluido',
      'Excluiu lote de {produto} (validade ' || to_char(old.data_validade,'DD/MM/YYYY') || ', ' || trim_scale(old.quantidade) || ' un.)',
      old.produto_id, null, old.data_validade, old.quantidade, '{}'::jsonb);
    return old;
  end if;
end $$;

CREATE OR REPLACE FUNCTION public.registrar_entrada(p_produto uuid, p_validade date, p_quantidade numeric,
  p_codigo_lote text DEFAULT NULL, p_fabricacao date DEFAULT NULL, p_obs text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_loja uuid; v_id uuid; v_novo boolean; v_qtd numeric;
BEGIN
  IF NOT public.is_active_staff() THEN RAISE EXCEPTION 'Acesso permitido somente à equipe ativa.' USING ERRCODE = '42501'; END IF;
  SELECT store_id INTO v_loja FROM public.produtos WHERE id = p_produto;
  IF v_loja IS NULL THEN RAISE EXCEPTION 'Produto não encontrado.'; END IF;
  IF NOT public.pode_acessar_loja(v_loja) THEN
    PERFORM public._acesso_negado('entrada_outra_loja', 'lotes', p_produto::text, v_loja);
    RETURN jsonb_build_object('erro', 'Produto não pertence à sua unidade.');
  END IF;
  IF p_validade IS NULL THEN RAISE EXCEPTION 'Informe a data de validade.'; END IF;
  IF p_quantidade IS NULL OR p_quantidade <= 0 OR p_quantidade > 1000000 THEN RAISE EXCEPTION 'Quantidade inválida.'; END IF;
  PERFORM set_config('app.entrada_lote', 'on', true);
  INSERT INTO public.lotes(store_id, produto_id, data_validade, quantidade, codigo_lote, data_fabricacao, observacoes)
  VALUES (v_loja, p_produto, p_validade, p_quantidade, nullif(trim(p_codigo_lote),''), p_fabricacao, nullif(trim(p_obs),''))
  ON CONFLICT (store_id, produto_id, data_validade) DO UPDATE SET quantidade = public.lotes.quantidade + EXCLUDED.quantidade
  RETURNING id, (xmax = 0), quantidade INTO v_id, v_novo, v_qtd;
  PERFORM set_config('app.entrada_lote', 'off', true);
  RETURN jsonb_build_object('lote_id', v_id, 'novo', v_novo, 'quantidade', v_qtd);
END $$;

-- Exclusão de produto: guarda a loja no histórico
CREATE OR REPLACE FUNCTION public.trg_produtos_audit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
declare v_ch jsonb := '{}'::jsonb; v_s_old text; v_s_new text;
begin
  if tg_op = 'INSERT' then
    perform public._log('produto_cadastrado', 'Cadastrou o produto {produto}', new.id, null, null, null,
      jsonb_build_object('categoria', new.categoria, 'unidade', new.unidade_medida));
    return new;
  elsif tg_op = 'UPDATE' then
    if new.nome is distinct from old.nome then v_ch := v_ch || jsonb_build_object('Nome', jsonb_build_array(old.nome, new.nome)); end if;
    if new.marca is distinct from old.marca then v_ch := v_ch || jsonb_build_object('Marca', jsonb_build_array(old.marca, new.marca)); end if;
    if new.categoria is distinct from old.categoria then v_ch := v_ch || jsonb_build_object('Categoria', jsonb_build_array(old.categoria, new.categoria)); end if;
    if new.ean is distinct from old.ean then v_ch := v_ch || jsonb_build_object('Código de barras', jsonb_build_array(old.ean, new.ean)); end if;
    if new.unidade_medida is distinct from old.unidade_medida then v_ch := v_ch || jsonb_build_object('Unidade', jsonb_build_array(old.unidade_medida, new.unidade_medida)); end if;
    if new.observacoes is distinct from old.observacoes then v_ch := v_ch || jsonb_build_object('Observações', jsonb_build_array(old.observacoes, new.observacoes)); end if;
    if new.custo_unitario is distinct from old.custo_unitario then v_ch := v_ch || jsonb_build_object('Custo unitário', jsonb_build_array(old.custo_unitario, new.custo_unitario)); end if;
    if new.setor_id is distinct from old.setor_id then
      select nome into v_s_old from public.setores where id = old.setor_id;
      select nome into v_s_new from public.setores where id = new.setor_id;
      v_ch := v_ch || jsonb_build_object('Setor', jsonb_build_array(v_s_old, v_s_new));
    end if;
    if v_ch <> '{}'::jsonb then
      perform public._log('produto_editado', 'Editou o produto {produto}', new.id, null, null, null, jsonb_build_object('alteracoes', v_ch));
    end if;
    return new;
  else
    select nome into v_s_old from public.setores where id = old.setor_id;
    insert into public.atividades(store_id,user_id,user_nome,acao,descricao,produto_id,produto_nome,marca,ean,setor_id,setor_nome,detalhes)
    values (old.store_id, auth.uid(), public._ator_nome(), 'produto_excluido', 'Excluiu o produto ' || old.nome || ' e todos os seus lotes',
      old.id, old.nome, old.marca, old.ean, old.setor_id, v_s_old, jsonb_build_object('categoria', old.categoria));
    return old;
  end if;
end $$;

-- ===== Conferências: validação de loja nas funções =====
CREATE OR REPLACE FUNCTION public.iniciar_conferencia(p_setor uuid, p_pendente uuid DEFAULT NULL::uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid; v_setor text; v_uid uuid := auth.uid(); v_loja uuid := public.minha_loja();
BEGIN
  IF v_uid IS NULL OR NOT public.is_active_staff() THEN RAISE EXCEPTION 'Acesso não autorizado.'; END IF;
  IF v_loja IS NULL THEN RAISE EXCEPTION 'Selecione uma unidade antes de iniciar a conferência.'; END IF;
  SELECT nome INTO v_setor FROM public.setores WHERE id = p_setor;
  IF v_setor IS NULL THEN RAISE EXCEPTION 'Setor inválido.'; END IF;
  SELECT id INTO v_id FROM public.conferencias WHERE user_id = v_uid AND setor_id = p_setor AND store_id = v_loja AND status = 'em_andamento';
  IF v_id IS NOT NULL THEN RETURN v_id; END IF;
  IF p_pendente IS NOT NULL THEN
    UPDATE public.conferencias SET status = 'em_andamento', iniciada_em = now(), updated_at = now()
      WHERE id = p_pendente AND user_id = v_uid AND setor_id = p_setor AND status = 'pendente' RETURNING id INTO v_id;
    IF v_id IS NULL THEN RAISE EXCEPTION 'Conferência pendente não encontrada.'; END IF;
  ELSE
    INSERT INTO public.conferencias(store_id, user_id, user_nome, setor_id, setor_nome, status, iniciada_em)
      VALUES (v_loja, v_uid, public._ator_nome(), p_setor, v_setor, 'em_andamento', now()) RETURNING id INTO v_id;
  END IF;
  PERFORM public._conf_evento(v_id, 'iniciada', 'Conferência iniciada no setor ' || v_setor);
  RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION public.revisar_conferencia(p_id uuid, p_decisao text, p_obs text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.conferencias;
BEGIN
  IF NOT public.is_gestor(auth.uid()) OR NOT public.is_active_staff() THEN RAISE EXCEPTION 'Apenas a gerência pode revisar conferências.'; END IF;
  IF p_decisao NOT IN ('aprovada', 'necessita_correcao') THEN RAISE EXCEPTION 'Decisão inválida.'; END IF;
  IF p_decisao = 'necessita_correcao' AND length(trim(coalesce(p_obs, ''))) < 3 THEN RAISE EXCEPTION 'Explique o que precisa ser corrigido.'; END IF;
  SELECT * INTO c FROM public.conferencias WHERE id = p_id FOR UPDATE;
  IF c.id IS NOT NULL AND NOT public.pode_acessar_loja(c.store_id) THEN
    PERFORM public._acesso_negado('revisar_outra_loja', 'conferencias', p_id::text, c.store_id);
    RAISE EXCEPTION 'Conferência não encontrada.';
  END IF;
  IF c.id IS NULL OR c.status NOT IN ('aguardando_aprovacao', 'aprovada', 'necessita_correcao') THEN RAISE EXCEPTION 'Esta conferência ainda não foi finalizada.'; END IF;
  UPDATE public.conferencias SET status = p_decisao, revisado_por = auth.uid(), revisado_por_nome = public._ator_nome(),
    revisado_em = now(), observacao_gestor = nullif(trim(coalesce(p_obs, '')), ''), updated_at = now() WHERE id = p_id;
  PERFORM public._conf_evento(p_id, CASE WHEN p_decisao = 'aprovada' THEN 'aprovada' ELSE 'reprovada' END, nullif(trim(coalesce(p_obs, '')), ''));
  IF p_decisao = 'necessita_correcao' THEN
    INSERT INTO public.notificacoes_internas(user_id, titulo, mensagem, conferencia_id)
      VALUES (c.user_id, 'Conferência precisa de correção', 'Setor ' || c.setor_nome || ': ' || trim(p_obs), p_id);
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.comentar_conferencia(p_id uuid, p_obs text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_loja uuid;
BEGIN
  IF NOT public.is_gestor(auth.uid()) OR NOT public.is_active_staff() THEN RAISE EXCEPTION 'Apenas a gerência pode comentar.'; END IF;
  IF length(trim(coalesce(p_obs, ''))) < 2 THEN RAISE EXCEPTION 'Escreva a observação.'; END IF;
  SELECT store_id INTO v_loja FROM public.conferencias WHERE id = p_id;
  IF v_loja IS NULL THEN RAISE EXCEPTION 'Conferência não encontrada.'; END IF;
  IF NOT public.pode_acessar_loja(v_loja) THEN
    PERFORM public._acesso_negado('comentar_outra_loja', 'conferencias', p_id::text, v_loja);
    RAISE EXCEPTION 'Conferência não encontrada.';
  END IF;
  PERFORM public._conf_evento(p_id, 'observacao', trim(p_obs));
END $$;

CREATE OR REPLACE FUNCTION public.solicitar_conferencia(p_setor uuid, p_funcionario uuid, p_obs text, p_origem uuid DEFAULT NULL::uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid; v_setor text; v_nome text; v_loja uuid;
BEGIN
  IF NOT public.is_gestor(auth.uid()) OR NOT public.is_active_staff() THEN RAISE EXCEPTION 'Apenas a gerência pode solicitar conferências.'; END IF;
  SELECT nome INTO v_setor FROM public.setores WHERE id = p_setor;
  SELECT nome_completo, store_id INTO v_nome, v_loja FROM public.profiles WHERE id = p_funcionario AND ativo;
  IF v_setor IS NULL OR v_nome IS NULL THEN RAISE EXCEPTION 'Setor ou funcionário inválido.'; END IF;
  IF NOT public.pode_acessar_loja(v_loja) THEN
    PERFORM public._acesso_negado('solicitar_outra_loja', 'conferencias', p_funcionario::text, v_loja);
    RAISE EXCEPTION 'Setor ou funcionário inválido.';
  END IF;
  SELECT id INTO v_id FROM public.conferencias WHERE user_id = p_funcionario AND setor_id = p_setor AND status = 'pendente' AND store_id = v_loja;
  IF v_id IS NOT NULL THEN RAISE EXCEPTION 'Já existe uma conferência pendente deste setor para este funcionário.'; END IF;
  INSERT INTO public.conferencias(store_id, user_id, user_nome, setor_id, setor_nome, status, solicitada_por, origem_id, observacao_gestor)
    VALUES (v_loja, p_funcionario, v_nome, p_setor, v_setor, 'pendente', auth.uid(), p_origem, nullif(trim(coalesce(p_obs, '')), '')) RETURNING id INTO v_id;
  PERFORM public._conf_evento(v_id, 'solicitada', nullif(trim(coalesce(p_obs, '')), ''));
  IF p_origem IS NOT NULL THEN PERFORM public._conf_evento(p_origem, 'nova_conferencia_solicitada', 'Nova conferência solicitada'); END IF;
  INSERT INTO public.notificacoes_internas(user_id, titulo, mensagem, conferencia_id)
    VALUES (p_funcionario, 'Nova conferência solicitada', 'Setor ' || v_setor || coalesce(': ' || nullif(trim(coalesce(p_obs, '')), ''), ''), v_id);
  RETURN v_id;
END $$;

-- ===== Proprietário: escolher loja, verificar acesso, central =====
CREATE OR REPLACE FUNCTION public.selecionar_loja(p_loja uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_owner() THEN
    PERFORM public._acesso_negado('selecionar_loja', 'lojas', p_loja::text, p_loja);
    RAISE EXCEPTION 'Somente o proprietário pode alternar entre unidades.' USING ERRCODE = '42501';
  END IF;
  IF p_loja IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.lojas WHERE id = p_loja) THEN RAISE EXCEPTION 'Unidade inválida.'; END IF;
  UPDATE public.profiles SET loja_atual_id = p_loja WHERE id = auth.uid();
END $$;

CREATE OR REPLACE FUNCTION public.verificar_acesso(p_tipo text, p_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_loja uuid;
BEGIN
  IF NOT public.is_active_staff() THEN RETURN 'negado'; END IF;
  IF p_tipo = 'produto' THEN SELECT store_id INTO v_loja FROM public.produtos WHERE id = p_id;
  ELSIF p_tipo = 'conferencia' THEN SELECT store_id INTO v_loja FROM public.conferencias WHERE id = p_id;
  ELSIF p_tipo = 'lote' THEN SELECT store_id INTO v_loja FROM public.lotes WHERE id = p_id;
  ELSE RETURN 'inexistente'; END IF;
  IF v_loja IS NULL THEN RETURN 'inexistente'; END IF;
  IF public.pode_acessar_loja(v_loja) THEN RETURN 'ok'; END IF;
  IF public.is_owner() THEN RETURN 'outra_loja'; END IF;
  PERFORM public._acesso_negado('abrir_registro_outra_loja', p_tipo, p_id::text, v_loja);
  RETURN 'negado';
END $$;

CREATE OR REPLACE FUNCTION public.central_resumo()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE r jsonb;
BEGIN
  IF NOT public.is_owner() THEN RAISE EXCEPTION 'Acesso exclusivo do proprietário.' USING ERRCODE = '42501'; END IF;
  SELECT coalesce(jsonb_agg(x ORDER BY x.ordem), '[]'::jsonb) INTO r FROM (
    SELECT lj.id, lj.nome, lj.ordem,
      lj.prev_exp_perdas, lj.prev_exp_meses, lj.prev_conf_perdas, lj.prev_conf_meses, lj.prev_conf_lotes_vencidos,
      (SELECT count(*) FROM public.produtos p WHERE p.store_id = lj.id) AS produtos,
      (SELECT count(*) FROM public.lotes l WHERE l.store_id = lj.id) AS lotes,
      (SELECT count(*) FROM public.lotes l WHERE l.store_id = lj.id AND l.quantidade > 0) AS lotes_ativos,
      (SELECT count(*) FROM public.lotes l WHERE l.store_id = lj.id AND l.quantidade > 0 AND l.data_validade - public.hoje_sp() BETWEEN 0 AND 30) AS proximos,
      (SELECT count(*) FROM public.lotes l WHERE l.store_id = lj.id AND l.quantidade > 0 AND l.data_validade < public.hoje_sp()) AS vencidos,
      (SELECT coalesce(sum(l.quantidade),0) FROM public.lotes l WHERE l.store_id = lj.id AND l.quantidade > 0 AND l.data_validade - public.hoje_sp() <= 30) AS unidades_risco,
      (SELECT coalesce(sum(l.quantidade * p.custo_unitario),0) FROM public.lotes l JOIN public.produtos p ON p.id = l.produto_id
         WHERE l.store_id = lj.id AND l.quantidade > 0 AND l.data_validade - public.hoje_sp() <= 30) AS valor_risco,
      (SELECT count(*) FROM public.lotes l JOIN public.produtos p ON p.id = l.produto_id
         WHERE l.store_id = lj.id AND l.quantidade > 0 AND l.data_validade - public.hoje_sp() <= 30 AND p.custo_unitario IS NULL) AS risco_sem_custo,
      (SELECT count(*) FROM public.providencias pv WHERE pv.store_id = lj.id AND pv.quantidade > 0) AS perdas,
      (SELECT coalesce(sum(pv.quantidade),0) FROM public.providencias pv WHERE pv.store_id = lj.id) AS perdas_unidades,
      (SELECT coalesce(sum(pv.valor_total),0) FROM public.providencias pv WHERE pv.store_id = lj.id) AS perdas_valor,
      (SELECT count(DISTINCT date_trunc('month', pv.data)) FROM public.providencias pv WHERE pv.store_id = lj.id AND pv.quantidade > 0) AS meses_perdas,
      (SELECT count(*) FROM public.lotes l WHERE l.store_id = lj.id AND l.data_validade < public.hoje_sp() AND l.data_validade >= public.hoje_sp() - 90) AS lotes_vencidos_90,
      (SELECT count(*) FROM public.conferencias c WHERE c.store_id = lj.id AND c.status IN ('aguardando_aprovacao','aprovada','necessita_correcao')) AS conferencias_realizadas,
      (SELECT count(*) FROM public.conferencias c WHERE c.store_id = lj.id AND c.status IN ('pendente','em_andamento','aguardando_aprovacao','necessita_correcao')) AS conferencias_pendentes,
      (SELECT count(DISTINCT c.user_id) FROM public.conferencias c WHERE c.store_id = lj.id
         AND ((c.status IN ('pendente','em_andamento') AND c.created_at < now() - interval '2 days')
           OR (c.status = 'necessita_correcao' AND c.revisado_em < now() - interval '2 days'))) AS funcionarios_atrasados,
      (SELECT count(*) FROM public.profiles pf WHERE pf.store_id = lj.id AND pf.ativo AND NOT public.has_role(pf.id, 'owner')) AS funcionarios
    FROM public.lojas lj
  ) x;
  RETURN r;
END $$;

REVOKE EXECUTE ON FUNCTION public.is_owner(), public.minha_loja(), public.pode_acessar_loja(uuid), public._acesso_negado(text,text,text,uuid),
  public.registrar_entrada(uuid,date,numeric,text,date,text), public.selecionar_loja(uuid), public.verificar_acesso(text,uuid), public.central_resumo() FROM anon, public;
GRANT EXECUTE ON FUNCTION public.is_owner(), public.minha_loja(), public.pode_acessar_loja(uuid),
  public.registrar_entrada(uuid,date,numeric,text,date,text), public.selecionar_loja(uuid), public.verificar_acesso(text,uuid), public.central_resumo() TO authenticated;

-- ===== Visões com a loja =====
CREATE OR REPLACE VIEW public.v_lotes WITH (security_invoker = true) AS
 SELECT l.id, l.produto_id, l.codigo_lote, l.data_fabricacao, l.data_validade, l.quantidade, l.quantidade_inicial, l.observacoes,
    l.demo, l.created_by, l.created_at, l.updated_at, p.nome AS produto_nome, p.marca, p.categoria, p.ean, p.unidade_medida,
    p.setor_id, s.nome AS setor_nome, COALESCE(pf.nome_completo, 'Sistema'::text) AS criado_por_nome,
    (l.data_validade - hoje_sp()) AS dias_restantes,
    ((SELECT count(*) FROM providencias pv WHERE pv.lote_id = l.id))::integer AS total_providencias,
    (SELECT pv.motivo::text FROM providencias pv WHERE pv.lote_id = l.id ORDER BY pv.created_at DESC LIMIT 1) AS ultima_providencia,
    l.store_id, lj.nome AS loja_nome, p.custo_unitario
   FROM lotes l JOIN produtos p ON p.id = l.produto_id JOIN setores s ON s.id = p.setor_id
     LEFT JOIN profiles pf ON pf.id = l.created_by JOIN lojas lj ON lj.id = l.store_id;

CREATE OR REPLACE VIEW public.v_produtos WITH (security_invoker = true) AS
 SELECT p.id, p.nome, p.marca, p.categoria, p.ean, p.unidade_medida, p.setor_id, p.observacoes, p.demo, p.created_by,
    p.created_at, p.updated_at, s.nome AS setor_nome, COALESCE(pf.nome_completo, 'Sistema'::text) AS criado_por_nome,
    ((SELECT count(*) FROM lotes l WHERE l.produto_id = p.id AND l.quantidade > 0::numeric))::integer AS lotes_ativos,
    (SELECT COALESCE(sum(l.quantidade), 0::numeric) FROM lotes l WHERE l.produto_id = p.id) AS quantidade_total,
    (SELECT min(l.data_validade) FROM lotes l WHERE l.produto_id = p.id AND l.quantidade > 0::numeric) AS proxima_validade,
    p.store_id, lj.nome AS loja_nome
   FROM produtos p JOIN setores s ON s.id = p.setor_id LEFT JOIN profiles pf ON pf.id = p.created_by JOIN lojas lj ON lj.id = p.store_id;

-- ===== Regras de acesso por loja =====
CREATE POLICY "Equipe vê lojas" ON public.lojas FOR SELECT TO authenticated USING (public.is_active_staff());
CREATE POLICY "Proprietário altera lojas" ON public.lojas FOR UPDATE TO authenticated USING (public.is_owner()) WITH CHECK (public.is_owner());

DROP POLICY "Produtos visíveis" ON public.produtos;
DROP POLICY "Funcionários cadastram produtos" ON public.produtos;
DROP POLICY "Gestor ou criador edita produto" ON public.produtos;
DROP POLICY "Admin exclui produto" ON public.produtos;
CREATE POLICY "Produtos da loja" ON public.produtos FOR SELECT TO authenticated USING (public.pode_acessar_loja(store_id));
CREATE POLICY "Cadastrar produto na loja" ON public.produtos FOR INSERT TO authenticated WITH CHECK (public.pode_acessar_loja(store_id));
CREATE POLICY "Editar produto da loja" ON public.produtos FOR UPDATE TO authenticated
  USING (public.pode_acessar_loja(store_id) AND (public.is_gestor(auth.uid()) OR created_by = auth.uid()))
  WITH CHECK (public.pode_acessar_loja(store_id) AND (public.is_gestor(auth.uid()) OR created_by = auth.uid()));
CREATE POLICY "Admin exclui produto da loja" ON public.produtos FOR DELETE TO authenticated
  USING (public.pode_acessar_loja(store_id) AND (public.has_role(auth.uid(), 'admin') OR public.is_owner()));

DROP POLICY "Lotes visíveis" ON public.lotes;
DROP POLICY "Funcionários cadastram lotes" ON public.lotes;
DROP POLICY "Edição de lote conforme permissão" ON public.lotes;
DROP POLICY "Admin exclui lote" ON public.lotes;
CREATE POLICY "Lotes da loja" ON public.lotes FOR SELECT TO authenticated USING (public.pode_acessar_loja(store_id));
CREATE POLICY "Cadastrar lote na loja" ON public.lotes FOR INSERT TO authenticated WITH CHECK (public.pode_acessar_loja(store_id));
CREATE POLICY "Editar lote da loja" ON public.lotes FOR UPDATE TO authenticated
  USING (public.pode_acessar_loja(store_id) AND public.pode_editar_lote(created_by))
  WITH CHECK (public.pode_acessar_loja(store_id) AND public.pode_editar_lote(created_by));
CREATE POLICY "Admin exclui lote da loja" ON public.lotes FOR DELETE TO authenticated
  USING (public.pode_acessar_loja(store_id) AND (public.has_role(auth.uid(), 'admin') OR public.is_owner()));

DROP POLICY "Providências visíveis" ON public.providencias;
DROP POLICY "Funcionários registram providências" ON public.providencias;
DROP POLICY "Admin exclui providência" ON public.providencias;
CREATE POLICY "Perdas da loja" ON public.providencias FOR SELECT TO authenticated USING (public.pode_acessar_loja(store_id));
CREATE POLICY "Registrar perda na loja" ON public.providencias FOR INSERT TO authenticated WITH CHECK (public.pode_acessar_loja(store_id));
CREATE POLICY "Admin exclui perda da loja" ON public.providencias FOR DELETE TO authenticated
  USING (public.pode_acessar_loja(store_id) AND (public.has_role(auth.uid(), 'admin') OR public.is_owner()));

DROP POLICY "Alertas visíveis" ON public.alertas;
CREATE POLICY "Alertas da loja" ON public.alertas FOR SELECT TO authenticated USING (public.pode_acessar_loja(store_id));

DROP POLICY "Gestor vê histórico completo, funcionário o próprio" ON public.atividades;
CREATE POLICY "Histórico da loja" ON public.atividades FOR SELECT TO authenticated
  USING (public.pode_acessar_loja(store_id) AND (public.is_gestor(auth.uid()) OR user_id = auth.uid()));

DROP POLICY "Ver própria conferência ou gestor" ON public.conferencias;
CREATE POLICY "Conferências da loja" ON public.conferencias FOR SELECT TO authenticated
  USING (public.pode_acessar_loja(store_id) AND (user_id = auth.uid() OR public.is_gestor(auth.uid())));

DROP POLICY "Ver histórico da própria conferência ou gestor" ON public.conferencia_eventos;
CREATE POLICY "Eventos de conferência da loja" ON public.conferencia_eventos FOR SELECT TO authenticated
  USING (public.pode_acessar_loja(store_id) AND EXISTS (SELECT 1 FROM public.conferencias c WHERE c.id = conferencia_id
    AND (c.user_id = auth.uid() OR public.is_gestor(auth.uid()))));

DROP POLICY "Ver fotos da própria conferência ou gestor" ON public.conferencia_fotos;
CREATE POLICY "Fotos de conferência da loja" ON public.conferencia_fotos FOR SELECT TO authenticated
  USING (public.pode_acessar_loja(store_id) AND EXISTS (SELECT 1 FROM public.conferencias c WHERE c.id = conferencia_id
    AND (c.user_id = auth.uid() OR public.is_gestor(auth.uid()))));

DROP POLICY "Equipe seleciona responsaveis ativos" ON public.whatsapp_responsaveis;
DROP POLICY "Gestor vê responsáveis" ON public.whatsapp_responsaveis;
DROP POLICY "Admin gerencia responsáveis" ON public.whatsapp_responsaveis;
CREATE POLICY "Responsáveis ativos da loja" ON public.whatsapp_responsaveis FOR SELECT TO authenticated
  USING (public.pode_acessar_loja(store_id) AND (ativo OR public.is_gestor(auth.uid())));
CREATE POLICY "Admin gerencia responsáveis da loja" ON public.whatsapp_responsaveis FOR ALL TO authenticated
  USING (public.pode_acessar_loja(store_id) AND (public.has_role(auth.uid(), 'admin') OR public.is_owner()))
  WITH CHECK (public.pode_acessar_loja(store_id) AND (public.has_role(auth.uid(), 'admin') OR public.is_owner()));

DROP POLICY "Gestor vê envios" ON public.whatsapp_envios;
CREATE POLICY "Gestor vê envios da loja" ON public.whatsapp_envios FOR SELECT TO authenticated
  USING (public.pode_acessar_loja(store_id) AND public.is_gestor(auth.uid()));

DROP POLICY "Equipe consulta aberturas" ON public.whatsapp_aberturas;
CREATE POLICY "Aberturas da loja" ON public.whatsapp_aberturas FOR SELECT TO authenticated USING (public.pode_acessar_loja(store_id));
DROP POLICY "Equipe registra propria abertura" ON public.whatsapp_aberturas;
CREATE POLICY "Equipe registra propria abertura" ON public.whatsapp_aberturas FOR INSERT TO authenticated
  WITH CHECK (public.pode_acessar_loja(store_id) AND user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.whatsapp_responsaveis r
    WHERE r.id = responsavel_id AND r.ativo AND r.telefone = whatsapp_aberturas.telefone AND r.nome = whatsapp_aberturas.responsavel_nome
      AND r.store_id = whatsapp_aberturas.store_id));

DROP POLICY "Perfis visíveis" ON public.profiles;
CREATE POLICY "Perfis da loja" ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_owner() OR (public.pode_acessar_loja(store_id) AND NOT public.has_role(id, 'owner')));
DROP POLICY "Admin edita perfis" ON public.profiles;
CREATE POLICY "Admin edita perfis da loja" ON public.profiles FOR UPDATE TO authenticated
  USING (public.is_owner() OR (public.has_role(auth.uid(), 'admin') AND public.pode_acessar_loja(store_id) AND NOT public.has_role(id, 'owner')))
  WITH CHECK (public.is_owner() OR (public.has_role(auth.uid(), 'admin') AND public.pode_acessar_loja(store_id)));

DROP POLICY "Ver próprio papel ou gestor vê todos" ON public.user_roles;
CREATE POLICY "Ver papéis da loja" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_owner() OR (public.is_gestor(auth.uid()) AND role <> 'owner'
    AND public.pode_acessar_loja((SELECT store_id FROM public.profiles WHERE id = user_roles.user_id))));

DROP POLICY "Admin altera config" ON public.configuracoes;
CREATE POLICY "Proprietário altera config" ON public.configuracoes FOR UPDATE TO authenticated USING (public.is_owner()) WITH CHECK (public.is_owner());
DROP POLICY "Admin gerencia setores" ON public.setores;
CREATE POLICY "Proprietário gerencia setores" ON public.setores FOR ALL TO authenticated USING (public.is_owner()) WITH CHECK (public.is_owner());

-- Fotos no armazenamento: somente quem acessa a loja da conferência
DROP POLICY "Ver fotos próprias ou gestor" ON storage.objects;
CREATE POLICY "Ver fotos da loja" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'conferencias' AND public.is_active_staff() AND (
    EXISTS (SELECT 1 FROM public.conferencia_fotos f JOIN public.conferencias c ON c.id = f.conferencia_id
      WHERE f.storage_path = storage.objects.name AND public.pode_acessar_loja(c.store_id)
        AND (c.user_id = auth.uid() OR public.is_gestor(auth.uid())))
    OR ((storage.foldername(name))[1] = auth.uid()::text
        AND NOT EXISTS (SELECT 1 FROM public.conferencia_fotos f WHERE f.storage_path = storage.objects.name))
  ));