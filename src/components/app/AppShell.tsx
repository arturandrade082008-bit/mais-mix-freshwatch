import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertTriangle, BarChart3, Bell, CalendarClock, ClipboardList, ClipboardPaste, History, Home, LogOut, MessageCircle,
  Package, PackagePlus, Settings, Trash2, Users, Camera, ShieldCheck, Sparkles, Store, LayoutDashboard,
} from "lucide-react";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { avisosQuery } from "@/lib/conferencias";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarHeader, SidebarInset,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger, useSidebar,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { registrarPresenca } from "@/lib/monitoramento.functions";
import { registrarPresenca } from "@/lib/monitoramento.functions";
import { erroMsg, lojasQuery, meQuery } from "@/lib/dados";
import { PAPEL_LABEL } from "@/lib/constants";
import { useRealtimeInvalidate } from "./useRealtime";
import logo from "@/assets/logo-mais-mix.png";

type Item = { to: string; label: string; icon: typeof Home; gestor?: boolean; admin?: boolean; owner?: boolean };
const ITENS: Item[] = [
  { to: "/central", label: "Central de Controle", icon: LayoutDashboard, owner: true },
  { to: "/monitoramento", label: "Monitoramento de Usuários", icon: ShieldCheck, owner: true },
  { to: "/monitoramento", label: "Monitoramento de Usuários", icon: ShieldCheck, owner: true },
  { to: "/automacao", label: "Automação WhatsApp", icon: MessageCircle, owner: true },
  { to: "/painel", label: "Início", icon: Home },
  { to: "/cadastrar", label: "Cadastrar produto", icon: PackagePlus },
  { to: "/importar", label: "Cadastro Inteligente", icon: ClipboardPaste },
  { to: "/produtos", label: "Produtos cadastrados", icon: Package },
  { to: "/proximos", label: "Próximos do vencimento", icon: CalendarClock },
  { to: "/vencidos", label: "Produtos vencidos", icon: AlertTriangle },
  { to: "/perdas", label: "Controle de perdas", icon: Trash2 },
  { to: "/conferencias", label: "Comprovação de Conferência", icon: Camera },
  { to: "/auditoria", label: "Auditoria de Conferências", icon: ShieldCheck, gestor: true },
  { to: "/previsao", label: "Previsão de Perdas IA", icon: Sparkles, gestor: true },
  { to: "/historico", label: "Histórico de atividades", icon: History, gestor: true },
  { to: "/notificacoes", label: "Notificações", icon: Bell },
  { to: "/relatorios", label: "Relatórios", icon: BarChart3, gestor: true },
  { to: "/funcionarios", label: "Funcionários", icon: Users, gestor: true },
  { to: "/responsaveis", label: "Responsáveis WhatsApp", icon: MessageCircle, admin: true },
  { to: "/configuracoes", label: "Configurações", icon: Settings, owner: true },
];

function Menu() {
  const { data: me } = useQuery(meQuery);
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { setOpenMobile } = useSidebar();
  const { data: avisos = [] } = useQuery(avisosQuery(me?.id));
  const naoLidos = avisos.filter((a) => !a.lida).length;
  const itens = ITENS.filter((i) => (!i.gestor || me?.isGestor) && (!i.admin || me?.isAdmin) && (!i.owner || me?.isOwner));
  return (
    <SidebarMenu>
      {itens.map((i) => {
        const ativo = path === i.to || path.startsWith(i.to + "/");
        return (
          <SidebarMenuItem key={i.to}>
            <SidebarMenuButton asChild isActive={ativo} className="h-10 text-[15px] data-[active=true]:bg-sidebar-primary data-[active=true]:text-sidebar-primary-foreground">
              <Link to={i.to} onClick={() => setOpenMobile(false)}>
                <i.icon />
                <span>{i.label}</span>
                {i.to === "/conferencias" && naoLidos > 0 && <span className="ml-auto rounded-full bg-alerta px-1.5 text-xs font-bold text-alerta-foreground">{naoLidos}</span>}
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );
}

const TODAS = "todas";

/** Unidade em uso. Proprietário alterna entre as lojas; demais veem a própria loja fixa. */
function SeletorLoja() {
  const { data: me } = useQuery(meQuery);
  const { data: lojas = [] } = useQuery({ ...lojasQuery, enabled: !!me?.isOwner });
  const qc = useQueryClient();
  if (!me) return null;
  if (!me.isOwner) {
    return (
      <span className="flex min-w-0 items-center gap-1.5 rounded-full border border-primary/30 bg-primary-soft px-2.5 py-1 text-xs font-semibold text-primary" title="Sua unidade">
        <Store className="size-3.5 shrink-0" /><span className="truncate">{me.loja_nome}</span>
      </span>
    );
  }
  async function trocar(v: string) {
    const { error } = await supabase.rpc("selecionar_loja", { p_loja: (v === TODAS ? null : v) as string });
    if (error) { toast.error(erroMsg(error)); return; }
    await qc.invalidateQueries();
    toast.success(v === TODAS ? "Visualizando todas as unidades." : `Unidade: ${lojas.find((l) => l.id === v)?.nome}`);
  }
  return (
    <Select value={me.loja_id ?? TODAS} onValueChange={trocar}>
      <SelectTrigger aria-label="Unidade em uso" className="h-9 w-auto max-w-[56vw] sm:max-w-xs gap-1.5 border-primary/40 font-semibold text-primary">
        <Store className="size-4 shrink-0" /><SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={TODAS}>Todas as unidades</SelectItem>
        {lojas.map((l) => <SelectItem key={l.id} value={l.id}>{l.nome}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { data: me } = useQuery(meQuery);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const registrar = useServerFn(registrarPresenca);
  useRealtimeInvalidate();

  useEffect(() => {
    if (!me?.id) return;
    let ativo = true;
    const registrarAtividade = () => {
      if (ativo) void registrar({ data: { sair: false } }).catch(() => undefined);
    };
    registrarAtividade();
    const intervalo = window.setInterval(registrarAtividade, 45_000);
    return () => {
      ativo = false;
      window.clearInterval(intervalo);
    };
  }, [me?.id, registrar]);

  useEffect(() => {
    if (me === null) navigate({ to: "/auth", replace: true });
  }, [me, navigate]);

  async function sair() {
    try {
      await registrar({ data: { sair: true } });
    } catch {
      // O logout deve continuar mesmo se o registro de auditoria estiver indisponível.
    }
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <SidebarProvider>
      <Sidebar className="no-print">
        <SidebarHeader className="p-3">
          <div className="rounded-lg bg-card p-2">
            <img src={logo} alt="Supermercado Mais Mix" width={1040} height={352} className="w-full h-auto" />
          </div>
          <p className="px-1 pt-1 font-display text-xs uppercase tracking-[0.25em] text-sidebar-foreground/70">Controle de validades</p>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent>
              <Menu />
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter className="p-3 border-t border-sidebar-border">
          {me && (
            <div className="px-1 text-sm">
              <p className="font-semibold truncate">{me.nome}</p>
              <p className="text-xs text-sidebar-foreground/70">{PAPEL_LABEL[me.papel]}{me.cargo ? ` · ${me.cargo}` : ""}</p>
            </div>
          )}
          <Button variant="ghost" className="justify-start text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground" onClick={sair}>
            <LogOut /> Sair
          </Button>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset className="bg-background min-w-0">
        <header className="no-print sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-card/95 backdrop-blur px-3 md:px-6">
          <SidebarTrigger className="text-primary" />
          <span className="hidden sm:inline font-display text-lg font-bold text-primary tracking-wide">MAIS MIX</span>
          <SeletorLoja />
          <div className="ml-auto flex items-center gap-2">
            <Button asChild size="sm" variant="destructive">
              <Link to="/cadastrar"><PackagePlus /> <span className="hidden sm:inline">Cadastrar</span></Link>
            </Button>
          </div>
        </header>
        <main className="flex-1 p-3 md:p-6 max-w-[1500px] w-full mx-auto">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}

export function SemPermissao() {
  return (
    <div className="rounded-xl border bg-card p-10 text-center">
      <ClipboardList className="mx-auto size-10 text-muted-foreground" />
      <h2 className="mt-3 font-display text-2xl font-bold">Acesso restrito</h2>
      <p className="text-muted-foreground">Seu nível de acesso não permite ver esta página.</p>
    </div>
  );
}
