import { createServerFn } from '@tanstack/react-start';
import { getRequestHeader, setResponseHeader } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { informacoesDispositivo, acessoOwnerPermitido } from './monitoramento';

export const statusOwner = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  setResponseHeader('Cache-Control','private, no-store');
  const { data, error } = await context.supabase.rpc('is_owner');
  if (error) throw new Error('Não foi possível verificar sua autorização.');
  return { owner: data === true, confirmado: data === true && context.claims['aal'] === 'aal2' };
});
const filtro = z.object({ busca: z.string().trim().max(120), inicio: z.string().datetime().nullable(), fim: z.string().datetime().nullable(), pagina: z.number().int().min(0).max(10000), usuario: z.string().uuid().nullable() });
export const carregarMonitoramento = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).inputValidator((v: unknown) => filtro.parse(v)).handler(async ({ context, data }) => {
  setResponseHeader('Cache-Control','private, no-store');
  const { data: autorizado, error: authError } = await context.supabase.rpc('owner_monitoramento_autorizado');
  if (authError || !acessoOwnerPermitido(autorizado === true)) throw new Error('Somente o OWNER ativo pode consultar o monitoramento.');
  const { data: resumo, error } = await context.supabase.rpc('monitoramento_resumo', { p_busca: data.busca, ...(data.inicio ? { p_inicio: data.inicio } : {}), ...(data.fim ? { p_fim: data.fim } : {}), p_pagina: data.pagina });
  if (error) throw new Error('Não foi possível carregar os indicadores.');
  let eventos = context.supabase.from('acesso_eventos').select('*',{ count: 'exact' }).order('created_at',{ascending:false}).order('id',{ascending:false}).range(data.pagina*25,data.pagina*25+24);
  if(data.usuario) eventos=eventos.eq('user_id',data.usuario);
  if(data.busca) eventos=eventos.ilike('identificacao',`%${data.busca.replace(/[%_]/g,'')}%`);
  if(data.inicio) eventos=eventos.gte('created_at',data.inicio);
  if(data.fim) eventos=eventos.lte('created_at',data.fim);
  let sessoes = context.supabase.from('acesso_sessoes').select('*',{count:'exact'}).order('entrada_em',{ascending:false}).order('id',{ascending:false}).range(data.pagina*25,data.pagina*25+24);
  if(data.usuario) sessoes=sessoes.eq('user_id',data.usuario);
  if(data.inicio) sessoes=sessoes.gte('entrada_em',data.inicio);
  if(data.fim) sessoes=sessoes.lte('entrada_em',data.fim);
  const [ev,se] = await Promise.all([eventos,sessoes]);
  if(ev.error || se.error) throw new Error('Não foi possível consultar o histórico.');
  return { resumo, eventos:ev.data ?? [], totalEventos:ev.count ?? 0, sessoes:se.data ?? [], totalSessoes:se.count ?? 0 };
});
export const registrarPresenca = createServerFn({ method:'POST' }).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>z.object({sair:z.boolean()}).parse(v)).handler(async ({context,data})=>{
  const t=informacoesDispositivo(getRequestHeader('user-agent') ?? '');
  const {error}=await context.supabase.rpc('registrar_presenca',{p_dispositivo:t.dispositivo,p_navegador:t.navegador,p_sistema:t.sistema,p_sair:data.sair});
  if(error) throw new Error('Não foi possível registrar sua presença.');
  return {ok:true};
});
