import type { ActivityLevel, Goal, Profile, Sex } from "./types";

export const ACTIVITY_OPTIONS: {
  value: ActivityLevel;
  label: string;
  description: string;
  factor: number;
}[] = [
  { value: "sedentary", label: "Sedentário", description: "Pouco ou nenhum exercício, trabalho sentado", factor: 1.2 },
  { value: "light", label: "Levemente ativo", description: "Exercício leve 1–3 dias por semana", factor: 1.375 },
  { value: "moderate", label: "Moderadamente ativo", description: "Exercício moderado 3–5 dias por semana", factor: 1.55 },
  { value: "active", label: "Muito ativo", description: "Exercício intenso 6–7 dias por semana", factor: 1.725 },
  { value: "very_active", label: "Extremamente ativo", description: "Treino pesado diário ou trabalho físico", factor: 1.9 },
];

export const GOAL_OPTIONS: { value: Goal; label: string; description: string; delta: number }[] = [
  { value: "lose", label: "Perder peso", description: "Déficit de ~500 kcal/dia (≈0,5 kg por semana)", delta: -500 },
  { value: "maintain", label: "Manter o peso", description: "Comer o mesmo que você gasta", delta: 0 },
  { value: "gain", label: "Ganhar massa", description: "Superávit de ~300 kcal/dia", delta: 300 },
];

export function ageFromBirthDate(birthDate: string, today = new Date()): number {
  const b = new Date(birthDate + "T12:00:00");
  let age = today.getFullYear() - b.getFullYear();
  const m = today.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < b.getDate())) age--;
  return age;
}

/** Taxa metabólica basal — fórmula de Mifflin-St Jeor */
export function bmr(sex: Sex, weightKg: number, heightCm: number, age: number): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return sex === "male" ? base + 5 : base - 161;
}

export interface EnergyNumbers {
  age: number;
  bmr: number;
  tdee: number;
  target: number;
}

export function computeEnergy(p: Pick<Profile, "sex" | "birth_date" | "height_cm" | "weight_kg" | "activity_level" | "goal">): EnergyNumbers {
  const age = ageFromBirthDate(p.birth_date);
  const b = bmr(p.sex, Number(p.weight_kg), Number(p.height_cm), age);
  const factor = ACTIVITY_OPTIONS.find((a) => a.value === p.activity_level)?.factor ?? 1.2;
  const tdee = b * factor;
  const delta = GOAL_OPTIONS.find((g) => g.value === p.goal)?.delta ?? 0;
  const floor = p.sex === "male" ? 1500 : 1200;
  const target = Math.max(tdee + delta, Math.min(floor, tdee));
  return {
    age,
    bmr: Math.round(b),
    tdee: Math.round(tdee),
    target: Math.round(target),
  };
}

/** Macros sugeridos: proteína 1,8 g/kg, gordura 27% das kcal, resto carboidrato */
export function macroTargets(targetKcal: number, weightKg: number) {
  const protein = Math.round(weightKg * 1.8);
  const fat = Math.round((targetKcal * 0.27) / 9);
  const carbs = Math.max(0, Math.round((targetKcal - protein * 4 - fat * 9) / 4));
  return { protein, fat, carbs };
}
