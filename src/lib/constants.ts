export const USUARIO_DOMINIO = "maismix.local";
export const emailDoUsuario = (usuario: string) => `${usuario.trim().toLowerCase()}@${USUARIO_DOMINIO}`;
export const USUARIO_REGEX = /^[a-z0-9._-]{3,30}$/;

export type Papel = "owner" | "admin" | "gerencia" | "funcionario";
export const PAPEL_LABEL: Record<Papel, string> = {
  owner: "Proprietário (OWNER)",
  admin: "Administrador",
  gerencia: "Gerência",
  funcionario: "Funcionário",
};

export type Motivo = "vencido" | "proximo_retirado" | "avariado" | "devolucao" | "outros";
export const MOTIVO_LABEL: Record<Motivo, string> = {
  vencido: "Produto vencido",
  proximo_retirado: "Próximo do vencimento retirado",
  avariado: "Produto avariado",
  devolucao: "Devolução",
  outros: "Outros",
};
export const MOTIVOS = Object.keys(MOTIVO_LABEL) as Motivo[];

export const UNIDADES = [
  { v: "un", l: "Unidade (un)" },
  { v: "kg", l: "Quilograma (kg)" },
  { v: "g", l: "Grama (g)" },
  { v: "L", l: "Litro (L)" },
  { v: "ml", l: "Mililitro (ml)" },
  { v: "cx", l: "Caixa (cx)" },
  { v: "pct", l: "Pacote (pct)" },
  { v: "fd", l: "Fardo (fd)" },
  { v: "dz", l: "Dúzia (dz)" },
];

export const ACAO_LABEL: Record<string, string> = {
  produto_cadastrado: "Produto cadastrado",
  produto_editado: "Produto editado",
  produto_excluido: "Produto excluído",
  lote_cadastrado: "Lote cadastrado",
  lote_editado: "Lote editado",
  lote_excluido: "Lote excluído",
  validade_alterada: "Validade alterada",
  quantidade_alterada: "Quantidade alterada",
  baixa: "Baixa registrada",
  providencia: "Providência registrada",
  entrada_somada: "Quantidade somada ao lote",
};

export const STATUS_ENVIO_LABEL: Record<string, string> = {
  pendente: "Pendente / aguardando nova tentativa",
  enviando: "Enviando",
  accepted: "Enviado à API",
  sent: "Enviado",
  delivered: "Entregue",
  read: "Lido",
  failed: "Falhou",
  incerto: "Sem confirmação",
};
