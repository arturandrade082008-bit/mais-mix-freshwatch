export interface VLote {
  id: string;
  produto_id: string;
  codigo_lote: string | null;
  data_fabricacao: string | null;
  data_validade: string;
  quantidade: number;
  quantidade_inicial: number;
  observacoes: string | null;
  demo: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  produto_nome: string;
  marca: string;
  categoria: string;
  ean: string;
  unidade_medida: string;
  setor_id: string;
  setor_nome: string;
  criado_por_nome: string;
  dias_restantes: number;
  total_providencias: number;
  ultima_providencia: string | null;
  store_id: string;
  loja_nome: string;
  custo_unitario: number | null;
}

export interface VProduto {
  id: string;
  nome: string;
  marca: string;
  categoria: string;
  ean: string;
  unidade_medida: string;
  setor_id: string;
  observacoes: string | null;
  demo: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  setor_nome: string;
  criado_por_nome: string;
  lotes_ativos: number;
  quantidade_total: number;
  proxima_validade: string | null;
  store_id: string;
  loja_nome: string;
}
