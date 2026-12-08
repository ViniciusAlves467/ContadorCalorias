import { supabase } from "./supabase";
import { toPgVector } from "./embedder";
import { normalize } from "./foods";
import type { MealAnalysis, MealItem } from "./types";

/**
 * Abaixo disso a foto não é considerada parecida com nenhum prato ensinado.
 * Calibrado com 130 fotos de teste (Food-101) contra 50 exemplos de 15 pratos:
 * ≥ 0,55 o 1º palpite acertou 19/19; 0,45–0,55 acertou 23/29; 0,30–0,45 ~50%.
 */
export const MIN_SIMILARITY = 0.3;
/** Acima disso um exemplo novo quase igual ao que já existe não é salvo de novo */
export const DUPLICATE_SIMILARITY = 0.97;

export interface Suggestion {
  label: string;
  items: MealItem[];
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  /** semelhança da foto com o exemplo mais parecido deste prato (0–1) */
  similarity: number;
  /** quantos exemplos deste prato apareceram entre os mais parecidos */
  examples: number;
}

interface MatchRow {
  id: string;
  label: string;
  items: MealItem[] | null;
  calories: number;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  similarity: number;
  is_mine: boolean;
}

export function similarityLevel(sim: number) {
  if (sim >= 0.55) return { label: "Muito parecido", tone: "bg-emerald-50 text-emerald-700 ring-emerald-200" };
  if (sim >= 0.45) return { label: "Parecido", tone: "bg-sky-50 text-sky-700 ring-sky-200" };
  return { label: "Pode ser", tone: "bg-stone-100 text-stone-600 ring-stone-200" };
}

/** Pratos ensinados pela família mais parecidos com a foto (até 3, sem repetir nome). */
export async function matchFood(embedding: number[], max = 3): Promise<Suggestion[]> {
  const { data, error } = await supabase.rpc("cc_match_food", {
    p_embedding: toPgVector(embedding),
    p_limit: 15,
  });
  if (error) throw error;
  const rows = (data ?? []) as MatchRow[];
  const byLabel = new Map<string, Suggestion>();
  for (const r of rows) {
    const sim = Number(r.similarity);
    if (sim < MIN_SIMILARITY) continue;
    const key = normalize(r.label.trim());
    const cur = byLabel.get(key);
    if (cur) {
      cur.examples += 1;
      continue;
    }
    // as linhas vêm da mais parecida para a menos: a primeira de cada prato é a melhor
    byLabel.set(key, {
      label: r.label,
      items: Array.isArray(r.items) ? r.items : [],
      calories: r.calories,
      protein_g: Number(r.protein_g ?? 0),
      carbs_g: Number(r.carbs_g ?? 0),
      fat_g: Number(r.fat_g ?? 0),
      similarity: sim,
      examples: 1,
    });
  }
  return [...byLabel.values()].slice(0, max);
}

export async function saveSample(input: {
  label: string;
  items: MealItem[];
  calories: number;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  embedding: number[];
  source: "meal" | "train";
}) {
  const { error } = await supabase.from("cc_food_samples").insert({
    label: input.label.trim().slice(0, 120),
    items: input.items,
    calories: Math.round(input.calories),
    protein_g: input.protein_g,
    carbs_g: input.carbs_g,
    fat_g: input.fat_g,
    embedding: toPgVector(input.embedding),
    source: input.source,
  });
  if (error) throw error;
}

/** Totais e um nome automático a partir dos alimentos escolhidos */
export function summarizeItems(items: MealItem[]) {
  const sum = (k: "calories" | "protein_g" | "carbs_g" | "fat_g") =>
    Math.round(items.reduce((acc, it) => acc + (Number(it[k]) || 0), 0) * 10) / 10;
  const names = items.map((it, i) => (i === 0 ? it.name : it.name.charAt(0).toLowerCase() + it.name.slice(1)));
  const name =
    names.length > 3 ? `${names.slice(0, 3).join(", ")} e mais` : names.join(", ").replace(/, ([^,]*)$/, " e $1");
  return {
    name,
    calories: Math.round(sum("calories")),
    protein_g: sum("protein_g"),
    carbs_g: sum("carbs_g"),
    fat_g: sum("fat_g"),
  };
}

export function analysisFromItems(
  items: MealItem[],
  confidence: MealAnalysis["confidence"],
  name?: string,
): MealAnalysis {
  const t = summarizeItems(items);
  return {
    is_food: true,
    meal_name: name || t.name,
    items,
    total_calories: t.calories,
    protein_g: t.protein_g,
    carbs_g: t.carbs_g,
    fat_g: t.fat_g,
    confidence,
    notes: "",
  };
}

/** Multiplica todas as porções (ex.: comeu o dobro do exemplo) */
export function scaleItems(items: MealItem[], factor: number): MealItem[] {
  if (factor === 1) return items;
  const r1 = (n: number) => Math.round(n * 10) / 10;
  const label = factor.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  return items.map((it) => ({
    ...it,
    portion: `${label}× ${it.portion}`,
    calories: Math.round((Number(it.calories) || 0) * factor),
    protein_g: r1((Number(it.protein_g) || 0) * factor),
    carbs_g: r1((Number(it.carbs_g) || 0) * factor),
    fat_g: r1((Number(it.fat_g) || 0) * factor),
  }));
}

export interface LibraryDish {
  key: string;
  label: string;
  /** exemplo mais recente (usado como referência de alimentos/porção) */
  latest: { items: MealItem[]; calories: number; protein_g: number; carbs_g: number; fat_g: number };
  total: number;
  mine: number;
  myIds: string[];
}

/** Todos os pratos que a família já ensinou (sem os vetores). */
export async function listLibrary(myId: string): Promise<LibraryDish[]> {
  const rows: {
    id: string;
    user_id: string;
    label: string;
    items: MealItem[] | null;
    calories: number;
    protein_g: number | null;
    carbs_g: number | null;
    fat_g: number | null;
    created_at: string;
  }[] = [];
  for (let offset = 0; offset < 20000; offset += 1000) {
    const { data, error } = await supabase
      .from("cc_food_samples")
      .select("id,user_id,label,items,calories,protein_g,carbs_g,fat_g,created_at")
      .order("created_at", { ascending: false })
      .range(offset, offset + 999);
    if (error) throw error;
    rows.push(...((data ?? []) as typeof rows));
    if (!data || data.length < 1000) break;
  }
  const map = new Map<string, LibraryDish>();
  for (const r of rows) {
    const key = normalize(r.label.trim());
    let d = map.get(key);
    if (!d) {
      d = {
        key,
        label: r.label,
        latest: {
          items: Array.isArray(r.items) ? r.items : [],
          calories: r.calories,
          protein_g: Number(r.protein_g ?? 0),
          carbs_g: Number(r.carbs_g ?? 0),
          fat_g: Number(r.fat_g ?? 0),
        },
        total: 0,
        mine: 0,
        myIds: [],
      };
      map.set(key, d);
    }
    d.total += 1;
    if (r.user_id === myId) {
      d.mine += 1;
      d.myIds.push(r.id);
    }
  }
  return [...map.values()].sort((a, b) => b.total - a.total || a.label.localeCompare(b.label));
}

export async function deleteSamples(ids: string[]) {
  if (!ids.length) return;
  const { error } = await supabase.from("cc_food_samples").delete().in("id", ids);
  if (error) throw error;
}
