import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, LogIn, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SenhaInput } from "@/components/app/SenhaInput";
import { Label } from "@/components/ui/label";
import { emailDoUsuario, USUARIO_REGEX } from "@/lib/constants";
import { criarPrimeiroAdmin, entrarComUsuario, statusInicial } from "@/lib/funcionarios.functions";
import { erroMsg } from "@/lib/dados";
import logo from "@/assets/logo-mais-mix.png";

export const Route = createFileRoute("/auth")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Entrar – Mais Mix Controle de Validades" },
      { name: "description", content: "Acesso dos funcionários ao controle de validades do Supermercado Mais Mix." },
      { property: "og:title", content: "Entrar – Mais Mix Controle de Validades" },
      { property: "og:description", content: "Acesso dos funcionários ao controle de validades do Supermercado Mais Mix." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const status = useServerFn(statusInicial);
  const { data, isLoading } = useQuery({ queryKey: ["status-inicial"], queryFn: () => status() });

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/painel", replace: true });
    });
  }, [navigate]);

  return (
    <div className="min-h-screen grid lg:grid-cols-[1.1fr_1fr] bg-background">
      <div className="hidden lg:flex flex-col justify-between bg-primary text-primary-foreground p-12 relative overflow-hidden">
        <div className="absolute -right-24 -top-24 size-96 rounded-full bg-primary-foreground/5" />
        <div className="absolute -left-16 bottom-10 size-72 rounded-full bg-alerta/20" />
        <div className="relative">
          <p className="font-display text-sm uppercase tracking-[0.3em] text-primary-foreground/70">Sistema interno</p>
          <h1 className="font-display text-5xl font-extrabold leading-tight mt-3">
            Controle de Validades
          </h1>
          <p className="mt-4 text-lg text-primary-foreground/80 max-w-md">
            Acompanhe cada lote, receba alertas no WhatsApp e saiba quem registrou cada operação.
          </p>
        </div>
        <ul className="relative grid gap-3 text-primary-foreground/90">
          {["Lotes com validades independentes", "Alertas automáticos 30, 15, 7, 3 dias e no vencimento", "Histórico completo por funcionário"].map((t) => (
            <li key={t} className="flex items-center gap-3">
              <span className="size-2 rounded-full bg-alerta" />
              {t}
            </li>
          ))}
        </ul>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="rounded-xl bg-card p-4 shadow-card mb-8">
            <img src={logo} alt="Supermercado Mais Mix" width={1040} height={352} className="w-full h-auto" />
          </div>
          {isLoading ? (
            <div className="flex justify-center py-10"><Loader2 className="animate-spin text-primary" /></div>
          ) : data?.precisaAdmin ? (
            <PrimeiroAcesso onOk={() => navigate({ to: "/painel", replace: true })} />
          ) : (
            <Login onOk={() => navigate({ to: "/painel", replace: true })} />
          )}
        </div>
      </div>
    </div>
  );
}

function Login({ onOk }: { onOk: () => void }) {
  const entrarFn = useServerFn(entrarComUsuario);
  const [esqueci, setEsqueci] = useState(false);
  const [usuario, setUsuario] = useState("");
  const [senha, setSenha] = useState("");
  const [carregando, setCarregando] = useState(false);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    const u = usuario.trim().toLowerCase();
    if (!u || !senha) { toast.error("Informe usuário e senha."); return; }
    setCarregando(true);
    try {
      const r = await entrarFn({ data: { usuario: u, senha } });
      if (!r.ok) {
        toast.error(r.banido ? "Este usuário está desativado. Procure o administrador." : "Usuário ou senha incorretos.");
        return;
      }
      const { error } = await supabase.auth.setSession({ access_token: r.access_token, refresh_token: r.refresh_token });
      if (error) throw error;
      onOk();
    } catch (err) {
      toast.error(erroMsg(err));
    } finally {
      setCarregando(false);
    }
  }

  if (esqueci) return <EsqueciSenha onVoltar={() => setEsqueci(false)} />;

  return (
    <form onSubmit={entrar} className="space-y-5">
      <div>
        <h2 className="font-display text-3xl font-bold text-foreground">Entrar</h2>
        <p className="text-sm text-muted-foreground">Use o usuário e a senha fornecidos pela gerência.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="usuario">Usuário</Label>
        <Input id="usuario" autoComplete="username" autoCapitalize="none" value={usuario} onChange={(e) => setUsuario(e.target.value)} placeholder="ex.: joao.silva" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="senha">Senha</Label>
        <SenhaInput id="senha" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
        <button type="button" onClick={() => setEsqueci(true)} className="text-sm font-medium text-primary hover:underline">
          Esqueci minha senha?
        </button>
      </div>
      <Button type="submit" className="w-full h-11 text-base" disabled={carregando}>
        {carregando ? <Loader2 className="animate-spin" /> : <LogIn />} Entrar
      </Button>
    </form>
  );
}

function EsqueciSenha({ onVoltar }: { onVoltar: () => void }) {
  const [email, setEmail] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [carregando, setCarregando] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    const v = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { toast.error("Informe um e-mail válido."); return; }
    setCarregando(true);
    const { error } = await supabase.auth.resetPasswordForEmail(v, { redirectTo: `${window.location.origin}/reset-password` });
    setCarregando(false);
    if (error && /rate|limit|429/i.test(error.message)) { toast.error("Muitas tentativas. Aguarde alguns minutos e tente de novo."); return; }
    // Mesma resposta para e-mails cadastrados ou não.
    setEnviado(true);
  }

  if (enviado) {
    return (
      <div className="space-y-5">
        <h2 className="font-display text-3xl font-bold text-foreground">Verifique seu e-mail</h2>
        <p className="text-sm text-muted-foreground">
          Se este e-mail estiver cadastrado, você receberá em instantes um link para criar uma nova senha. O link vale por tempo limitado e só pode ser usado uma vez. Se não chegar, peça ao administrador um link de redefinição.
        </p>
        <Button variant="outline" className="w-full h-11" onClick={onVoltar}>Voltar ao login</Button>
      </div>
    );
  }

  return (
    <form onSubmit={enviar} className="space-y-5">
      <div>
        <h2 className="font-display text-3xl font-bold text-foreground">Recuperar senha</h2>
        <p className="text-sm text-muted-foreground">Informe o e-mail cadastrado na sua conta.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="email-rec">E-mail</Label>
        <Input id="email-rec" type="email" autoComplete="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <Button type="submit" className="w-full h-11 text-base" disabled={carregando}>
        {carregando && <Loader2 className="animate-spin" />} Enviar link de recuperação
      </Button>
      <button type="button" onClick={onVoltar} className="w-full text-sm text-muted-foreground hover:underline">Voltar ao login</button>
    </form>
  );
}

function PrimeiroAcesso({ onOk }: { onOk: () => void }) {
  const criar = useServerFn(criarPrimeiroAdmin);
  const [f, setF] = useState({ nome_completo: "", usuario: "", senha: "", confirmar: "", cargo: "Administrador" });
  const [carregando, setCarregando] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    const usuario = f.usuario.trim().toLowerCase();
    if (f.nome_completo.trim().length < 3) { toast.error("Informe o nome completo."); return; }
    if (!USUARIO_REGEX.test(usuario)) { toast.error("Usuário: 3 a 30 letras minúsculas, números, ponto ou hífen."); return; }
    if (f.senha.length < 6) { toast.error("A senha deve ter pelo menos 6 caracteres."); return; }
    if (f.senha !== f.confirmar) { toast.error("As senhas não conferem."); return; }
    setCarregando(true);
    try {
      await criar({ data: { nome_completo: f.nome_completo, usuario, senha: f.senha, setor_id: null, cargo: f.cargo || null } });
      const { error } = await supabase.auth.signInWithPassword({ email: emailDoUsuario(usuario), password: f.senha });
      if (error) throw error;
      toast.success("Administrador criado. Bem-vindo!");
      onOk();
    } catch (err) {
      toast.error(erroMsg(err));
    } finally {
      setCarregando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="space-y-4">
      <div>
        <div className="flex items-center gap-2 text-primary"><ShieldCheck className="size-5" /><span className="font-display font-bold uppercase tracking-wider text-sm">Primeiro acesso</span></div>
        <h2 className="font-display text-3xl font-bold">Criar administrador</h2>
        <p className="text-sm text-muted-foreground">Este será o usuário principal. Depois, cadastre os demais funcionários pelo sistema.</p>
      </div>
      <div className="space-y-2"><Label>Nome completo</Label><Input value={f.nome_completo} onChange={(e) => setF({ ...f, nome_completo: e.target.value })} /></div>
      <div className="space-y-2"><Label>Usuário de acesso</Label><Input autoCapitalize="none" value={f.usuario} onChange={(e) => setF({ ...f, usuario: e.target.value })} placeholder="ex.: gerente" /></div>
      <div className="space-y-2"><Label>Cargo</Label><Input value={f.cargo} onChange={(e) => setF({ ...f, cargo: e.target.value })} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2"><Label>Senha</Label><SenhaInput value={f.senha} onChange={(e) => setF({ ...f, senha: e.target.value })} /></div>
        <div className="space-y-2"><Label>Confirmar</Label><SenhaInput value={f.confirmar} onChange={(e) => setF({ ...f, confirmar: e.target.value })} /></div>
      </div>
      <Button type="submit" className="w-full h-11" disabled={carregando}>{carregando && <Loader2 className="animate-spin" />} Criar e entrar</Button>
    </form>
  );
}
