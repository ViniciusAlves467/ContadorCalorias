// Edge Function: cria a conta de um membro da família.
// Só cria se o "código da família" enviado for igual ao secret FAMILY_CODE.
// A conta já nasce confirmada (sem e-mail de confirmação).
//
// Secrets necessários (Supabase > Edge Functions > Secrets):
//   FAMILY_CODE
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já são injetados automaticamente.

import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método não permitido" }, 405);

  const familyCode = Deno.env.get("FAMILY_CODE");
  if (!familyCode) {
    return json({ error: "O código da família ainda não foi configurado." }, 500);
  }

  let body: { email?: string; password?: string; name?: string; code?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Corpo da requisição inválido" }, 400);
  }

  const email = (body.email ?? "").trim().toLowerCase();
  const password = body.password ?? "";
  const name = (body.name ?? "").trim().slice(0, 60);
  const code = (body.code ?? "").trim();

  if (!safeEqual(code.toUpperCase(), familyCode.trim().toUpperCase())) {
    // pequeno atraso para dificultar tentativas em sequência
    await new Promise((r) => setTimeout(r, 800));
    return json({ error: "Código da família incorreto." }, 403);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: "E-mail inválido." }, 400);
  }
  if (password.length < 6) {
    return json({ error: "A senha precisa ter pelo menos 6 caracteres." }, 400);
  }

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  const { error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { name },
  });

  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.includes("already") || msg.includes("registered") || msg.includes("exists")) {
      return json({ error: "Este e-mail já tem conta. Faça login." }, 409);
    }
    console.error(error);
    return json({ error: "Não foi possível criar a conta." }, 500);
  }

  return json({ ok: true });
});
