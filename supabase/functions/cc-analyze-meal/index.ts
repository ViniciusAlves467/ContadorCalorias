// Edge Function: recebe a foto (base64) de uma refeição e devolve a estimativa
// de calorias e macronutrientes feita pelo Claude.
//
// Secret opcional (Supabase > Edge Functions > Secrets):
//   ANTHROPIC_API_KEY  — sem ele a função responde 503 { code: "ai_unavailable" }
//   e o app usa o modo manual (escolher os alimentos de uma lista).
// SUPABASE_URL e SUPABASE_ANON_KEY já são injetados automaticamente.

import Anthropic from "npm:@anthropic-ai/sdk";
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

const SYSTEM_PROMPT = `Você é um nutricionista brasileiro especialista em estimar calorias a partir de fotos de refeições.

Sua tarefa: identificar cada alimento visível na foto, estimar a porção (em gramas, ml ou unidades caseiras) e calcular calorias, proteínas, carboidratos e gorduras.

Como estimar:
- Use referências visuais (tamanho do prato ~25 cm, talheres, copos, mãos) para estimar porções.
- Considere preparos típicos brasileiros (arroz e feijão, óleo usado no refogado, frituras, molhos) e inclua calorias "escondidas" como óleo, manteiga, açúcar e molhos quando forem prováveis.
- Baseie-se em tabelas nutricionais conhecidas (TACO/IBGE, USDA).
- Se a pessoa enviar uma observação (ex.: "comi metade", "200 g de arroz", "sem açúcar"), ela tem prioridade sobre o que você vê.
- Se não houver foto, estime apenas pela descrição.
- Quando houver dúvida, escolha o valor mais provável (não o mínimo) e explique a incerteza em "notes".
- Se a imagem não mostrar comida nem bebida, retorne is_food = false, total_calories = 0 e items vazio.

Responda em português do Brasil. "meal_name" deve ser um nome curto e amigável (ex.: "Arroz, feijão e frango grelhado"). "notes" deve ter no máximo duas frases.`;

const OUTPUT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "is_food",
    "meal_name",
    "items",
    "total_calories",
    "protein_g",
    "carbs_g",
    "fat_g",
    "confidence",
    "notes",
  ],
  properties: {
    is_food: { type: "boolean" },
    meal_name: { type: "string" },
    items: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "portion", "calories", "protein_g", "carbs_g", "fat_g"],
        properties: {
          name: { type: "string" },
          portion: { type: "string" },
          calories: { type: "integer" },
          protein_g: { type: "number" },
          carbs_g: { type: "number" },
          fat_g: { type: "number" },
        },
      },
    },
    total_calories: { type: "integer" },
    protein_g: { type: "number" },
    carbs_g: { type: "number" },
    fat_g: { type: "number" },
    confidence: { type: "string", enum: ["alta", "média", "baixa"] },
    notes: { type: "string" },
  },
} as const;

const ALLOWED_MEDIA = ["image/jpeg", "image/png", "image/webp", "image/gif"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método não permitido" }, 405);

  // Confirma que quem chama é um usuário logado
  const authHeader = req.headers.get("Authorization") ?? "";
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } },
  );
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) return json({ error: "Não autenticado" }, 401);

  if (!Deno.env.get("ANTHROPIC_API_KEY")) {
    return json(
      { error: "Análise automática por IA desativada.", code: "ai_unavailable" },
      503,
    );
  }

  let body: { image?: string; mediaType?: string; note?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Corpo da requisição inválido" }, 400);
  }

  const note = (body.note ?? "").toString().slice(0, 500).trim();
  const image = body.image?.replace(/^data:[^;]+;base64,/, "");
  const mediaType = body.mediaType ?? "image/jpeg";

  if (!image && !note) {
    return json({ error: "Envie uma foto ou uma descrição da refeição." }, 400);
  }
  if (image && !ALLOWED_MEDIA.includes(mediaType)) {
    return json({ error: "Formato de imagem não suportado." }, 400);
  }
  if (image && image.length > 7_000_000) {
    return json({ error: "Imagem muito grande." }, 413);
  }

  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  if (image) {
    content.push({
      type: "image",
      source: {
        type: "base64",
        media_type: mediaType as "image/jpeg" | "image/png" | "image/webp" | "image/gif",
        data: image,
      },
    });
  }
  content.push({
    type: "text",
    text: image
      ? `Estime as calorias desta refeição.${note ? `\nObservação da pessoa: ${note}` : ""}`
      : `Não há foto. Estime as calorias a partir desta descrição: ${note}`,
  });

  const client = new Anthropic();

  try {
    // deno-lint-ignore no-explicit-any
    const params: any = {
      model: "claude-opus-5-5",
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM_PROMPT,
      output_config: {
        effort: "medium",
        format: { type: "json_schema", schema: OUTPUT_SCHEMA },
      },
      messages: [{ role: "user", content }],
    };
    const response = await client.beta.messages.create(params);

    if (response.stop_reason === "refusal") {
      return json({ error: "Não foi possível analisar esta imagem." }, 422);
    }
    if (response.stop_reason === "max_tokens") {
      return json({ error: "A análise ficou longa demais. Tente novamente." }, 502);
    }

    const textBlock = response.content.find(
      (b: { type: string }) => b.type === "text",
    ) as { type: "text"; text: string } | undefined;
    if (!textBlock) return json({ error: "Resposta vazia da IA." }, 502);

    const result = JSON.parse(textBlock.text);
    return json({ result });
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) {
      return json({ error: "Chave da Anthropic inválida.", code: "ai_unavailable" }, 503);
    }
    if (err instanceof Anthropic.RateLimitError) {
      return json({ error: "Muitas análises seguidas. Aguarde um pouco." }, 429);
    }
    if (err instanceof Anthropic.APIError) {
      console.error("Anthropic API error", err.status, err.message);
      return json({ error: "Erro ao falar com a IA. Tente novamente." }, 502);
    }
    console.error(err);
    return json({ error: "Erro inesperado ao analisar a refeição." }, 500);
  }
});
