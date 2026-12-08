import { supabase } from "./supabase";
import { addDays, diffDays, startOfDay, toISODate } from "./dates";
import { computeEnergy, macroTargets } from "./tdee";
import { dayScore, dayStatus, type DayStatus } from "./score";
import { findActivity } from "./exercises";
import { STEPS_GOAL, fetchSteps, stepsDistanceKm, type StepsDay } from "./steps";
import { normalize } from "./foods";
import type { Exercise, Meal, MealType, Profile } from "./types";

export interface WeightLog {
  weight_kg: number;
  logged_at: string;
}

export interface DashboardData {
  meals: Meal[];
  exercises: Exercise[];
  steps: StepsDay[];
  weights: WeightLog[];
}

/** Busca tudo do período (paginando de 1000 em 1000, limite do Supabase). */
async function fetchAll<T>(
  table: string,
  columns: string,
  dateCol: string,
  from: Date,
  to: Date,
): Promise<T[]> {
  const out: T[] = [];
  const page = 1000;
  for (let offset = 0; offset < 20000; offset += page) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .gte(dateCol, from.toISOString())
      .lt(dateCol, to.toISOString())
      .order(dateCol, { ascending: true })
      .range(offset, offset + page - 1);
    if (error) throw error;
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < page) break;
  }
  return out;
}

export async function fetchDashboard(start: Date, end: Date): Promise<DashboardData> {
  const endExclusive = addDays(end, 1);
  const [meals, exercises, steps, weights, before] = await Promise.all([
    fetchAll<Meal>("cc_meals", "id,eaten_at,meal_type,name,items,calories,protein_g,carbs_g,fat_g", "eaten_at", start, endExclusive),
    fetchAll<Exercise>("cc_exercises", "id,done_at,activity,name,intensity,duration_min,calories", "done_at", start, endExclusive),
    fetchSteps(start, end),
    fetchAll<WeightLog>("cc_weight_logs", "weight_kg,logged_at", "logged_at", start, endExclusive),
    // último peso antes do período, para servir de ponto de partida
    supabase
      .from("cc_weight_logs")
      .select("weight_kg,logged_at")
      .lt("logged_at", start.toISOString())
      .order("logged_at", { ascending: false })
      .limit(1),
  ]);
  const prev = (before.data ?? []) as WeightLog[];
  return { meals, exercises, steps, weights: [...prev, ...weights] };
}

export interface DayRow {
  date: Date;
  eaten: number | null;
  /** kcal de exercícios + passos acima do dia a dia */
  exercise: number;
  steps: number;
  target: number;
  burned: number;
  score: number;
  status: DayStatus;
}

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const WEEKDAYS_LONG = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

export function analyze(data: DashboardData, profile: Profile, start: Date, end: Date) {
  const energy = computeEnergy(profile);
  const macroT = macroTargets(energy.target, Number(profile.weight_kg));
  const nDays = diffDays(end, start) + 1;

  const eatenBy = new Map<string, number>();
  const exBy = new Map<string, number>();
  for (const m of data.meals) {
    const k = toISODate(new Date(m.eaten_at));
    eatenBy.set(k, (eatenBy.get(k) ?? 0) + m.calories);
  }
  const workoutDays = new Set<string>();
  for (const e of data.exercises) {
    const k = toISODate(new Date(e.done_at));
    exBy.set(k, (exBy.get(k) ?? 0) + e.calories);
    workoutDays.add(k);
  }
  const stepsBy = new Map<string, number>();
  for (const st of data.steps) {
    exBy.set(st.day, (exBy.get(st.day) ?? 0) + st.calories);
    stepsBy.set(st.day, st.steps);
  }

  const days: DayRow[] = Array.from({ length: nDays }, (_, i) => {
    const date = addDays(start, i);
    const k = toISODate(date);
    const eaten = eatenBy.has(k) ? eatenBy.get(k)! : null;
    const exercise = exBy.get(k) ?? 0;
    const target = energy.target + exercise;
    return {
      date,
      eaten,
      exercise,
      steps: stepsBy.get(k) ?? 0,
      target,
      burned: energy.tdee + exercise,
      score: eaten == null ? 0 : dayScore(eaten, target),
      status: dayStatus(eaten, target),
    };
  });

  const logged = days.filter((d) => d.eaten != null);
  const sumEaten = logged.reduce((s, d) => s + (d.eaten ?? 0), 0);
  const balance = logged.reduce((s, d) => s + (d.eaten ?? 0) - d.burned, 0);
  const onTarget = days.filter((d) => d.status === "on").length;
  const avgScore = days.length ? days.reduce((s, d) => s + d.score, 0) / days.length : 0;

  let longestStreak = 0;
  let run = 0;
  for (const d of days) {
    run = d.eaten != null ? run + 1 : 0;
    longestStreak = Math.max(longestStreak, run);
  }

  // Macros
  const protein = data.meals.reduce((s, m) => s + Number(m.protein_g ?? 0), 0);
  const carbs = data.meals.reduce((s, m) => s + Number(m.carbs_g ?? 0), 0);
  const fat = data.meals.reduce((s, m) => s + Number(m.fat_g ?? 0), 0);
  const macroKcal = protein * 4 + carbs * 4 + fat * 9;
  const perDay = (v: number) => (logged.length ? v / logged.length : 0);
  const macros = {
    protein: { grams: perDay(protein), target: macroT.protein, pct: macroKcal ? (protein * 4) / macroKcal : 0 },
    carbs: { grams: perDay(carbs), target: macroT.carbs, pct: macroKcal ? (carbs * 4) / macroKcal : 0 },
    fat: { grams: perDay(fat), target: macroT.fat, pct: macroKcal ? (fat * 9) / macroKcal : 0 },
  };

  // Por tipo de refeição
  const mealTypes = (["breakfast", "lunch", "snack", "dinner"] as MealType[]).map((type) => {
    const list = data.meals.filter((m) => m.meal_type === type);
    const kcal = list.reduce((s, m) => s + m.calories, 0);
    return { type, count: list.length, kcal, share: sumEaten ? kcal / sumEaten : 0, avg: list.length ? kcal / list.length : 0 };
  });

  // Por dia da semana (Seg..Dom)
  const weekdays = [1, 2, 3, 4, 5, 6, 0].map((wd) => {
    const list = logged.filter((d) => d.date.getDay() === wd);
    return {
      label: WEEKDAYS[wd],
      long: WEEKDAYS_LONG[wd],
      avg: list.length ? list.reduce((s, d) => s + (d.eaten ?? 0), 0) / list.length : 0,
      count: list.length,
    };
  });

  // Alimentos mais registrados
  const foodMap = new Map<string, { name: string; count: number; kcal: number }>();
  for (const m of data.meals) {
    const items = Array.isArray(m.items) && m.items.length ? m.items : [{ name: m.name, calories: m.calories }];
    for (const it of items) {
      const name = String(it.name ?? "").trim();
      if (!name) continue;
      const k = normalize(name);
      const cur = foodMap.get(k) ?? { name, count: 0, kcal: 0 };
      cur.count += 1;
      cur.kcal += Number(it.calories ?? 0);
      foodMap.set(k, cur);
    }
  }
  const topFoods = [...foodMap.values()].sort((a, b) => b.count - a.count || b.kcal - a.kcal).slice(0, 8);

  // Exercícios
  const exMap = new Map<string, { key: string; name: string; emoji: string; sessions: number; minutes: number; kcal: number }>();
  for (const e of data.exercises) {
    const cur = exMap.get(e.activity) ?? {
      key: e.activity,
      name: e.name,
      emoji: findActivity(e.activity)?.emoji ?? "💪",
      sessions: 0,
      minutes: 0,
      kcal: 0,
    };
    cur.sessions += 1;
    cur.minutes += e.duration_min;
    cur.kcal += e.calories;
    exMap.set(e.activity, cur);
  }
  const exerciseByActivity = [...exMap.values()].sort((a, b) => b.kcal - a.kcal);
  const exercise = {
    sessions: data.exercises.length,
    minutes: data.exercises.reduce((s, e) => s + e.duration_min, 0),
    kcal: data.exercises.reduce((s, e) => s + e.calories, 0),
    activeDays: workoutDays.size,
  };

  // Passos
  const stepDays = days.filter((d) => d.steps > 0);
  const totalSteps = stepDays.reduce((s, d) => s + d.steps, 0);
  const steps = {
    daysLogged: stepDays.length,
    total: totalSteps,
    avg: stepDays.length ? totalSteps / stepDays.length : 0,
    km: stepsDistanceKm(totalSteps, profile),
    kcal: data.steps.reduce((s, st) => s + st.calories, 0),
    daysOverGoal: stepDays.filter((d) => d.steps >= STEPS_GOAL).length,
    best: stepDays.reduce<DayRow | null>((b, d) => (!b || d.steps > b.steps ? d : b), null),
  };

  // Peso
  const weights = data.weights.map((w) => ({ date: new Date(w.logged_at), kg: Number(w.weight_kg) }));

  // Frases de destaque
  const insights: string[] = [];
  if (logged.length) {
    insights.push(
      `Você registrou ${logged.length} de ${days.length} dias (${Math.round((logged.length / days.length) * 100)}%)` +
        (longestStreak > 1 ? ` — maior sequência: ${longestStreak} dias seguidos.` : "."),
    );
    insights.push(`Ficou na meta em ${onTarget} ${onTarget === 1 ? "dia" : "dias"}.`);
    const kg = Math.abs(balance) / 7700;
    if (Math.abs(balance) >= 300) {
      insights.push(
        balance < 0
          ? `Déficit acumulado de ${fmtN(-balance)} kcal ≈ ${kg.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} kg de gordura a menos.`
          : `Superávit acumulado de ${fmtN(balance)} kcal ≈ ${kg.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} kg a mais.`,
      );
    }
    const withData = weekdays.filter((w) => w.count > 0);
    if (withData.length >= 3) {
      const top = withData.reduce((a, b) => (b.avg > a.avg ? b : a));
      insights.push(`Seu dia de maior consumo é ${top.long} (média de ${fmtN(top.avg)} kcal).`);
    }
    if (macros.protein.grams > 0 && macros.protein.grams < macros.protein.target * 0.8) {
      insights.push(
        `Proteína abaixo do ideal: média de ${fmtN(macros.protein.grams)} g por dia, a sugestão é ${fmtN(macros.protein.target)} g.`,
      );
    }
  }
  if (exercise.sessions) {
    insights.push(
      `Você treinou em ${exercise.activeDays} ${exercise.activeDays === 1 ? "dia" : "dias"} e gastou ${fmtN(exercise.kcal)} kcal em exercícios.`,
    );
  }

  if (steps.daysLogged) {
    insights.push(
      `Média de ${fmtN(steps.avg)} passos nos ${steps.daysLogged} ${steps.daysLogged === 1 ? "dia" : "dias"} com registro` +
        (steps.daysOverGoal ? ` — ${steps.daysOverGoal} ${steps.daysOverGoal === 1 ? "dia" : "dias"} acima de ${fmtN(STEPS_GOAL)}.` : "."),
    );
  }

  return {
    energy,
    days,
    logged,
    summary: {
      avgEaten: logged.length ? sumEaten / logged.length : 0,
      avgBurned: logged.length ? logged.reduce((s, d) => s + d.burned, 0) / logged.length : energy.tdee,
      avgTarget: logged.length ? logged.reduce((s, d) => s + d.target, 0) / logged.length : energy.target,
      balance,
      onTarget,
      avgScore,
      longestStreak,
      mealsCount: data.meals.length,
    },
    macros,
    mealTypes,
    weekdays,
    topFoods,
    exercise,
    exerciseByActivity,
    steps,
    weights,
    insights,
  };
}

export type Analysis = ReturnType<typeof analyze>;

const fmtN = (n: number) => Math.round(n).toLocaleString("pt-BR");

/** Agrupa dias em semanas quando o período é longo (para o gráfico) */
export function weeklyBuckets(days: DayRow[]) {
  const out: { start: Date; end: Date; eaten: number | null; target: number; status: DayStatus; logged: number }[] = [];
  for (let i = 0; i < days.length; i += 7) {
    const chunk = days.slice(i, i + 7);
    const logged = chunk.filter((d) => d.eaten != null);
    const eaten = logged.length ? logged.reduce((s, d) => s + (d.eaten ?? 0), 0) / logged.length : null;
    const target = (logged.length ? logged : chunk).reduce((s, d) => s + d.target, 0) / (logged.length || chunk.length);
    out.push({
      start: chunk[0].date,
      end: chunk[chunk.length - 1].date,
      eaten,
      target,
      status: dayStatus(eaten, target),
      logged: logged.length,
    });
  }
  return out;
}

export function clampRange(start: Date, end: Date) {
  const today = startOfDay(new Date());
  let s = startOfDay(start);
  let e = startOfDay(end);
  if (e > today) e = today;
  if (s > e) s = e;
  if (diffDays(e, s) > 365) s = addDays(e, -365);
  return { start: s, end: e };
}
