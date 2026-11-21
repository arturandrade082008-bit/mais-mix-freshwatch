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
        }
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
        ]
      }
      atividades: {
        Row: {
          acao: string
          created_at: string
          data_validade: string | null
          descricao: string
          detalhes: Json
          ean: string | null
          id: string
          lote_id: string | null
          marca: string | null
          produto_id: string | null
          produto_nome: string | null
          quantidade: number | null
          setor_id: string | null
          setor_nome: string | null
          user_id: string | null
          user_nome: string
        }
        Insert: {
          acao: string
          created_at?: string
          data_validade?: string | null
          descricao: string
          detalhes?: Json
          ean?: string | null
          id?: string
          lote_id?: string | null
          marca?: string | null
          produto_id?: string | null
          produto_nome?: string | null
          quantidade?: number | null
          setor_id?: string | null
          setor_nome?: string | null
          user_id?: string | null
          user_nome: string
        }
        Update: {
          acao?: string
          created_at?: string
          data_validade?: string | null
          descricao?: string
          detalhes?: Json
          ean?: string | null
          id?: string
          lote_id?: string | null
          marca?: string | null
          produto_id?: string | null
          produto_nome?: string | null
          quantidade?: number | null
          setor_id?: string | null
          setor_nome?: string | null
          user_id?: string | null
          user_nome?: string
        }
        Relationships: []
      }
      configuracoes: {
        Row: {
          alertar_vencidos: boolean
          etapas_alerta: number[]
          funcionario_edita_lotes: boolean
          id: number
          ultima_verificacao: string | null
          updated_at: string
          whatsapp_ativo: boolean
          whatsapp_modo: string
          whatsapp_template_idioma: string
          whatsapp_template_nome: string
        }
        Insert: {
          alertar_vencidos?: boolean
          etapas_alerta?: number[]
          funcionario_edita_lotes?: boolean
          id?: number
          ultima_verificacao?: string | null
          updated_at?: string
          whatsapp_ativo?: boolean
          whatsapp_modo?: string
          whatsapp_template_idioma?: string
          whatsapp_template_nome?: string
        }
        Update: {
          alertar_vencidos?: boolean
          etapas_alerta?: number[]
          funcionario_edita_lotes?: boolean
          id?: number
          ultima_verificacao?: string | null
          updated_at?: string
          whatsapp_ativo?: boolean
          whatsapp_modo?: string
          whatsapp_template_idioma?: string
          whatsapp_template_nome?: string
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
          updated_at: string
          updated_by: string | null
        }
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
            foreignKeyName: "lotes_updated_by_fkey"
            columns: ["updated_by"]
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
          demo: boolean
          ean: string
          id: string
          marca: string
          nome: string
          observacoes: string | null
          setor_id: string
          unidade_medida: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          categoria: string
          created_at?: string
          created_by?: string | null
          demo?: boolean
          ean: string
          id?: string
          marca: string
          nome: string
          observacoes?: string | null
          setor_id: string
          unidade_medida?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          categoria?: string
          created_at?: string
          created_by?: string | null
          demo?: boolean
          ean?: string
          id?: string
          marca?: string
          nome?: string
          observacoes?: string | null
          setor_id?: string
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
          nome_completo: string
          setor_id: string | null
          updated_at: string
          usuario: string
        }
        Insert: {
          ativo?: boolean
          cargo?: string | null
          created_at?: string
          email?: string | null
          id: string
          nome_completo: string
          setor_id?: string | null
          updated_at?: string
          usuario: string
        }
        Update: {
          ativo?: boolean
          cargo?: string | null
          created_at?: string
          email?: string | null
          id?: string
          nome_completo?: string
          setor_id?: string | null
          updated_at?: string
          usuario?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      providencias: {
        Row: {
          created_at: string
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
          user_id: string | null
          user_nome: string
        }
        Insert: {
          created_at?: string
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
          user_id?: string | null
          user_nome?: string
        }
        Update: {
          created_at?: string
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
          user_id?: string | null
          user_nome?: string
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
          telefone: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          lote_id?: string | null
          mensagem: string
          produto_nome: string
          responsavel_id?: string | null
          responsavel_nome: string
          status?: string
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
          created_at: string
          delivered_at: string | null
          enviado_em: string | null
          erro: string | null
          etapa: number | null
          failed_at: string | null
          id: string
          lote_id: string | null
          mensagem: string | null
          modo: string
          parametros: Json
          produto_nome: string | null
          proximo_envio_em: string
          read_at: string | null
          responsavel_id: string | null
          responsavel_nome: string | null
          sent_at: string | null
          status: string
          telefone: string
          tentativas: number
          tipo: string
          updated_at: string
          wa_message_id: string | null
        }
        Insert: {
          alerta_id?: string | null
          created_at?: string
          delivered_at?: string | null
          enviado_em?: string | null
          erro?: string | null
          etapa?: number | null
          failed_at?: string | null
          id?: string
          lote_id?: string | null
          mensagem?: string | null
          modo?: string
          parametros?: Json
          produto_nome?: string | null
          proximo_envio_em?: string
          read_at?: string | null
          responsavel_id?: string | null
          responsavel_nome?: string | null
          sent_at?: string | null
          status?: string
          telefone: string
          tentativas?: number
          tipo?: string
          updated_at?: string
          wa_message_id?: string | null
        }
        Update: {
          alerta_id?: string | null
          created_at?: string
          delivered_at?: string | null
          enviado_em?: string | null
          erro?: string | null
          etapa?: number | null
          failed_at?: string | null
          id?: string
          lote_id?: string | null
          mensagem?: string | null
          modo?: string
          parametros?: Json
          produto_nome?: string | null
          proximo_envio_em?: string
          read_at?: string | null
          responsavel_id?: string | null
          responsavel_nome?: string | null
          sent_at?: string | null
          status?: string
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
            foreignKeyName: "whatsapp_envios_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_responsaveis"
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
          telefone: string
          updated_at: string
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          etapas?: number[]
          id?: string
          nome: string
          setor_id?: string | null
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
        ]
      }
      whatsapp_webhook_events: {
        Row: {
          attempts: number
          delivery_id: string
          event: string
          id: string
          next_attempt_at: string
          payload: Json
          processed_at: string | null
          processing_error: string | null
          received_at: string
        }
        Insert: {
          attempts?: number
          delivery_id: string
          event: string
          id?: string
          next_attempt_at?: string
          payload: Json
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
          payload?: Json
          processed_at?: string | null
          processing_error?: string | null
          received_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      v_lotes: {
        Row: {
          categoria: string | null
          codigo_lote: string | null
          created_at: string | null
          created_by: string | null
          criado_por_nome: string | null
          data_fabricacao: string | null
          data_validade: string | null
          demo: boolean | null
          dias_restantes: number | null
          ean: string | null
          id: string | null
          marca: string | null
          observacoes: string | null
          produto_id: string | null
          produto_nome: string | null
          quantidade: number | null
          quantidade_inicial: number | null
          setor_id: string | null
          setor_nome: string | null
          total_providencias: number | null
          ultima_providencia: string | null
          unidade_medida: string | null
          updated_at: string | null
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
          lotes_ativos: number | null
          marca: string | null
          nome: string | null
          observacoes: string | null
          proxima_validade: string | null
          quantidade_total: number | null
          setor_id: string | null
          setor_nome: string | null
          unidade_medida: string | null
          updated_at: string | null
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
        ]
      }
    }
    Functions: {
      _ator_nome: { Args: never; Returns: string }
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
      dashboard_resumo: { Args: { p_setor?: string }; Returns: Json }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      hoje_sp: { Args: never; Returns: string }
      is_active_staff: { Args: never; Returns: boolean }
      is_gestor: { Args: { _user_id: string }; Returns: boolean }
      pode_editar_lote: { Args: { _created_by: string }; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "gerencia" | "funcionario"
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
      app_role: ["admin", "gerencia", "funcionario"],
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
