import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Papel } from "./constants";
import type { VLote, VProduto } from "./tipos";

/** Busca todas as linhas paginando (a API limita 1000 por requisição). */
export async function buscarTodos<T>(
  montar: (de: number, ate: number) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const passo = 1000;
  const out: T[] = [];
  for (let de = 0; ; de += passo) {
    const { data, error } = await montar(de, de + passo - 1);
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < passo) break;
  }
  return out;
}

export interface Me {
  id: string;
  nome: string;
  usuario: string;
  setor_id: string | null;
  cargo: string | null;
  papel: Papel;
  isAdmin: boolean;
  isGestor: boolean;
  isOwner: boolean;
  /** Loja vinculada (funcionários) */
  store_id: string | null;
  /** Loja em uso: a vinculada, ou a escolhida pelo proprietário (null = todas) */
  loja_id: string | null;
  loja_nome: string;
}

export interface Loja { id: string; nome: string; codigo: string; ordem: number }

export const lojasQuery = queryOptions({
  queryKey: ["lojas"],
  staleTime: 5 * 60_000,
  queryFn: async (): Promise<Loja[]> => {
    const { data, error } = await supabase.from("lojas").select("id,nome,codigo,ordem").order("ordem");
    if (error) throw new Error(error.message);
    return data;
  },
});

export function papelDe(lista: Papel[]): Papel {
  return lista.includes("owner") ? "owner" : lista.includes("admin") ? "admin" : lista.includes("gerencia") ? "gerencia" : "funcionario";
}

export const meQuery = queryOptions({
  queryKey: ["me"],
  staleTime: 60_000,
  queryFn: async (): Promise<Me | null> => {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return null;
    const [{ data: p }, { data: roles }, { data: lojas }] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", u.user.id).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", u.user.id),
      supabase.from("lojas").select("id,nome"),
    ]);
    const lista = (roles ?? []).map((r) => r.role as Papel);
    const papel = papelDe(lista);
    const isOwner = papel === "owner";
    const loja_id = isOwner ? (p?.loja_atual_id ?? null) : (p?.store_id ?? null);
    const loja_nome = loja_id ? (lojas ?? []).find((l) => l.id === loja_id)?.nome ?? "Unidade" : isOwner ? "Todas as unidades" : "Sem unidade vinculada";
    return {
      id: u.user.id,
      nome: p?.nome_completo ?? u.user.email ?? "Usuário",
      usuario: p?.usuario ?? "",
      setor_id: p?.setor_id ?? null,
      cargo: p?.cargo ?? null,
      papel,
      isAdmin: isOwner || papel === "admin",
      isGestor: isOwner || papel === "admin" || papel === "gerencia",
      isOwner,
      store_id: p?.store_id ?? null,
      loja_id,
      loja_nome,
    };
  },
});

export const setoresQuery = queryOptions({
  queryKey: ["setores"],
  staleTime: 5 * 60_000,
  queryFn: async () => {
    const { data, error } = await supabase.from("setores").select("id,nome,ordem").order("ordem");
    if (error) throw new Error(error.message);
    return data;
  },
});

export const configQuery = queryOptions({
  queryKey: ["configuracoes"],
  queryFn: async () => {
    const { data, error } = await supabase.from("configuracoes").select("*").eq("id", 1).single();
    if (error) throw new Error(error.message);
    return data;
  },
});

export const funcionariosQuery = queryOptions({
  queryKey: ["funcionarios"],
  queryFn: async () => {
    const [{ data: perfis, error }, { data: roles }] = await Promise.all([
      supabase.from("profiles").select("*").order("nome_completo"),
      supabase.from("user_roles").select("user_id,role"),
    ]);
    if (error) throw new Error(error.message);
    return (perfis ?? []).map((p) => {
      const rs = (roles ?? []).filter((r) => r.user_id === p.id).map((r) => r.role as Papel);
      const papel = papelDe(rs);
      return { ...p, papel };
    });
  },
});

export const lotesAtivosQuery = queryOptions({
  queryKey: ["lotes", "ativos"],
  queryFn: () =>
    buscarTodos<VLote>((de, ate) =>
      supabase.from("v_lotes").select("*").gt("quantidade", 0).order("data_validade").range(de, ate),
    ),
});

export const lotesVencidosQuery = queryOptions({
  queryKey: ["lotes", "vencidos"],
  queryFn: () =>
    buscarTodos<VLote>((de, ate) =>
      supabase.from("v_lotes").select("*").lt("dias_restantes", 0).order("data_validade", { ascending: false }).range(de, ate),
    ),
});

export const produtosQuery = queryOptions({
  queryKey: ["produtos"],
  queryFn: () =>
    buscarTodos<VProduto>((de, ate) => supabase.from("v_produtos").select("*").order("nome").range(de, ate)),
});

export const produtoQuery = (id: string) =>
  queryOptions({
    queryKey: ["produto", id],
    queryFn: async () => {
      const [{ data: p, error }, lotes] = await Promise.all([
        supabase.from("v_produtos").select("*").eq("id", id).maybeSingle(),
        buscarTodos<VLote>((de, ate) =>
          supabase.from("v_lotes").select("*").eq("produto_id", id).order("data_validade").range(de, ate),
        ),
      ]);
      if (error) throw new Error(error.message);
      return { produto: p as VProduto | null, lotes };
    },
  });

export const dashboardQuery = (setor: string | null) =>
  queryOptions({
    queryKey: ["dashboard", setor],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("dashboard_resumo", setor ? { p_setor: setor } : {});
      if (error) throw new Error(error.message);
      return data as unknown as Dashboard;
    },
  });

export interface Dashboard {
  total_produtos: number;
  total_lotes: number;
  lotes_ativos: number;
  proximos: number;
  em_7: number;
  em_15: number;
  em_30: number;
  vencidos: number;
  unidades_risco: number;
  com_providencia: number;
  faixas: { vencido: number; ate7: number; ate15: number; ate30: number; mais30: number };
  por_setor: { setor: string; produtos: number; lotes: number }[];
  historico: { mes: string; lotes: number }[];
  vencidos_mes: { mes: string; lotes: number; perdas: number }[];
}

export function erroMsg(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return "Ocorreu um erro inesperado.";
}
