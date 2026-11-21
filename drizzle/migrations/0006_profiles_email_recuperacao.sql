ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email text;
CREATE UNIQUE INDEX IF NOT EXISTS profiles_email_unico ON public.profiles (lower(email)) WHERE email IS NOT NULL;