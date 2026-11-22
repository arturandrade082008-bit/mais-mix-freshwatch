// Teste real de isolamento entre lojas (cria usuários temporários e os remove).
// Rodar: NODE_PATH=node_modules bun scripts/teste-isolamento-lojas.ts (precisa das chaves do servidor no ambiente).
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
const URL = process.env["SUPABASE_URL"]!, SR = process.env["SUPABASE_SERVICE_ROLE_KEY"]!, PK = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
const admin = createClient(URL, SR, { auth: { persistSession: false } });
const shim = (key: string) => (input: any, init?: any) => { const h = new Headers(init?.headers); if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization"); h.set("apikey", key); return fetch(input, { ...init, headers: h }); };
const res: [string, boolean, string][] = [];
const ok = (n: string, c: boolean, d = "") => { res.push([n, c, d]); console.log(c ? "PASS" : "FAIL", n, d); };
const SENHA = "Teste#Iso2026x";
const criados: string[] = [];
async function criar(usuario: string, loja: string, papeis: string[]) {
  const { data, error } = await admin.auth.admin.createUser({ email: `${usuario}@maismix.local`, password: SENHA, email_confirm: true });
  if (error) throw error;
  const id = data.user!.id; criados.push(id);
  await admin.from("profiles").insert({ id, nome_completo: "Teste " + usuario, usuario, store_id: loja, loja_atual_id: papeis.includes("owner") ? null : null } as any);
  for (const r of papeis) await admin.from("user_roles").insert({ user_id: id, role: r as any });
  const c = createClient(URL, PK, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: shim(PK) } });
  const { error: e } = await c.auth.signInWithPassword({ email: `${usuario}@maismix.local`, password: SENHA });
  ok(`login individual ${usuario}`, !e, e?.message ?? "");
  return { id, c };
}
async function main() {
  const { data: lojas } = await admin.from("lojas").select("id,codigo,nome");
  const L = Object.fromEntries(lojas!.map((l) => [l.codigo, l.id]));
  ok("4 lojas cadastradas", lojas!.length === 4, lojas!.map((l) => l.nome).join(", "));
  const { data: setor } = await admin.from("setores").select("id").eq("nome", "Mercearia").single();
  const fa = await criar("tiso.funca", L.bosque, ["funcionario"]);
  const fb = await criar("tiso.funcb", L.uniao, ["funcionario"]);
  const gb = await criar("tiso.gerb", L.uniao, ["gerencia"]);
  const ow = await criar("tiso.owner", L.bosque, ["owner", "admin"]);
  const EAN = "7890000000017";
  const { count: perdasAntes } = await admin.from("providencias").select("id", { count: "exact", head: true }).eq("store_id", L.bosque).gt("quantidade", 0);
  // Cadastro
  const { data: pa, error: epa } = await fa.c.from("produtos").insert({ nome: "Fofura sabor churrasco", marca: "Fofura", categoria: "Salgadinhos", ean: EAN, unidade_medida: "un", setor_id: setor!.id, custo_unitario: 3.5 }).select("id,store_id").single();
  ok("cadastro de produto (loja Bosque)", !epa && pa?.store_id === L.bosque, epa?.message ?? "");
  const ent = (c: SupabaseClient, v: string, q: number, p = pa!.id) => c.rpc("registrar_entrada", { p_produto: p, p_validade: v, p_quantidade: q });
  const r1 = await ent(fa.c, "2026-11-20", 10); const r2 = await ent(fa.c, "2026-11-20", 15); const r3 = await ent(fa.c, "2026-11-25", 12);
  ok("1ª entrada cria lote", (r1.data as any)?.novo === true, JSON.stringify(r1.data ?? r1.error));
  ok("mesma validade soma: 10+15=25", (r2.data as any)?.novo === false && Number((r2.data as any)?.quantidade) === 25, JSON.stringify(r2.data ?? r2.error));
  ok("validade diferente cria lote separado (12)", (r3.data as any)?.novo === true && Number((r3.data as any)?.quantidade) === 12);
  const { data: vp } = await fa.c.from("v_produtos").select("quantidade_total,lotes_ativos").eq("id", pa!.id).single();
  ok("um cadastro, 2 lotes, estoque total 37", Number(vp?.quantidade_total) === 37 && vp?.lotes_ativos === 2, JSON.stringify(vp));
  // Concorrência
  await Promise.all([fa.c, fa.c, fa.c, fa.c, fa.c].map((c) => ent(c, "2026-11-20", 1)));
  const { data: l20 } = await admin.from("lotes").select("quantidade").eq("produto_id", pa!.id).eq("data_validade", "2026-11-20");
  ok("5 entradas simultâneas na mesma validade = 30, sem lote duplicado", l20!.length === 1 && Number(l20![0]!.quantidade) === 30, JSON.stringify(l20));
  // Isolamento
  const { data: vbP } = await fb.c.from("produtos").select("id").eq("id", pa!.id);
  ok("funcionário da União não vê produto do Bosque (API)", vbP!.length === 0);
  const { data: vbL } = await fb.c.from("v_lotes").select("id").eq("produto_id", pa!.id);
  ok("funcionário da União não vê lotes do Bosque", vbL!.length === 0);
  const { data: gbP } = await gb.c.from("produtos").select("id").eq("ean", EAN);
  ok("gerente da União também não vê o Bosque", gbP!.length === 0);
  const { error: eIns } = await fb.c.from("lotes").insert({ produto_id: pa!.id, data_validade: "2026-12-01", quantidade: 5 });
  ok("União não cria lote em produto do Bosque", !!eIns, eIns?.message ?? "");
  const rx = await ent(fb.c, "2026-11-20", 99);
  ok("União não soma em lote do Bosque via função", !!(rx.data as any)?.erro || !!rx.error, JSON.stringify(rx.data ?? rx.error?.message));
  const { data: upd } = await fb.c.from("produtos").update({ nome: "hack" }).eq("id", pa!.id).select("id");
  ok("União não altera produto do Bosque", (upd ?? []).length === 0);
  const { data: pb, error: epb } = await fb.c.from("produtos").insert({ nome: "Fofura sabor churrasco", marca: "Fofura", categoria: "Salgadinhos", ean: EAN, unidade_medida: "un", setor_id: setor!.id, store_id: L.bosque }).select("id,store_id").single();
  ok("mesmo código de barras pode existir em outra loja", !epb, epb?.message ?? "");
  ok("tentar gravar com store_id de outra loja é forçado para a própria", pb?.store_id === L.uniao, String(pb?.store_id));
  const { data: dup, error: edup } = await fa.c.from("produtos").insert({ nome: "Outro", marca: "X", categoria: "Y", ean: EAN, unidade_medida: "un", setor_id: setor!.id }).select("id");
  ok("código duplicado na mesma loja é bloqueado", !!edup && !dup, edup?.code ?? "");
  await fa.c.from("produtos").update({ store_id: L.uniao }).eq("id", pa!.id);
  const { data: chk } = await admin.from("produtos").select("store_id").eq("id", pa!.id).single();
  ok("modificar store_id do produto não muda a loja", chk?.store_id === L.bosque);
  await fa.c.from("profiles").update({ store_id: L.uniao }).eq("id", fa.id);
  const { data: pf } = await admin.from("profiles").select("store_id").eq("id", fa.id).single();
  ok("funcionário não altera o próprio vínculo", pf?.store_id === L.bosque);
  const { error: esel } = await fa.c.rpc("selecionar_loja", { p_loja: L.uniao });
  ok("funcionário não consegue selecionar outra unidade", !!esel, esel?.message ?? "");
  const { data: va } = await fb.c.rpc("verificar_acesso", { p_tipo: "produto", p_id: pa!.id });
  ok("abrir produto de outra loja pela URL é negado", va === "negado", String(va));
  const { data: perfB } = await fb.c.from("profiles").select("id");
  ok("funcionário da União não vê funcionários do Bosque nem o proprietário", !(perfB ?? []).some((p) => p.id === fa.id || p.id === ow.id), String(perfB?.length));
  // Perdas
  const { data: lote25 } = await fa.c.from("lotes").select("id").eq("produto_id", pa!.id).eq("data_validade", "2026-11-25").single();
  const { data: pv, error: epv } = await fa.c.from("providencias").insert({ lote_id: lote25!.id, quantidade: 2, motivo: "vencido", data: "2026-11-22" }).select("valor_total,store_id,user_nome").single();
  ok("perda registra valor financeiro (2 × R$3,50 = R$7,00) e loja", !epv && Number(pv?.valor_total) === 7 && pv?.store_id === L.bosque, JSON.stringify(pv ?? epv));
  const { error: edp } = await fa.c.from("providencias").insert({ lote_id: lote25!.id, quantidade: 2, motivo: "vencido", data: "2026-11-22" });
  ok("perda duplicada é bloqueada", !!edp, edp?.message ?? "");
  const { data: lq } = await admin.from("lotes").select("quantidade").eq("id", lote25!.id).single();
  ok("baixa individual reduz só aquele lote (12→10)", Number(lq?.quantidade) === 10);
  const { data: pvB } = await fb.c.from("providencias").select("id").eq("lote_id", lote25!.id);
  ok("perdas do Bosque não aparecem na União", pvB!.length === 0);
  const { data: hist } = await fa.c.from("atividades").select("acao").eq("lote_id", (r1.data as any).lote_id);
  ok("histórico individual do lote registra somas", (hist ?? []).some((h) => h.acao === "entrada_somada"), (hist ?? []).map((h) => h.acao).join(","));
  // Dashboard
  const { data: dB } = await fb.c.rpc("dashboard_resumo", {});
  ok("painel da União conta só a União (1 produto)", (dB as any)?.total_produtos === 1, String((dB as any)?.total_produtos));
  // Fotos
  const { data: cid, error: ec } = await fa.c.rpc("iniciar_conferencia", { p_setor: setor!.id });
  const path = `${fa.id}/${cid}/teste.jpg`;
  const jpg = await Bun.file("/tmp/browser/conf/s1.jpg").exists() ? await Bun.file("/tmp/browser/conf/s1.jpg").arrayBuffer() : new Uint8Array([255, 216, 255, 217]).buffer;
  const { error: eup } = await fa.c.storage.from("conferencias").upload(path, jpg, { contentType: "image/jpeg" });
  const { error: ef } = await fa.c.from("conferencia_fotos").insert({ conferencia_id: cid as string, user_id: fa.id, storage_path: path, tamanho_bytes: jpg.byteLength });
  ok("funcionário envia foto da conferência", !ec && !eup && !ef, [ec?.message, eup?.message, ef?.message].join(" "));
  const { data: s1 } = await fa.c.storage.from("conferencias").createSignedUrl(path, 60);
  ok("funcionário abre a própria foto", !!s1?.signedUrl);
  const { data: s2 } = await gb.c.storage.from("conferencias").createSignedUrl(path, 60);
  const { data: d2 } = await gb.c.storage.from("conferencias").download(path);
  ok("gerente de outra loja não acessa a foto", !s2?.signedUrl && !d2);
  const { data: cB } = await gb.c.from("conferencias").select("id").eq("id", cid as string);
  ok("gerente de outra loja não vê a conferência", cB!.length === 0);
  const { error: erv } = await gb.c.rpc("revisar_conferencia", { p_id: cid as string, p_decisao: "aprovada", p_obs: "" });
  ok("gerente de outra loja não revisa a conferência", !!erv, erv?.message ?? "");
  // Owner
  await ow.c.rpc("selecionar_loja", { p_loja: null as unknown as string });
  const { data: oAll } = await ow.c.from("produtos").select("store_id").eq("ean", EAN);
  ok("OWNER em 'Todas' vê as duas lojas", new Set((oAll ?? []).map((p) => p.store_id)).size === 2);
  const { data: cen, error: ecen } = await ow.c.rpc("central_resumo");
  const cb = (cen as any[])?.find((x) => x.id === L.bosque), cu = (cen as any[])?.find((x) => x.id === L.uniao);
  ok("Central consolidada: 4 lojas, Bosque +1 perda (R$7), União 1 produto e 0 perdas ", !ecen && (cen as any[]).length === 4 && cb?.perdas === (perdasAntes ?? 0) + 1 && Number(cb?.perdas_valor) === 7 && cu?.produtos === 1 && cu?.perdas === 0, JSON.stringify({ b: cb?.perdas, v: cb?.perdas_valor, u: cu?.produtos }));
  await ow.c.rpc("selecionar_loja", { p_loja: L.uniao });
  const { data: oU } = await ow.c.from("produtos").select("store_id").eq("ean", EAN);
  ok("OWNER alterna para a União e vê só a União", (oU ?? []).length === 1 && oU![0]!.store_id === L.uniao);
  const { data: s3 } = await ow.c.storage.from("conferencias").createSignedUrl(path, 60);
  ok("OWNER na União não abre foto do Bosque até trocar de unidade", !s3?.signedUrl);
  await ow.c.rpc("selecionar_loja", { p_loja: L.bosque });
  const { data: s4 } = await ow.c.storage.from("conferencias").createSignedUrl(path, 60);
  ok("OWNER no Bosque abre a foto", !!s4?.signedUrl);
  const { error: egc } = await gb.c.rpc("central_resumo");
  ok("gerente não acessa a Central de Controle", !!egc);
  const { data: an } = await ow.c.from("acessos_negados").select("acao").in("user_id", criados);
  ok("tentativas negadas ficam registradas para o OWNER", (an ?? []).length >= 2, (an ?? []).map((a) => a.acao).join(","));
  const { data: anB } = await gb.c.from("acessos_negados").select("id");
  ok("gerente não lê o registro de acessos negados", (anB ?? []).length === 0);
  // Limpeza
  await admin.from("conferencia_fotos").delete().eq("conferencia_id", cid as string);
  const { error: erm } = await admin.storage.from("conferencias").remove([path]);
  console.log("remove foto:", erm?.message ?? "ok");
  await admin.from("notificacoes_internas").delete().in("user_id", criados);
  await admin.from("conferencia_eventos").delete().eq("conferencia_id", cid as string);
  await admin.from("conferencias").delete().eq("id", cid as string);
  await admin.from("providencias").delete().in("user_id", criados);
  await admin.from("produtos").delete().eq("ean", EAN);
  await admin.from("atividades").delete().in("user_id", criados);
  await admin.from("acessos_negados").delete().in("user_id", criados);
}
main().catch((e) => { console.error("ERRO", e); }).finally(async () => {
  for (const id of criados) await admin.auth.admin.deleteUser(id);
  const f = res.filter((r) => !r[1]).length;
  console.log(`\n${res.length - f}/${res.length} passaram`);
});
