"use client";

import { inputClass } from "./ui";
import { MEAL_TYPE_LABEL, type MealItem, type MealType } from "@/lib/types";
import { fmt } from "@/lib/dates";

export interface MealDraft {
  name: string;
  meal_type: MealType;
  eaten_at: string; // valor datetime-local
  calories: string;
  protein_g: string;
  carbs_g: string;
  fat_g: string;
}

export function MealFields({
  draft,
  onChange,
}: {
  draft: MealDraft;
  onChange: (d: MealDraft) => void;
}) {
  const set = (patch: Partial<MealDraft>) => onChange({ ...draft, ...patch });
  return (
    <div className="space-y-3">
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-stone-700">Nome</span>
        <input className={inputClass} value={draft.name} onChange={(e) => set({ name: e.target.value })} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-stone-700">Refeição</span>
          <select
            className={inputClass}
            value={draft.meal_type}
            onChange={(e) => set({ meal_type: e.target.value as MealType })}
          >
            {(Object.keys(MEAL_TYPE_LABEL) as MealType[]).map((t) => (
              <option key={t} value={t}>
                {MEAL_TYPE_LABEL[t]}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-stone-700">Horário</span>
          <input
            className={inputClass}
            type="datetime-local"
            value={draft.eaten_at}
            onChange={(e) => set({ eaten_at: e.target.value })}
          />
        </label>
      </div>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-stone-700">Calorias (kcal)</span>
        <input
          className={`${inputClass} text-lg font-semibold`}
          inputMode="numeric"
          value={draft.calories}
          onChange={(e) => set({ calories: e.target.value.replace(/[^\d]/g, "") })}
        />
      </label>
      <div className="grid grid-cols-3 gap-3">
        {(
          [
            ["protein_g", "Proteína (g)"],
            ["carbs_g", "Carbo (g)"],
            ["fat_g", "Gordura (g)"],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="block">
            <span className="mb-1.5 block text-xs font-medium text-stone-500">{label}</span>
            <input
              className={inputClass}
              inputMode="decimal"
              value={draft[key]}
              onChange={(e) => set({ [key]: e.target.value } as Partial<MealDraft>)}
            />
          </label>
        ))}
      </div>
    </div>
  );
}

export function ItemsList({ items }: { items: MealItem[] }) {
  if (!items.length) return null;
  return (
    <ul className="divide-y divide-stone-100 rounded-2xl bg-stone-50 ring-1 ring-stone-200/70">
      {items.map((it, i) => (
        <li key={i} className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-[15px] font-medium text-stone-800">{it.name}</p>
            <p className="text-xs text-stone-500">{it.portion}</p>
          </div>
          <span className="shrink-0 text-sm font-semibold tabular-nums text-stone-700">
            {fmt(it.calories)} kcal
          </span>
        </li>
      ))}
    </ul>
  );
}

export function ConfidenceBadge({ value }: { value: string | null }) {
  if (!value) return null;
  if (value === "aprendido") {
    return (
      <span className="inline-flex items-center rounded-full bg-violet-50 px-2.5 py-1 text-xs font-medium text-violet-700 ring-1 ring-violet-200">
        Reconhecido pelo app
      </span>
    );
  }
  if (value === "rotulo") {
    return (
      <span className="inline-flex items-center rounded-full bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-700 ring-1 ring-sky-200">
        Lido do rótulo
      </span>
    );
  }
  if (value === "manual") {
    return (
      <span className="inline-flex items-center rounded-full bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-600 ring-1 ring-stone-200">
        Registro manual
      </span>
    );
  }
  const styles: Record<string, string> = {
    alta: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    média: "bg-amber-50 text-amber-700 ring-amber-200",
    baixa: "bg-rose-50 text-rose-700 ring-rose-200",
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${styles[value] ?? styles["média"]}`}>
      Confiança {value}
    </span>
  );
}

export function parseNum(v: string): number | null {
  if (!v.trim()) return null;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}
