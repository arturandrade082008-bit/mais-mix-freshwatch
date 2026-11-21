CREATE TABLE public.senha_redefinicoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  token_hash text NOT NULL UNIQUE,
  expira_em timestamptz NOT NULL,
  usado_em timestamptz,
  criado_por uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.senha_redefinicoes TO service_role;
ALTER TABLE public.senha_redefinicoes ENABLE ROW LEVEL SECURITY;