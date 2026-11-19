
create type public.app_role as enum ('admin','gerencia','funcionario');
create type public.motivo_perda as enum ('vencido','proximo_retirado','avariado','devolucao','outros');

create or replace function public.hoje_sp() returns date language sql stable set search_path = public as $$
  select (now() at time zone 'America/Sao_Paulo')::date
$$;

-- SETORES
create table public.setores (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  ordem int not null default 0,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.setores to authenticated;
grant all on public.setores to service_role;
alter table public.setores enable row level security;

insert into public.setores (nome, ordem) values
 ('Mercearia',1),('Açougue',2),('Padaria',3),('Hortifruti',4),('Frios e laticínios',5),
 ('Bebidas',6),('Limpeza',7),('Higiene pessoal',8),('Congelados',9),('Outros',10);

-- PROFILES
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nome_completo text not null,
  usuario text not null unique,
  setor_id uuid references public.setores(id) on delete set null,
  cargo text,
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

-- USER ROLES
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create or replace function public.is_gestor(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role in ('admin','gerencia'))
$$;

create policy "Setores visíveis" on public.setores for select to authenticated using (true);
create policy "Admin gerencia setores" on public.setores for all to authenticated
  using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create policy "Perfis visíveis" on public.profiles for select to authenticated using (true);
create policy "Admin edita perfis" on public.profiles for update to authenticated
  using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create policy "Ver próprio papel ou gestor vê todos" on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.is_gestor(auth.uid()));

-- CONFIGURACOES
create table public.configuracoes (
  id int primary key default 1 check (id = 1),
  etapas_alerta int[] not null default '{30,15,7,3,0}',
  alertar_vencidos boolean not null default true,
  whatsapp_ativo boolean not null default false,
  whatsapp_modo text not null default 'template' check (whatsapp_modo in ('template','texto')),
  whatsapp_template_nome text not null default 'alerta_validade_maismix',
  whatsapp_template_idioma text not null default 'pt_BR',
  funcionario_edita_lotes boolean not null default true,
  ultima_verificacao timestamptz,
  updated_at timestamptz not null default now()
);
grant select, update on public.configuracoes to authenticated;
grant all on public.configuracoes to service_role;
alter table public.configuracoes enable row level security;
create policy "Config visível" on public.configuracoes for select to authenticated using (true);
create policy "Admin altera config" on public.configuracoes for update to authenticated
  using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
insert into public.configuracoes (id) values (1);

-- PRODUTOS
create table public.produtos (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) between 2 and 150),
  marca text not null check (length(trim(marca)) between 1 and 100),
  categoria text not null check (length(trim(categoria)) between 1 and 100),
  ean text not null unique check (ean ~ '^[0-9]{3,14}$'),
  unidade_medida text not null default 'un',
  setor_id uuid not null references public.setores(id),
  observacoes text,
  demo boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.produtos (setor_id);
grant select, insert, update, delete on public.produtos to authenticated;
grant all on public.produtos to service_role;
alter table public.produtos enable row level security;
create policy "Produtos visíveis" on public.produtos for select to authenticated using (true);
create policy "Funcionários cadastram produtos" on public.produtos for insert to authenticated with check (auth.uid() is not null);
create policy "Gestor ou criador edita produto" on public.produtos for update to authenticated
  using (public.is_gestor(auth.uid()) or created_by = auth.uid())
  with check (public.is_gestor(auth.uid()) or created_by = auth.uid());
create policy "Admin exclui produto" on public.produtos for delete to authenticated using (public.has_role(auth.uid(),'admin'));

-- LOTES
create table public.lotes (
  id uuid primary key default gen_random_uuid(),
  produto_id uuid not null references public.produtos(id) on delete cascade,
  codigo_lote text,
  data_fabricacao date,
  data_validade date not null,
  quantidade numeric(12,3) not null check (quantidade >= 0),
  quantidade_inicial numeric(12,3) not null default 0,
  observacoes text,
  demo boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.lotes (produto_id);
create index on public.lotes (data_validade);
grant select, insert, update, delete on public.lotes to authenticated;
grant all on public.lotes to service_role;
alter table public.lotes enable row level security;

create or replace function public.pode_editar_lote(_created_by uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_gestor(auth.uid())
    or _created_by = auth.uid()
    or (select funcionario_edita_lotes from public.configuracoes where id = 1)
$$;

create policy "Lotes visíveis" on public.lotes for select to authenticated using (true);
create policy "Funcionários cadastram lotes" on public.lotes for insert to authenticated with check (auth.uid() is not null);
create policy "Edição de lote conforme permissão" on public.lotes for update to authenticated
  using (public.pode_editar_lote(created_by)) with check (public.pode_editar_lote(created_by));
create policy "Admin exclui lote" on public.lotes for delete to authenticated using (public.has_role(auth.uid(),'admin'));

-- PROVIDENCIAS
create table public.providencias (
  id uuid primary key default gen_random_uuid(),
  lote_id uuid references public.lotes(id) on delete set null,
  produto_id uuid references public.produtos(id) on delete set null,
  produto_nome text not null default '',
  marca text, ean text, setor_id uuid, setor_nome text, data_validade date,
  quantidade numeric(12,3) not null check (quantidade >= 0),
  motivo public.motivo_perda not null,
  data date not null default public.hoje_sp(),
  observacoes text,
  user_id uuid references public.profiles(id) on delete set null,
  user_nome text not null default '',
  created_at timestamptz not null default now()
);
create index on public.providencias (lote_id);
grant select, insert, delete on public.providencias to authenticated;
grant all on public.providencias to service_role;
alter table public.providencias enable row level security;
create policy "Providências visíveis" on public.providencias for select to authenticated using (true);
create policy "Funcionários registram providências" on public.providencias for insert to authenticated with check (auth.uid() is not null);
create policy "Admin exclui providência" on public.providencias for delete to authenticated using (public.has_role(auth.uid(),'admin'));

-- ATIVIDADES (histórico imutável)
create table public.atividades (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid,
  user_nome text not null,
  acao text not null,
  descricao text not null,
  produto_id uuid, lote_id uuid,
  produto_nome text, marca text, ean text, setor_id uuid, setor_nome text,
  data_validade date, quantidade numeric(12,3),
  detalhes jsonb not null default '{}'
);
create index on public.atividades (created_at desc);
create index on public.atividades (user_id);
grant select on public.atividades to authenticated;
grant all on public.atividades to service_role;
alter table public.atividades enable row level security;
create policy "Gestor vê histórico completo, funcionário o próprio" on public.atividades for select to authenticated
  using (public.is_gestor(auth.uid()) or user_id = auth.uid());

-- RESPONSÁVEIS WHATSAPP
create table public.whatsapp_responsaveis (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) between 2 and 120),
  telefone text not null check (telefone ~ '^[0-9]{12,13}$'),
  setor_id uuid references public.setores(id) on delete set null,
  etapas int[] not null default '{30,15,7,3,0,-1}',
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.whatsapp_responsaveis to authenticated;
grant all on public.whatsapp_responsaveis to service_role;
alter table public.whatsapp_responsaveis enable row level security;
create policy "Gestor vê responsáveis" on public.whatsapp_responsaveis for select to authenticated using (public.is_gestor(auth.uid()));
create policy "Admin gerencia responsáveis" on public.whatsapp_responsaveis for all to authenticated
  using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

-- ALERTAS
create table public.alertas (
  id uuid primary key default gen_random_uuid(),
  lote_id uuid not null references public.lotes(id) on delete cascade,
  etapa int not null,
  data_validade date not null,
  dias_restantes int not null,
  produto_nome text not null,
  marca text, setor_id uuid, setor_nome text,
  quantidade numeric(12,3),
  created_at timestamptz not null default now(),
  unique (lote_id, etapa, data_validade)
);
create index on public.alertas (created_at desc);
grant select on public.alertas to authenticated;
grant all on public.alertas to service_role;
alter table public.alertas enable row level security;
create policy "Alertas visíveis" on public.alertas for select to authenticated using (true);

-- ENVIOS WHATSAPP
create table public.whatsapp_envios (
  id uuid primary key default gen_random_uuid(),
  alerta_id uuid references public.alertas(id) on delete set null,
  lote_id uuid references public.lotes(id) on delete set null,
  responsavel_id uuid references public.whatsapp_responsaveis(id) on delete set null,
  responsavel_nome text,
  telefone text not null,
  produto_nome text,
  etapa int,
  tipo text not null default 'alerta',
  modo text not null default 'template',
  mensagem text,
  status text not null default 'pendente',
  wa_message_id text unique,
  erro text,
  tentativas int not null default 0,
  enviado_em timestamptz,
  sent_at timestamptz, delivered_at timestamptz, read_at timestamptz, failed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (alerta_id, responsavel_id)
);
create index on public.whatsapp_envios (status);
create index on public.whatsapp_envios (created_at desc);
grant select on public.whatsapp_envios to authenticated;
grant all on public.whatsapp_envios to service_role;
alter table public.whatsapp_envios enable row level security;
create policy "Gestor vê envios" on public.whatsapp_envios for select to authenticated using (public.is_gestor(auth.uid()));

-- INBOX DE WEBHOOKS
create table public.whatsapp_webhook_events (
  id uuid primary key default gen_random_uuid(),
  delivery_id text not null unique,
  event text not null,
  payload jsonb not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  processing_error text,
  attempts int not null default 0,
  next_attempt_at timestamptz not null default now()
);
create index on public.whatsapp_webhook_events (next_attempt_at) where processed_at is null;
grant select on public.whatsapp_webhook_events to authenticated;
grant all on public.whatsapp_webhook_events to service_role;
alter table public.whatsapp_webhook_events enable row level security;
create policy "Admin vê eventos" on public.whatsapp_webhook_events for select to authenticated using (public.has_role(auth.uid(),'admin'));

-- Aplicar status de entrega (idempotente; não regride estado)
create or replace function public.aplicar_status_whatsapp(p_wa_id text, p_status text, p_ts timestamptz, p_erro text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_row public.whatsapp_envios; v_rank_atual int; v_rank_novo int;
begin
  select * into v_row from public.whatsapp_envios where wa_message_id = p_wa_id for update;
  if not found then return false; end if;
  v_rank_atual := case v_row.status when 'accepted' then 1 when 'sent' then 2 when 'delivered' then 3 when 'read' then 4 when 'failed' then 5 else 0 end;
  v_rank_novo := case p_status when 'sent' then 2 when 'delivered' then 3 when 'read' then 4 when 'failed' then 5 else 0 end;
  update public.whatsapp_envios set
    status = case when v_rank_novo > v_rank_atual then p_status else status end,
    sent_at = case when p_status = 'sent' then coalesce(sent_at, p_ts) else sent_at end,
    delivered_at = case when p_status = 'delivered' then coalesce(delivered_at, p_ts) else delivered_at end,
    read_at = case when p_status = 'read' then coalesce(read_at, p_ts) else read_at end,
    failed_at = case when p_status = 'failed' then coalesce(failed_at, p_ts) else failed_at end,
    erro = case when p_erro is not null then p_erro else erro end,
    updated_at = now()
  where id = v_row.id;
  return true;
end $$;
revoke execute on function public.aplicar_status_whatsapp(text,text,timestamptz,text) from public, anon, authenticated;

-- ===== AUDITORIA =====
create or replace function public._ator_nome() returns text language sql stable security definer set search_path = public as $$
  select coalesce((select nome_completo from public.profiles where id = auth.uid()), 'Sistema')
$$;

create or replace function public._log(p_acao text, p_desc text, p_produto_id uuid, p_lote_id uuid, p_validade date, p_qtd numeric, p_det jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v record;
begin
  select p.nome, p.marca, p.ean, p.setor_id, s.nome as setor into v
    from public.produtos p left join public.setores s on s.id = p.setor_id where p.id = p_produto_id;
  if v.nome is null then return; end if;
  insert into public.atividades(user_id,user_nome,acao,descricao,produto_id,lote_id,produto_nome,marca,ean,setor_id,setor_nome,data_validade,quantidade,detalhes)
  values (auth.uid(), public._ator_nome(), p_acao, replace(p_desc,'{produto}',v.nome), p_produto_id, p_lote_id, v.nome, v.marca, v.ean, v.setor_id, v.setor, p_validade, p_qtd, coalesce(p_det,'{}'::jsonb));
end $$;

create or replace function public.trg_produtos_before() returns trigger language plpgsql set search_path = public as $$
begin
  new.nome := trim(new.nome); new.marca := trim(new.marca); new.categoria := trim(new.categoria); new.ean := trim(new.ean);
  if tg_op = 'INSERT' then
    if auth.uid() is not null then new.created_by := auth.uid(); end if;
  else
    new.created_by := old.created_by;
    new.updated_at := now();
    if auth.uid() is not null then new.updated_by := auth.uid(); end if;
  end if;
  return new;
end $$;
create trigger produtos_before before insert or update on public.produtos for each row execute function public.trg_produtos_before();

create or replace function public.trg_produtos_audit() returns trigger language plpgsql security definer set search_path = public as $$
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
    insert into public.atividades(user_id,user_nome,acao,descricao,produto_id,produto_nome,marca,ean,setor_id,setor_nome,detalhes)
    values (auth.uid(), public._ator_nome(), 'produto_excluido', 'Excluiu o produto ' || old.nome || ' e todos os seus lotes',
      old.id, old.nome, old.marca, old.ean, old.setor_id, v_s_old, jsonb_build_object('categoria', old.categoria));
    return old;
  end if;
end $$;
create trigger produtos_audit after insert or update or delete on public.produtos for each row execute function public.trg_produtos_audit();

create or replace function public.trg_lotes_before() returns trigger language plpgsql set search_path = public as $$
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
    new.quantidade_inicial := old.quantidade_inicial;
    new.updated_at := now();
    if auth.uid() is not null then new.updated_by := auth.uid(); end if;
  end if;
  return new;
end $$;
create trigger lotes_before before insert or update on public.lotes for each row execute function public.trg_lotes_before();

create or replace function public.trg_lotes_audit() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public._log('lote_cadastrado',
      'Cadastrou lote de {produto}: ' || trim_scale(new.quantidade) || ' un. com validade ' || to_char(new.data_validade,'DD/MM/YYYY'),
      new.produto_id, new.id, new.data_validade, new.quantidade,
      jsonb_build_object('codigo_lote', new.codigo_lote, 'data_fabricacao', new.data_fabricacao));
    return new;
  elsif tg_op = 'UPDATE' then
    if coalesce(current_setting('app.skip_lote_audit', true), 'off') = 'on' then return new; end if;
    if new.data_validade is distinct from old.data_validade then
      perform public._log('validade_alterada',
        'Alterou a validade de {produto} de ' || to_char(old.data_validade,'DD/MM/YYYY') || ' para ' || to_char(new.data_validade,'DD/MM/YYYY'),
        new.produto_id, new.id, new.data_validade, new.quantidade,
        jsonb_build_object('de', old.data_validade, 'para', new.data_validade));
    end if;
    if new.quantidade is distinct from old.quantidade then
      perform public._log('quantidade_alterada',
        'Alterou a quantidade de {produto} de ' || trim_scale(old.quantidade) || ' para ' || trim_scale(new.quantidade),
        new.produto_id, new.id, new.data_validade, new.quantidade,
        jsonb_build_object('de', old.quantidade, 'para', new.quantidade));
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
create trigger lotes_audit after insert or update or delete on public.lotes for each row execute function public.trg_lotes_audit();

create or replace function public.trg_providencias_before() returns trigger language plpgsql security definer set search_path = public as $$
declare v record;
begin
  select l.id, l.quantidade, l.data_validade, p.id as pid, p.nome, p.marca, p.ean, p.setor_id, s.nome as setor into v
    from public.lotes l join public.produtos p on p.id = l.produto_id left join public.setores s on s.id = p.setor_id
    where l.id = new.lote_id for update of l;
  if v.id is null then raise exception 'Lote não encontrado.'; end if;
  if new.quantidade > v.quantidade then
    raise exception 'Quantidade retirada (%) maior que a disponível no lote (%).', trim_scale(new.quantidade), trim_scale(v.quantidade);
  end if;
  if new.data > public.hoje_sp() then raise exception 'A data da providência não pode estar no futuro.'; end if;
  new.produto_id := v.pid; new.produto_nome := v.nome; new.marca := v.marca; new.ean := v.ean;
  new.setor_id := v.setor_id; new.setor_nome := v.setor; new.data_validade := v.data_validade;
  new.user_id := auth.uid(); new.user_nome := public._ator_nome();
  return new;
end $$;
create trigger providencias_before before insert on public.providencias for each row execute function public.trg_providencias_before();

create or replace function public.trg_providencias_after() returns trigger language plpgsql security definer set search_path = public as $$
declare v_motivo text;
begin
  v_motivo := case new.motivo when 'vencido' then 'Produto vencido' when 'proximo_retirado' then 'Próximo do vencimento retirado'
    when 'avariado' then 'Produto avariado' when 'devolucao' then 'Devolução' else 'Outros' end;
  if new.quantidade > 0 then
    perform set_config('app.skip_lote_audit', 'on', true);
    update public.lotes set quantidade = quantidade - new.quantidade where id = new.lote_id;
    perform set_config('app.skip_lote_audit', 'off', true);
  end if;
  perform public._log(case when new.quantidade > 0 then 'baixa' else 'providencia' end,
    case when new.quantidade > 0 then 'Registrou baixa de ' || trim_scale(new.quantidade) || ' un. de {produto} — ' || v_motivo
         else 'Registrou providência em {produto} — ' || v_motivo end,
    new.produto_id, new.lote_id, new.data_validade, new.quantidade,
    jsonb_build_object('motivo', new.motivo, 'observacoes', new.observacoes, 'providencia_id', new.id));
  return new;
end $$;
create trigger providencias_after after insert on public.providencias for each row execute function public.trg_providencias_after();

revoke execute on function public._log(text,text,uuid,uuid,date,numeric,jsonb) from public, anon, authenticated;
revoke execute on function public.trg_produtos_audit() from public, anon, authenticated;
revoke execute on function public.trg_lotes_audit() from public, anon, authenticated;
revoke execute on function public.trg_providencias_before() from public, anon, authenticated;
revoke execute on function public.trg_providencias_after() from public, anon, authenticated;

-- ===== VIEWS =====
create view public.v_lotes with (security_invoker = true) as
select l.id, l.produto_id, l.codigo_lote, l.data_fabricacao, l.data_validade, l.quantidade, l.quantidade_inicial,
  l.observacoes, l.demo, l.created_by, l.created_at, l.updated_at,
  p.nome as produto_nome, p.marca, p.categoria, p.ean, p.unidade_medida, p.setor_id, s.nome as setor_nome,
  coalesce(pf.nome_completo, 'Sistema') as criado_por_nome,
  (l.data_validade - public.hoje_sp()) as dias_restantes,
  (select count(*) from public.providencias pv where pv.lote_id = l.id)::int as total_providencias,
  (select pv.motivo::text from public.providencias pv where pv.lote_id = l.id order by pv.created_at desc limit 1) as ultima_providencia
from public.lotes l
join public.produtos p on p.id = l.produto_id
join public.setores s on s.id = p.setor_id
left join public.profiles pf on pf.id = l.created_by;
grant select on public.v_lotes to authenticated, service_role;

create view public.v_produtos with (security_invoker = true) as
select p.id, p.nome, p.marca, p.categoria, p.ean, p.unidade_medida, p.setor_id, p.observacoes, p.demo, p.created_by, p.created_at, p.updated_at,
  s.nome as setor_nome, coalesce(pf.nome_completo, 'Sistema') as criado_por_nome,
  (select count(*) from public.lotes l where l.produto_id = p.id and l.quantidade > 0)::int as lotes_ativos,
  (select coalesce(sum(l.quantidade),0) from public.lotes l where l.produto_id = p.id) as quantidade_total,
  (select min(l.data_validade) from public.lotes l where l.produto_id = p.id and l.quantidade > 0) as proxima_validade
from public.produtos p
join public.setores s on s.id = p.setor_id
left join public.profiles pf on pf.id = p.created_by;
grant select on public.v_produtos to authenticated, service_role;

-- ===== DASHBOARD =====
create or replace function public.dashboard_resumo(p_setor uuid default null)
returns jsonb language sql stable set search_path = public as $$
with base as (
  select l.id, l.quantidade, l.data_validade, p.setor_id, (l.data_validade - public.hoje_sp()) as d
  from public.lotes l join public.produtos p on p.id = l.produto_id
  where p_setor is null or p.setor_id = p_setor
), ativos as (select * from base where quantidade > 0),
meses as (
  select generate_series(date_trunc('month', public.hoje_sp()::timestamp) - interval '5 months',
                         date_trunc('month', public.hoje_sp()::timestamp) + interval '6 months', interval '1 month')::date as m
), meses_passados as (
  select generate_series(date_trunc('month', public.hoje_sp()::timestamp) - interval '11 months',
                         date_trunc('month', public.hoje_sp()::timestamp), interval '1 month')::date as m
)
select jsonb_build_object(
  'total_produtos', (select count(*) from public.produtos where p_setor is null or setor_id = p_setor),
  'total_lotes', (select count(*) from base),
  'lotes_ativos', (select count(*) from ativos),
  'proximos', (select count(*) from ativos where d between 0 and 30),
  'em_7', (select count(*) from ativos where d between 0 and 7),
  'em_15', (select count(*) from ativos where d between 0 and 15),
  'em_30', (select count(*) from ativos where d between 0 and 30),
  'vencidos', (select count(*) from ativos where d < 0),
  'unidades_risco', (select coalesce(sum(quantidade),0) from ativos where d <= 30),
  'com_providencia', (select count(distinct pv.lote_id) from public.providencias pv join base b on b.id = pv.lote_id),
  'faixas', (select jsonb_build_object(
      'vencido', count(*) filter (where d < 0),
      'ate7', count(*) filter (where d between 0 and 7),
      'ate15', count(*) filter (where d between 8 and 15),
      'ate30', count(*) filter (where d between 16 and 30),
      'mais30', count(*) filter (where d > 30)) from ativos),
  'por_setor', (select coalesce(jsonb_agg(jsonb_build_object('setor', x.nome, 'produtos', x.produtos, 'lotes', x.lotes) order by x.ordem), '[]'::jsonb)
      from (select s.nome, s.ordem,
              (select count(*) from public.produtos p where p.setor_id = s.id) as produtos,
              (select count(*) from public.lotes l join public.produtos p on p.id = l.produto_id where p.setor_id = s.id and l.quantidade > 0) as lotes
            from public.setores s where p_setor is null or s.id = p_setor) x),
  'historico', (select coalesce(jsonb_agg(jsonb_build_object('mes', to_char(m.m,'YYYY-MM'), 'lotes', (
        select count(*) from base b where date_trunc('month', b.data_validade) = m.m)) order by m.m), '[]'::jsonb) from meses m),
  'vencidos_mes', (select coalesce(jsonb_agg(jsonb_build_object('mes', to_char(m.m,'YYYY-MM'),
        'lotes', (select count(*) from base b where date_trunc('month', b.data_validade) = m.m and b.d < 0),
        'perdas', (select coalesce(sum(pv.quantidade),0) from public.providencias pv
                    where pv.motivo = 'vencido' and date_trunc('month', pv.data) = m.m and (p_setor is null or pv.setor_id = p_setor))
      ) order by m.m), '[]'::jsonb) from meses_passados m)
)
$$;
grant execute on function public.dashboard_resumo(uuid) to authenticated;

-- ===== REALTIME =====
alter publication supabase_realtime add table public.lotes;
alter publication supabase_realtime add table public.produtos;
alter publication supabase_realtime add table public.providencias;
alter publication supabase_realtime add table public.alertas;

-- ===== DADOS DE DEMONSTRAÇÃO =====
with s as (select id, nome from public.setores),
novos as (
  insert into public.produtos (nome, marca, categoria, ean, unidade_medida, setor_id, observacoes, demo)
  select v.nome, v.marca, v.categoria, v.ean, v.un, s.id, 'Produto de demonstração', true
  from (values
    ('Maionese Hellmann''s 500g','Hellmann''s','Condimentos','7890000000011','un','Mercearia'),
    ('Arroz Branco Tipo 1 5kg','Tio João','Grãos','7890000000028','un','Mercearia'),
    ('Café Torrado e Moído 500g','Pilão','Café','7890000000035','un','Mercearia'),
    ('Linguiça Toscana','Sadia','Embutidos','2000000000046','kg','Açougue'),
    ('Pão de Forma Tradicional','Pullman','Pães','7890000000059','un','Padaria'),
    ('Alface Crespa','Hortifruti Local','Folhosas','2000000000060','un','Hortifruti'),
    ('Iogurte Natural 170g','Nestlé','Iogurtes','7890000000073','un','Frios e laticínios'),
    ('Queijo Mussarela Fatiado','Président','Queijos','7890000000080','kg','Frios e laticínios'),
    ('Refrigerante Cola 2L','Coca-Cola','Refrigerantes','7890000000097','un','Bebidas'),
    ('Detergente Neutro 500ml','Ypê','Lava-louças','7890000000103','un','Limpeza'),
    ('Shampoo Hidratação 350ml','Seda','Cabelos','7890000000110','un','Higiene pessoal'),
    ('Sorvete Napolitano 2L','Kibon','Sorvetes','7890000000127','un','Congelados')
  ) as v(nome, marca, categoria, ean, un, setor)
  join s on s.nome = v.setor
  returning id, ean
)
insert into public.lotes (produto_id, codigo_lote, data_validade, quantidade, demo)
select n.id, x.cod, public.hoje_sp() + x.dias, x.qtd, true
from novos n join (values
  ('7890000000011','L001', 5, 10),
  ('7890000000011','L002', 67, 28),
  ('7890000000028','A221', 180, 40),
  ('7890000000035','C090', 13, 24),
  ('2000000000046','LT12', 2, 8.5),
  ('7890000000059','P330', 1, 15),
  ('2000000000060','HF01', 0, 20),
  ('7890000000073','Y778', -3, 12),
  ('7890000000073','Y779', 22, 30),
  ('7890000000080','Q450', 9, 4.2),
  ('7890000000097','R100', 27, 48),
  ('7890000000103','D555', 240, 60),
  ('7890000000110','S010', -10, 6),
  ('7890000000127','K777', 18, 9)
) as x(ean, cod, dias, qtd) on x.ean = n.ean;
