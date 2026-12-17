import { createServerFn, createServerOnlyFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { emailDoUsuario, USUARIO_REGEX } from "@/lib/constants";
import { registrarEvento } from "@/lib/monitoramento.server";

const papelSchema = z.enum(["admin", "gerencia", "funcionario"]);

async function exigirAdmin(ctx: { supabase: any; userId: string }) {
  const { data, error } = await ctx.supabase.rpc("has_role", { _user_id: ctx.userId, _role: "admin" });
  if (error || !data) throw new Error("Apenas administradores podem realizar esta ação.");
}

const admin = createServerOnlyFn(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
});

/** Quem está agindo: proprietário (todas as lojas) ou administrador da própria loja. */
async function ator(ctx: { userId: string }) {
  const sb = await admin();
  const [{ data: p }, { data: rs }] = await Promise.all([
    sb.from("profiles").select("store_id,ativo").eq("id", ctx.userId).maybeSingle(),
    sb.from("user_roles").select("role").eq("user_id", ctx.userId),
  ]);
  const roles = (rs ?? []).map((r) => r.role as string);
  return { sb, owner: roles.includes("owner") && !!p?.ativo, store_id: (p?.store_id ?? null) as string | null };
}

/** Impede gerenciar funcionário de outra loja (ou o proprietário) sem ser proprietário. */
async function exigirAlvo(ctx: { userId: string }, alvoId: string) {
  const a = await ator(ctx);
  const [{ data: alvo }, { data: rs }] = await Promise.all([
    a.sb.from("profiles").select("id,store_id,nome_completo").eq("id", alvoId).maybeSingle(),
    a.sb.from("user_roles").select("role").eq("user_id", alvoId),
  ]);
  if (!alvo) throw new Error("Funcionário não encontrado.");
  const alvoOwner = (rs ?? []).some((r) => r.role === "owner");
  if (!a.owner && (alvoOwner || alvo.store_id !== a.store_id)) {
    await a.sb.from("acessos_negados").insert({
      user_id: ctx.userId, user_nome: "", store_id: a.store_id, loja_alvo: alvo.store_id,
      acao: "gerenciar_funcionario_outra_loja", recurso: "profiles", referencia: alvoId,
    });
    throw new Error("Funcionário não encontrado.");
  }
  return { ...a, alvoOwner, alvo };
}

/** Indica se o sistema ainda não tem nenhum usuário (primeiro acesso). */
export const statusInicial = createServerFn({ method: "GET" }).handler(async () => {
  const sb = await admin();
  const { count, error } = await sb.from("profiles").select("id", { count: "exact", head: true });
  if (error) throw new Error("Não foi possível verificar o sistema.");
  return { precisaAdmin: (count ?? 0) === 0 };
});

const emailOpcional = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .transform((v) => (v === "" ? null : v))
  .pipe(z.string().email("E-mail inválido").nullable())
  .nullable()
  .optional()
  .transform((v) => v ?? null);

async function emailEmUso(sb: any, email: string | null, excetoId?: string) {
  if (!email) return;
  const { data } = await sb.from("profiles").select("id").ilike("email", email).maybeSingle();
  if (data && data.id !== excetoId) throw new Error("Este e-mail já está cadastrado para outro funcionário.");
}

const novoSchema = z.object({
  nome_completo: z.string().trim().min(3, "Informe o nome completo").max(120),
  usuario: z.string().trim().toLowerCase().regex(USUARIO_REGEX, "Usuário: 3 a 30 letras minúsculas, números, ponto, hífen ou _"),
  senha: z.string().min(6, "A senha deve ter pelo menos 6 caracteres").max(72),
  setor_id: z.string().uuid().nullable(),
  cargo: z.string().trim().max(80).nullable(),
  papel: papelSchema,
  email: emailOpcional,
  store_id: z.string().uuid().nullable().optional(),
});

const criarUsuario = createServerOnlyFn(async (dados: z.infer<typeof novoSchema>) => {
  const sb = await admin();
  const { data: existe } = await sb.from("profiles").select("id").eq("usuario", dados.usuario).maybeSingle();
  if (existe) throw new Error("Este usuário de acesso já existe.");
  await emailEmUso(sb, dados.email);
  const { data: criado, error } = await sb.auth.admin.createUser({
    email: dados.email ?? emailDoUsuario(dados.usuario),
    password: dados.senha,
    email_confirm: true,
    user_metadata: { nome: dados.nome_completo, usuario: dados.usuario },
  });
  if (error || !criado.user) throw new Error(error?.message ?? "Falha ao criar usuário.");
  const id = criado.user.id;
  const { error: e1 } = await sb.from("profiles").insert({
    id,
    nome_completo: dados.nome_completo,
    usuario: dados.usuario,
    setor_id: dados.setor_id,
    cargo: dados.cargo,
    email: dados.email,
    store_id: dados.store_id ?? null,
  });
  if (e1) {
    await sb.auth.admin.deleteUser(id);
    throw new Error("Falha ao salvar o perfil: " + e1.message);
  }
  const { error: e2 } = await sb.from("user_roles").insert({ user_id: id, role: dados.papel });
  if (e2) {
    await sb.auth.admin.deleteUser(id);
    throw new Error("Falha ao salvar a permissão: " + e2.message);
  }
  return { id };
});

export const criarPrimeiroAdmin = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => novoSchema.omit({ papel: true }).parse(i))
  .handler(async ({ data }) => {
    const sb = await admin();
    const { count } = await sb.from("profiles").select("id", { count: "exact", head: true });
    if ((count ?? 0) > 0) throw new Error("O administrador inicial já foi criado.");
    const { data: bosque } = await sb.from("lojas").select("id").eq("codigo", "bosque").single();
    const r = await criarUsuario({ ...data, papel: "admin", store_id: bosque?.id ?? null });
    await sb.from("user_roles").insert({ user_id: r.id, role: "owner" });
    await sb.from("profiles").update({ loja_atual_id: bosque?.id ?? null }).eq("id", r.id);
    return r;
  });

export const criarFuncionario = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => novoSchema.parse(i))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context);
    const a = await ator(context);
    // Funcionário sempre fica na loja de quem cadastra; só o proprietário escolhe a unidade.
    const store_id = a.owner ? data.store_id : a.store_id;
    if (!store_id) throw new Error("Escolha a unidade do funcionário.");
    const { data: loja } = await a.sb.from("lojas").select("id").eq("id", store_id).maybeSingle();
    if (!loja) throw new Error("Unidade inválida.");
    return criarUsuario({ ...data, store_id });
  });

const edicaoSchema = z.object({
  id: z.string().uuid(),
  nome_completo: z.string().trim().min(3).max(120),
  setor_id: z.string().uuid().nullable(),
  cargo: z.string().trim().max(80).nullable(),
  papel: papelSchema,
  ativo: z.boolean(),
  email: emailOpcional,
  store_id: z.string().uuid().nullable().optional(),
});

export const atualizarFuncionario = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => edicaoSchema.parse(i))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context);
    const t = await exigirAlvo(context, data.id);
    if (data.id === context.userId && !t.owner && (data.papel !== "admin" || !data.ativo)) {
      throw new Error("Você não pode remover seu próprio acesso de administrador.");
    }
    if (t.alvoOwner && !data.ativo) throw new Error("A conta do proprietário não pode ser bloqueada por aqui.");
    const sb = t.sb;
    // Vínculo de loja: só o proprietário altera
    const novaLoja = t.owner && data.store_id ? data.store_id : t.alvo.store_id;
    await emailEmUso(sb, data.email, data.id);
    const { data: atual } = await sb.from("profiles").select("usuario,email").eq("id", data.id).single();
    if (!atual) throw new Error("Funcionário não encontrado.");
    if ((atual.email ?? null) !== data.email) {
      const { error: eAuth } = await sb.auth.admin.updateUserById(data.id, {
        email: data.email ?? emailDoUsuario(atual.usuario),
        email_confirm: true,
      });
      if (eAuth) throw new Error("Não foi possível salvar o e-mail: " + eAuth.message);
    }
    const { error } = await sb
      .from("profiles")
      .update({ email: data.email, nome_completo: data.nome_completo, setor_id: data.setor_id, cargo: data.cargo, ativo: data.ativo, store_id: novaLoja, updated_at: new Date().toISOString() })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    await sb.from("user_roles").delete().eq("user_id", data.id).neq("role", "owner");
    const { error: e2 } = await sb.from("user_roles").insert({ user_id: data.id, role: t.alvoOwner ? "admin" : data.papel });
    if (e2) throw new Error(e2.message);
    const { error: e3 } = await sb.auth.admin.updateUserById(data.id, { ban_duration: data.ativo ? "none" : "876000h" });
    if (e3) throw new Error(e3.message);
    return { ok: true };
  });

export const redefinirSenha = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid(), senha: z.string().min(6).max(72) }).parse(i))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context);
    const { sb } = await exigirAlvo(context, data.id);
    const { error } = await sb.auth.admin.updateUserById(data.id, { password: data.senha });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const excluirFuncionario = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context);
    if (data.id === context.userId) throw new Error("Você não pode excluir o próprio usuário.");
    const { sb, alvoOwner } = await exigirAlvo(context, data.id);
    if (alvoOwner) throw new Error("A conta do proprietário não pode ser excluída por aqui.");
    const { error } = await sb.auth.admin.deleteUser(data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Login por usuário: descobre no servidor o e-mail de acesso, sem expô-lo ao navegador. */
export const entrarComUsuario = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) =>
    z.object({ usuario: z.string().trim().toLowerCase().min(1).max(60), senha: z.string().min(1).max(72) }).parse(i),
  )
  .handler(async ({ data }) => {
    const sb = await admin();
    const { data: p } = await sb.from("profiles").select("email").eq("usuario", data.usuario).maybeSingle();
    const email = p?.email ?? emailDoUsuario(data.usuario);
    const { createClient } = await import("@supabase/supabase-js");
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
    const pub = createClient(process.env["SUPABASE_URL"]!, key, {
      auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input, init) => {
          const h = new Headers(init?.headers);
          if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
          h.set("apikey", key);
          return fetch(input, { ...init, headers: h });
        },
      },
    });
    const { data: s, error } = await pub.auth.signInWithPassword({ email, password: data.senha });
    if (error || !s.session) {
      try { await registrarEvento("login_falha", null, data.usuario.slice(0, 60)); } catch { /* A falha de auditoria não deve impedir a resposta de autenticação. */ }
      return { ok: false as const, banido: /banned/i.test(error?.message ?? "") };
    }
    return { ok: true as const, access_token: s.session.access_token, refresh_token: s.session.refresh_token };
  });

async function sha256(texto: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Administrador gera um link de uso único (válido por 1 hora) para o funcionário criar nova senha. */
export const gerarLinkRedefinicao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context);
    const { sb } = await exigirAlvo(context, data.id);
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    const token = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    await sb.from("senha_redefinicoes").update({ usado_em: new Date().toISOString() }).eq("user_id", data.id).is("usado_em", null);
    const { error } = await sb.from("senha_redefinicoes").insert({
      user_id: data.id,
      token_hash: await sha256(token),
      expira_em: new Date(Date.now() + 60 * 60_000).toISOString(),
      criado_por: context.userId,
    });
    if (error) throw new Error(error.message);
    return { token };
  });

/** Troca a senha com um link gerado pelo administrador (uso único, com validade). */
export const redefinirComToken = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ token: z.string().regex(/^[a-f0-9]{64}$/), senha: z.string().min(8).max(72) }).parse(i))
  .handler(async ({ data }) => {
    const { problemasSenha } = await import("@/lib/senha");
    if (problemasSenha(data.senha).length) throw new Error("Senha fraca.");
    const sb = await admin();
    const agora = new Date().toISOString();
    const { data: linha } = await sb
      .from("senha_redefinicoes")
      .update({ usado_em: agora })
      .eq("token_hash", await sha256(data.token))
      .is("usado_em", null)
      .gt("expira_em", agora)
      .select("user_id")
      .maybeSingle();
    if (!linha) throw new Error("Link inválido ou expirado. Peça um novo ao administrador.");
    const { error } = await sb.auth.admin.updateUserById(linha.user_id, { password: data.senha });
    if (error) throw new Error("Não foi possível alterar a senha.");
    const { data: p } = await sb.from("profiles").select("usuario").eq("id", linha.user_id).maybeSingle();
    return { usuario: p?.usuario ?? "" };
  });

/** Verifica se um link do administrador ainda é válido, sem consumi-lo. */
export const verificarToken = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ token: z.string().regex(/^[a-f0-9]{64}$/) }).parse(i))
  .handler(async ({ data }) => {
    const sb = await admin();
    const { data: linha } = await sb
      .from("senha_redefinicoes")
      .select("id")
      .eq("token_hash", await sha256(data.token))
      .is("usado_em", null)
      .gt("expira_em", new Date().toISOString())
      .maybeSingle();
    return { valido: !!linha };
  });
