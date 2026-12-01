import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Eye, History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { lojasQuery } from "@/lib/dados";
import { formatarData, formatarDataHora } from "@/lib/validade";
import { Painel, Vazio } from "./ui";

export interface ImportacaoRow {
  id: string;
  store_id: string;
  user_nome: string;
  total_linhas: number;
  importados: number;
  produtos_novos: number;
  lotes_novos: number;
  lotes_atualizados: number;
  ignorados: number;
  erros: number;
  created_at: string;
}

export function ImportacaoHistorico({ mostrarLoja }: { mostrarLoja: boolean }) {
  const [sel, setSel] = useState<ImportacaoRow | null>(null);
  const { data: lojas = [] } = useQuery(lojasQuery);
  const lojaNome = (id: string) => lojas.find((l) => l.id === id)?.nome ?? "Unidade";

  const { data: lista = [], isLoading } = useQuery({
    queryKey: ["importacoes"],
    queryFn: async (): Promise<ImportacaoRow[]> => {
      const { data, error } = await supabase
        .from("importacoes")
        .select("id,store_id,user_nome,total_linhas,importados,produtos_novos,lotes_novos,lotes_atualizados,ignorados,erros,created_at")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw new Error(error.message);
      return (data ?? []) as ImportacaoRow[];
    },
  });

  const { data: itens = [], isLoading: carregandoItens } = useQuery({
    queryKey: ["importacao_itens", sel?.id],
    enabled: !!sel,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("importacao_itens")
        .select("id,ean,produto_nome,marca,data_validade,quantidade,codigo_lote,status,mensagem")
        .eq("importacao_id", sel!.id)
        .order("created_at");
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });

  return (
    <Painel titulo="Histórico de importações">
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando histórico...</p>
      ) : lista.length === 0 ? (
        <Vazio texto="Nenhuma importação realizada ainda nesta unidade." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-sm">
            <thead className="border-b text-xs uppercase text-muted-foreground">
              <tr>
                <th className="py-2 pr-3 text-left">Data / Horário</th>
                <th className="py-2 pr-3 text-left">Funcionário</th>
                {mostrarLoja && <th className="py-2 pr-3 text-left">Unidade</th>}
                <th className="py-2 px-2 text-right">Linhas</th>
                <th className="py-2 px-2 text-right">Prod. novos</th>
                <th className="py-2 px-2 text-right">Lotes novos</th>
                <th className="py-2 px-2 text-right">Atualizados</th>
                <th className="py-2 px-2 text-right">Erros</th>
                <th className="py-2 pl-2 text-right">Detalhes</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {lista.map((imp) => (
                <tr key={imp.id} className="hover:bg-muted/40">
                  <td className="py-2.5 pr-3 tabular whitespace-nowrap">{formatarDataHora(imp.created_at)}</td>
                  <td className="py-2.5 pr-3 font-medium">{imp.user_nome}</td>
                  {mostrarLoja && <td className="py-2.5 pr-3 text-xs text-muted-foreground">{lojaNome(imp.store_id)}</td>}
                  <td className="py-2.5 px-2 text-right tabular">{imp.total_linhas}</td>
                  <td className="py-2.5 px-2 text-right tabular font-semibold text-primary">{imp.produtos_novos}</td>
                  <td className="py-2.5 px-2 text-right tabular text-st-verde font-semibold">{imp.lotes_novos}</td>
                  <td className="py-2.5 px-2 text-right tabular">{imp.lotes_atualizados}</td>
                  <td className="py-2.5 px-2 text-right tabular">
                    {imp.erros > 0 ? <span className="font-semibold text-st-vermelho">{imp.erros}</span> : 0}
                  </td>
                  <td className="py-2.5 pl-2 text-right">
                    <Button type="button" size="sm" variant="outline" onClick={() => setSel(imp)}>
                      <Eye className="size-3.5" /> Consultar
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={!!sel} onOpenChange={(o) => { if (!o) setSel(null); }}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display text-xl">
              <History className="size-5 text-primary" /> Detalhes da importação
            </DialogTitle>
          </DialogHeader>
          {sel && (
            <div className="space-y-3 text-sm">
              <div className="grid gap-2 sm:grid-cols-3 rounded-lg bg-muted/50 p-3 text-xs">
                <div><span className="text-muted-foreground block">Funcionário</span><strong>{sel.user_nome}</strong></div>
                <div><span className="text-muted-foreground block">Unidade</span><strong>{lojaNome(sel.store_id)}</strong></div>
                <div><span className="text-muted-foreground block">Data e horário</span><strong className="tabular">{formatarDataHora(sel.created_at)}</strong></div>
              </div>
              <p className="text-xs text-muted-foreground">
                Recebidas: <strong>{sel.total_linhas}</strong> · Cadastradas: <strong>{sel.importados}</strong> · Produtos novos: <strong>{sel.produtos_novos}</strong> · Lotes novos: <strong>{sel.lotes_novos}</strong> · Atualizados: <strong>{sel.lotes_atualizados}</strong> · Ignoradas: <strong>{sel.ignorados}</strong> · Erros: <strong>{sel.erros}</strong>
              </p>
              {carregandoItens ? (
                <p className="text-muted-foreground">Carregando itens...</p>
              ) : (
                <div className="overflow-x-auto rounded-lg border">
                  <table className="w-full min-w-[540px] text-xs">
                    <thead className="bg-muted/70 uppercase text-muted-foreground">
                      <tr>
                        <th className="p-2 text-left">Produto</th>
                        <th className="p-2 text-left">EAN</th>
                        <th className="p-2 text-left">Validade</th>
                        <th className="p-2 text-right">Qtd</th>
                        <th className="p-2 text-left">Resultado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {itens.map((it) => (
                        <tr key={it.id}>
                          <td className="p-2 font-medium">{it.produto_nome || "—"} {it.marca ? <span className="text-muted-foreground">({it.marca})</span> : null}</td>
                          <td className="p-2 font-mono tabular">{it.ean || "—"}</td>
                          <td className="p-2 tabular">{it.data_validade ? formatarData(it.data_validade) : "—"}</td>
                          <td className="p-2 text-right tabular">{it.quantidade ?? "—"}</td>
                          <td className="p-2">
                            <span className={it.status === "erro" ? "font-semibold text-st-vermelho" : it.status === "ignorado" ? "font-semibold text-st-on-light" : "font-semibold text-st-verde"}>
                              {it.status}
                            </span>
                            {it.mensagem && <span className="block text-muted-foreground">{it.mensagem}</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Painel>
  );
}