import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Save, RefreshCw, Send } from "lucide-react";
import { toast } from "sonner";
import { configQuery, meQuery, erroMsg } from "@/lib/dados";
import { supabase } from "@/integrations/supabase/client";
import {
  statusWhatsapp,
  criarModeloWhatsapp,
  enviarTesteWhatsapp,
  verificarAgora,
} from "@/lib/whatsapp.functions";
import { paginaHead } from "@/lib/seo";
import { formatarDataHora } from "@/lib/validade";
import { PageHeader } from "@/components/app/ui";
import { SemPermissao } from "@/components/app/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
export const Route = createFileRoute("/_authenticated/configuracoes")({
  head: () =>
    paginaHead("Configurações", "Etapas de alerta, permissões e configuração do WhatsApp."),
  loader: ({ context }) => context.queryClient.ensureQueryData(configQuery),
  component: Pagina,
});
function Pagina() {
  const { data: cfg } = useSuspenseQuery(configQuery);
  const { data: me } = useQuery(meQuery);
  const qc = useQueryClient();
  const [f, setF] = useState(cfg),
    [etapas, setEtapas] = useState(cfg.etapas_alerta.join(", ")),
    [telefone, setTelefone] = useState(""),
    [modoTeste, setModoTeste] = useState<"template" | "texto">("template"),
    [ocupado, setOcupado] = useState(false);
  const statusFn = useServerFn(statusWhatsapp),
    modeloFn = useServerFn(criarModeloWhatsapp),
    testeFn = useServerFn(enviarTesteWhatsapp),
    verificarFn = useServerFn(verificarAgora);
  const {
    data: wa,
    error: erroWa,
    refetch,
  } = useQuery({
    queryKey: ["whatsapp-status"],
    queryFn: () => statusFn(),
    enabled: !!me?.isAdmin,
    retry: false,
  });
  if (!me?.isAdmin) return <SemPermissao />;
  async function executar(fn: () => Promise<unknown>, msg: string) {
    setOcupado(true);
    try {
      await fn();
      toast.success(msg);
      qc.invalidateQueries();
    } catch (e) {
      toast.error(erroMsg(e));
    } finally {
      setOcupado(false);
    }
  }
  async function salvar() {
    const lista = etapas.split(",").map((x) => Number(x.trim()));
    if (!lista.length || lista.some((x) => !Number.isInteger(x) || x < 0 || x > 365)) {
      toast.error("Use dias inteiros entre 0 e 365 separados por vírgulas.");
      return;
    }
    if (
      f.whatsapp_ativo &&
      (!wa?.conectado || !("modelo" in wa) || wa.modelo?.status !== "APPROVED")
    ) {
      toast.error("Conecte o WhatsApp e aguarde aprovação do modelo antes de ativar.");
      return;
    }
    await executar(async () => {
      const { error } = await supabase
        .from("configuracoes")
        .update({
          etapas_alerta: Array.from(new Set(lista)).sort((a, b) => b - a),
          alertar_vencidos: f.alertar_vencidos,
          funcionario_edita_lotes: f.funcionario_edita_lotes,
          whatsapp_ativo: f.whatsapp_ativo,
          whatsapp_modo: "template",
          whatsapp_template_nome: f.whatsapp_template_nome,
          whatsapp_template_idioma: f.whatsapp_template_idioma,
          updated_at: new Date().toISOString(),
        })
        .eq("id", 1);
      if (error) throw error;
    }, "Configurações salvas.");
  }
  return (
    <>
      <PageHeader titulo="Configurações" />
      <div className="max-w-3xl">
        <section className="border-b pb-6 mb-6">
          <h2 className="font-display text-2xl font-bold mb-4">Alertas de validade</h2>
          <Label htmlFor="etapas">Antecedência em dias</Label>
          <Input
            id="etapas"
            className="mt-2 mb-4"
            value={etapas}
            onChange={(e) => setEtapas(e.target.value)}
          />
          <div className="flex items-center justify-between gap-4 mb-4">
            <Label>Alertar após o vencimento</Label>
            <Switch
              checked={f.alertar_vencidos}
              onCheckedChange={(v) => setF({ ...f, alertar_vencidos: v })}
            />
          </div>
          <div className="flex items-center justify-between gap-4">
            <Label>Funcionários podem editar lotes de outros funcionários</Label>
            <Switch
              checked={f.funcionario_edita_lotes}
              onCheckedChange={(v) => setF({ ...f, funcionario_edita_lotes: v })}
            />
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            Fuso: São Paulo · Última verificação: {formatarDataHora(cfg.ultima_verificacao)}
          </p>
          <Button
            variant="outline"
            className="mt-3"
            disabled={ocupado}
            onClick={() => executar(() => verificarFn(), "Verificação concluída.")}
          >
            <RefreshCw /> Verificar agora
          </Button>
        </section>
        <section className="border-b pb-6 mb-6">
          <h2 className="font-display text-2xl font-bold mb-3">WhatsApp do mercado</h2>
          <p className="mb-3 text-sm">Conexão: {wa?.conectado ? "Conectado" : "Não conectado"}</p>
          {erroWa && <p className="text-destructive text-sm mb-3">{erroMsg(erroWa)}</p>}
          {wa?.conectado && (
            <>
              <p className="text-sm">{"numero" in wa ? wa.numero?.display_phone_number : ""}</p>
              <p className="text-sm mb-3">
                Modelo:{" "}
                {"modelo" in wa ? (wa.modelo?.status ?? "Não encontrado") : "Não encontrado"}
              </p>
              {"erroModelo" in wa && wa.erroModelo && (
                <p className="text-destructive text-sm">{wa.erroModelo}</p>
              )}
            </>
          )}
          <div className="grid gap-3 sm:grid-cols-2 mb-4">
            <div>
              <Label htmlFor="modelo">Nome do modelo</Label>
              <Input
                id="modelo"
                value={f.whatsapp_template_nome}
                onChange={(e) => setF({ ...f, whatsapp_template_nome: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="idioma-modelo">Idioma do modelo</Label>
              <Input
                id="idioma-modelo"
                value={f.whatsapp_template_idioma}
                onChange={(e) => setF({ ...f, whatsapp_template_idioma: e.target.value })}
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2 mb-4">
            <Button variant="outline" onClick={() => refetch()} disabled={ocupado}>
              <RefreshCw /> Atualizar conexão
            </Button>
            <Button
              variant="outline"
              disabled={ocupado || !wa?.conectado}
              onClick={() => executar(() => modeloFn(), "Modelo enviado para análise da Meta.")}
            >
              Solicitar modelo à Meta
            </Button>
          </div>
          <div className="flex items-center justify-between gap-4">
            <Label>Envio automático de alertas</Label>
            <Switch
              checked={f.whatsapp_ativo}
              onCheckedChange={(v) => setF({ ...f, whatsapp_ativo: v })}
            />
          </div>
        </section>
        <Button disabled={ocupado} onClick={salvar}>
          <Save /> Salvar configurações
        </Button>
        <section className="mt-8 border-t pt-6">
          <h2 className="font-display text-2xl font-bold mb-3">Teste de envio</h2>
          <div className="flex flex-col sm:flex-row gap-3">
            <Input
              aria-label="WhatsApp para teste"
              type="tel"
              placeholder="WhatsApp com DDD"
              value={telefone}
              onChange={(e) => setTelefone(e.target.value)}
            />
            <Select
              value={modoTeste}
              onValueChange={(v) => setModoTeste(v as "template" | "texto")}
            >
              <SelectTrigger className="sm:w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="template">Modelo aprovado</SelectItem>
                <SelectItem value="texto">Resposta (24 horas)</SelectItem>
              </SelectContent>
            </Select>
            <Button
              disabled={ocupado || !wa?.conectado}
              onClick={() =>
                executar(
                  () => testeFn({ data: { telefone, modo: modoTeste } }),
                  "Pedido aceito pelo WhatsApp; acompanhe a entrega em Notificações.",
                )
              }
            >
              <Send /> Enviar teste
            </Button>
          </div>
        </section>
      </div>
    </>
  );
}
