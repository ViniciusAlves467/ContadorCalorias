"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  CalendarDays,
  Dumbbell,
  Flame,
  Lightbulb,
  Scale,
  Target,
  TrendingDown,
  TrendingUp,
  UtensilsCrossed,
} from "lucide-react";
import { AppHeader, Card } from "@/components/AppHeader";
import { FullScreenLoader, inputClass } from "@/components/ui";
import { useProfileGuard } from "@/components/useProfileGuard";
import { analyze, clampRange, fetchDashboard, weeklyBuckets, type Analysis, type DashboardData } from "@/lib/dashboard";
import {
  addDays,
  diffDays,
  endOfMonth,
  fmt,
  fromISODate,
  shortDate,
  startOfDay,
  startOfMonth,
  toISODate,
} from "@/lib/dates";
import { STATUS_STYLE, type DayStatus } from "@/lib/score";
import { formatDuration } from "@/lib/exercises";
import { STEPS_GOAL } from "@/lib/steps";
import { MEAL_TYPE_LABEL } from "@/lib/types";

type Preset = "7d" | "30d" | "month" | "lastMonth" | "90d" | "custom";

const PRESETS: { value: Preset; label: string }[] = [
  { value: "7d", label: "7 dias" },
  { value: "30d", label: "30 dias" },
  { value: "month", label: "Este mês" },
  { value: "lastMonth", label: "Mês passado" },
  { value: "90d", label: "90 dias" },
  { value: "custom", label: "Personalizado" },
];

function presetRange(p: Exclude<Preset, "custom">) {
  const today = startOfDay(new Date());
  switch (p) {
    case "7d":
      return { start: addDays(today, -6), end: today };
    case "30d":
      return { start: addDays(today, -29), end: today };
    case "90d":
      return { start: addDays(today, -89), end: today };
    case "month":
      return { start: startOfMonth(today), end: today };
    case "lastMonth": {
      const s = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      return { start: s, end: endOfMonth(s) };
    }
  }
}

export default function DashboardPage() {
  const { loading, session, profile } = useProfileGuard();
  const [preset, setPreset] = useState<Preset>("7d");
  const [custom, setCustom] = useState(() => {
    const r = presetRange("30d");
    return { from: toISODate(r.start), to: toISODate(r.end) };
  });
  const [result, setResult] = useState<{ key: string; data?: DashboardData; error?: string } | null>(null);

  const range = useMemo(() => {
    if (preset !== "custom") return presetRange(preset);
    if (!custom.from || !custom.to) return presetRange("30d");
    return clampRange(fromISODate(custom.from), fromISODate(custom.to));
  }, [preset, custom]);
  const key = `${toISODate(range.start)}|${toISODate(range.end)}`;

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    const [s, e] = key.split("|");
    fetchDashboard(fromISODate(s), fromISODate(e))
      .then((data) => !cancelled && setResult({ key, data }))
      .catch((err: Error) => !cancelled && setResult({ key, error: err.message }));
    return () => {
      cancelled = true;
    };
  }, [session, key]);

  const analysis = useMemo(
    () => (result?.data && profile && result.key === key ? analyze(result.data, profile, range.start, range.end) : null),
    [result, profile, key, range],
  );

  if (loading || !session || !profile) return <FullScreenLoader />;

  const nDays = diffDays(range.end, range.start) + 1;
  const today = toISODate(new Date());

  return (
    <main className="mx-auto w-full max-w-5xl px-5 pb-20 pt-6">
      <AppHeader name={profile.name} />

      <div className="mt-6 flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-emerald-100 text-emerald-700">
          <BarChart3 className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Seu dashboard</h1>
          <p className="text-sm text-stone-500">
            {shortDate(range.start)} a {shortDate(range.end)} · {nDays} {nDays === 1 ? "dia" : "dias"}
          </p>
        </div>
      </div>

      {/* Filtro de datas */}
      <div className="-mx-5 mt-5 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
        <div className="flex w-max gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.value}
              type="button"
              onClick={() => setPreset(p.value)}
              className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium ring-1 transition ${
                preset === p.value ? "bg-stone-900 text-white ring-stone-900" : "bg-white text-stone-600 ring-stone-200 hover:bg-stone-50"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
      {preset === "custom" && (
        <div className="mt-3 grid grid-cols-2 gap-3 rounded-2xl bg-white p-4 ring-1 ring-stone-200/70 sm:max-w-md">
          <label className="block min-w-0">
            <span className="mb-1 block text-xs font-medium text-stone-500">De</span>
            <input
              type="date"
              className={inputClass}
              value={custom.from}
              max={custom.to || today}
              onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))}
            />
          </label>
          <label className="block min-w-0">
            <span className="mb-1 block text-xs font-medium text-stone-500">Até</span>
            <input
              type="date"
              className={inputClass}
              value={custom.to}
              min={custom.from}
              max={today}
              onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))}
            />
          </label>
          <p className="col-span-2 text-xs text-stone-400">Até 1 ano por vez.</p>
        </div>
      )}

      {result?.error && result.key === key ? (
        <p className="mt-6 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700 ring-1 ring-rose-100">
          Não foi possível carregar seus dados. Tente novamente.
        </p>
      ) : !analysis ? (
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className={`shimmer rounded-3xl ${i < 4 ? "h-28" : "col-span-2 h-56"}`} />
          ))}
        </div>
      ) : (
        <DashboardBody a={analysis} />
      )}
    </main>
  );
}

function DashboardBody({ a }: { a: Analysis }) {
  const s = a.summary;
  if (a.logged.length === 0 && a.exercise.sessions === 0 && a.steps.daysLogged === 0) {
    return (
      <div className="mt-6 rounded-3xl border-2 border-dashed border-stone-200 bg-white/50 px-6 py-12 text-center">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-stone-100 text-stone-400">
          <CalendarDays className="h-6 w-6" />
        </span>
        <p className="mt-3 text-[15px] font-medium text-stone-700">Nada registrado neste período</p>
        <p className="mt-1 text-sm text-stone-400">Escolha outras datas ou registre refeições e exercícios.</p>
      </div>
    );
  }
  const deficit = s.balance < 0;
  const kg = Math.abs(s.balance) / 7700;

  return (
    <>
      {/* Números principais */}
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi
          icon={<UtensilsCrossed className="h-4 w-4" />}
          tone="emerald"
          label="Consumo médio"
          value={`${fmt(s.avgEaten)}`}
          unit="kcal/dia"
          hint={`meta média ${fmt(s.avgTarget)}`}
        />
        <Kpi
          icon={<Flame className="h-4 w-4" />}
          tone="orange"
          label="Gasto médio"
          value={`${fmt(s.avgBurned)}`}
          unit="kcal/dia"
          hint={
            a.exercise.kcal && a.steps.kcal
              ? "inclui exercícios e passos"
              : a.exercise.kcal
                ? "inclui exercícios"
                : a.steps.kcal
                  ? "inclui passos"
                  : "estimado pelo perfil"
          }
        />
        <Kpi
          icon={deficit ? <TrendingDown className="h-4 w-4" /> : <TrendingUp className="h-4 w-4" />}
          tone={deficit ? "emerald" : "amber"}
          label={deficit ? "Déficit no período" : "Superávit no período"}
          value={fmt(Math.abs(s.balance))}
          unit="kcal"
          hint={`≈ ${kg.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} kg ${deficit ? "a menos" : "a mais"}`}
        />
        <Kpi
          icon={<Target className="h-4 w-4" />}
          tone="violet"
          label="Pontuação média"
          value={s.avgScore.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}
          unit="pts"
          hint={`${s.onTarget} ${s.onTarget === 1 ? "dia" : "dias"} na meta`}
        />
        <Kpi
          icon={<CalendarDays className="h-4 w-4" />}
          tone="sky"
          label="Dias registrados"
          value={`${a.logged.length}`}
          unit={`de ${a.days.length}`}
          hint={s.longestStreak > 1 ? `maior sequência: ${s.longestStreak} dias` : `${s.mealsCount} refeições`}
        />
        <Kpi
          icon={<Dumbbell className="h-4 w-4" />}
          tone="orange"
          label="Exercício"
          value={formatDuration(a.exercise.minutes) || "0 min"}
          unit=""
          hint={`${a.exercise.sessions} treinos · ${fmt(a.exercise.kcal)} kcal`}
        />
        <Kpi
          icon={<Scale className="h-4 w-4" />}
          tone="stone"
          label="Peso"
          value={a.weights.length ? a.weights[a.weights.length - 1].kg.toLocaleString("pt-BR") : "—"}
          unit="kg"
          hint={weightDeltaText(a.weights)}
        />
        <Kpi
          icon={<Flame className="h-4 w-4" />}
          tone="emerald"
          label="Gasto base"
          value={fmt(a.energy.tdee)}
          unit="kcal/dia"
          hint={`meta de consumo ${fmt(a.energy.target)}`}
        />
      </div>

      {a.insights.length > 0 && (
        <Card className="mt-5" title="Destaques">
          <ul className="space-y-2.5">
            {a.insights.map((t) => (
              <li key={t} className="flex gap-3 text-[15px] leading-relaxed text-stone-700">
                <Lightbulb className="mt-1 h-4 w-4 shrink-0 text-amber-500" />
                {t}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="mt-5" title="Consumo × meta">
        <ConsumptionChart key={`${a.days.length}-${a.days[0]?.date.getTime()}`} a={a} />
      </Card>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card title="Macronutrientes (média por dia)">
          <MacroSplit a={a} />
        </Card>
        <Card title="Calorias por refeição">
          <div className="space-y-3.5">
            {a.mealTypes.map((m) => (
              <div key={m.type}>
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-medium text-stone-700">{MEAL_TYPE_LABEL[m.type]}</span>
                  <span className="tabular-nums text-stone-500">
                    {Math.round(m.share * 100)}% · média {fmt(m.avg)} kcal
                  </span>
                </div>
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-stone-100">
                  <div className="h-full rounded-full bg-emerald-500" style={{ width: `${m.share * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card title="Consumo por dia da semana">
          <WeekdayChart a={a} />
        </Card>
        <Card title="Alimentos mais registrados">
          {a.topFoods.length === 0 ? (
            <p className="text-sm text-stone-400">Nenhum alimento no período.</p>
          ) : (
            <ol className="divide-y divide-stone-100">
              {a.topFoods.map((f, i) => (
                <li key={f.name} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-stone-100 text-xs font-semibold text-stone-500">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[15px] text-stone-800 first-letter:uppercase">{f.name}</span>
                  <span className="shrink-0 text-right text-sm tabular-nums text-stone-500">
                    {f.count}× · {fmt(f.kcal / f.count)} kcal
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Card>

        <Card title="Exercícios">
          {a.exerciseByActivity.length === 0 ? (
            <p className="text-sm text-stone-400">Nenhum exercício no período.</p>
          ) : (
            <ul className="space-y-3">
              {a.exerciseByActivity.map((e) => (
                <li key={e.key} className="flex items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-orange-50 text-xl" aria-hidden>
                    {e.emoji}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium text-stone-800">{e.name}</span>
                    <span className="block text-xs text-stone-400">
                      {e.sessions} {e.sessions === 1 ? "vez" : "vezes"} · {formatDuration(e.minutes)}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-sm font-semibold tabular-nums text-orange-600">
                    {fmt(e.kcal)} kcal
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Passos">
          <StepsSummary a={a} />
        </Card>
        <Card title="Evolução do peso">
          <WeightChart a={a} />
        </Card>
      </div>

      <p className="mt-6 px-1 text-xs leading-relaxed text-stone-400">
        Gasto e meta calculados com os dados atuais do seu perfil. Os valores das refeições são estimativas.
      </p>
    </>
  );
}

function StepsSummary({ a }: { a: Analysis }) {
  const st = a.steps;
  if (!st.daysLogged) {
    return (
      <p className="text-sm text-stone-400">
        Nenhum passo registrado no período. Na tela Hoje, toque em “Passos do dia” para anotar.
      </p>
    );
  }
  const max = Math.max(STEPS_GOAL, ...a.days.map((d) => d.steps));
  const showBars = a.days.length <= 45;
  return (
    <div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl bg-sky-50 px-2 py-3">
          <p className="text-lg font-semibold tabular-nums text-sky-900">{fmt(st.avg)}</p>
          <p className="text-[11px] text-sky-800/70">passos/dia</p>
        </div>
        <div className="rounded-2xl bg-sky-50 px-2 py-3">
          <p className="text-lg font-semibold tabular-nums text-sky-900">
            {st.km.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}
          </p>
          <p className="text-[11px] text-sky-800/70">km no total</p>
        </div>
        <div className="rounded-2xl bg-sky-50 px-2 py-3">
          <p className="text-lg font-semibold tabular-nums text-sky-900">{fmt(st.kcal)}</p>
          <p className="text-[11px] text-sky-800/70">kcal extras</p>
        </div>
      </div>
      {showBars && (
        <div className="mt-4">
          <div className="relative flex h-24 items-end gap-[2px]">
            <div
              className="absolute inset-x-0 border-t border-dashed border-sky-300"
              style={{ bottom: `${(STEPS_GOAL / max) * 100}%` }}
              aria-hidden
            />
            {a.days.map((d) => (
              <div
                key={d.date.toISOString()}
                title={`${d.date.toLocaleDateString("pt-BR")}: ${fmt(d.steps)} passos`}
                className={`flex-1 rounded-t ${d.steps >= STEPS_GOAL ? "bg-sky-500" : d.steps ? "bg-sky-300" : "bg-stone-100"}`}
                style={{ height: `${d.steps ? Math.max(4, (d.steps / max) * 100) : 4}%` }}
              />
            ))}
          </div>
          <p className="mt-2 text-xs text-stone-400">
            Linha tracejada: {fmt(STEPS_GOAL)} passos · {st.daysOverGoal} {st.daysOverGoal === 1 ? "dia" : "dias"} acima
            {st.best ? ` · recorde: ${fmt(st.best.steps)} em ${st.best.date.toLocaleDateString("pt-BR", { day: "numeric", month: "short" })}` : ""}
          </p>
        </div>
      )}
    </div>
  );
}

function weightDeltaText(w: Analysis["weights"]) {
  if (w.length < 2) return "atualize no perfil";
  const d = w[w.length - 1].kg - w[0].kg;
  if (Math.abs(d) < 0.05) return "estável no período";
  return `${d > 0 ? "+" : "−"}${Math.abs(d).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} kg no período`;
}

const TONES = {
  emerald: "bg-emerald-50 text-emerald-600",
  orange: "bg-orange-50 text-orange-600",
  amber: "bg-amber-50 text-amber-600",
  violet: "bg-violet-50 text-violet-600",
  sky: "bg-sky-50 text-sky-600",
  stone: "bg-stone-100 text-stone-500",
};

function Kpi({
  icon,
  tone,
  label,
  value,
  unit,
  hint,
}: {
  icon: React.ReactNode;
  tone: keyof typeof TONES;
  label: string;
  value: string;
  unit: string;
  hint: string;
}) {
  return (
    <div className="min-w-0 rounded-3xl bg-white p-4 ring-1 ring-stone-200/70">
      <div className="flex items-center gap-2">
        <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${TONES[tone]}`}>{icon}</span>
        <span className="truncate text-xs font-medium text-stone-500">{label}</span>
      </div>
      <p className="mt-2.5 truncate text-2xl font-semibold tracking-tight tabular-nums text-stone-900">
        {value} {unit && <span className="text-sm font-normal text-stone-400">{unit}</span>}
      </p>
      <p className="mt-0.5 truncate text-xs text-stone-400">{hint}</p>
    </div>
  );
}

function ConsumptionChart({ a }: { a: Analysis }) {
  const weekly = a.days.length > 45;
  const bars = weekly
    ? weeklyBuckets(a.days).map((w) => ({
        label: shortDate(w.start),
        title: `${shortDate(w.start)} a ${shortDate(w.end)} (média de ${w.logged} ${w.logged === 1 ? "dia" : "dias"})`,
        eaten: w.eaten,
        target: w.target,
        status: w.status,
      }))
    : a.days.map((d) => ({
        label: shortDate(d.date),
        title: d.date.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit" }),
        eaten: d.eaten,
        target: d.target,
        status: d.status,
      }));
  const [sel, setSel] = useState(bars.length - 1);
  const selected = bars[Math.min(sel, bars.length - 1)];
  const max = Math.max(...bars.map((b) => Math.max(b.eaten ?? 0, b.target))) * 1.08 || 1;
  const labelEvery = Math.ceil(bars.length / 7);

  return (
    <div>
      <div className="mb-4 flex min-h-12 flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs text-stone-400 first-letter:uppercase">{selected.title}</p>
          <p className="text-lg font-semibold tabular-nums">
            {selected.eaten == null ? "Sem registro" : `${fmt(selected.eaten)} kcal`}
            <span className="ml-1.5 text-sm font-normal text-stone-400">de {fmt(selected.target)}</span>
          </p>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${STATUS_STYLE[selected.status].chip}`}>
          {STATUS_STYLE[selected.status].label}
        </span>
      </div>
      <div className="flex h-44 items-end gap-[3px] sm:gap-1.5">
        {bars.map((b, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setSel(i)}
            onMouseEnter={() => setSel(i)}
            aria-label={`${b.title}: ${b.eaten == null ? "sem registro" : `${fmt(b.eaten)} kcal`}`}
            className="relative flex h-full min-w-0 flex-1 items-end"
          >
            {/* marcador da meta */}
            <span
              className="absolute inset-x-0 z-10 h-0.5 rounded-full bg-stone-800/70"
              style={{ bottom: `${(b.target / max) * 100}%` }}
            />
            <span
              className={`w-full rounded-t-md transition-opacity ${i === sel ? "opacity-100" : "opacity-75"}`}
              style={{
                height: b.eaten == null ? "6px" : `${Math.max(2, ((b.eaten ?? 0) / max) * 100)}%`,
                background: STATUS_STYLE[b.status].color,
              }}
            />
          </button>
        ))}
      </div>
      <div className="mt-2 flex gap-[3px] sm:gap-1.5">
        {bars.map((b, i) => (
          <span key={i} className="min-w-0 flex-1 overflow-visible whitespace-nowrap text-center text-[10px] text-stone-400">
            {i % labelEvery === 0 ? b.label : ""}
          </span>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-stone-500">
        {(["on", "over", "under", "none"] as DayStatus[]).map((st) => (
          <span key={st} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: STATUS_STYLE[st].color }} />
            {STATUS_STYLE[st].label}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-3 rounded-full bg-stone-800/70" /> Meta do dia
        </span>
      </div>
      {weekly && <p className="mt-2 text-xs text-stone-400">Período longo: cada barra é a média de uma semana.</p>}
    </div>
  );
}

function MacroSplit({ a }: { a: Analysis }) {
  const rows = [
    { key: "protein", label: "Proteína", color: "#0d9488", ...a.macros.protein },
    { key: "carbs", label: "Carboidratos", color: "#d97706", ...a.macros.carbs },
    { key: "fat", label: "Gorduras", color: "#7c3aed", ...a.macros.fat },
  ];
  const hasData = rows.some((r) => r.grams > 0);
  if (!hasData) return <p className="text-sm text-stone-400">Sem dados de macronutrientes no período.</p>;
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full bg-stone-100">
        {rows.map((r) => (
          <div key={r.key} style={{ width: `${r.pct * 100}%`, background: r.color }} />
        ))}
      </div>
      <p className="mt-2 text-xs text-stone-400">Parte das calorias que veio de cada macronutriente</p>
      <div className="mt-5 space-y-4">
        {rows.map((r) => {
          const pct = r.target ? Math.min(1, r.grams / r.target) : 0;
          return (
            <div key={r.key}>
              <div className="flex items-baseline justify-between text-sm">
                <span className="inline-flex items-center gap-2 font-medium text-stone-700">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: r.color }} />
                  {r.label}
                  <span className="font-normal text-stone-400">{Math.round(r.pct * 100)}%</span>
                </span>
                <span className="tabular-nums text-stone-500">
                  {fmt(r.grams)} / {fmt(r.target)} g
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-stone-100">
                <div className="h-full rounded-full" style={{ width: `${pct * 100}%`, background: r.color }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function WeekdayChart({ a }: { a: Analysis }) {
  const max = Math.max(...a.weekdays.map((w) => w.avg), a.energy.target) * 1.08 || 1;
  const targetPos = (a.energy.target / max) * 100;
  if (a.logged.length === 0) return <p className="text-sm text-stone-400">Sem refeições no período.</p>;
  return (
    <div>
      <div className="relative flex h-40 items-end gap-2">
        <span
          className="pointer-events-none absolute inset-x-0 border-t border-dashed border-stone-300"
          style={{ bottom: `${targetPos}%` }}
        />
        {a.weekdays.map((w) => (
          <div key={w.label} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end">
            {w.count > 0 && <span className="mb-1 text-[10px] tabular-nums text-stone-400">{fmt(w.avg)}</span>}
            <div
              className="w-full rounded-t-lg bg-emerald-400/80"
              style={{ height: w.count ? `${(w.avg / max) * 100}%` : "4px", opacity: w.count ? 1 : 0.3 }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        {a.weekdays.map((w) => (
          <span key={w.label} className="min-w-0 flex-1 text-center text-xs text-stone-500">
            {w.label}
          </span>
        ))}
      </div>
      <p className="mt-3 text-xs text-stone-400">Média dos dias com registro · linha tracejada = meta base ({fmt(a.energy.target)} kcal)</p>
    </div>
  );
}

function WeightChart({ a }: { a: Analysis }) {
  const w = a.weights;
  if (w.length < 2) {
    return (
      <div className="flex items-center gap-4">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-stone-100 text-stone-400">
          <Scale className="h-6 w-6" />
        </span>
        <p className="text-sm text-stone-500">
          {w.length === 1 ? `Último registro: ${w[0].kg.toLocaleString("pt-BR")} kg. ` : ""}
          Atualize seu peso no perfil sempre que se pesar para ver a evolução aqui.
        </p>
      </div>
    );
  }
  const W = 320;
  const H = 120;
  const kgs = w.map((p) => p.kg);
  const min = Math.min(...kgs) - 0.5;
  const max = Math.max(...kgs) + 0.5;
  const t0 = w[0].date.getTime();
  const t1 = w[w.length - 1].date.getTime() || t0 + 1;
  const x = (t: number) => (t1 === t0 ? W / 2 : ((t - t0) / (t1 - t0)) * (W - 16) + 8);
  const y = (kg: number) => H - 8 - ((kg - min) / (max - min)) * (H - 16);
  const points = w.map((p) => `${x(p.date.getTime())},${y(p.kg)}`).join(" ");
  const delta = kgs[kgs.length - 1] - kgs[0];
  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between">
        <p className="text-2xl font-semibold tabular-nums">
          {kgs[kgs.length - 1].toLocaleString("pt-BR")} <span className="text-sm font-normal text-stone-400">kg</span>
        </p>
        <p className={`text-sm font-medium ${delta <= 0 ? "text-emerald-600" : "text-amber-600"}`}>
          {delta > 0 ? "+" : delta < 0 ? "−" : ""}
          {Math.abs(delta).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} kg
        </p>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-32 w-full" preserveAspectRatio="none" aria-hidden>
        <polyline points={points} fill="none" stroke="#059669" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="mt-1 flex justify-between text-xs text-stone-400">
        <span>{shortDate(w[0].date)}</span>
        <span>{shortDate(w[w.length - 1].date)}</span>
      </div>
    </div>
  );
}
