"use client";

import { useState } from "react";
import { Footprints, Trash2 } from "lucide-react";
import { Sheet } from "./Sheet";
import { ErrorBox, Spinner, inputClass, primaryButton } from "./ui";
import { STEPS_BASELINE, STEPS_GOAL, saveSteps, stepsCalories, stepsDistanceKm } from "@/lib/steps";
import { dayLabel, fmt } from "@/lib/dates";
import type { Profile } from "@/lib/types";

const km = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const QUICK_ADD = [500, 1000, 2000, 5000];

/** Cartão de passos do dia (na tela Hoje). */
export function StepsCard({
  steps,
  profile,
  onOpen,
}: {
  steps: number;
  profile: Profile;
  onOpen: () => void;
}) {
  if (!steps) {
    return (
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full items-center gap-4 rounded-2xl border-2 border-dashed border-stone-200 bg-white/50 p-3 text-left transition hover:border-stone-300 hover:bg-white"
      >
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-600">
          <Footprints className="h-6 w-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium text-stone-700">Passos do dia</span>
          <span className="block text-sm text-stone-400">Opcional: anote quantos passos você deu</span>
        </span>
      </button>
    );
  }
  const kcal = stepsCalories(steps, profile);
  const pct = Math.min(100, (steps / STEPS_GOAL) * 100);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full items-center gap-4 rounded-2xl bg-white p-3 text-left ring-1 ring-stone-200/70 transition hover:ring-stone-300"
    >
      <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-600">
        <Footprints className="h-6 w-6" />
      </span>
      <span className="block min-w-0 flex-1">
        <span className="block text-xs font-medium text-stone-400">Passos · {km(stepsDistanceKm(steps, profile))} km</span>
        <span className="mt-0.5 block text-[15px] font-semibold tabular-nums text-stone-800">
          {fmt(steps)} <span className="font-normal text-stone-400">/ {fmt(STEPS_GOAL)}</span>
        </span>
        <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-stone-100">
          <span className="block h-full rounded-full bg-sky-500" style={{ width: `${pct}%` }} />
        </span>
      </span>
      <span className="shrink-0 pr-1 text-right">
        <span className="block text-lg font-semibold tabular-nums text-sky-600">{kcal > 0 ? `−${fmt(kcal)}` : "0"}</span>
        <span className="block text-xs text-stone-400">kcal</span>
      </span>
    </button>
  );
}

/** Painel para registrar o total de passos de um dia. */
export function StepsSheet(props: {
  open: boolean;
  day: Date;
  current: number;
  userId: string;
  profile: Profile;
  onClose: () => void;
  onChanged: () => void;
}) {
  return (
    <Sheet open={props.open} onClose={props.onClose} title="Passos do dia">
      <StepsContent {...props} />
    </Sheet>
  );
}

function StepsContent({
  day,
  current,
  userId,
  profile,
  onClose,
  onChanged,
}: {
  day: Date;
  current: number;
  userId: string;
  profile: Profile;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [value, setValue] = useState(current ? String(current) : "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const steps = Math.max(0, Math.round(Number(value.replace(/\D/g, "")) || 0));
  const kcal = stepsCalories(steps, profile);
  const tooMany = steps > 100000;

  async function save(n: number) {
    setSaving(true);
    setError(null);
    try {
      await saveSteps(userId, day, n, profile);
      onChanged();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao salvar.");
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-stone-500 first-letter:uppercase">{dayLabel(day)}</p>

      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-stone-700">Total de passos do dia</span>
        <input
          className={`${inputClass} text-2xl font-semibold tabular-nums`}
          inputMode="numeric"
          placeholder="Ex.: 8000"
          value={value}
          onChange={(e) => setValue(e.target.value.replace(/\D/g, ""))}
          autoFocus
        />
      </label>

      <div className="grid grid-cols-4 gap-2">
        {QUICK_ADD.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setValue(String(steps + n))}
            className="rounded-xl bg-white py-2.5 text-sm font-semibold text-sky-700 ring-1 ring-sky-200 transition hover:bg-sky-50"
          >
            +{fmt(n)}
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-sky-50 px-4 py-3 ring-1 ring-sky-100">
        <p className="text-xs font-medium uppercase tracking-wide text-sky-700/70">
          {fmt(steps)} passos ≈ {km(stepsDistanceKm(steps, profile))} km
        </p>
        <p className="mt-0.5 text-2xl font-semibold tabular-nums text-sky-950">
          {kcal > 0 ? `−${fmt(kcal)}` : "0"} <span className="text-sm font-normal text-sky-800/60">kcal extras</span>
        </p>
        <p className="mt-1 text-xs leading-relaxed text-sky-900/70">
          Os primeiros {fmt(STEPS_BASELINE)} passos já estão no seu gasto diário (atividades do dia a dia). O que passar
          disso soma ao gasto e à meta do dia, como um exercício.
        </p>
      </div>

      <ul className="space-y-1.5 px-1 text-xs leading-relaxed text-stone-500">
        <li>📱 O número está no app Saúde (iPhone), Google Fit, Samsung Health ou no seu relógio.</li>
        <li>
          🚶 Se você já registrou uma caminhada ou corrida como exercício, desconte esses passos para não contar duas
          vezes.
        </li>
      </ul>

      <ErrorBox message={tooMany ? "Confira o número: mais de 100 mil passos em um dia?" : error} />
      <button type="button" className={primaryButton} disabled={saving || tooMany} onClick={() => save(steps)}>
        {saving && <Spinner className="h-4 w-4" />} Salvar passos
      </button>
      {current > 0 && (
        <button
          type="button"
          disabled={saving}
          onClick={() => save(0)}
          className="flex w-full items-center justify-center gap-2 rounded-xl py-2 text-sm font-medium text-rose-600 hover:bg-rose-50"
        >
          <Trash2 className="h-4 w-4" /> Apagar passos deste dia
        </button>
      )}
    </div>
  );
}
