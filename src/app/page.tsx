"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Camera, ChevronLeft, ChevronRight, Plus, UserRound, UtensilsCrossed } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { AddMealSheet } from "@/components/AddMealSheet";
import { MealDetailSheet } from "@/components/MealDetailSheet";
import { BalanceBadge, CalorieRing, MacroBar, WeekChart } from "@/components/Summary";
import { FullScreenLoader, Logo } from "@/components/ui";
import { PHOTO_BUCKET, supabase } from "@/lib/supabase";
import { computeEnergy, macroTargets } from "@/lib/tdee";
import { MEAL_TYPE_LABEL, type Meal } from "@/lib/types";
import { addDays, dayLabel, fmt, isSameDay, startOfDay, timeLabel, weekdayShort } from "@/lib/dates";

export default function Home() {
  const router = useRouter();
  const { loading, session, profile } = useAuth();
  const [day, setDay] = useState(() => startOfDay(new Date()));
  const [meals, setMeals] = useState<Meal[]>([]);
  const [weekTotals, setWeekTotals] = useState<number[]>(Array(7).fill(0));
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const [loadedDay, setLoadedDay] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [selected, setSelected] = useState<Meal | null>(null);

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
      setWeekTotals(res.totals);
      setMeals(res.meals);
      setPhotoUrls((prev) => ({ ...prev, ...res.photoUrls }));
      setLoadedDay(day.toDateString());
    });
    return () => {
      cancelled = true;
    };
  }, [session, day, refreshKey]);

  const loadingMeals = loadedDay !== day.toDateString();

  const energy = useMemo(() => (profile ? computeEnergy(profile) : null), [profile]);
  const macros = useMemo(
    () => (energy && profile ? macroTargets(energy.target, Number(profile.weight_kg)) : null),
    [energy, profile],
  );

  const consumed = meals.reduce((s, m) => s + m.calories, 0);
  const protein = meals.reduce((s, m) => s + Number(m.protein_g ?? 0), 0);
  const carbs = meals.reduce((s, m) => s + Number(m.carbs_g ?? 0), 0);
  const fat = meals.reduce((s, m) => s + Number(m.fat_g ?? 0), 0);

  const isToday = isSameDay(day, new Date());
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(day, i - 6);
    return { date: d, label: weekdayShort(d), calories: weekTotals[i] };
  });

  if (loading || !session || !profile || !energy || !macros) return <FullScreenLoader />;

  const firstName = profile.name.split(" ")[0];

  return (
    <main className="mx-auto w-full max-w-5xl px-5 pb-32 pt-6">
      <header className="flex items-center justify-between">
        <Logo />
        <Link
          href="/perfil"
          className="inline-flex items-center gap-2 rounded-full bg-white py-1.5 pl-1.5 pr-3.5 text-sm font-medium text-stone-700 ring-1 ring-stone-200 transition hover:bg-stone-50"
        >
          <span className="grid h-7 w-7 place-items-center rounded-full bg-emerald-100 text-emerald-700">
            <UserRound className="h-4 w-4" />
          </span>
          {firstName}
        </Link>
      </header>

      {/* Navegação de dia */}
      <div className="mt-8 flex items-center justify-between">
        <div>
          <p className="text-sm text-stone-500">Olá, {firstName}</p>
          <h1 className="text-2xl font-semibold capitalize tracking-tight md:text-3xl">{dayLabel(day)}</h1>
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
            <CalorieRing consumed={consumed} target={energy.target} />
            <dl className="grid w-full flex-1 grid-cols-3 gap-3 sm:grid-cols-1">
              <Stat label="Gasto" value={energy.tdee} hint="estimado para o dia" />
              <Stat label="Consumido" value={consumed} hint={`${meals.length} refeiç${meals.length === 1 ? "ão" : "ões"}`} />
              <Stat label="Meta" value={energy.target} hint="para seu objetivo" />
            </dl>
          </div>
          <div className="mt-6">
            <BalanceBadge balance={consumed - energy.tdee} />
            {isToday && (
              <p className="mt-2 px-1 text-xs text-stone-400">
                O saldo compara o que você comeu até agora com o gasto estimado do dia inteiro.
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
            <WeekChart
              days={weekDays}
              tdee={energy.tdee}
              selectedIndex={6}
              onSelect={(d) => setDay(startOfDay(d))}
            />
          </section>
        </div>
      </div>

      {/* Refeições */}
      <section className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight">Refeições</h2>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="hidden items-center gap-2 rounded-full bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-emerald-600/30 hover:bg-emerald-700 md:inline-flex"
          >
            <Plus className="h-4 w-4" /> Adicionar
          </button>
        </div>

        {loadingMeals ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="shimmer h-24 rounded-2xl" />
            <div className="shimmer h-24 rounded-2xl" />
          </div>
        ) : meals.length === 0 ? (
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="flex w-full flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-stone-200 bg-white/50 px-6 py-12 text-center transition hover:border-emerald-300 hover:bg-white"
          >
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-stone-100 text-stone-400">
              <UtensilsCrossed className="h-6 w-6" />
            </span>
            <span className="text-[15px] font-medium text-stone-700">Nenhuma refeição registrada</span>
            <span className="text-sm text-stone-400">Toque para fotografar o que você comeu</span>
          </button>
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {meals.map((m) => (
              <li key={m.id} className="min-w-0">
                <button
                  type="button"
                  onClick={() => setSelected(m)}
                  className="flex w-full items-center gap-4 rounded-2xl bg-white p-3 text-left ring-1 ring-stone-200/70 transition hover:ring-stone-300"
                >
                  {m.photo_path && photoUrls[m.photo_path] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={photoUrls[m.photo_path]}
                      alt=""
                      className="h-18 w-18 shrink-0 rounded-xl object-cover"
                    />
                  ) : (
                    <span className="grid h-18 w-18 shrink-0 place-items-center rounded-xl bg-stone-100 text-stone-400">
                      <UtensilsCrossed className="h-6 w-6" />
                    </span>
                  )}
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

      {/* Botão flutuante (celular) */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex justify-center bg-gradient-to-t from-[#f7f7f4] via-[#f7f7f4]/90 to-transparent px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-8 md:hidden">
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex w-full max-w-sm items-center justify-center gap-2.5 rounded-2xl bg-emerald-600 px-6 py-4 text-base font-semibold text-white shadow-lg shadow-emerald-600/30 transition active:scale-[0.98]"
        >
          <Camera className="h-5 w-5" /> Registrar refeição
        </button>
      </div>

      <AddMealSheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onSaved={loadData}
        day={day}
        userId={session.user.id}
      />
      <MealDetailSheet
        meal={selected}
        photoUrl={selected?.photo_path ? photoUrls[selected.photo_path] : undefined}
        onClose={() => setSelected(null)}
        onChanged={loadData}
      />
    </main>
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

/** Busca as refeições dos 7 dias que terminam em `day` */
async function fetchWeek(day: Date) {
  const weekStart = addDays(day, -6);
  const dayEnd = addDays(day, 1);
  const { data } = await supabase
    .from("cc_meals")
    .select("*")
    .gte("eaten_at", weekStart.toISOString())
    .lt("eaten_at", dayEnd.toISOString())
    .order("eaten_at", { ascending: true });

  const all = (data ?? []) as Meal[];
  const totals: number[] = Array(7).fill(0);
  for (const m of all) {
    const idx = Math.round((startOfDay(new Date(m.eaten_at)).getTime() - weekStart.getTime()) / 86400000);
    if (idx >= 0 && idx < 7) totals[idx] += m.calories;
  }
  const meals = all.filter((m) => isSameDay(new Date(m.eaten_at), day));

  const photoUrls: Record<string, string> = {};
  const paths = meals.map((m) => m.photo_path).filter((p): p is string => !!p);
  if (paths.length) {
    const { data: signed } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(paths, 60 * 60);
    signed?.forEach((s) => {
      if (s.path && s.signedUrl) photoUrls[s.path] = s.signedUrl;
    });
  }
  return { totals, meals, photoUrls };
}
