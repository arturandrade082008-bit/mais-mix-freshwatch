ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'owner';

CREATE TABLE public.lojas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL UNIQUE,
  codigo text NOT NULL UNIQUE,
  ordem integer NOT NULL DEFAULT 0,
  ativa boolean NOT NULL DEFAULT true,
  prev_exp_perdas integer NOT NULL DEFAULT 3,
  prev_exp_meses integer NOT NULL DEFAULT 1,
  prev_conf_perdas integer NOT NULL DEFAULT 5,
  prev_conf_meses integer NOT NULL DEFAULT 2,
  prev_conf_lotes_vencidos integer NOT NULL DEFAULT 3,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.lojas TO authenticated;
GRANT ALL ON public.lojas TO service_role;
ALTER TABLE public.lojas ENABLE ROW LEVEL SECURITY;

INSERT INTO public.lojas (nome, codigo, ordem) VALUES
  ('Mais Mix Bosque dos Eucaliptos', 'bosque', 1),
  ('Mais Mix União', 'uniao', 2),
  ('Nova Mania Centro', 'nm-centro', 3),
  ('Nova Mania Jacareí', 'nm-jacarei', 4);