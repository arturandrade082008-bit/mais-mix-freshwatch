import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { registrosQuery, type Registro } from "@/lib/gestao";
import { meQuery, lotesAtivosQuery, produtosQuery } from "@/lib/dados";
import { paginaHead } from "@/lib/seo";
import { PageHeader } from "@/components/app/ui";
import { SemPermissao } from "@/components/app/AppShell";
import { RegistrosTabela } from "@/components/app/RegistrosTabela";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
const opcoes = [
  ["produtos", "Produtos cadastrados"],
  ["proximos", "Próximos do vencimento"],
  ["vencidos", "Produtos vencidos"],
  ["setores", "Produtos por setor"],
  ["cadastros", "Cadastros por funcionário"],
  ["alteracoes", "Alterações por funcionário"],
  ["perdas", "Histórico de perdas"],
  ["providencias", "Histórico de providências"],
  ["alertas", "Produtos que receberam alertas"],
];
export const Route = createFileRoute("/_authenticated/relatorios")({
  head: () => paginaHead("Relatórios", "Relatórios de produtos, lotes, perdas e atividades."),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(produtosQuery),
      context.queryClient.ensureQueryData(lotesAtivosQuery),
      ...(["atividades", "providencias", "alertas"] as const).map((f) =>
        context.queryClient.ensureQueryData(registrosQuery(f)),
      ),
    ]),
  component: Pagina,
});
function Pagina() {
  const { data: p } = useSuspenseQuery(produtosQuery);
  const { data: l } = useSuspenseQuery(lotesAtivosQuery);
  const { data: a } = useSuspenseQuery(registrosQuery("atividades"));
  const { data: pv } = useSuspenseQuery(registrosQuery("providencias"));
  const { data: al } = useSuspenseQuery(registrosQuery("alertas"));
  const { data: me } = useQuery(meQuery);
  const [tipo, setTipo] = useState("produtos");
  if (!me?.isGestor) return <SemPermissao />;
  const produtos: Registro[] = p.map((r) => ({
    id: r.id,
    produto: r.nome,
    marca: r.marca,
    ean: r.ean,
    setor: r.setor_nome,
    setorId: r.setor_id,
    funcionario: r.criado_por_nome,
    funcionarioId: r.created_by,
    data: r.created_at,
    validade: r.proxima_validade,
    quantidade: r.quantidade_total,
    acao: "produto_cadastrado",
    observacoes: r.observacoes ?? "",
  }));
  const lotes: Registro[] = l
    .filter((r) =>
      tipo === "vencidos" ? r.dias_restantes < 0 : r.dias_restantes >= 0 && r.dias_restantes <= 30,
    )
    .map((r) => ({
      id: r.id,
      produto: r.produto_nome,
      marca: r.marca,
      ean: r.ean,
      setor: r.setor_nome,
      setorId: r.setor_id,
      funcionario: r.criado_por_nome,
      funcionarioId: r.created_by,
      data: r.data_validade,
      validade: r.data_validade,
      quantidade: r.quantidade,
      acao: tipo === "vencidos" ? "Vencido" : "Próximo do vencimento",
      observacoes: r.observacoes ?? "",
    }));
  const linhas =
    tipo === "proximos" || tipo === "vencidos"
      ? lotes
      : tipo === "alteracoes"
        ? a.filter((r) =>
            [
              "produto_editado",
              "lote_editado",
              "validade_alterada",
              "quantidade_alterada",
            ].includes(r.acao),
          )
        : tipo === "perdas"
          ? pv.filter((r) => r.quantidade > 0)
          : tipo === "providencias"
            ? pv
            : tipo === "alertas"
              ? al
              : produtos;
  const titulo = opcoes.find((o) => o[0] === tipo)?.[1] ?? "Relatório";
  return (
    <>
      <PageHeader titulo="Relatórios" />
      <div className="no-print mb-5 max-w-md">
        <Select value={tipo} onValueChange={setTipo}>
          <SelectTrigger aria-label="Tipo de relatório">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {opcoes.map(
              ([v, n]) =>
                v && (
                  <SelectItem key={v} value={v}>
                    {n}
                  </SelectItem>
                ),
            )}
          </SelectContent>
        </Select>
      </div>
      <h2 className="font-display text-2xl font-bold mb-4">{titulo}</h2>
      <RegistrosTabela
        key={tipo}
        registros={
          tipo === "setores"
            ? [...linhas].sort((a, b) => a.setor.localeCompare(b.setor))
            : tipo === "cadastros"
              ? [...linhas].sort((a, b) => a.funcionario.localeCompare(b.funcionario))
              : linhas
        }
        titulo={titulo}
      />
    </>
  );
}
