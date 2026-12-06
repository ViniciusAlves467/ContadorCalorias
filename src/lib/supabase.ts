import { createClient } from "@supabase/supabase-js";

// Estes valores são públicos (URL do projeto e chave "anon/publishable").
// A segurança dos dados vem das regras de RLS no banco.
export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://suwywnxpxniuhakxvcib.supabase.co";
export const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "sb_publishable_Es6KqOwfDRA-jKXjK8LBPw_c6YOA4gx";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true },
});

export const PHOTO_BUCKET = "cc-meal-photos";
