// Passos do dia → gasto extra estimado.
// Os primeiros 3.000 passos já estão no gasto diário do perfil (atividades do
// dia a dia). Acima disso: distância = passos × comprimento do passo
// (≈ 41,5% da altura em homens, 41,3% em mulheres) e gasto ≈ 0,5 kcal por kg
// por km — o custo LÍQUIDO da caminhada (o repouso já está no gasto diário).

import type { Profile } from "./types";
import { supabase } from "./supabase";
import { toISODate } from "./dates";

export const STEPS_BASELINE = 3000;
export const STEPS_GOAL = 10000;
const KCAL_PER_KG_KM = 0.5;

type Body = Pick<Profile, "sex" | "height_cm" | "weight_kg">;

export function stepLengthCm(p: Body) {
  return Number(p.height_cm) * (p.sex === "male" ? 0.415 : 0.413);
}

export function stepsDistanceKm(steps: number, p: Body) {
  return (steps * stepLengthCm(p)) / 100000;
}

export function stepsCalories(steps: number, p: Body) {
  const extra = Math.max(0, steps - STEPS_BASELINE);
  return Math.round(KCAL_PER_KG_KM * Number(p.weight_kg) * stepsDistanceKm(extra, p));
}

export interface StepsDay {
  day: string; // AAAA-MM-DD (data local)
  steps: number;
  calories: number;
}

export async function fetchSteps(start: Date, end: Date): Promise<StepsDay[]> {
  const { data, error } = await supabase
    .from("cc_steps")
    .select("day,steps,calories")
    .gte("day", toISODate(start))
    .lte("day", toISODate(end))
    .order("day");
  if (error) throw error;
  return (data ?? []) as StepsDay[];
}

export async function saveSteps(userId: string, day: Date, steps: number, p: Body) {
  if (steps <= 0) {
    const { error } = await supabase.from("cc_steps").delete().eq("user_id", userId).eq("day", toISODate(day));
    if (error) throw error;
    return;
  }
  const { error } = await supabase.from("cc_steps").upsert(
    {
      user_id: userId,
      day: toISODate(day),
      steps: Math.round(steps),
      calories: stepsCalories(steps, p),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,day" },
  );
  if (error) throw error;
}
