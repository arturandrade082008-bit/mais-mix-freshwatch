import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { KeyRound, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useServerFn } from "@tanstack/react-start";
import { SenhaInput } from "@/components/app/SenhaInput";
import { redefinirComToken, verificarToken } from "@/lib/funcionarios.functions";
import { Label } from "@/components/ui/label";
import { problemasSenha } from "@/lib/senha";
import logo from "@/assets/logo-mais-mix.png";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Nova senha – Mais Mix Controle de Validades" },
      { name: "description", content: "Crie uma nova senha para acessar o controle de validades do Mais Mix." },
      { property: "og:title", content: "Nova senha – Mais Mix Controle de Validades" },
      { property: "og:description", content: "Crie uma nova senha para acessar o controle de validades do Mais Mix." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Pagina,
});

function Pagina() {
  const navigate = useNavigate();
  const [estado, setEstado] = useState<"verificando" | "ok" | "invalido">("verificando");
  const [senha, setSenha] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const trocarToken = useServerFn(redefinirComToken);
  const checarToken = useServerFn(verificarToken);

  useEffect(() => {
    const t0 = new URLSearchParams(window.location.search).get("token");
    if (t0) {
      setToken(t0);
      checarToken({ data: { token: t0 } }).then((r) => setEstado(r.valido ? "ok" : "invalido")).catch(() => setEstado("invalido"));
      return;
    }
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const query = new URLSearchParams(window.location.search);
    if (hash.get("error") || query.get("error")) { setEstado("invalido"); return; }
    const recuperacao = hash.get("type") === "recovery" || query.has("code");
    const { data } = supabase.auth.onAuthStateChange((ev, s) => {
      if (ev === "PASSWORD_RECOVERY" || (recuperacao && s)) setEstado("ok");
    });
    const t = setTimeout(async () => {
      const { data: s } = await supabase.auth.getSession();
      setEstado((e) => (e === "verificando" ? (recuperacao && s.session ? "ok" : "invalido") : e));
    }, 1500);
    return () => { data.subscription.unsubscribe(); clearTimeout(t); };
  }, [checarToken]);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    const p = problemasSenha(senha);
    if (p.length) { toast.error("A senha precisa ter " + p.join(", ") + "."); return; }
    if (senha !== confirmar) { toast.error("As senhas não conferem."); return; }
    setCarregando(true);
    if (token) {
      try {
        const r = await trocarToken({ data: { token, senha } });
        toast.success(`Senha alterada. Entre com o usuário "${r.usuario}" e a nova senha.`);
        navigate({ to: "/auth", replace: true });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Não foi possível alterar a senha.");
      } finally {
        setCarregando(false);
      }
      return;
    }
    const { error } = await supabase.auth.updateUser({ password: senha });
    if (error) {
      setCarregando(false);
      toast.error(/same/i.test(error.message) ? "A nova senha deve ser diferente da anterior." : "Não foi possível alterar a senha. Solicite um novo link.");
      return;
    }
    await supabase.auth.signOut();
    setCarregando(false);
    toast.success("Senha alterada. Entre com seu usuário e a nova senha.");
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <div className="w-full max-w-sm">
        <div className="rounded-xl bg-card p-4 shadow-card mb-8">
          <img src={logo} alt="Supermercado Mais Mix" width={1040} height={352} className="w-full h-auto" />
        </div>
        {estado === "verificando" && <div className="flex justify-center py-10"><Loader2 className="animate-spin text-primary" /></div>}
        {estado === "invalido" && (
          <div className="space-y-4">
            <h1 className="font-display text-3xl font-bold">Link inválido ou expirado</h1>
            <p className="text-sm text-muted-foreground">Este link já foi usado ou perdeu a validade. Solicite um novo na tela de login ou ao administrador.</p>
            <Button className="w-full h-11" onClick={() => navigate({ to: "/auth" })}>Ir para o login</Button>
          </div>
        )}
        {estado === "ok" && (
          <form onSubmit={salvar} className="space-y-4">
            <div>
              <div className="flex items-center gap-2 text-primary"><KeyRound className="size-5" /><span className="font-display font-bold uppercase tracking-wider text-sm">Redefinir senha</span></div>
              <h1 className="font-display text-3xl font-bold">Crie uma nova senha</h1>
              <p className="text-sm text-muted-foreground">Mínimo de 8 caracteres, com letra maiúscula, minúscula e número.</p>
            </div>
            <div className="space-y-2"><Label htmlFor="nova">Nova senha</Label><SenhaInput id="nova" autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} /></div>
            <div className="space-y-2"><Label htmlFor="conf">Confirmar nova senha</Label><SenhaInput id="conf" autoComplete="new-password" value={confirmar} onChange={(e) => setConfirmar(e.target.value)} /></div>
            <Button type="submit" className="w-full h-11" disabled={carregando}>{carregando && <Loader2 className="animate-spin" />} Salvar nova senha</Button>
          </form>
        )}
      </div>
    </div>
  );
}
