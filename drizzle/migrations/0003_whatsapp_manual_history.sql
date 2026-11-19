CREATE TABLE public.whatsapp_aberturas (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 created_at timestamptz NOT NULL DEFAULT now(),
 user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id),
 lote_id uuid REFERENCES public.lotes(id) ON DELETE SET NULL,
 responsavel_id uuid REFERENCES public.whatsapp_responsaveis(id) ON DELETE SET NULL,
 responsavel_nome text NOT NULL CHECK (char_length(responsavel_nome) BETWEEN 1 AND 120),
 telefone text NOT NULL CHECK (telefone ~ '^55[0-9]{10,11}$'),
 produto_nome text NOT NULL,
 mensagem text NOT NULL CHECK (char_length(mensagem) BETWEEN 1 AND 8000),
 status text NOT NULL DEFAULT 'abertura_solicitada' CHECK (status = 'abertura_solicitada')
);
GRANT SELECT, INSERT ON public.whatsapp_aberturas TO authenticated;
GRANT ALL ON public.whatsapp_aberturas TO service_role;
ALTER TABLE public.whatsapp_aberturas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Equipe consulta aberturas" ON public.whatsapp_aberturas FOR SELECT TO authenticated USING ((SELECT public.is_active_staff()));
CREATE POLICY "Equipe registra propria abertura" ON public.whatsapp_aberturas FOR INSERT TO authenticated WITH CHECK ((SELECT public.is_active_staff()) AND user_id = (SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.whatsapp_responsaveis r WHERE r.id = responsavel_id AND r.ativo AND r.telefone = whatsapp_aberturas.telefone AND r.nome = whatsapp_aberturas.responsavel_nome));
CREATE POLICY "Equipe seleciona responsaveis ativos" ON public.whatsapp_responsaveis FOR SELECT TO authenticated USING (ativo AND (SELECT public.is_active_staff()));
CREATE INDEX whatsapp_aberturas_created_at_idx ON public.whatsapp_aberturas(created_at DESC);
COMMENT ON TABLE public.whatsapp_aberturas IS 'Manual wa.me opening requests only; no API send or delivery confirmation is implied.';