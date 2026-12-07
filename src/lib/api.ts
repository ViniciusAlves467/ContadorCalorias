import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import type { MealAnalysis } from "./types";

/** A análise por IA não está configurada (sem chave da Anthropic) */
export class AiUnavailableError extends Error {}

async function readErrorBody(error: unknown): Promise<{ error?: string; code?: string }> {
  if (error instanceof FunctionsHttpError) {
    try {
      return await error.context.json();
    } catch {
      /* ignora */
    }
  }
  return {};
}

export async function analyzeMeal(input: {
  image?: string;
  mediaType?: string;
  note?: string;
}): Promise<MealAnalysis> {
  const { data, error } = await supabase.functions.invoke("cc-analyze-meal", { body: input });
  if (error) {
    const body = await readErrorBody(error);
    if (body.code === "ai_unavailable") throw new AiUnavailableError(body.error);
    throw new Error(body.error ?? "Não foi possível analisar a refeição.");
  }
  return data.result as MealAnalysis;
}

export async function familySignup(input: {
  email: string;
  password: string;
  name: string;
  code: string;
}) {
  const { error } = await supabase.functions.invoke("cc-family-signup", { body: input });
  if (error) {
    const body = await readErrorBody(error);
    throw new Error(body.error ?? "Não foi possível criar a conta.");
  }
}
