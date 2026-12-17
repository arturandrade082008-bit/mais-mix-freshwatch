import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { buscarTodos } from "./dados";
import type { Database } from "@/integrations/supabase/types";
export type Registro = {
  id: string;
  produto: string;
  marca: string;
  ean: string;
  setor: string;
  setorId: string | null;
  funcionario: string;
  funcionarioId: string | null;
  data: string;
  validade: string | null;
  quantidade: number;
  acao: string;
  observacoes: string;
  detalhes?: string;
  loja?: string;
  valor?: number | null;
};
type ComLoja = { lojas: { nome: string } | null };
export type Fonte = "atividades" | "providencias" | "alertas";
export const registrosQuery = (fonte: Fonte) =>
  queryOptions({
    queryKey: [fonte],
    queryFn: async (): Promise<Registro[]> => {
      if (fonte === "atividades") {
        const rows = await buscarTodos<Database["public"]["Tables"]["atividades"]["Row"] & ComLoja>((a, b) =>
          supabase
            .from("atividades")
            .select("*, lojas(nome)")
            .order("created_at", { ascending: false })
            .range(a, b),
        );
        return rows.map((r) => ({
          id: r.id,
          produto: r.produto_nome ?? "—",
          marca: r.marca ?? "",
          ean: r.ean ?? "",
          setor: r.setor_nome ?? "",
          setorId: r.setor_id,
          funcionario: r.user_nome,
          funcionarioId: r.user_id,
          data: r.created_at,
          validade: r.data_validade,
          quantidade: r.quantidade ?? 0,
          acao: r.acao,
          loja: r.lojas?.nome ?? "",
          observacoes: r.descricao,
          detalhes: JSON.stringify(r.detalhes, null, 2),
        }));
      }
      if (fonte === "providencias") {
        const rows = await buscarTodos<Database["public"]["Tables"]["providencias"]["Row"] & ComLoja>(
          (a, b) =>
            supabase
              .from("providencias")
              .select("*, lojas(nome)")
              .order("created_at", { ascending: false })
              .range(a, b),
        );
        return rows.map((r) => ({
          id: r.id,
          produto: r.produto_nome,
          marca: r.marca ?? "",
          ean: r.ean ?? "",
          setor: r.setor_nome ?? "",
          setorId: r.setor_id,
          funcionario: r.user_nome,
          funcionarioId: r.user_id,
          data: r.data,
          validade: r.data_validade,
          quantidade: r.quantidade,
          acao: r.motivo,
          observacoes: r.observacoes ?? "",
          loja: r.lojas?.nome ?? "",
          valor: r.valor_total == null ? null : Number(r.valor_total),
        }));
      }
      const rows = await buscarTodos<Database["public"]["Tables"]["alertas"]["Row"]>((a, b) =>
        supabase.from("alertas").select("*").order("created_at", { ascending: false }).range(a, b),
      );
      return rows.map((r) => ({
        id: r.id,
        produto: r.produto_nome,
        marca: r.marca ?? "",
        ean: "",
        setor: r.setor_nome ?? "",
        setorId: r.setor_id,
        funcionario: "",
        funcionarioId: null,
        data: r.created_at,
        validade: r.data_validade,
        quantidade: r.quantidade ?? 0,
        acao:
          r.etapa < 0
            ? "Após o vencimento"
            : r.etapa === 0
              ? "Vence hoje"
              : `${r.etapa} dias antes`,
        observacoes: "",
      }));
    },
  });
export const pendenciasQuery = queryOptions({
  queryKey: ["pendencias"],
  queryFn: () =>
    buscarTodos<Database["public"]["Views"]["v_automacao_pendencias"]["Row"]>((a, b) =>
      supabase.from("v_automacao_pendencias").select("*").order("created_at", { ascending: false }).order("id", { ascending: false }).range(a, b),
    ),
});
export const responsaveisQuery = queryOptions({
  queryKey: ["whatsapp-responsaveis"],
  queryFn: async () => {
    const { data, error } = await supabase.from("whatsapp_responsaveis").select("*").order("nome");
    if (error) throw error;
    return data;
  },
});
export const enviosQuery = queryOptions({
  queryKey: ["whatsapp-envios"],
  queryFn: () =>
    buscarTodos<Database["public"]["Tables"]["whatsapp_envios"]["Row"]>((a, b) =>
      supabase
        .from("whatsapp_envios")
        .select("*")
        .order("created_at", { ascending: false })
        .range(a, b),
    ),
});
export const aberturasQuery = queryOptions({
  queryKey: ["whatsapp-aberturas"],
  queryFn: () => buscarTodos<Database["public"]["Tables"]["whatsapp_aberturas"]["Row"]>((a, b) =>
    supabase.from("whatsapp_aberturas").select("*").order("created_at", { ascending: false }).range(a, b)),
});
