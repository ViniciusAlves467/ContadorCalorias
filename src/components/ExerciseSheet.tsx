"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, Flame, Search, Trash2 } from "lucide-react";
import { Sheet } from "./Sheet";
import { ErrorBox, Spinner, inputClass, primaryButton } from "./ui";
import { supabase } from "@/lib/supabase";
import {
  ACTIVITIES,
  DURATION_PRESETS,
  INTENSITY_OPTIONS,
  exerciseCalories,
  findActivity,
  type Activity,
  type Intensity,
} from "@/lib/exercises";
import { normalize } from "@/lib/foods";
import { fmt, isSameDay, toLocalInputValue } from "@/lib/dates";
import type { Exercise } from "@/lib/types";

interface Props {
  open: boolean;
  /** exercício existente para editar; null = novo */
  exercise: Exercise | null;
  day: Date;
  weightKg: number;
  onClose: () => void;
  onChanged: () => void;
}

export function ExerciseSheet(props: Props) {
  return (
    <Sheet
      open={props.open}
      onClose={props.onClose}
      title={props.exercise ? props.exercise.name : "Novo exercício"}
    >
      <ExerciseContent key={props.exercise?.id ?? "novo"} {...props} />
    </Sheet>
  );
}

const GROUPS: Activity["group"][] = ["Academia", "Cardio", "Esportes", "Outros"];

function ExerciseContent({ exercise, day, weightKg, onClose, onChanged }: Props) {
  const initialActivity = exercise ? findActivity(exercise.activity) ?? null : null;
  const [activity, setActivity] = useState<Activity | null>(initialActivity);
  const [query, setQuery] = useState("");
  const [intensity, setIntensity] = useState<Intensity>(exercise?.intensity ?? "moderate");
  const [minutes, setMinutes] = useState(String(exercise?.duration_min ?? 30));
  const [when, setWhen] = useState(() => {
    if (exercise) return toLocalInputValue(new Date(exercise.done_at));
    const now = new Date();
    const d = isSameDay(day, now)
      ? now
      : new Date(day.getFullYear(), day.getMonth(), day.getDate(), now.getHours(), now.getMinutes());
    return toLocalInputValue(d);
  });
  const [busy, setBusy] = useState<"save" | "delete" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = normalize(query.trim());
    return q ? ACTIVITIES.filter((a) => normalize(a.name).includes(q)) : ACTIVITIES;
  }, [query]);

  const mins = Number(minutes) || 0;
  const met = activity ? activity.met[intensity] : 0;
  const kcal = activity ? exerciseCalories(met, weightKg, mins) : 0;

  async function save() {
    if (!activity) return;
    if (!(mins >= 1 && mins <= 1440)) return setError("Informe a duração em minutos.");
    setBusy("save");
    setError(null);
    const row = {
      done_at: new Date(when).toISOString(),
      activity: activity.key,
      name: activity.name,
      intensity,
      duration_min: Math.round(mins),
      met,
      weight_kg: weightKg,
      calories: kcal,
    };
    const { error: err } = exercise
      ? await supabase.from("cc_exercises").update(row).eq("id", exercise.id)
      : await supabase.from("cc_exercises").insert(row);
    setBusy(null);
    if (err) return setError("Não foi possível salvar: " + err.message);
    onChanged();
    onClose();
  }

  async function remove() {
    if (!exercise) return;
    if (!confirmDelete) return setConfirmDelete(true);
    setBusy("delete");
    const { error: err } = await supabase.from("cc_exercises").delete().eq("id", exercise.id);
    setBusy(null);
    if (err) return setError("Não foi possível excluir: " + err.message);
    onChanged();
    onClose();
  }

  // Passo 1: escolher a atividade
  if (!activity) {
    return (
      <div className="space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            className={`${inputClass} pl-10`}
            placeholder="Buscar (ex.: corrida, futebol, musculação)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        {GROUPS.map((group) => {
          const items = filtered.filter((a) => a.group === group);
          if (!items.length) return null;
          return (
            <div key={group}>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-400">{group}</h3>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {items.map((a) => (
                  <button
                    key={a.key}
                    type="button"
                    onClick={() => setActivity(a)}
                    className="flex items-center gap-2.5 rounded-2xl bg-stone-50 px-3 py-3 text-left ring-1 ring-stone-200 transition hover:bg-white hover:ring-emerald-300"
                  >
                    <span className="text-2xl leading-none" aria-hidden>
                      {a.emoji}
                    </span>
                    <span className="text-sm font-medium leading-tight text-stone-700">{a.name}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <p className="py-6 text-center text-sm text-stone-400">Nenhuma atividade encontrada.</p>
        )}
      </div>
    );
  }

  // Passo 2: intensidade, duração e horário
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-orange-50 text-2xl ring-1 ring-orange-100" aria-hidden>
          {activity.emoji}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-semibold">{activity.name}</p>
          {!exercise && (
            <button
              type="button"
              onClick={() => setActivity(null)}
              className="inline-flex items-center gap-1 text-sm text-stone-500 hover:text-stone-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Trocar atividade
            </button>
          )}
        </div>
      </div>

      <div>
        <p className="mb-2 text-sm font-medium text-stone-700">Intensidade</p>
        <div className="grid grid-cols-3 gap-2">
          {INTENSITY_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setIntensity(opt.value)}
              aria-pressed={intensity === opt.value}
              className={`rounded-2xl px-3 py-3 text-left ring-1 transition ${
                intensity === opt.value
                  ? "bg-orange-50 ring-2 ring-orange-400"
                  : "bg-stone-50 ring-stone-200 hover:bg-white"
              }`}
            >
              <span className={`block text-[15px] font-semibold ${intensity === opt.value ? "text-orange-800" : "text-stone-800"}`}>
                {opt.label}
              </span>
              <span className="mt-0.5 block text-xs leading-snug text-stone-500">{opt.description}</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2 text-sm font-medium text-stone-700">Duração</p>
        <div className="flex flex-wrap gap-2">
          {DURATION_PRESETS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMinutes(String(m))}
              className={`rounded-full px-4 py-2 text-sm font-medium ring-1 transition ${
                mins === m ? "bg-stone-900 text-white ring-stone-900" : "bg-white text-stone-600 ring-stone-200 hover:bg-stone-50"
              }`}
            >
              {m < 60 ? `${m} min` : m === 60 ? "1h" : "1h30"}
            </button>
          ))}
        </div>
        <label className="mt-3 flex items-center gap-3">
          <input
            className={`${inputClass.replace("w-full", "w-28")}`}
            inputMode="numeric"
            value={minutes}
            onChange={(e) => setMinutes(e.target.value.replace(/[^\d]/g, ""))}
            aria-label="Minutos"
          />
          <span className="text-sm text-stone-500">minutos</span>
        </label>
      </div>

      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-stone-700">Quando</span>
        <input className={inputClass} type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
      </label>

      <div className="flex items-center gap-3 rounded-2xl bg-orange-50 px-4 py-4 ring-1 ring-orange-100">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-orange-500 text-white">
          <Flame className="h-5 w-5" />
        </span>
        <div>
          <p className="text-sm text-orange-800/80">Gasto estimado</p>
          <p className="text-2xl font-semibold tabular-nums text-orange-900">≈ {fmt(kcal)} kcal</p>
        </div>
      </div>
      <p className="-mt-3 px-1 text-xs leading-relaxed text-stone-400">
        Cálculo: MET da atividade ({met.toLocaleString("pt-BR")}) × seu peso ({fmt(weightKg)} kg) × tempo,
        descontando o que você já gastaria em repouso. É uma estimativa.
      </p>

      <ErrorBox message={error} />

      <div className="flex gap-3">
        {exercise && (
          <button
            type="button"
            onClick={remove}
            disabled={busy !== null}
            className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-3.5 text-[15px] font-semibold ring-1 transition ${
              confirmDelete
                ? "bg-rose-600 text-white ring-rose-600 hover:bg-rose-700"
                : "bg-white text-rose-600 ring-rose-200 hover:bg-rose-50"
            }`}
          >
            {busy === "delete" ? <Spinner className="h-4 w-4" /> : <Trash2 className="h-4 w-4" />}
            {confirmDelete ? "Confirmar" : "Excluir"}
          </button>
        )}
        <button type="button" onClick={save} disabled={busy !== null || mins < 1} className={primaryButton}>
          {busy === "save" && <Spinner className="h-4 w-4" />} {exercise ? "Salvar" : "Registrar exercício"}
        </button>
      </div>
    </div>
  );
}
