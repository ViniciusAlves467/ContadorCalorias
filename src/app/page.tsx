"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Camera, ChevronLeft, ChevronRight, Dumbbell, Plus, UtensilsCrossed } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { AddMealSheet } from "@/components/AddMealSheet";
import { ExerciseSheet } from "@/components/ExerciseSheet";
import { InstallBanner } from "@/components/InstallBanner";
import { MealDetailSheet } from "@/components/MealDetailSheet";
import { BalanceBadge, CalorieRing, MacroBar, WeekChart } from "@/components/Summary";
import { FullScreenLoader } from "@/components/ui";
import { AppHeader } from "@/components/AppHeader";
import { RankingTeaser } from "@/components/RankingTeaser";
import { StepsCard, StepsSheet } from "@/components/Steps";
import { fetchSteps } from "@/lib/steps";
import { supabase } from "@/lib/supabase";
import { computeEnergy, macroTargets } from "@/lib/tdee";
import { INTENSITY_LABEL, findActivity, formatDuration } from "@/lib/exercises";
import { MEAL_TYPE_LABEL, type Exercise, type Meal } from "@/lib/types";
import { addDays, dayLabel, fmt, isSameDay, startOfDay, timeLabel, toISODate, weekdayShort } from "@/lib/dates";

export default function Home() {
  const router = useRouter();
  const { loading, session, profile } = useAuth();
  const [day, setDay] = useState(() => startOfDay(new Date()));
  const [meals, setMeals] = useState<Meal[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [weekEaten, setWeekEaten] = useState<number[]>(Array(7).fill(0));
  const [weekExercise, setWeekExercise] = useState<number[]>(Array(7).fill(0));
  const [steps, setSteps] = useState({ steps: 0, calories: 0 });
  const [stepsOpen, setStepsOpen] = useState(false);
  const [loadedDay, setLoadedDay] = useState<string | null>(null);
  const [addMealOpen, setAddMealOpen] = useState(false);
  const [selectedMeal, setSelectedMeal] = useState<Meal | null>(null);
  const [exerciseSheet, setExerciseSheet] = useState<{ open: boolean; exercise: Exercise | null }>({
    open: false,
    exercise: null,
  });

  useEffect(() => {
    if (loading) return;
    if (!session) router.replace("/entrar");
    else if (!profile) router.replace("/perfil");
  }, [loading, session, profile, router]);

  const [refreshKey, setRefreshKey] = useState(0);
  const loadData = useCallback(() => setRefreshKey((k) => k + 1), []);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    fetchWeek(day).then((res) => {
      if (cancelled) return;
      setWeekEaten(res.eaten);
      setWeekExercise(res.exercise);
      setMeals(res.meals);
      setExercises(res.exercises);
      setSteps(res.steps);
      setLoadedDay(day.toDateString());
    });
    return () => {
      cancelled = true;
    };
  }, [session, day, refreshKey]);

  const loadingDay = loadedDay !== day.toDateString();

  const energy = useMemo(() => (profile ? computeEnergy(profile) : null), [profile]);
  const macros = useMemo(
    () => (energy && profile ? macroTargets(energy.target, Number(profile.weight_kg)) : null),
    [energy, profile],
  );

  const consumed = meals.reduce((s, m) => s + m.calories, 0);
  const workoutKcal = exercises.reduce((s, e) => s + e.calories, 0);
  // exercícios + passos acima do dia a dia
  const exerciseKcal = workoutKcal + steps.calories;
  const protein = meals.reduce((s, m) => s + Number(m.protein_g ?? 0), 0);
  const carbs = meals.reduce((s, m) => s + Number(m.carbs_g ?? 0), 0);
  const fat = meals.reduce((s, m) => s + Number(m.fat_g ?? 0), 0);

  const isToday = isSameDay(day, new Date());

  if (loading || !session || !profile || !energy || !macros) return <FullScreenLoader />;

  const burned = energy.tdee + exerciseKcal;
  const target = energy.target + exerciseKcal;
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(day, i - 6);
    return { date: d, label: weekdayShort(d), calories: weekEaten[i], burned: energy.tdee + weekExercise[i] };
  });
  const firstName = profile.name.split(" ")[0];
  const activityWord =
    steps.calories > 0 && workoutKcal > 0 ? "exercício e passos" : steps.calories > 0 ? "passos" : "exercício";
  const openNewExercise = () => setExerciseSheet({ open: true, exercise: null });

  return (
    <main className="mx-auto w-full max-w-5xl px-5 pb-36 pt-6">
      <AppHeader name={profile.name} />

      <InstallBanner />

      {/* Navegação de dia */}
      <div className="mt-6 flex items-center justify-between">
        <div>
          <p className="text-sm text-stone-500">Olá, {firstName}</p>
          <h1 className="text-2xl font-semibold tracking-tight first-letter:uppercase md:text-3xl">{dayLabel(day)}</h1>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setDay((d) => addDays(d, -1))}
            className="grid h-10 w-10 place-items-center rounded-full bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50"
            aria-label="Dia anterior"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          {!isToday && (
            <button
              type="button"
              onClick={() => setDay(startOfDay(new Date()))}
              className="h-10 rounded-full bg-white px-4 text-sm font-medium text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50"
            >
              Hoje
            </button>
          )}
          <button
            type="button"
            onClick={() => setDay((d) => addDays(d, 1))}
            disabled={isToday}
            className="grid h-10 w-10 place-items-center rounded-full bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50 disabled:opacity-40"
            aria-label="Próximo dia"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.1fr_1fr]">
        {/* Resumo do dia */}
        <section className="rounded-3xl bg-white p-6 ring-1 ring-stone-200/70">
          <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
            <CalorieRing consumed={consumed} target={target} />
            <dl className="grid w-full flex-1 grid-cols-3 gap-3 sm:grid-cols-1">
              <Stat
                label="Gasto"
                value={burned}
                hint={exerciseKcal > 0 ? `${fmt(energy.tdee)} + ${fmt(exerciseKcal)} de ${activityWord}` : "estimado para o dia"}
              />
              <Stat label="Consumido" value={consumed} hint={`${meals.length} refeiç${meals.length === 1 ? "ão" : "ões"}`} />
              <Stat label="Meta" value={target} hint={exerciseKcal > 0 ? `ajustada ${activityWord === "passos" ? "pelos passos" : "pelo exercício"}` : "para seu objetivo"} />
            </dl>
          </div>
          {exerciseKcal > 0 && (
            <p className="mt-4 flex items-center gap-2 rounded-xl bg-orange-50 px-3 py-2 text-sm text-orange-800 ring-1 ring-orange-100 sm:hidden">
              <Dumbbell className="h-4 w-4 shrink-0" /> +{fmt(exerciseKcal)} kcal gastos com {activityWord}
            </p>
          )}
          <div className="mt-6">
            <BalanceBadge balance={consumed - burned} />
            {isToday && (
              <p className="mt-2 px-1 text-xs text-stone-400">
                O saldo compara o que você comeu até agora com o gasto estimado do dia inteiro
                {exerciseKcal > 0 ? `, somado ${activityWord === "passos" ? "aos passos" : "à atividade física"}` : ""}.
              </p>
            )}
          </div>
        </section>

        <div className="grid gap-5">
          <section className="rounded-3xl bg-white p-6 ring-1 ring-stone-200/70">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-stone-400">Macronutrientes</h2>
            <div className="space-y-4">
              <MacroBar label="Proteína" value={protein} target={macros.protein} color="#0d9488" />
              <MacroBar label="Carboidratos" value={carbs} target={macros.carbs} color="#d97706" />
              <MacroBar label="Gorduras" value={fat} target={macros.fat} color="#7c3aed" />
            </div>
          </section>
          <section className="rounded-3xl bg-white p-6 ring-1 ring-stone-200/70">
            <h2 className="mb-6 text-sm font-semibold uppercase tracking-wide text-stone-400">
              Calorias consumidas · 7 dias
            </h2>
            <WeekChart days={weekDays} tdee={energy.tdee} selectedIndex={6} onSelect={(d) => setDay(startOfDay(d))} />
          </section>
        </div>
      </div>

      <RankingTeaser key={refreshKey} />

      {/* Refeições */}
      <section className="mt-8">
        <SectionHeader title="Refeições" onAdd={() => setAddMealOpen(true)} />
        {loadingDay ? (
          <Skeleton />
        ) : meals.length === 0 ? (
          <EmptyCard
            icon={<UtensilsCrossed className="h-6 w-6" />}
            title="Nenhuma refeição registrada"
            text="Toque para fotografar o que você comeu"
            onClick={() => setAddMealOpen(true)}
          />
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {meals.map((m) => (
              <li key={m.id} className="min-w-0">
                <button
                  type="button"
                  onClick={() => setSelectedMeal(m)}
                  className="flex w-full items-center gap-4 rounded-2xl bg-white p-3 text-left ring-1 ring-stone-200/70 transition hover:ring-stone-300"
                >
                  <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                    <UtensilsCrossed className="h-5 w-5" />
                  </span>
                  <span className="block min-w-0 flex-1">
                    <span className="block text-xs font-medium text-stone-400">
                      {MEAL_TYPE_LABEL[m.meal_type]} · {timeLabel(m.eaten_at)}
                    </span>
                    <span className="mt-0.5 block truncate text-[15px] font-medium text-stone-800">{m.name}</span>
                    <span className="mt-1 block text-xs text-stone-400">
                      P {fmt(Number(m.protein_g ?? 0))}g · C {fmt(Number(m.carbs_g ?? 0))}g · G {fmt(Number(m.fat_g ?? 0))}g
                    </span>
                  </span>
                  <span className="shrink-0 pr-1 text-right">
                    <span className="block text-lg font-semibold tabular-nums">{fmt(m.calories)}</span>
                    <span className="block text-xs text-stone-400">kcal</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Exercícios */}
      <section className="mt-8">
        <SectionHeader title="Exercícios e passos" onAdd={openNewExercise} tone="orange" />
        {!loadingDay && (
          <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <StepsCard steps={steps.steps} profile={profile} onOpen={() => setStepsOpen(true)} />
          </div>
        )}
        {loadingDay ? (
          <Skeleton />
        ) : exercises.length === 0 ? (
          <EmptyCard
            icon={<Dumbbell className="h-6 w-6" />}
            title="Nenhum exercício registrado"
            text="Academia, corrida, futebol… registre e veja quanto gastou"
            onClick={openNewExercise}
          />
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {exercises.map((e) => (
              <li key={e.id} className="min-w-0">
                <button
                  type="button"
                  onClick={() => setExerciseSheet({ open: true, exercise: e })}
                  className="flex w-full items-center gap-4 rounded-2xl bg-white p-3 text-left ring-1 ring-stone-200/70 transition hover:ring-stone-300"
                >
                  <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-orange-50 text-2xl" aria-hidden>
                    {findActivity(e.activity)?.emoji ?? "💪"}
                  </span>
                  <span className="block min-w-0 flex-1">
                    <span className="block text-xs font-medium text-stone-400">{timeLabel(e.done_at)}</span>
                    <span className="mt-0.5 block truncate text-[15px] font-medium text-stone-800">{e.name}</span>
                    <span className="mt-1 block text-xs text-stone-400">
                      {INTENSITY_LABEL[e.intensity]} · {formatDuration(e.duration_min)}
                    </span>
                  </span>
                  <span className="shrink-0 pr-1 text-right">
                    <span className="block text-lg font-semibold tabular-nums text-orange-600">−{fmt(e.calories)}</span>
                    <span className="block text-xs text-stone-400">kcal</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Botões flutuantes (celular) */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex justify-center bg-gradient-to-t from-[#f7f7f4] via-[#f7f7f4]/90 to-transparent px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-8 md:hidden">
        <div className="flex w-full max-w-sm gap-3">
          <button
            type="button"
            onClick={() => setAddMealOpen(true)}
            className="inline-flex flex-1 items-center justify-center gap-2.5 rounded-2xl bg-emerald-600 px-5 py-4 text-base font-semibold text-white shadow-lg shadow-emerald-600/30 transition active:scale-[0.98]"
          >
            <Camera className="h-5 w-5" /> Refeição
          </button>
          <button
            type="button"
            onClick={openNewExercise}
            className="inline-flex flex-1 items-center justify-center gap-2.5 rounded-2xl bg-orange-500 px-5 py-4 text-base font-semibold text-white shadow-lg shadow-orange-500/30 transition active:scale-[0.98]"
          >
            <Dumbbell className="h-5 w-5" /> Exercício
          </button>
        </div>
      </div>

      <AddMealSheet open={addMealOpen} onClose={() => setAddMealOpen(false)} onSaved={loadData} day={day} />
      <MealDetailSheet meal={selectedMeal} onClose={() => setSelectedMeal(null)} onChanged={loadData} />
      <StepsSheet
        open={stepsOpen}
        day={day}
        current={steps.steps}
        userId={session.user.id}
        profile={profile}
        onClose={() => setStepsOpen(false)}
        onChanged={loadData}
      />
      <ExerciseSheet
        open={exerciseSheet.open}
        exercise={exerciseSheet.exercise}
        day={day}
        weightKg={Number(profile.weight_kg)}
        onClose={() => setExerciseSheet({ open: false, exercise: null })}
        onChanged={loadData}
      />
    </main>
  );
}

function SectionHeader({ title, onAdd, tone = "emerald" }: { title: string; onAdd: () => void; tone?: "emerald" | "orange" }) {
  const color =
    tone === "orange"
      ? "bg-orange-500 shadow-orange-500/30 hover:bg-orange-600"
      : "bg-emerald-600 shadow-emerald-600/30 hover:bg-emerald-700";
  return (
    <div className="mb-4 flex items-center justify-between">
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      <button
        type="button"
        onClick={onAdd}
        className={`hidden items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-white shadow-sm md:inline-flex ${color}`}
      >
        <Plus className="h-4 w-4" /> Adicionar
      </button>
    </div>
  );
}

function Skeleton() {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="shimmer h-20 rounded-2xl" />
      <div className="shimmer h-20 rounded-2xl" />
    </div>
  );
}

function EmptyCard({
  icon,
  title,
  text,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full flex-col items-center gap-2 rounded-3xl border-2 border-dashed border-stone-200 bg-white/50 px-6 py-8 text-center transition hover:border-stone-300 hover:bg-white"
    >
      <span className="grid h-11 w-11 place-items-center rounded-2xl bg-stone-100 text-stone-400">{icon}</span>
      <span className="text-[15px] font-medium text-stone-700">{title}</span>
      <span className="text-sm text-stone-400">{text}</span>
    </button>
  );
}

function Stat({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <div className="rounded-2xl bg-stone-50 px-3 py-3 sm:flex sm:items-baseline sm:justify-between sm:px-4">
      <div>
        <dt className="text-xs font-medium text-stone-500 sm:text-sm">{label}</dt>
        <p className="hidden text-xs text-stone-400 sm:block">{hint}</p>
      </div>
      <dd className="mt-1 text-lg font-semibold tabular-nums sm:mt-0 sm:text-xl">
        {fmt(value)} <span className="text-xs font-normal text-stone-400">kcal</span>
      </dd>
    </div>
  );
}

function dayIndex(iso: string, weekStart: Date) {
  return Math.round((startOfDay(new Date(iso)).getTime() - weekStart.getTime()) / 86400000);
}

/** Busca refeições e exercícios dos 7 dias que terminam em `day` */
async function fetchWeek(day: Date) {
  const weekStart = addDays(day, -6);
  const dayEnd = addDays(day, 1);
  const [mealsRes, exRes, stepsRows] = await Promise.all([
    supabase
      .from("cc_meals")
      .select("*")
      .gte("eaten_at", weekStart.toISOString())
      .lt("eaten_at", dayEnd.toISOString())
      .order("eaten_at", { ascending: true }),
    supabase
      .from("cc_exercises")
      .select("*")
      .gte("done_at", weekStart.toISOString())
      .lt("done_at", dayEnd.toISOString())
      .order("done_at", { ascending: true }),
    fetchSteps(weekStart, day).catch(() => []),
  ]);

  const allMeals = (mealsRes.data ?? []) as Meal[];
  const allEx = (exRes.data ?? []) as Exercise[];
  const eaten: number[] = Array(7).fill(0);
  const exercise: number[] = Array(7).fill(0);
  for (const m of allMeals) {
    const i = dayIndex(m.eaten_at, weekStart);
    if (i >= 0 && i < 7) eaten[i] += m.calories;
  }
  for (const e of allEx) {
    const i = dayIndex(e.done_at, weekStart);
    if (i >= 0 && i < 7) exercise[i] += e.calories;
  }
  const dayKey = toISODate(day);
  let steps = { steps: 0, calories: 0 };
  for (const st of stepsRows) {
    const i = dayIndex(st.day + "T12:00:00", weekStart);
    if (i >= 0 && i < 7) exercise[i] += st.calories;
    if (st.day === dayKey) steps = { steps: st.steps, calories: st.calories };
  }
  return {
    eaten,
    exercise,
    meals: allMeals.filter((m) => isSameDay(new Date(m.eaten_at), day)),
    exercises: allEx.filter((e) => isSameDay(new Date(e.done_at), day)),
    steps,
  };
}
