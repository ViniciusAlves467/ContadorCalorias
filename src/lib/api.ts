import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import type { MealAnalysis } from "./types";

async function readError(error: unknown, fallback: string): Promise<string> {
  if (error instanceof FunctionsHttpError) {
    try {
      const body = await error.context.json();
      if (body?.error) return body.error;
    } catch {
      /* ignora */
    }
  }
  return fallback;
}

export async function analyzeMeal(input: {
  image?: string;
  mediaType?: string;
  note?: string;
}): Promise<MealAnalysis> {
  const { data, error } = await supabase.functions.invoke("cc-analyze-meal", { body: input });
  if (error) throw new Error(await readError(error, "Não foi possível analisar a refeição."));
  return data.result as MealAnalysis;
}

export async function familySignup(input: {
  email: string;
  password: string;
  name: string;
  code: string;
}) {
  const { error } = await supabase.functions.invoke("cc-family-signup", { body: input });
  if (error) throw new Error(await readError(error, "Não foi possível criar a conta."));
}
