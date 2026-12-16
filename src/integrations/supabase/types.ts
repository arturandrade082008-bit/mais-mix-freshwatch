export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      acesso_eventos: {
        Row: {
          created_at: string
          dispositivo: string | null
          evento: string
          id: string
          identificacao: string
          navegador: string | null
          recurso: string | null
          referencia: string | null
          session_id: string | null
          sistema: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dispositivo?: string | null
          evento: string
          id?: string
          identificacao?: string
          navegador?: string | null
          recurso?: string | null
          referencia?: string | null
          session_id?: string | null
          sistema?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          dispositivo?: string | null
          evento?: string
          id?: string
          identificacao?: string
          navegador?: string | null
          recurso?: string | null
          referencia?: string | null
          session_id?: string | null
          sistema?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      acesso_sessoes: {
        Row: {
          dispositivo: string | null
          entrada_em: string
          expira_em: string
          id: string
          motivo_saida: string | null
          navegador: string | null
          saida_em: string | null
          sistema: string | null
          ultima_presenca: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          dispositivo?: string | null
          entrada_em?: string
          expira_em: string
          id: string
          motivo_saida?: string | null
          navegador?: string | null
          saida_em?: string | null
          sistema?: string | null
          ultima_presenca?: string
          user_id: string
        }
        Update: {
          dispositivo?: string | null
          entrada_em?: string
          expira_em?: string
          id?: string
          motivo_saida?: string | null
          navegador?: string | null
          saida_em?: string | null
          sistema?: string | null
          ultima_presenca?: string
          user_id?: string
        }
        Relationships: []
      }
      acessos_negados: {
        Row: {
          acao: string
          created_at: string
          id: string
          loja_alvo: string | null
          recurso: string
          referencia: string | null
          store_id: string | null
          user_id: string | null
          user_nome: string
        }
        ComputedFields: never
        Insert: {
          acao: string
          created_at?: string
          id?: string
          loja_alvo?: string | null
          recurso: string
          referencia?: string | null
          store_id?: string | null
          user_id?: string | null
          user_nome: string
        }
        Update: {
          acao?: string
          created_at?: string
          id?: string
          loja_alvo?: string | null
          recurso?: string
          referencia?: string | null
          store_id?: string | null
          user_id?: string | null
          user_nome?: string
        }
        Relationships: [
          {
            foreignKeyName: "acessos_negados_loja_alvo_fkey"
            columns: ["loja_alvo"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acessos_negados_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
      alerta_pendencias: {
        Row: {
          acao_resolucao: string | null
          alerta_id: string
          cobrancas: number
          created_at: string
          escalada_em: string | null
          id: string
          observacoes: string | null
          proxima_cobranca_em: string | null
          resolvida_em: string | null
          resolvido_por: string | null
          resolvido_por_nome: string | null
          responsavel_id: string | null
          responsavel_nome: string
          retirado: boolean | null
          status: string
          store_id: string
          transferido: boolean | null
          ultima_cobranca_em: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acao_resolucao?: string | null
          alerta_id: string
          cobrancas?: number
          created_at?: string
          escalada_em?: string | null
          id?: string
          observacoes?: string | null
          proxima_cobranca_em?: string | null
          resolvida_em?: string | null
          resolvido_por?: string | null
          resolvido_por_nome?: string | null
          responsavel_id?: string | null
          responsavel_nome?: string
          retirado?: boolean | null
          status?: string
          store_id: string
          transferido?: boolean | null
          ultima_cobranca_em?: string | null
          updated_at?: string
        }
        Update: {
          acao_resolucao?: string | null
          alerta_id?: string
          cobrancas?: number
          created_at?: string
          escalada_em?: string | null
          id?: string
          observacoes?: string | null
          proxima_cobranca_em?: string | null
          resolvida_em?: string | null
          resolvido_por?: string | null
          resolvido_por_nome?: string | null
          responsavel_id?: string | null
          responsavel_nome?: string
          retirado?: boolean | null
          status?: string
          store_id?: string
          transferido?: boolean | null
          ultima_cobranca_em?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "alerta_pendencias_alerta_id_fkey"
            columns: ["alerta_id"]
            isOneToOne: true
            referencedRelation: "alertas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alerta_pendencias_resolvido_por_fkey"
            columns: ["resolvido_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alerta_pendencias_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alerta_pendencias_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
      alertas: {
        Row: {
          created_at: string
          data_validade: string
          dias_restantes: number
          etapa: number
          id: string
          lote_id: string
          marca: string | null
          produto_nome: string
          quantidade: number | null
          setor_id: string | null
          setor_nome: string | null
          store_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_validade: string
          dias_restantes: number
          etapa: number
          id?: string
          lote_id: string
          marca?: string | null
          produto_nome: string
          quantidade?: number | null
          setor_id?: string | null
          setor_nome?: string | null
          store_id?: string
        }
        Update: {
          created_at?: string
          data_validade?: string
          dias_restantes?: number
          etapa?: number
          id?: string
          lote_id?: string
          marca?: string | null
          produto_nome?: string
          quantidade?: number | null
          setor_id?: string | null
          setor_nome?: string | null
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "alertas_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "lotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alertas_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "v_lotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alertas_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
      atividades: {
        Row: {
          acao: string
          created_at: string
          data_validade: string | null
          descricao: string
          detalhes: NonNullable<Json>
          ean: string | null
          id: string
          lote_id: string | null
          marca: string | null
          produto_id: string | null
          produto_nome: string | null
          quantidade: number | null
          setor_id: string | null
          setor_nome: string | null
          store_id: string
          user_id: string | null
          user_nome: string
        }
        ComputedFields: never
        Insert: {
          acao: string
          created_at?: string
          data_validade?: string | null
          descricao: string
          detalhes?: NonNullable<Json>
          ean?: string | null
          id?: string
          lote_id?: string | null
          marca?: string | null
          produto_id?: string | null
          produto_nome?: string | null
          quantidade?: number | null
          setor_id?: string | null
          setor_nome?: string | null
          store_id?: string
          user_id?: string | null
          user_nome: string
        }
        Update: {
          acao?: string
          created_at?: string
          data_validade?: string | null
          descricao?: string
          detalhes?: NonNullable<Json>
          ean?: string | null
          id?: string
          lote_id?: string | null
          marca?: string | null
          produto_id?: string | null
          produto_nome?: string | null
          quantidade?: number | null
          setor_id?: string | null
          setor_nome?: string | null
          store_id?: string
          user_id?: string | null
          user_nome?: string
        }
        Relationships: [
          {
            foreignKeyName: "atividades_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
      conferencia_eventos: {
        Row: {
          acao: string
          conferencia_id: string
          created_at: string
          detalhes: string | null
          id: string
          store_id: string
          user_id: string | null
          user_nome: string
        }
        ComputedFields: never
        Insert: {
          acao: string
          conferencia_id: string
          created_at?: string
          detalhes?: string | null
          id?: string
          store_id?: string
          user_id?: string | null
          user_nome?: string
        }
        Update: {
          acao?: string
          conferencia_id?: string
          created_at?: string
          detalhes?: string | null
          id?: string
          store_id?: string
          user_id?: string | null
          user_nome?: string
        }
        Relationships: [
          {
            foreignKeyName: "conferencia_eventos_conferencia_id_fkey"
            columns: ["conferencia_id"]
            isOneToOne: false
            referencedRelation: "conferencias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conferencia_eventos_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
      conferencia_fotos: {
        Row: {
          altura: number | null
          conferencia_id: string
          created_at: string
          ia_analise: Json | null
          id: string
          largura: number | null
          storage_path: string
          store_id: string
          tamanho_bytes: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          altura?: number | null
          conferencia_id: string
          created_at?: string
          ia_analise?: Json | null
          id?: string
          largura?: number | null
          storage_path: string
          store_id?: string
          tamanho_bytes?: number | null
          user_id?: string
        }
        Update: {
          altura?: number | null
          conferencia_id?: string
          created_at?: string
          ia_analise?: Json | null
          id?: string
          largura?: number | null
          storage_path?: string
          store_id?: string
          tamanho_bytes?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conferencia_fotos_conferencia_id_fkey"
            columns: ["conferencia_id"]
            isOneToOne: false
            referencedRelation: "conferencias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conferencia_fotos_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
      conferencias: {
        Row: {
          created_at: string
          finalizada_em: string | null
          ia_analisada_em: string | null
          ia_resumo: Json | null
          id: string
          iniciada_em: string | null
          observacao_gestor: string | null
          observacoes: string | null
          origem_id: string | null
          revisado_em: string | null
          revisado_por: string | null
          revisado_por_nome: string | null
          setor_id: string
          setor_nome: string
          solicitada_por: string | null
          status: string
          store_id: string
          updated_at: string
          user_id: string
          user_nome: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          finalizada_em?: string | null
          ia_analisada_em?: string | null
          ia_resumo?: Json | null
          id?: string
          iniciada_em?: string | null
          observacao_gestor?: string | null
          observacoes?: string | null
          origem_id?: string | null
          revisado_em?: string | null
          revisado_por?: string | null
          revisado_por_nome?: string | null
          setor_id: string
          setor_nome?: string
          solicitada_por?: string | null
          status?: string
          store_id?: string
          updated_at?: string
          user_id: string
          user_nome?: string
        }
        Update: {
          created_at?: string
          finalizada_em?: string | null
          ia_analisada_em?: string | null
          ia_resumo?: Json | null
          id?: string
          iniciada_em?: string | null
          observacao_gestor?: string | null
          observacoes?: string | null
          origem_id?: string | null
          revisado_em?: string | null
          revisado_por?: string | null
          revisado_por_nome?: string | null
          setor_id?: string
          setor_nome?: string
          solicitada_por?: string | null
          status?: string
          store_id?: string
          updated_at?: string
          user_id?: string
          user_nome?: string
        }
        Relationships: [
          {
            foreignKeyName: "conferencias_origem_id_fkey"
            columns: ["origem_id"]
            isOneToOne: false
            referencedRelation: "conferencias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conferencias_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conferencias_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conferencias_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      configuracoes: {
        Row: {
          alertar_vencidos: boolean
          cobranca_intervalo_horas: number
          escalacao_horas: number
          etapas_alerta: number[]
          funcionario_edita_lotes: boolean
          id: number
          ultima_verificacao: string | null
          updated_at: string
          whatsapp_ativo: boolean
          whatsapp_conexao_status: string
          whatsapp_grupo_ativo: boolean
          whatsapp_grupo_id: string | null
          whatsapp_grupo_nome: string | null
          whatsapp_individual_complementar: boolean
          whatsapp_modo: string
          whatsapp_provedor: string
          whatsapp_template_idioma: string
          whatsapp_template_nome: string
          whatsapp_teste_aceito_em: string | null
          whatsapp_ultima_mensagem_em: string | null
          whatsapp_ultimo_erro: string | null
        }
        ComputedFields: never
        Insert: {
          alertar_vencidos?: boolean
          cobranca_intervalo_horas?: number
          escalacao_horas?: number
          etapas_alerta?: number[]
          funcionario_edita_lotes?: boolean
          id?: number
          ultima_verificacao?: string | null
          updated_at?: string
          whatsapp_ativo?: boolean
          whatsapp_conexao_status?: string
          whatsapp_grupo_ativo?: boolean
          whatsapp_grupo_id?: string | null
          whatsapp_grupo_nome?: string | null
          whatsapp_individual_complementar?: boolean
          whatsapp_modo?: string
          whatsapp_provedor?: string
          whatsapp_template_idioma?: string
          whatsapp_template_nome?: string
          whatsapp_teste_aceito_em?: string | null
          whatsapp_ultima_mensagem_em?: string | null
          whatsapp_ultimo_erro?: string | null
        }
        Update: {
          alertar_vencidos?: boolean
          cobranca_intervalo_horas?: number
          escalacao_horas?: number
          etapas_alerta?: number[]
          funcionario_edita_lotes?: boolean
          id?: number
          ultima_verificacao?: string | null
          updated_at?: string
          whatsapp_ativo?: boolean
          whatsapp_conexao_status?: string
          whatsapp_grupo_ativo?: boolean
          whatsapp_grupo_id?: string | null
          whatsapp_grupo_nome?: string | null
          whatsapp_individual_complementar?: boolean
          whatsapp_modo?: string
          whatsapp_provedor?: string
          whatsapp_template_idioma?: string
          whatsapp_template_nome?: string
          whatsapp_teste_aceito_em?: string | null
          whatsapp_ultima_mensagem_em?: string | null
          whatsapp_ultimo_erro?: string | null
        }
        Relationships: []
      }
      importacao_itens: {
        Row: {
          codigo_lote: string | null
          created_at: string
          data_validade: string | null
          ean: string | null
          id: string
          importacao_id: string
          lote_id: string | null
          marca: string | null
          mensagem: string | null
          produto_id: string | null
          produto_nome: string | null
          quantidade: number | null
          status: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          codigo_lote?: string | null
          created_at?: string
          data_validade?: string | null
          ean?: string | null
          id?: string
          importacao_id: string
          lote_id?: string | null
          marca?: string | null
          mensagem?: string | null
          produto_id?: string | null
          produto_nome?: string | null
          quantidade?: number | null
          status: string
          store_id: string
        }
        Update: {
          codigo_lote?: string | null
          created_at?: string
          data_validade?: string | null
          ean?: string | null
          id?: string
          importacao_id?: string
          lote_id?: string | null
          marca?: string | null
          mensagem?: string | null
          produto_id?: string | null
          produto_nome?: string | null
          quantidade?: number | null
          status?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "importacao_itens_importacao_id_fkey"
            columns: ["importacao_id"]
            isOneToOne: false
            referencedRelation: "importacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "importacao_itens_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "lotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "importacao_itens_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "v_lotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "importacao_itens_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "importacao_itens_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "v_produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "importacao_itens_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
      importacoes: {
        Row: {
          created_at: string
          erros: number
          id: string
          ignorados: number
          importados: number
          lotes_atualizados: number
          lotes_novos: number
          produtos_novos: number
          store_id: string
          texto_original: string | null
          total_linhas: number
          user_id: string | null
          user_nome: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          erros?: number
          id?: string
          ignorados?: number
          importados?: number
          lotes_atualizados?: number
          lotes_novos?: number
          produtos_novos?: number
          store_id: string
          texto_original?: string | null
          total_linhas?: number
          user_id?: string | null
          user_nome: string
        }
        Update: {
          created_at?: string
          erros?: number
          id?: string
          ignorados?: number
          importados?: number
          lotes_atualizados?: number
          lotes_novos?: number
          produtos_novos?: number
          store_id?: string
          texto_original?: string | null
          total_linhas?: number
          user_id?: string | null
          user_nome?: string
        }
        Relationships: [
          {
            foreignKeyName: "importacoes_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
      lojas: {
        Row: {
          ativa: boolean
          codigo: string
          created_at: string
          id: string
          nome: string
          ordem: number
          prev_conf_lotes_vencidos: number
          prev_conf_meses: number
          prev_conf_perdas: number
          prev_exp_meses: number
          prev_exp_perdas: number
        }
        ComputedFields: never
        Insert: {
          ativa?: boolean
          codigo: string
          created_at?: string
          id?: string
          nome: string
          ordem?: number
          prev_conf_lotes_vencidos?: number
          prev_conf_meses?: number
          prev_conf_perdas?: number
          prev_exp_meses?: number
          prev_exp_perdas?: number
        }
        Update: {
          ativa?: boolean
          codigo?: string
          created_at?: string
          id?: string
          nome?: string
          ordem?: number
          prev_conf_lotes_vencidos?: number
          prev_conf_meses?: number
          prev_conf_perdas?: number
          prev_exp_meses?: number
          prev_exp_perdas?: number
        }
        Relationships: []
      }
      lotes: {
        Row: {
          codigo_lote: string | null
          created_at: string
          created_by: string | null
          data_fabricacao: string | null
          data_validade: string
          demo: boolean
          id: string
          observacoes: string | null
          produto_id: string
          quantidade: number
          quantidade_inicial: number
          store_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          codigo_lote?: string | null
          created_at?: string
          created_by?: string | null
          data_fabricacao?: string | null
          data_validade: string
          demo?: boolean
          id?: string
          observacoes?: string | null
          produto_id: string
          quantidade: number
          quantidade_inicial?: number
          store_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          codigo_lote?: string | null
          created_at?: string
          created_by?: string | null
          data_fabricacao?: string | null
          data_validade?: string
          demo?: boolean
          id?: string
          observacoes?: string | null
          produto_id?: string
          quantidade?: number
          quantidade_inicial?: number
          store_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lotes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lotes_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lotes_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "v_produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lotes_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lotes_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notificacoes_internas: {
        Row: {
          conferencia_id: string | null
          created_at: string
          id: string
          lida: boolean
          mensagem: string
          store_id: string
          titulo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conferencia_id?: string | null
          created_at?: string
          id?: string
          lida?: boolean
          mensagem: string
          store_id?: string
          titulo: string
          user_id: string
        }
        Update: {
          conferencia_id?: string | null
          created_at?: string
          id?: string
          lida?: boolean
          mensagem?: string
          store_id?: string
          titulo?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notificacoes_internas_conferencia_id_fkey"
            columns: ["conferencia_id"]
            isOneToOne: false
            referencedRelation: "conferencias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notificacoes_internas_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
      pendencia_eventos: {
        Row: {
          created_at: string
          dados: NonNullable<Json>
          descricao: string
          id: string
          pendencia_id: string
          store_id: string
          tipo: string
          user_id: string | null
          user_nome: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dados?: NonNullable<Json>
          descricao: string
          id?: string
          pendencia_id: string
          store_id: string
          tipo: string
          user_id?: string | null
          user_nome?: string | null
        }
        Update: {
          created_at?: string
          dados?: NonNullable<Json>
          descricao?: string
          id?: string
          pendencia_id?: string
          store_id?: string
          tipo?: string
          user_id?: string | null
          user_nome?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pendencia_eventos_pendencia_id_fkey"
            columns: ["pendencia_id"]
            isOneToOne: false
            referencedRelation: "alerta_pendencias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pendencia_eventos_pendencia_id_fkey"
            columns: ["pendencia_id"]
            isOneToOne: false
            referencedRelation: "v_automacao_pendencias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pendencia_eventos_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pendencia_eventos_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      produtos: {
        Row: {
          categoria: string
          created_at: string
          created_by: string | null
          custo_unitario: number | null
          demo: boolean
          ean: string
          id: string
          marca: string
          nome: string
          observacoes: string | null
          setor_id: string
          store_id: string
          unidade_medida: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          categoria: string
          created_at?: string
          created_by?: string | null
          custo_unitario?: number | null
          demo?: boolean
          ean: string
          id?: string
          marca: string
          nome: string
          observacoes?: string | null
          setor_id: string
          store_id?: string
          unidade_medida?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          categoria?: string
          created_at?: string
          created_by?: string | null
          custo_unitario?: number | null
          demo?: boolean
          ean?: string
          id?: string
          marca?: string
          nome?: string
          observacoes?: string | null
          setor_id?: string
          store_id?: string
          unidade_medida?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "produtos_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produtos_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produtos_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produtos_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          ativo: boolean
          cargo: string | null
          created_at: string
          email: string | null
          id: string
          loja_atual_id: string | null
          nome_completo: string
          setor_id: string | null
          store_id: string | null
          updated_at: string
          usuario: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          cargo?: string | null
          created_at?: string
          email?: string | null
          id: string
          loja_atual_id?: string | null
          nome_completo: string
          setor_id?: string | null
          store_id?: string | null
          updated_at?: string
          usuario: string
        }
        Update: {
          ativo?: boolean
          cargo?: string | null
          created_at?: string
          email?: string | null
          id?: string
          loja_atual_id?: string | null
          nome_completo?: string
          setor_id?: string | null
          store_id?: string | null
          updated_at?: string
          usuario?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_loja_atual_id_fkey"
            columns: ["loja_atual_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
      providencias: {
        Row: {
          created_at: string
          custo_unitario: number | null
          data: string
          data_validade: string | null
          ean: string | null
          id: string
          lote_id: string | null
          marca: string | null
          motivo: Database["public"]["Enums"]["motivo_perda"]
          observacoes: string | null
          produto_id: string | null
          produto_nome: string
          quantidade: number
          setor_id: string | null
          setor_nome: string | null
          store_id: string
          user_id: string | null
          user_nome: string
          valor_total: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          custo_unitario?: number | null
          data?: string
          data_validade?: string | null
          ean?: string | null
          id?: string
          lote_id?: string | null
          marca?: string | null
          motivo: Database["public"]["Enums"]["motivo_perda"]
          observacoes?: string | null
          produto_id?: string | null
          produto_nome?: string
          quantidade: number
          setor_id?: string | null
          setor_nome?: string | null
          store_id?: string
          user_id?: string | null
          user_nome?: string
          valor_total?: number | null
        }
        Update: {
          created_at?: string
          custo_unitario?: number | null
          data?: string
          data_validade?: string | null
          ean?: string | null
          id?: string
          lote_id?: string | null
          marca?: string | null
          motivo?: Database["public"]["Enums"]["motivo_perda"]
          observacoes?: string | null
          produto_id?: string | null
          produto_nome?: string
          quantidade?: number
          setor_id?: string | null
          setor_nome?: string | null
          store_id?: string
          user_id?: string | null
          user_nome?: string
          valor_total?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "providencias_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "lotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "providencias_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "v_lotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "providencias_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "providencias_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "v_produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "providencias_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "providencias_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      senha_redefinicoes: {
        Row: {
          created_at: string
          criado_por: string | null
          expira_em: string
          id: string
          token_hash: string
          usado_em: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          criado_por?: string | null
          expira_em: string
          id?: string
          token_hash: string
          usado_em?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          criado_por?: string | null
          expira_em?: string
          id?: string
          token_hash?: string
          usado_em?: string | null
          user_id?: string
        }
        Relationships: []
      }
      setores: {
        Row: {
          created_at: string
          id: string
          nome: string
          ordem: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          nome: string
          ordem?: number
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string
          ordem?: number
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      whatsapp_aberturas: {
        Row: {
          created_at: string
          id: string
          lote_id: string | null
          mensagem: string
          produto_nome: string
          responsavel_id: string | null
          responsavel_nome: string
          status: string
          store_id: string
          telefone: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lote_id?: string | null
          mensagem: string
          produto_nome: string
          responsavel_id?: string | null
          responsavel_nome: string
          status?: string
          store_id?: string
          telefone: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          lote_id?: string | null
          mensagem?: string
          produto_nome?: string
          responsavel_id?: string | null
          responsavel_nome?: string
          status?: string
          store_id?: string
          telefone?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_aberturas_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "lotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_aberturas_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "v_lotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_aberturas_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_responsaveis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_aberturas_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_aberturas_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_envios: {
        Row: {
          alerta_id: string | null
          chave_dedupe: string | null
          created_at: string
          delivered_at: string | null
          destino_tipo: string
          enviado_em: string | null
          erro: string | null
          etapa: number | null
          failed_at: string | null
          grupo_id: string | null
          grupo_nome: string | null
          id: string
          lote_id: string | null
          mensagem: string | null
          modo: string
          parametros: NonNullable<Json>
          pendencia_id: string | null
          produto_nome: string | null
          provedor: string
          proximo_envio_em: string
          read_at: string | null
          responsavel_id: string | null
          responsavel_nome: string | null
          sent_at: string | null
          status: string
          store_id: string
          telefone: string
          tentativas: number
          tipo: string
          updated_at: string
          wa_message_id: string | null
        }
        ComputedFields: never
        Insert: {
          alerta_id?: string | null
          chave_dedupe?: string | null
          created_at?: string
          delivered_at?: string | null
          destino_tipo?: string
          enviado_em?: string | null
          erro?: string | null
          etapa?: number | null
          failed_at?: string | null
          grupo_id?: string | null
          grupo_nome?: string | null
          id?: string
          lote_id?: string | null
          mensagem?: string | null
          modo?: string
          parametros?: NonNullable<Json>
          pendencia_id?: string | null
          produto_nome?: string | null
          provedor?: string
          proximo_envio_em?: string
          read_at?: string | null
          responsavel_id?: string | null
          responsavel_nome?: string | null
          sent_at?: string | null
          status?: string
          store_id?: string
          telefone: string
          tentativas?: number
          tipo?: string
          updated_at?: string
          wa_message_id?: string | null
        }
        Update: {
          alerta_id?: string | null
          chave_dedupe?: string | null
          created_at?: string
          delivered_at?: string | null
          destino_tipo?: string
          enviado_em?: string | null
          erro?: string | null
          etapa?: number | null
          failed_at?: string | null
          grupo_id?: string | null
          grupo_nome?: string | null
          id?: string
          lote_id?: string | null
          mensagem?: string | null
          modo?: string
          parametros?: NonNullable<Json>
          pendencia_id?: string | null
          produto_nome?: string | null
          provedor?: string
          proximo_envio_em?: string
          read_at?: string | null
          responsavel_id?: string | null
          responsavel_nome?: string | null
          sent_at?: string | null
          status?: string
          store_id?: string
          telefone?: string
          tentativas?: number
          tipo?: string
          updated_at?: string
          wa_message_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_envios_alerta_id_fkey"
            columns: ["alerta_id"]
            isOneToOne: false
            referencedRelation: "alertas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_envios_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "lotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_envios_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "v_lotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_envios_pendencia_fk"
            columns: ["pendencia_id"]
            isOneToOne: false
            referencedRelation: "alerta_pendencias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_envios_pendencia_fk"
            columns: ["pendencia_id"]
            isOneToOne: false
            referencedRelation: "v_automacao_pendencias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_envios_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_responsaveis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_envios_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_responsaveis: {
        Row: {
          ativo: boolean
          created_at: string
          etapas: number[]
          id: string
          nome: string
          setor_id: string | null
          store_id: string
          telefone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          etapas?: number[]
          id?: string
          nome: string
          setor_id?: string | null
          store_id?: string
          telefone: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          etapas?: number[]
          id?: string
          nome?: string
          setor_id?: string | null
          store_id?: string
          telefone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_responsaveis_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_responsaveis_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_webhook_events: {
        Row: {
          attempts: number
          delivery_id: string
          event: string
          id: string
          next_attempt_at: string
          payload: NonNullable<Json>
          processed_at: string | null
          processing_error: string | null
          received_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          delivery_id: string
          event: string
          id?: string
          next_attempt_at?: string
          payload: NonNullable<Json>
          processed_at?: string | null
          processing_error?: string | null
          received_at?: string
        }
        Update: {
          attempts?: number
          delivery_id?: string
          event?: string
          id?: string
          next_attempt_at?: string
          payload?: NonNullable<Json>
          processed_at?: string | null
          processing_error?: string | null
          received_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      v_automacao_envios: {
        Row: {
          alerta_id: string | null
          chave_dedupe: string | null
          created_at: string | null
          data_validade: string | null
          delivered_at: string | null
          destino_tipo: string | null
          enviado_em: string | null
          erro: string | null
          etapa: number | null
          failed_at: string | null
          grupo_id: string | null
          grupo_nome: string | null
          id: string | null
          loja_nome: string | null
          lote_id: string | null
          mensagem: string | null
          modo: string | null
          pendencia_id: string | null
          produto_nome: string | null
          provedor: string | null
          proximo_envio_em: string | null
          read_at: string | null
          responsavel_id: string | null
          responsavel_nome: string | null
          sent_at: string | null
          setor_id: string | null
          setor_nome: string | null
          status: string | null
          store_id: string | null
          telefone: string | null
          tentativas: number | null
          tipo: string | null
          updated_at: string | null
          wa_message_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "whatsapp_envios_alerta_id_fkey"
            columns: ["alerta_id"]
            isOneToOne: false
            referencedRelation: "alertas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_envios_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "lotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_envios_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "v_lotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_envios_pendencia_fk"
            columns: ["pendencia_id"]
            isOneToOne: false
            referencedRelation: "alerta_pendencias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_envios_pendencia_fk"
            columns: ["pendencia_id"]
            isOneToOne: false
            referencedRelation: "v_automacao_pendencias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_envios_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_responsaveis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_envios_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
      v_automacao_pendencias: {
        Row: {
          acao_resolucao: string | null
          alerta_id: string | null
          cobrancas: number | null
          codigo_lote: string | null
          created_at: string | null
          data_validade: string | null
          dias_restantes: number | null
          ean: string | null
          escalada_em: string | null
          etapa: number | null
          id: string | null
          loja_nome: string | null
          lote_id: string | null
          marca: string | null
          observacoes: string | null
          produto_nome: string | null
          proxima_cobranca_em: string | null
          quantidade: number | null
          resolvida_em: string | null
          resolvido_por: string | null
          resolvido_por_nome: string | null
          responsavel_id: string | null
          responsavel_nome: string | null
          retirado: boolean | null
          setor_id: string | null
          setor_nome: string | null
          status: string | null
          store_id: string | null
          transferido: boolean | null
          ultima_cobranca_em: string | null
          unidade_medida: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "alerta_pendencias_alerta_id_fkey"
            columns: ["alerta_id"]
            isOneToOne: true
            referencedRelation: "alertas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alerta_pendencias_resolvido_por_fkey"
            columns: ["resolvido_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alerta_pendencias_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alerta_pendencias_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alertas_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "lotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alertas_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "v_lotes"
            referencedColumns: ["id"]
          },
        ]
      }
      v_lotes: {
        Row: {
          categoria: string | null
          codigo_lote: string | null
          created_at: string | null
          created_by: string | null
          criado_por_nome: string | null
          custo_unitario: number | null
          data_fabricacao: string | null
          data_validade: string | null
          demo: boolean | null
          dias_restantes: number | null
          ean: string | null
          id: string | null
          loja_nome: string | null
          marca: string | null
          observacoes: string | null
          produto_id: string | null
          produto_nome: string | null
          quantidade: number | null
          quantidade_inicial: number | null
          setor_id: string | null
          setor_nome: string | null
          store_id: string | null
          total_providencias: number | null
          ultima_providencia: string | null
          unidade_medida: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "lotes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lotes_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lotes_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "v_produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lotes_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produtos_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      v_produtos: {
        Row: {
          categoria: string | null
          created_at: string | null
          created_by: string | null
          criado_por_nome: string | null
          demo: boolean | null
          ean: string | null
          id: string | null
          loja_nome: string | null
          lotes_ativos: number | null
          marca: string | null
          nome: string | null
          observacoes: string | null
          proxima_validade: string | null
          quantidade_total: number | null
          setor_id: string | null
          setor_nome: string | null
          store_id: string | null
          unidade_medida: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "produtos_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produtos_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produtos_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      _acesso_negado: {
        Args: {
          p_acao: string
          p_alvo: string
          p_recurso: string
          p_ref: string
        }
        Returns: undefined
      }
      _ator_nome: { Args: Record<PropertyKey, never>; Returns: string }
      _conf_evento: {
        Args: { p_acao: string; p_conf: string; p_det: string }
        Returns: undefined
      }
      _log: {
        Args: {
          p_acao: string
          p_desc: string
          p_det: Json
          p_lote_id: string
          p_produto_id: string
          p_qtd: number
          p_validade: string
        }
        Returns: undefined
      }
      aplicar_status_whatsapp: {
        Args: {
          p_erro: string
          p_status: string
          p_ts: string
          p_wa_id: string
        }
        Returns: boolean
      }
      cadastrar_produto_lote: {
        Args: { p_lote: Json; p_produto: Json }
        Returns: string
      }
      central_resumo: { Args: Record<PropertyKey, never>; Returns: Json }
      comentar_conferencia: {
        Args: { p_id: string; p_obs: string }
        Returns: undefined
      }
      dashboard_resumo: { Args: { p_setor?: string }; Returns: Json }
      finalizar_conferencia: {
        Args: { p_id: string; p_obs: string }
        Returns: undefined
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      hoje_sp: { Args: Record<PropertyKey, never>; Returns: string }
      importar_produtos:
        | {
            Args: { p_forcar?: boolean; p_itens: Json; p_texto?: string }
            Returns: Json
          }
        | {
            Args: {
              p_forcar?: boolean
              p_importacao_id?: string
              p_itens: Json
              p_texto?: string
            }
            Returns: Json
          }
      iniciar_conferencia: {
        Args: { p_pendente?: string; p_setor: string }
        Returns: string
      }
      is_active_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_gestor: { Args: { _user_id: string }; Returns: boolean }
      is_owner: { Args: Record<PropertyKey, never>; Returns: boolean }
      manter_monitoramento: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      minha_loja: { Args: Record<PropertyKey, never>; Returns: string }
      monitoramento_resumo: {
        Args: {
          p_busca?: string
          p_fim?: string
          p_inicio?: string
          p_pagina?: number
        }
        Returns: Json
      }
      owner_monitoramento_autorizado: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      pode_acessar_loja: { Args: { p_loja: string }; Returns: boolean }
      pode_editar_lote: { Args: { _created_by: string }; Returns: boolean }
      registrar_entrada: {
        Args: {
          p_codigo_lote?: string
          p_fabricacao?: string
          p_obs?: string
          p_produto: string
          p_quantidade: number
          p_validade: string
        }
        Returns: Json
      }
      registrar_presenca: {
        Args: {
          p_dispositivo: string
          p_navegador: string
          p_sair?: boolean
          p_sistema: string
        }
        Returns: undefined
      }
      resolver_pendencia: {
        Args: {
          p_acao: string
          p_id: string
          p_obs: string
          p_retirado: boolean
          p_transferido: boolean
        }
        Returns: number
      }
      revisar_conferencia: {
        Args: { p_decisao: string; p_id: string; p_obs: string }
        Returns: undefined
      }
      selecionar_loja: { Args: { p_loja: string }; Returns: undefined }
      solicitar_conferencia: {
        Args: {
          p_funcionario: string
          p_obs: string
          p_origem?: string
          p_setor: string
        }
        Returns: string
      }
      verificar_acesso: {
        Args: { p_id: string; p_tipo: string }
        Returns: string
      }
    }
    Enums: {
      app_role: "admin" | "gerencia" | "funcionario" | "owner"
      motivo_perda:
        | "vencido"
        | "proximo_retirado"
        | "avariado"
        | "devolucao"
        | "outros"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "gerencia", "funcionario", "owner"],
      motivo_perda: [
        "vencido",
        "proximo_retirado",
        "avariado",
        "devolucao",
        "outros",
      ],
    },
  },
} as const
