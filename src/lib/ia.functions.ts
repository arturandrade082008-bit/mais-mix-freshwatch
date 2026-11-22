import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { buscarTodos } from "@/lib/dados";
import { calcularPrevisao, CRITERIOS_PADRAO, type LoteReg, type PerdaReg } from "@/lib/previsao";
import { hojeSP } from "@/lib/validade";

const MODELO = "openai/gpt-6-astra" as const;

function textoDaResposta(r: unknown): string {
  const out = (r as { output?: { type: string; content?: { type: string; text?: string }[] }[] }).output ?? [];
  return out
    .filter((o) => o.type === "message")
    .flatMap((o) => o.content ?? [])
    .filter((c) => c.type === "output_text")
    .map((c) => c.text ?? "")
    .join("");
}

function paraBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

function erroIA(e: unknown): Error {
  const nome = (e as { name?: string })?.name ?? "";
  console.error("[IA]", e);
  if (/RateLimit/.test(nome)) return new Error("A IA está ocupada agora. Tente novamente em alguns minutos.");
  if (/PaymentRequired/.test(nome)) return new Error("Créditos de IA esgotados. Adicione créditos para continuar usando a análise.");
  return new Error("Não foi possível concluir a análise com IA agora. Tente novamente.");
}

const SCHEMA_CONF = {
  type: "object",
  additionalProperties: false,
  required: ["resumo", "nivel_atencao", "fotos", "recomendacoes_gerais", "pontos_reconferencia"],
  properties: {
    resumo: { type: "string" },
    nivel_atencao: { type: "string", enum: ["baixo", "medio", "alto"] },
    recomendacoes_gerais: { type: "array", items: { type: "string" } },
    pontos_reconferencia: { type: "array", items: { type: "string" } },
    fotos: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["indice", "encontrado", "problemas", "etiquetas_validade", "recomendacoes", "reconferir", "imagem_confiavel", "observacao_confiabilidade"],
        properties: {
          indice: { type: "integer" },
          encontrado: { type: "string" },
          problemas: { type: "array", items: { type: "string" } },
          etiquetas_validade: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["texto_lido", "legivel", "possivel_vencido"],
              properties: {
                texto_lido: { type: "string" },
                legivel: { type: "boolean" },
                possivel_vencido: { type: ["boolean", "null"] },
              },
            },
          },
          recomendacoes: { type: "array", items: { type: "string" } },
          reconferir: { type: "array", items: { type: "string" } },
          imagem_confiavel: { type: "boolean" },
          observacao_confiabilidade: { type: "string" },
        },
      },
    },
  },
} as const;

export interface AnaliseFoto {
  indice: number;
  encontrado: string;
  problemas: string[];
  etiquetas_validade: { texto_lido: string; legivel: boolean; possivel_vencido: boolean | null }[];
  recomendacoes: string[];
  reconferir: string[];
  imagem_confiavel: boolean;
  observacao_confiabilidade: string;
}
export interface AnaliseConferencia {
  resumo: string;
  nivel_atencao: "baixo" | "medio" | "alto";
  fotos: AnaliseFoto[];
  recomendacoes_gerais: string[];
  pontos_reconferencia: string[];
}

/** Analisa as fotos de uma conferência com IA. Apenas sugere – a decisão é sempre humana. */
export const analisarConferencia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    // RLS garante que só o dono ou a gerência enxergam a conferência
    const { data: conf } = await sb.from("conferencias").select("id,setor_nome,status").eq("id", data.id).maybeSingle();
    if (!conf) throw new Error("Conferência não encontrada.");
    if (conf.status === "pendente" || conf.status === "em_andamento") throw new Error("Finalize a conferência antes da análise.");
    const { data: fotos } = await sb.from("conferencia_fotos").select("id,storage_path").eq("conferencia_id", data.id).order("created_at").limit(12);
    if (!fotos?.length) throw new Error("Esta conferência não tem fotos.");

    const imagens: { type: "input_image"; image_url: string; detail: "high" }[] = [];
    for (const f of fotos) {
      const { data: blob, error } = await sb.storage.from("conferencias").download(f.storage_path);
      if (error || !blob) throw new Error("Não foi possível ler uma das fotos.");
      const b64 = paraBase64(new Uint8Array(await blob.arrayBuffer()));
      imagens.push({ type: "input_image", image_url: `data:${blob.type || "image/jpeg"};base64,${b64}`, detail: "high" });
    }

    const { generateResponse } = await import("@lovable.dev/ai-gateway");
    let analise: AnaliseConferencia;
    try {
      const r = await generateResponse({
        model: MODELO,
        instructions:
          "Você é um auditor de prevenção de perdas de supermercado. Analise fotos de prateleiras do setor informado. " +
          "Regras obrigatórias: descreva apenas o que é visível; NUNCA invente produtos, marcas, datas ou quantidades. " +
          "Só transcreva uma data de validade se ela estiver claramente legível; caso contrário marque legivel=false e escreva " +
          "'A imagem não permite uma identificação confiável'. possivel_vencido só pode ser true/false quando a data estiver legível " +
          "(compare com a data de hoje informada); senão use null. Se a foto estiver borrada, escura ou distante, marque imagem_confiavel=false e explique. " +
          "Você não aprova nem reprova conferências: apenas aponta possíveis problemas e recomendações para o funcionário. Responda em português do Brasil.",
        input: [
          {
            role: "user",
            content: [
              { type: "input_text", text: `Setor: ${conf.setor_nome}. Data de hoje: ${hojeSP()}. Há ${imagens.length} foto(s), numeradas a partir de 1 na ordem enviada. Para cada foto indique: o que encontrou, possíveis problemas (desorganização, produto fora do lugar, prateleira que precisa de atenção), etiquetas de validade visíveis, recomendações e pontos para nova conferência.` },
              ...imagens,
            ],
          },
        ],
        text: { format: { type: "json_schema", name: "analise_conferencia", strict: true, schema: SCHEMA_CONF } },
      });
      analise = JSON.parse(textoDaResposta(r)) as AnaliseConferencia;
    } catch (e) {
      throw erroIA(e);
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    for (const fa of analise.fotos) {
      const f = fotos[fa.indice - 1];
      if (f) await supabaseAdmin.from("conferencia_fotos").update({ ia_analise: fa as never }).eq("id", f.id);
    }
    await supabaseAdmin.from("conferencias").update({ ia_resumo: analise as never, ia_analisada_em: new Date().toISOString() }).eq("id", data.id);
    const { data: perfil } = await supabaseAdmin.from("profiles").select("nome_completo").eq("id", context.userId).maybeSingle();
    await supabaseAdmin.from("conferencia_eventos").insert({
      conferencia_id: data.id,
      user_id: context.userId,
      user_nome: perfil?.nome_completo ?? "",
      acao: "analise_ia",
      detalhes: `Atenção ${{ baixo: "baixa", medio: "média", alto: "alta" }[analise.nivel_atencao]}: ${analise.resumo}`.slice(0, 500),
    });
    return analise;
  });

async function exigirGestor(ctx: { supabase: any; userId: string }) {
  const { data } = await ctx.supabase.rpc("is_gestor", { _user_id: ctx.userId });
  if (!data) throw new Error("Apenas proprietário e gerência podem acessar a previsão de perdas.");
}

async function montarDados(sb: any) {
  const [perdasRaw, lotesRaw, produtos, confs] = await Promise.all([
    buscarTodos<{ data: string; quantidade: number; motivo: string; produto_id: string | null; produto_nome: string; setor_nome: string | null; valor_total: number | null }>((de, ate) =>
      sb.from("providencias").select("data,quantidade,motivo,produto_id,produto_nome,setor_nome,valor_total").range(de, ate),
    ),
    buscarTodos<LoteReg & { demo: boolean }>((de, ate) =>
      sb.from("v_lotes").select("produto_id,produto_nome,setor_nome,quantidade,quantidade_inicial,dias_restantes,data_validade,demo").range(de, ate),
    ),
    buscarTodos<{ id: string; custo_unitario: number | null }>((de, ate) => sb.from("produtos").select("id,custo_unitario").range(de, ate)),
    buscarTodos<{ setor_nome: string; status: string; ia_resumo: { nivel_atencao?: string } | null; created_at: string }>((de, ate) =>
      sb.from("conferencias").select("setor_nome,status,ia_resumo,created_at").gte("created_at", new Date(Date.now() - 60 * 86400_000).toISOString()).range(de, ate),
    ),
  ]);
  const custos: Record<string, number | null> = {};
  for (const p of produtos) custos[p.id] = p.custo_unitario == null ? null : Number(p.custo_unitario);
  const perdas: PerdaReg[] = perdasRaw.map((p) => ({ ...p, quantidade: Number(p.quantidade) }));
  const lotes: LoteReg[] = lotesRaw.filter((l) => !l.demo).map((l) => ({ ...l, quantidade: Number(l.quantidade), quantidade_inicial: Number(l.quantidade_inicial) }));
  const { data: lojaId } = await sb.rpc("minha_loja");
  let loja: { id: string | null; nome: string; consolidado: boolean } = { id: null, nome: "Todas as unidades (consolidado)", consolidado: true };
  let criterios = CRITERIOS_PADRAO;
  if (lojaId) {
    const { data: l } = await sb.from("lojas").select("*").eq("id", lojaId).maybeSingle();
    if (l) {
      loja = { id: l.id, nome: l.nome, consolidado: false };
      criterios = { exp_perdas: l.prev_exp_perdas, exp_meses: l.prev_exp_meses, conf_perdas: l.prev_conf_perdas, conf_meses: l.prev_conf_meses, conf_lotes_vencidos: l.prev_conf_lotes_vencidos };
    }
  }
  const previsao = calcularPrevisao(perdas, lotes, custos, hojeSP(), criterios);
  const setores = new Map<string, { setor: string; conferencias: number; atencao_alta: number; correcoes: number }>();
  for (const c of confs) {
    const s = setores.get(c.setor_nome) ?? { setor: c.setor_nome, conferencias: 0, atencao_alta: 0, correcoes: 0 };
    s.conferencias++;
    if (c.ia_resumo?.nivel_atencao === "alto") s.atencao_alta++;
    if (c.status === "necessita_correcao") s.correcoes++;
    setores.set(c.setor_nome, s);
  }
  return { loja, previsao, conferencias: [...setores.values()] };
}

export const dadosPrevisao = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await exigirGestor(context);
    return montarDados(context.supabase);
  });

const SCHEMA_REC = {
  type: "object",
  additionalProperties: false,
  required: ["analise", "recomendacoes"],
  properties: {
    analise: { type: "string" },
    recomendacoes: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["prioridade", "acao", "motivo"],
        properties: {
          prioridade: { type: "string", enum: ["alta", "media", "baixa"] },
          acao: { type: "string" },
          motivo: { type: "string" },
        },
      },
    },
  },
} as const;

export interface RecomendacoesIA {
  analise: string;
  recomendacoes: { prioridade: "alta" | "media" | "baixa"; acao: string; motivo: string }[];
}

export const recomendacoesPerdas = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await exigirGestor(context);
    const dados = await montarDados(context.supabase);
    const { generateResponse } = await import("@lovable.dev/ai-gateway");
    try {
      const r = await generateResponse({
        model: MODELO,
        instructions:
          "Você é consultor de prevenção de perdas de um supermercado. Use SOMENTE os dados JSON fornecidos; não invente produtos, setores, valores ou números. " +
          "Cite os nomes exatamente como aparecem. Se 'confiavel' for false, diga claramente que a previsão ainda não é confiável e por quê. " +
          "Valores em reais só existem para produtos com custo cadastrado. Sugira ações práticas: conferir produtos, priorizar retirada de lotes próximos do vencimento, " +
          "melhorar organização de prateleiras/setores com alertas das conferências, acompanhar produtos com histórico de perdas e avaliar ações comerciais (ex.: promoção) para itens perto de vencer. " +
          "No máximo 8 recomendações. Português do Brasil.",
        input: [{ role: "user", content: [{ type: "input_text", text: JSON.stringify(dados) }] }],
        text: { format: { type: "json_schema", name: "recomendacoes_perdas", strict: true, schema: SCHEMA_REC } },
      });
      return { ...(JSON.parse(textoDaResposta(r)) as RecomendacoesIA), geradoEm: new Date().toISOString() };
    } catch (e) {
      throw erroIA(e);
    }
  });
