import { createClient } from "@supabase/supabase-js";

// Estes valores são públicos (URL do projeto e chave "anon/publishable").
// A segurança dos dados vem das regras de RLS no banco.
export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? "__SUPABASE_URL__";
export const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "__SUPABASE_ANON_KEY__";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true },
});

export const PHOTO_BUCKET = "meal-photos";
