import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { AlertCircle, AlertTriangle, CheckCircle2, ClipboardPaste, Eraser, Loader2, PackageCheck, SearchCheck, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ImportacaoHistorico } from "@/components/app/ImportacaoHistorico";
import { ImportacaoTabela } from "@/components/app/ImportacaoTabela";
import { Kpi, PageHeader, Painel } from "@/components/app/ui";
import { supabase } from "@/integrations/supabase/client";
import { UNIDADES } from "@/lib/constants";
import { erroMsg, lotesAtivosQuery, meQuery, produtosQuery, setoresQuery } from "@/lib/dados";
import { analisar, criarLinhaVazia, lerTexto, resumoImportacao, type LinhaImport } from "@/lib/importacao";
import { paginaHead } from "@/lib/seo";
import { verificarImediato } from "@/lib/whatsapp.functions";

export const Route = createFileRoute("/_authenticated/importar")({
  head: () => paginaHead("Cadastro Inteligente", "Copie e cole listas de produtos para cadastrar em massa."),
  component: CadastroInteligente,
});

const TAMANHO_BLOCO = 100;

interface RetornoRpc {
  importacao_id: string;
  importados: number;
  produtos_novos: number;
  lotes_novos: number;
  lotes_atualizados: number;
  ignorados: number;
  erros: number;
  itens: { idx: number; status: string; mensagem?: string }[];
}

interface RelatorioFinal {
  importados: number;
  produtosNovos: number;
  lotesNovos: number;
  lotesAtualizados: number;
  ignorados: number;
  erros: number;
  falhas: { nome: string; ean: string; motivo: string }[];
}

function CadastroInteligente() {
  const qc = useQueryClient();
  const verificarFn = useServerFn(verificarImediato);
  const { data: me } = useQuery(meQuery);
  const { data: produtos = [] } = useQuery(produtosQuery);
  const { data: lotesAtivos = [] } = useQuery(lotesAtivosQuery);
  const { data: setores = [] } = useQuery(setoresQuery);

  const [texto, setTexto] = useState("");
  const [linhas, setLinhas] = useState<LinhaImport[]>([]);
  const [ignoradasLeitura, setIgnoradasLeitura] = useState(0);
  const [setorPadrao, setSetorPadrao] = useState("");
  const [catPadrao, setCatPadrao] = useState("");
  const [unidPadrao, setUnidPadrao] = useState("un");
  const [salvando, setSalvando] = useState(false);
  const [progresso, setProgresso] = useState(0);
  const [relatorio, setRelatorio] = useState<RelatorioFinal | null>(null);

  const existentes = useMemo(() => produtos.map((p) => ({ ean: p.ean, nome: p.nome, marca: p.marca })), [produtos]);
  const lotesRef = useMemo(() => lotesAtivos.map((l) => ({ ean: l.ean, data_validade: l.data_validade })), [lotesAtivos]);
  const analises = useMemo(() => analisar(linhas, existentes), [linhas, existentes]);
  const resumo = useMemo(() => resumoImportacao(linhas, analises, existentes, lotesRef), [linhas, analises, existentes, lotesRef]);

  const ownerSemLoja = Boolean(me?.isOwner && !me.loja_id);

  function analisarLista() {
    if (!texto.trim()) { toast.error("Cole uma lista de produtos antes de analisar."); return; }
    const r = lerTexto(texto, existentes);
    const setorAuto = setorPadrao || me?.setor_id || "";
    const prontas = r.linhas.map((l) => ({
      ...l,
      setor_id: l.setor_id || setorAuto,
      categoria: l.categoria || catPadrao.trim(),
      unidade_medida: l.unidade_medida || unidPadrao,
    }));
    setLinhas(prontas);
    setIgnoradasLeitura(r.ignoradas);
    setRelatorio(null);
    if (prontas.length === 0) toast.warning("Nenhum produto identificado no texto colado.");
    else toast.success(`${prontas.length} linha(s) identificada(s). Confira antes de cadastrar.`);
  }

  function limparTudo() {
    setTexto("");
    setLinhas([]);
    setIgnoradasLeitura(0);
    setRelatorio(null);
    setProgresso(0);
  }

  function aplicarPadraoNosNovos() {
    if (linhas.length === 0) return;
    setLinhas((prev) => prev.map((l) => ({
      ...l,
      setor_id: l.setor_id || setorPadrao,
      categoria: l.categoria || catPadrao.trim(),
      unidade_medida: l.unidade_medida || unidPadrao,
    })));
    toast.success("Padrão aplicado às linhas sem preenchimento.");
  }

  function alterarLinha(id: string, campo: keyof LinhaImport, valor: string) {
    setLinhas((prev) => prev.map((l) => {
      if (l.id !== id) return l;
      const atualizado = { ...l, [campo]: valor };
      if (campo === "validade" && valor) delete atualizado.dataInvalida;
      if (campo === "quantidade" && valor) delete atualizado.ambigua;
      return atualizado;
    }));
  }

  function excluirLinha(id: string) { setLinhas((prev) => prev.filter((l) => l.id !== id)); }

  function adicionarLinha() {
    const nova = criarLinhaVazia();
    nova.setor_id = setorPadrao || me?.setor_id || "";
    nova.categoria = catPadrao.trim();
    nova.unidade_medida = unidPadrao;
    setLinhas((prev) => [nova, ...prev]);
  }

  async function confirmarCadastro() {
    if (ownerSemLoja) { toast.error("Selecione no topo em qual unidade deseja cadastrar antes de confirmar."); return; }
    const validas = linhas.filter((l) => analises.get(l.id)?.pronto);
    if (validas.length === 0) { toast.error("Não há linhas válidas para cadastrar. Corrija os itens em vermelho."); return; }

    setSalvando(true);
    setProgresso(0);
    setRelatorio(null);

    let importacaoId: string | null = null;
    const idsRemover = new Set<string>();
    const acumulado: RelatorioFinal = { importados: 0, produtosNovos: 0, lotesNovos: 0, lotesAtualizados: 0, ignorados: 0, erros: 0, falhas: [] };

    try {
      for (let i = 0; i < validas.length; i += TAMANHO_BLOCO) {
        const bloco = validas.slice(i, i + TAMANHO_BLOCO);
        const payload = bloco.map((l) => ({
          ean: l.ean,
          nome: l.nome.trim(),
          marca: l.marca.trim(),
          validade: l.validade,
          quantidade: Number(l.quantidade),
          codigo_lote: l.codigo_lote.trim() || null,
          setor_id: l.setor_id || null,
          categoria: l.categoria.trim() || null,
          unidade_medida: l.unidade_medida || null,
        }));
        const { data, error } = await supabase.rpc("importar_produtos", {
          p_itens: payload,
          p_texto: importacaoId ? (null as unknown as string) : (texto.trim() || (null as unknown as string)),
          p_forcar: false,
          p_importacao_id: importacaoId ?? (null as unknown as string),
        });
        if (error) throw new Error(error.message);
        const res = data as unknown as RetornoRpc;
        importacaoId = res.importacao_id;
        acumulado.importados += res.importados;
        acumulado.produtosNovos += res.produtos_novos;
        acumulado.lotesNovos += res.lotes_novos;
        acumulado.lotesAtualizados += res.lotes_atualizados;
        acumulado.ignorados += res.ignorados;
        acumulado.erros += res.erros;

        for (const it of res.itens ?? []) {
          const orig = bloco[it.idx];
          if (!orig) continue;
          if (it.status === "importado" || it.status === "ignorado") {
            idsRemover.add(orig.id);
          } else {
            acumulado.falhas.push({ nome: orig.nome || "(sem nome)", ean: orig.ean || "—", motivo: it.mensagem ?? "Erro ao salvar" });
          }
        }
        setProgresso(Math.round(((i + bloco.length) / validas.length) * 100));
      }

      setLinhas((prev) => prev.filter((l) => !idsRemover.has(l.id)));
      setRelatorio(acumulado);
      await qc.invalidateQueries();
      verificarFn().catch(() => {});

      if (acumulado.erros === 0) {
        toast.success(`${acumulado.importados} item(ns) cadastrado(s) com sucesso!`);
      } else {
        toast.warning(`${acumulado.importados} cadastrado(s) e ${acumulado.erros} com erro. As linhas não salvas continuam na tabela.`);
      }
    } catch (e) {
      toast.error(erroMsg(e));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        titulo="Cadastro Inteligente"
        descricao="Copie uma lista de produtos de qualquer planilha ou sistema, cole abaixo, confira e cadastre tudo de uma vez."
        acoes={me && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary-soft px-3 py-1.5 text-xs font-semibold text-primary">
            <Store className="size-3.5" /> Unidade: {me.loja_nome}
          </span>
        )}
      />

      {ownerSemLoja && (
        <div className="flex items-start gap-2.5 rounded-xl border border-st-amarelo bg-st-amarelo-soft p-3.5 text-sm text-st-on-light">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <p>Você está visualizando <strong>Todas as unidades</strong>. Escolha uma unidade específica no seletor do topo antes de confirmar o cadastramento.</p>
        </div>
      )}

      <Painel titulo="1. Colar lista de produtos">
        <div className="space-y-4">
          <Textarea
            aria-label="Lista de produtos para importar"
            rows={7}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder={"Cole aqui sua lista (planilha, Excel, sistema, WhatsApp ou texto livre).\nExemplo:\n7891000315507\tLeite Integral Itambé\t20/12/2026\t15\tLote L01\nBiscoito Recheado 7896004000015 val 10/01/2027 24 un"}
            className="font-mono text-xs sm:text-sm"
          />

          <div className="grid gap-3 rounded-lg border bg-muted/35 p-3 sm:grid-cols-4 items-end">
            <div className="space-y-1">
              <Label className="text-xs">Setor padrão (produtos novos)</Label>
              <Select value={setorPadrao} onValueChange={setSetorPadrao}>
                <SelectTrigger className="h-9 bg-card text-xs"><SelectValue placeholder="Opcional" /></SelectTrigger>
                <SelectContent>{setores.map((s) => <SelectItem key={s.id} value={s.id}>{s.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Categoria padrão (produtos novos)</Label>
              <Input className="h-9 bg-card text-xs" value={catPadrao} onChange={(e) => setCatPadrao(e.target.value)} placeholder="Ex.: Mercearia" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Unidade padrão</Label>
              <Select value={unidPadrao} onValueChange={setUnidPadrao}>
                <SelectTrigger className="h-9 bg-card text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>{UNIDADES.map((u) => <SelectItem key={u.v} value={u.v}>{u.l}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <Button type="button" variant="outline" size="sm" className="h-9" disabled={linhas.length === 0} onClick={aplicarPadraoNosNovos}>
              Aplicar padrão aos novos
            </Button>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={analisarLista} className="min-w-44">
              <SearchCheck /> ANALISAR LISTA
            </Button>
            <Button type="button" variant="outline" onClick={limparTudo} disabled={!texto && linhas.length === 0 && !relatorio}>
              <Eraser /> LIMPAR
            </Button>
            {ignoradasLeitura > 0 && (
              <span className="self-center text-xs text-muted-foreground">{ignoradasLeitura} linha(s) sem texto/código ignorada(s).</span>
            )}
          </div>
        </div>
      </Painel>

      {relatorio && (
        <div className="rounded-xl border border-st-verde/50 bg-st-verde-soft/50 p-4 space-y-2 text-sm">
          <p className="font-display text-lg font-bold text-st-verde flex items-center gap-2">
            <PackageCheck className="size-5" /> Resultado do cadastramento em massa
          </p>
          <p>
            Cadastrados: <strong>{relatorio.importados}</strong> · Produtos novos: <strong>{relatorio.produtosNovos}</strong> · Lotes novos: <strong>{relatorio.lotesNovos}</strong> · Lotes atualizados: <strong>{relatorio.lotesAtualizados}</strong> · Ignorados (duplicidade): <strong>{relatorio.ignorados}</strong> · Erros: <strong>{relatorio.erros}</strong>
          </p>
          {relatorio.falhas.length > 0 && (
            <ul className="rounded-lg border border-st-vermelho/40 bg-card p-2.5 text-xs space-y-1 text-st-vermelho">
              {relatorio.falhas.map((f, i) => <li key={i}><strong>{f.nome}</strong> ({f.ean}): {f.motivo}</li>)}
            </ul>
          )}
        </div>
      )}

      {linhas.length > 0 && (
        <>
          <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
            <Kpi titulo="Produtos identificados" valor={resumo.totalLinhas} icone={<ClipboardPaste />} tom="primario" />
            <Kpi titulo="Prontos (verde)" valor={resumo.prontas} icone={<CheckCircle2 />} tom="verde" />
            <Kpi titulo="Conferir (amarelo)" valor={resumo.paraConferencia} icone={<AlertTriangle />} tom="amarelo" />
            <Kpi titulo="Com erros (vermelho)" valor={resumo.comErro} icone={<AlertCircle />} tom="alerta" />
          </div>

          <Painel titulo="2. Tabela de conferência">
            <ImportacaoTabela
              linhas={linhas}
              analises={analises}
              setores={setores}
              onAlterar={alterarLinha}
              onExcluir={excluirLinha}
              onAdicionar={adicionarLinha}
            />
          </Painel>

          <Painel titulo="3. Resumo antes de salvar">
            <div className="space-y-4">
              <div className="grid gap-3 grid-cols-2 sm:grid-cols-5 text-sm">
                <div className="rounded-lg border p-3"><span className="text-xs text-muted-foreground block">Produtos novos</span><strong className="font-display text-2xl text-primary tabular">{resumo.produtosNovos}</strong></div>
                <div className="rounded-lg border p-3"><span className="text-xs text-muted-foreground block">Lotes novos</span><strong className="font-display text-2xl text-st-verde tabular">{resumo.lotesNovos}</strong></div>
                <div className="rounded-lg border p-3"><span className="text-xs text-muted-foreground block">Lotes atualizados</span><strong className="font-display text-2xl text-foreground tabular">{resumo.lotesAtualizados}</strong></div>
                <div className="rounded-lg border p-3"><span className="text-xs text-muted-foreground block">Quantidades adicionadas</span><strong className="font-display text-2xl text-foreground tabular">{resumo.quantidadeTotal}</strong></div>
                <div className="rounded-lg border p-3"><span className="text-xs text-muted-foreground block">Precisam de correção</span><strong className="font-display text-2xl text-st-vermelho tabular">{resumo.comErro}</strong></div>
              </div>

              {salvando && (
                <div className="space-y-1.5">
                  <Progress value={progresso} />
                  <p className="text-xs text-muted-foreground tabular">Processando cadastro em massa... {progresso}%</p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">
                  {resumo.comErro > 0
                    ? `Somente as ${resumo.validas} linha(s) válida(s) serão salvas. As ${resumo.comErro} linha(s) em vermelho permanecerão na tabela para correção.`
                    : `Todas as ${resumo.validas} linha(s) estão prontas para entrar no estoque da unidade ${me?.loja_nome ?? ""}.`}
                </p>
                <Button
                  type="button"
                  size="lg"
                  disabled={salvando || resumo.validas === 0 || ownerSemLoja}
                  onClick={confirmarCadastro}
                  className="min-w-64"
                >
                  {salvando ? <Loader2 className="animate-spin" /> : <PackageCheck />}
                  CONFIRMAR E CADASTRAR TODOS ({resumo.validas})
                </Button>
              </div>
            </div>
          </Painel>
        </>
      )}

      <ImportacaoHistorico mostrarLoja={Boolean(me?.isOwner && !me.loja_id)} />
    </div>
  );
}