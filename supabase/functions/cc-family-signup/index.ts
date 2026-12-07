// Edge Function: cria a conta de um membro da família.
// Só cria se o "código da família" enviado for igual ao código salvo na tabela
// public.cc_config (key = 'family_code'). Opcionalmente, o secret FAMILY_CODE tem prioridade.
// A conta já nasce confirmada (sem e-mail de confirmação) e é registrada em cc_members.
// Se o e-mail já existir no projeto, confere a senha e só adiciona à família.
//
// Para trocar o código: update public.cc_config set value = 'NOVO-CODIGO' where key = 'family_code';
// SUPABASE_URL, SUPABASE_ANON_KEY e SUPABASE_SERVICE_ROLE_KEY já são injetados automaticamente.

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

  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let familyCode = Deno.env.get("FAMILY_CODE") ?? "";
  if (!familyCode) {
    const { data } = await admin
      .from("cc_config")
      .select("value")
      .eq("key", "family_code")
      .maybeSingle();
    familyCode = data?.value ?? "";
  }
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

  let userId: string | null = null;
  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { name },
  });

  if (created?.user) {
    userId = created.user.id;
  } else if (error && /already|registered|exists/i.test(error.message)) {
    // O e-mail já tem conta neste projeto (ex.: usado em outro app).
    // Só adiciona à família se a senha estiver correta.
    const anon = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: signIn, error: signInError } = await anon.auth.signInWithPassword({
      email,
      password,
    });
    if (signInError || !signIn.user) {
      return json(
        { error: "Este e-mail já tem conta. Use a senha que você já cadastrou." },
        409,
      );
    }
    userId = signIn.user.id;
  } else if (error && (error as { code?: string }).code === "weak_password") {
    // O projeto exige senha com letra minúscula, letra maiúscula e número.
    return json(
      { error: "Senha fraca: use pelo menos uma letra minúscula, uma MAIÚSCULA e um número (ex.: Familia2025)." },
      400,
    );
  } else {
    console.error(error);
    return json({ error: "Não foi possível criar a conta." }, 500);
  }

  const { error: memberError } = await admin
    .from("cc_members")
    .upsert({ user_id: userId }, { onConflict: "user_id", ignoreDuplicates: true });
  if (memberError) {
    console.error(memberError);
    return json({ error: "Não foi possível adicionar você à família." }, 500);
  }

  return json({ ok: true });
});
