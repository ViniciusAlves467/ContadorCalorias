"use client";

import { ChevronRight, Sparkles } from "lucide-react";
import { similarityLevel, type Suggestion } from "@/lib/foodlib";
import { fmt } from "@/lib/dates";

/** Lista de pratos parecidos com a foto, vindos do que a família ensinou */
export function FoodSuggestions({
  suggestions,
  onPick,
}: {
  suggestions: Suggestion[];
  onPick?: (s: Suggestion) => void;
}) {
  return (
    <ul className="space-y-2">
      {suggestions.map((s, i) => {
        const level = similarityLevel(s.similarity);
        const content = (
          <>
            <span
              className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
                i === 0 ? "bg-violet-100 text-violet-700" : "bg-stone-100 text-stone-500"
              }`}
            >
              <Sparkles className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold text-stone-900 first-letter:uppercase">
                {s.label}
              </span>
              <span className="mt-0.5 block truncate text-xs text-stone-500">
                {s.items.length ? s.items.map((it) => it.name).join(", ") : "—"}
              </span>
              <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${level.tone}`}>
                  {level.label} · {Math.round(s.similarity * 100)}%
                </span>
              </span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block text-lg font-semibold tabular-nums">{fmt(s.calories)}</span>
              <span className="block text-xs text-stone-400">kcal</span>
            </span>
            {onPick && <ChevronRight className="h-4 w-4 shrink-0 text-stone-300" />}
          </>
        );
        return (
          <li key={s.label}>
            {onPick ? (
              <button
                type="button"
                onClick={() => onPick(s)}
                className={`flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left ring-1 transition hover:ring-violet-300 ${
                  i === 0 ? "ring-2 ring-violet-200" : "ring-stone-200"
                }`}
              >
                {content}
              </button>
            ) : (
              <div className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-stone-200">{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
