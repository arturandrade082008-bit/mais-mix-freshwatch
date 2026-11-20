import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { resumoAutomacao, enviarTesteWhatsapp } from "@/lib/whatsapp.functions";
import { formatarDataHora } from "@/lib/validade";
import { erroMsg } from "@/lib/dados";
import { Kpi, Painel } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function AutomacaoAlertas({ isAdmin }: { isAdmin: boolean }) {
  const resumoFn = useServerFn(resumoAutomacao), testeFn = useServerFn(enviarTesteWhatsapp);
  const { data: r, error } = useQuery({ queryKey: ["automacao-resumo"], queryFn: () => resumoFn(), refetchInterval: 60_000, retry: false });
  const [tel, setTel] = useState(""), [enviando, setEnviando] = useState(false);
  async function testar() {
    setEnviando(true);
    try {
      await testeFn({ data: { telefone: tel, modo: "template" } });
      toast.success("A Meta aceitou a mensagem de teste.");
    } catch (e) { toast.error(erroMsg(e)); } finally { setEnviando(false); }
  }
  return (
    <Painel titulo="Automação de alertas">
      <div className="p-4">
        {error && <p className="text-sm text-destructive mb-3">{erroMsg(error)}</p>}
        <p className="text-sm mb-3">
          WhatsApp: <strong>{r ? (r.conectado ? (r.ativo ? "Conectado · envio automático ativo" : "Conectado · envio automático desligado") : "Não configurado") : "…"}</strong>
          {" · "}Última verificação: {formatarDataHora(r?.ultima ?? null)}
          {" · "}Próxima: {r ? formatarDataHora(r.proxima) : "…"}
        </p>
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          <Kpi titulo="Alertas enviados" valor={r?.enviados ?? "–"} tom="verde" />
          <Kpi titulo="Pendentes" valor={r?.pendentes ?? "–"} tom="amarelo" />
          <Kpi titulo="Com falha" valor={r?.falhas ?? "–"} tom="alerta" />
          <Kpi titulo="Lotes em risco" valor={r?.risco ?? "–"} tom="laranja" detalhe="Até 30 dias ou vencidos" />
        </div>
        {isAdmin && (
          <div className="mt-4 flex flex-wrap gap-2">
            <Input type="tel" aria-label="Número autorizado para teste" placeholder="+55 (11) 98765-4321" className="max-w-xs" value={tel} onChange={(e) => setTel(e.target.value)} />
            <Button variant="outline" disabled={enviando || !r?.conectado || tel.length < 8} onClick={testar}><Send /> Enviar mensagem de teste</Button>
          </div>
        )}
      </div>
    </Painel>
  );
}
