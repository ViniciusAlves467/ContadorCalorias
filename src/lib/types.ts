export type Sex = "male" | "female";
export type ActivityLevel =
  | "sedentary"
  | "light"
  | "moderate"
  | "active"
  | "very_active";
export type Goal = "lose" | "maintain" | "gain";
export type MealType = "breakfast" | "lunch" | "snack" | "dinner";

export interface Profile {
  id: string;
  name: string;
  sex: Sex;
  birth_date: string;
  height_cm: number;
  weight_kg: number;
  activity_level: ActivityLevel;
  goal: Goal;
}

export interface MealItem {
  name: string;
  portion: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export interface Meal {
  id: string;
  user_id: string;
  eaten_at: string;
  meal_type: MealType;
  name: string;
  note: string | null;
  items: MealItem[];
  calories: number;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  confidence: string | null;
  ai_notes: string | null;
  photo_path: string | null;
  created_at: string;
}

export interface MealAnalysis {
  is_food: boolean;
  meal_name: string;
  items: MealItem[];
  total_calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  confidence: "alta" | "média" | "baixa" | "manual" | "aprendido" | "rotulo";
  notes: string;
}

export const MEAL_TYPE_LABEL: Record<MealType, string> = {
  breakfast: "Café da manhã",
  lunch: "Almoço",
  snack: "Lanche",
  dinner: "Jantar",
};

export function guessMealType(date = new Date()): MealType {
  const h = date.getHours();
  if (h >= 4 && h < 11) return "breakfast";
  if (h >= 11 && h < 15) return "lunch";
  if (h >= 18 && h < 23) return "dinner";
  return "snack";
}

export interface Exercise {
  id: string;
  user_id: string;
  done_at: string;
  activity: string;
  name: string;
  intensity: "light" | "moderate" | "vigorous";
  duration_min: number;
  met: number;
  weight_kg: number;
  calories: number;
  created_at: string;
}
