import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { buscarTodos } from "./dados";

export type Conferencia = Database["public"]["Tables"]["conferencias"]["Row"];
export type FotoConf = Database["public"]["Tables"]["conferencia_fotos"]["Row"];
export type EventoConf = Database["public"]["Tables"]["conferencia_eventos"]["Row"];

export type StatusConf = "pendente" | "em_andamento" | "aguardando_aprovacao" | "aprovada" | "necessita_correcao";
export const STATUS_CONF: Record<StatusConf, { label: string; classe: string }> = {
  pendente: { label: "Pendente", classe: "bg-muted text-foreground border" },
  em_andamento: { label: "Em andamento", classe: "bg-primary-soft text-primary" },
  aguardando_aprovacao: { label: "Aguardando aprovação", classe: "bg-st-amarelo text-st-on-light" },
  aprovada: { label: "Aprovada", classe: "bg-st-verde text-st-on-dark" },
  necessita_correcao: { label: "Necessita de correção", classe: "bg-st-vermelho text-st-on-dark" },
};
export const STATUS_LISTA = Object.keys(STATUS_CONF) as StatusConf[];

export const ACAO_CONF: Record<string, string> = {
  iniciada: "Conferência iniciada",
  finalizada: "Conferência finalizada",
  aprovada: "Aprovada pela gerência",
  reprovada: "Marcada para correção",
  solicitada: "Conferência solicitada pela gerência",
  nova_conferencia_solicitada: "Nova conferência solicitada",
  observacao: "Observação da gerência",
  analise_ia: "Análise de IA realizada",
  foto_enviada: "Foto enviada",
};

export interface FiltroConf {
  usuario?: string | undefined;
  setor?: string | undefined;
  status?: string | undefined;
  de?: string | undefined;
  ate?: string | undefined;
  somenteMinhas?: string; // id do usuário
}

export const conferenciasQuery = (f: FiltroConf) =>
  queryOptions({
    queryKey: ["conferencias", f],
    queryFn: () =>
      buscarTodos<Conferencia>((de, ate) => {
        let q = supabase.from("conferencias").select("*").order("created_at", { ascending: false });
        if (f.somenteMinhas) q = q.eq("user_id", f.somenteMinhas);
        if (f.usuario) q = q.eq("user_id", f.usuario);
        if (f.setor) q = q.eq("setor_id", f.setor);
        if (f.status) q = q.eq("status", f.status);
        if (f.de) q = q.gte("created_at", `${f.de}T00:00:00-03:00`);
        if (f.ate) q = q.lte("created_at", `${f.ate}T23:59:59-03:00`);
        return q.range(de, ate);
      }),
  });

export const conferenciaQuery = (id: string) =>
  queryOptions({
    queryKey: ["conferencia", id],
    queryFn: async () => {
      const [{ data: c, error }, { data: fotos }, { data: eventos }] = await Promise.all([
        supabase.from("conferencias").select("*").eq("id", id).maybeSingle(),
        supabase.from("conferencia_fotos").select("*").eq("conferencia_id", id).order("created_at"),
        supabase.from("conferencia_eventos").select("*").eq("conferencia_id", id).order("created_at"),
      ]);
      if (error) throw new Error(error.message);
      return { conferencia: c, fotos: fotos ?? [], eventos: eventos ?? [] };
    },
  });

export const avisosQuery = (userId: string | undefined) =>
  queryOptions({
    queryKey: ["avisos", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notificacoes_internas")
        .select("*")
        .eq("user_id", userId!)
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw new Error(error.message);
      return data;
    },
  });

/** URLs temporárias (1 hora) para exibir fotos privadas. */
export async function urlsAssinadas(paths: string[]): Promise<Record<string, string>> {
  if (!paths.length) return {};
  const { data, error } = await supabase.storage.from("conferencias").createSignedUrls(paths, 3600);
  if (error) throw new Error(error.message);
  const out: Record<string, string> = {};
  for (const d of data ?? []) if (d.path && d.signedUrl) out[d.path] = d.signedUrl;
  return out;
}

export const urlsQuery = (paths: string[]) =>
  queryOptions({
    queryKey: ["fotos-urls", [...paths].sort()],
    staleTime: 50 * 60_000,
    enabled: paths.length > 0,
    queryFn: () => urlsAssinadas(paths),
  });

/** Comprime a imagem (máx. 1600px, ~600 KB) e envia para o armazenamento privado. */
export async function enviarFoto(conferenciaId: string, userId: string, arquivo: File) {
  if (!arquivo.type.startsWith("image/")) throw new Error("Envie apenas imagens.");
  const { default: compressar } = await import("browser-image-compression");
  const comprimida = await compressar(arquivo, { maxSizeMB: 0.6, maxWidthOrHeight: 1600, useWebWorker: true, fileType: "image/jpeg", initialQuality: 0.8 });
  const dims = await new Promise<{ w: number; h: number }>((res) => {
    const img = new Image();
    img.onload = () => { res({ w: img.naturalWidth, h: img.naturalHeight }); URL.revokeObjectURL(img.src); };
    img.onerror = () => res({ w: 0, h: 0 });
    img.src = URL.createObjectURL(comprimida);
  });
  const path = `${userId}/${conferenciaId}/${crypto.randomUUID()}.jpg`;
  const { error: eUp } = await supabase.storage.from("conferencias").upload(path, comprimida, { contentType: "image/jpeg", upsert: false });
  if (eUp) throw new Error("Falha ao enviar a foto: " + eUp.message);
  const { error } = await supabase.from("conferencia_fotos").insert({
    conferencia_id: conferenciaId,
    user_id: userId,
    storage_path: path,
    tamanho_bytes: comprimida.size,
    largura: dims.w || null,
    altura: dims.h || null,
  });
  if (error) throw new Error("A foto foi enviada, mas não foi registrada: " + error.message);
  return { path, tamanho: comprimida.size, original: arquivo.size };
}

export function formatarDataHora(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
