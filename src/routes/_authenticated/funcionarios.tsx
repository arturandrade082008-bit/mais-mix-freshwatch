import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { SenhaInput } from "@/components/app/SenhaInput";
import { Plus, Pencil, KeyRound, Trash2, Save } from "lucide-react";
import { toast } from "sonner";
import { funcionariosQuery, lojasQuery, meQuery, setoresQuery, erroMsg } from "@/lib/dados";
import {
  criarFuncionario,
  atualizarFuncionario,
  redefinirSenha,
  gerarLinkRedefinicao,
  excluirFuncionario,
} from "@/lib/funcionarios.functions";
import { paginaHead } from "@/lib/seo";
import { PAPEL_LABEL, type Papel } from "@/lib/constants";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
export const Route = createFileRoute("/_authenticated/funcionarios")({
  head: () => paginaHead("Funcionários", "Contas individuais, setores e permissões da equipe."),
  loader: ({ context }) => context.queryClient.ensureQueryData(funcionariosQuery),
  component: Pagina,
});
const vazio = {
  id: "",
  nome_completo: "",
  usuario: "",
  senha: "",
  email: "",
  cargo: "",
  setor_id: "todos",
  papel: "funcionario" as Papel,
  ativo: true,
  store_id: "" as string | null,
};
function Pagina() {
  const { data: rows } = useSuspenseQuery(funcionariosQuery);
  const { data: me } = useQuery(meQuery);
  const { data: setores = [] } = useQuery(setoresQuery);
  const { data: lojas = [] } = useQuery(lojasQuery);
  const qc = useQueryClient();
  const criar = useServerFn(criarFuncionario),
    editar = useServerFn(atualizarFuncionario),
    senhaFn = useServerFn(redefinirSenha),
    linkFn = useServerFn(gerarLinkRedefinicao),
    excluir = useServerFn(excluirFuncionario);
  const [form, setForm] = useState(vazio),
    [aberto, setAberto] = useState(false),
    [senhaId, setSenhaId] = useState(""),
    [novaSenha, setNovaSenha] = useState(""),
    [linkGerado, setLinkGerado] = useState(""),
    [remover, setRemover] = useState(""),
    [ocupado, setOcupado] = useState(false),
    [busca, setBusca] = useState("");
  async function acao(fn: () => Promise<unknown>, fim: () => void) {
    setOcupado(true);
    try {
      await fn();
      await qc.invalidateQueries({ queryKey: ["funcionarios"] });
      toast.success("Alteração salva.");
      fim();
    } catch (e) {
      toast.error(erroMsg(e));
    } finally {
      setOcupado(false);
    }
  }
  if (!me?.isGestor) return <SemPermissao />;
  function salvar() {
    const base = {
      nome_completo: form.nome_completo,
      setor_id: form.setor_id === "todos" ? null : form.setor_id,
      cargo: form.cargo || null,
      papel: form.papel === "owner" ? ("admin" as const) : form.papel,
      email: form.email.trim() || null,
      store_id: me?.isOwner ? form.store_id || null : null,
    };
    if (me?.isOwner && !form.store_id) { toast.error("Escolha a unidade do funcionário."); return; }
    return acao(
      () =>
        form.id
          ? editar({ data: { ...base, id: form.id, ativo: form.ativo } })
          : criar({ data: { ...base, usuario: form.usuario, senha: form.senha } }),
      () => setAberto(false),
    );
  }
  return (
    <>
      <PageHeader
        titulo="Funcionários"
        acoes={
          me.isAdmin && (
            <Button
              onClick={() => {
                setForm({ ...vazio, store_id: me.isOwner ? me.loja_id ?? "" : me.store_id });
                setAberto(true);
              }}
            >
              <Plus /> Novo funcionário
            </Button>
          )
        }
      />
      <Input
        className="max-w-md mb-4"
        aria-label="Pesquisar funcionário"
        placeholder="Nome, usuário ou cargo"
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
      />
      <div className="overflow-x-auto rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              {["Nome / usuário", "Unidade", "Setor", "Cargo", "Permissão", "Situação", ""].map((c, i) => (
                <TableHead key={i}>{c}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows
              .filter((r) =>
                `${r.nome_completo} ${r.usuario} ${r.cargo}`
                  .toLowerCase()
                  .includes(busca.toLowerCase()),
              )
              .map((r) => (
                <TableRow key={r.id}>
                  <TableCell>
                    <p className="font-semibold">{r.nome_completo}</p>
                    <p className="text-xs text-muted-foreground">{r.usuario}</p>
                  </TableCell>
                  <TableCell>{r.papel === "owner" ? "Todas" : lojas.find((l) => l.id === r.store_id)?.nome ?? "—"}</TableCell>
                  <TableCell>{setores.find((s) => s.id === r.setor_id)?.nome ?? "Todos"}</TableCell>
                  <TableCell>{r.cargo ?? "—"}</TableCell>
                  <TableCell>{PAPEL_LABEL[r.papel]}</TableCell>
                  <TableCell>{r.ativo ? "Ativo" : "Desativado"}</TableCell>
                  <TableCell>
                    {me.isAdmin && (
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Editar funcionário"
                          aria-label={`Editar ${r.nome_completo}`}
                          onClick={() => {
                            setForm({
                              ...vazio,
                              ...r,
                              cargo: r.cargo ?? "",
                              email: r.email ?? "",
                              setor_id: r.setor_id ?? "todos",
                            });
                            setAberto(true);
                          }}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Redefinir senha"
                          onClick={() => {
                            setSenhaId(r.id);
                            setNovaSenha("");
                          }}
                        >
                          <KeyRound />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Excluir funcionário"
                          disabled={r.id === me.id}
                          onClick={() => setRemover(r.id)}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </div>
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{form.id ? "Editar funcionário" : "Novo funcionário"}</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              salvar();
            }}
            className="grid gap-3"
          >
            <Label htmlFor="func-nome">Nome completo</Label>
            <Input
              id="func-nome"
              required
              minLength={3}
              maxLength={120}
              value={form.nome_completo}
              onChange={(e) => setForm({ ...form, nome_completo: e.target.value })}
            />
            {!form.id && (
              <>
                <Label htmlFor="func-usuario">Usuário de acesso</Label>
                <Input
                  id="func-usuario"
                  required
                  value={form.usuario}
                  onChange={(e) => setForm({ ...form, usuario: e.target.value })}
                />
                <Label htmlFor="func-senha">Senha inicial</Label>
                <SenhaInput
                  id="func-senha"
                  required
                  minLength={6}
                  value={form.senha}
                  onChange={(e) => setForm({ ...form, senha: e.target.value })}
                />
              </>
            )}
            <Label htmlFor="func-email">E-mail (para recuperar a senha)</Label>
            <Input
              id="func-email"
              type="email"
              autoCapitalize="none"
              placeholder="opcional"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <Label htmlFor="func-cargo">Cargo</Label>
            <Input
              id="func-cargo"
              value={form.cargo}
              onChange={(e) => setForm({ ...form, cargo: e.target.value })}
            />
            <Label>Setor</Label>
            <Select value={form.setor_id} onValueChange={(v) => setForm({ ...form, setor_id: v })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos os setores</SelectItem>
                {setores.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Label>Unidade</Label>
            {me.isOwner && form.papel !== "owner" ? (
              <Select value={form.store_id ?? ""} onValueChange={(v) => setForm({ ...form, store_id: v })}>
                <SelectTrigger aria-label="Unidade do funcionário"><SelectValue placeholder="Escolha a unidade" /></SelectTrigger>
                <SelectContent>
                  {lojas.map((l) => <SelectItem key={l.id} value={l.id}>{l.nome}</SelectItem>)}
                </SelectContent>
              </Select>
            ) : (
              <p className="rounded-md border bg-muted px-3 py-2 text-sm">
                {form.papel === "owner" ? "Todas as unidades" : lojas.find((l) => l.id === (form.store_id || me.store_id))?.nome ?? "—"}
                <span className="block text-xs text-muted-foreground">Somente o proprietário altera o vínculo de unidade.</span>
              </p>
            )}
            <Label>Permissão</Label>
            <Select
              disabled={form.papel === "owner"}
              value={form.papel}
              onValueChange={(v) => setForm({ ...form, papel: v as Papel })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(PAPEL_LABEL).filter(([v]) => v !== "owner" || form.papel === "owner").map(([v, n]) => (
                  <SelectItem key={v} value={v}>
                    {n}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {form.id && (
              <div className="flex items-center gap-3">
                <Switch
                  checked={form.ativo}
                  onCheckedChange={(v) => setForm({ ...form, ativo: v })}
                  aria-label="Funcionário ativo"
                />
                <Label>Ativo</Label>
              </div>
            )}
            <Button disabled={ocupado} type="submit">
              <Save /> Salvar
            </Button>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={!!senhaId} onOpenChange={() => { setSenhaId(""); setLinkGerado(""); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Redefinir senha</DialogTitle>
          </DialogHeader>
          <Label htmlFor="nova-senha">Nova senha</Label>
          <SenhaInput
            id="nova-senha"
            value={novaSenha}
            onChange={(e) => setNovaSenha(e.target.value)}
          />
          <Button
            disabled={ocupado || novaSenha.length < 6}
            onClick={() =>
              acao(
                () => senhaFn({ data: { id: senhaId, senha: novaSenha } }),
                () => setSenhaId(""),
              )
            }
          >
            Salvar senha
          </Button>
          <div className="border-t pt-3 space-y-2">
            <p className="text-sm text-muted-foreground">Ou gere um link para o próprio funcionário criar a senha. Vale 1 hora e só pode ser usado uma vez.</p>
            {linkGerado ? (
              <div className="space-y-2">
                <Input readOnly value={linkGerado} onFocus={(e) => e.currentTarget.select()} aria-label="Link de redefinição" />
                <Button type="button" variant="outline" className="w-full" onClick={() => { void navigator.clipboard?.writeText(linkGerado); toast.success("Link copiado."); }}>Copiar link</Button>
              </div>
            ) : (
              <Button
                type="button"
                variant="outline"
                className="w-full"
                disabled={ocupado}
                onClick={async () => {
                  setOcupado(true);
                  try {
                    const r = await linkFn({ data: { id: senhaId } });
                    setLinkGerado(`${window.location.origin}/reset-password?token=${r.token}`);
                  } catch (e) {
                    toast.error(erroMsg(e));
                  } finally {
                    setOcupado(false);
                  }
                }}
              >
                Gerar link de redefinição
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={!!remover} onOpenChange={() => setRemover("")}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir funcionário?</DialogTitle>
          </DialogHeader>
          <p>O acesso será removido. As operações anteriores permanecem no histórico.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRemover("")}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              disabled={ocupado}
              onClick={() =>
                acao(
                  () => excluir({ data: { id: remover } }),
                  () => setRemover(""),
                )
              }
            >
              Excluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
