"use client";

import { useMemo, useState } from "react";
import { Minus, Plus, Search, X } from "lucide-react";
import { inputClass, primaryButton } from "./ui";
import { FOODS, formatQty, nutrients, searchFoods, type Food } from "@/lib/foods";
import type { MealItem } from "@/lib/types";
import { fmt } from "@/lib/dates";

interface Selected {
  key: string;
  food: Food;
  qty: number;
}

/** Converte um alimento já registrado (ex.: de um prato aprendido) em "1 porção" ajustável */
function fromItem(it: MealItem, i: number): Selected {
  return {
    key: `prev-${i}-${it.name}`,
    food: {
      name: it.name,
      portion: it.portion || "porção",
      grams: 100, // valores abaixo já são da porção inteira
      kcal: Number(it.calories) || 0,
      p: Number(it.protein_g) || 0,
      c: Number(it.carbs_g) || 0,
      f: Number(it.fat_g) || 0,
    },
    qty: 1,
  };
}

export function ManualPicker({
  photoUrl,
  notice,
  initial,
  submitLabel = "Continuar",
  onDone,
}: {
  photoUrl?: string;
  notice?: string | null;
  /** alimentos que já começam selecionados */
  initial?: MealItem[];
  submitLabel?: string;
  onDone: (items: MealItem[]) => void;
}) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Selected[]>(() => (initial ?? []).map(fromItem));
  const [customName, setCustomName] = useState("");
  const [customKcal, setCustomKcal] = useState("");
  const [showCustom, setShowCustom] = useState(false);

  const results = useMemo(() => searchFoods(query, query ? 30 : FOODS.length), [query]);

  function add(food: Food) {
    setSelected((list) => {
      const existing = list.find((s) => s.food === food);
      if (existing) return list.map((s) => (s === existing ? { ...s, qty: s.qty + 1 } : s));
      return [...list, { key: `${food.name}-${list.length}-${Date.now()}`, food, qty: 1 }];
    });
  }

  function change(key: string, delta: number) {
    setSelected((list) =>
      list.map((s) => (s.key === key ? { ...s, qty: Math.max(0.5, Math.round((s.qty + delta) * 2) / 2) } : s)),
    );
  }

  function remove(key: string) {
    setSelected((list) => list.filter((s) => s.key !== key));
  }

  function addCustom() {
    const kcal = Number(customKcal.replace(",", "."));
    if (!customName.trim() || !(kcal > 0)) return;
    // alimento "1 porção" com as kcal informadas
    const food: Food = { name: customName.trim(), portion: "porção", grams: 100, kcal, p: 0, c: 0, f: 0 };
    setSelected((list) => [...list, { key: `custom-${Date.now()}`, food, qty: 1 }]);
    setCustomName("");
    setCustomKcal("");
    setShowCustom(false);
  }

  const totals = selected.reduce(
    (acc, s) => {
      const n = nutrients(s.food, s.qty);
      return { kcal: acc.kcal + n.calories };
    },
    { kcal: 0 },
  );

  function finish() {
    onDone(
      selected.map((s) => {
        const n = nutrients(s.food, s.qty);
        const custom = s.key.startsWith("custom-");
        const prev = s.key.startsWith("prev-");
        return {
          name: s.food.name,
          portion: prev
            ? s.qty === 1
              ? s.food.portion
              : `${formatQty(s.qty)}× ${s.food.portion}`
            : custom
              ? `${formatQty(s.qty)} porção${s.qty > 1 ? "ões" : ""}`
              : `${s.qty === 1 ? "1" : `${formatQty(s.qty)}×`} ${s.food.portion} (${fmt(n.grams)} g)`,
          calories: n.calories,
          protein_g: n.protein_g,
          carbs_g: n.carbs_g,
          fat_g: n.fat_g,
        };
      }),
    );
  }

  return (
    <div className="space-y-4">
      {notice && (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800 ring-1 ring-amber-100">{notice}</p>
      )}

      {photoUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photoUrl} alt="Foto da refeição" className="h-36 w-full rounded-2xl object-cover" />
      )}

      {selected.length > 0 && (
        <ul className="divide-y divide-stone-100 rounded-2xl bg-emerald-50/50 ring-1 ring-emerald-100">
          {selected.map((s) => {
            const n = nutrients(s.food, s.qty);
            const custom = s.key.startsWith("custom-");
            const prev = s.key.startsWith("prev-");
            return (
              <li key={s.key} className="flex items-center gap-3 px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-medium text-stone-800">{s.food.name}</p>
                  <p className="text-xs text-stone-500">
                    {prev
                      ? `${s.qty === 1 ? "" : `${formatQty(s.qty)}× `}${s.food.portion}`
                      : `${s.qty === 1 ? "1" : `${formatQty(s.qty)}×`} ${custom ? "porção" : s.food.portion}`}{" "}
                    · {fmt(n.calories)} kcal
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => change(s.key, -0.5)}
                    className="grid h-8 w-8 place-items-center rounded-full bg-white text-stone-600 ring-1 ring-stone-200"
                    aria-label="Diminuir"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-8 text-center text-sm font-semibold tabular-nums">{formatQty(s.qty)}</span>
                  <button
                    type="button"
                    onClick={() => change(s.key, 0.5)}
                    className="grid h-8 w-8 place-items-center rounded-full bg-white text-stone-600 ring-1 ring-stone-200"
                    aria-label="Aumentar"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(s.key)}
                    className="ml-1 grid h-8 w-8 place-items-center rounded-full text-stone-400 hover:bg-white hover:text-rose-600"
                    aria-label="Remover"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
        <input
          className={`${inputClass} pl-10`}
          placeholder="Buscar alimento (ex.: arroz, frango, banana)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <ul className="max-h-64 overflow-y-auto rounded-2xl ring-1 ring-stone-200">
        {results.map((f) => (
          <li key={f.name} className="border-b border-stone-100 last:border-0">
            <button
              type="button"
              onClick={() => add(f)}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-stone-50"
            >
              <span className="min-w-0">
                <span className="block truncate text-[15px] text-stone-800">{f.name}</span>
                <span className="block text-xs text-stone-400">
                  1 {f.portion} ({f.grams} g) · {fmt(nutrients(f, 1).calories)} kcal
                </span>
              </span>
              <Plus className="h-4 w-4 shrink-0 text-emerald-600" />
            </button>
          </li>
        ))}
        {results.length === 0 && (
          <li className="px-4 py-6 text-center text-sm text-stone-400">Nada encontrado para “{query}”.</li>
        )}
      </ul>

      {showCustom ? (
        <div className="space-y-2 rounded-2xl bg-stone-50 p-3 ring-1 ring-stone-200">
          <input
            className={inputClass}
            placeholder="Nome do alimento"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
          />
          <div className="flex gap-2">
            <input
              className={inputClass}
              inputMode="numeric"
              placeholder="Calorias (kcal)"
              value={customKcal}
              onChange={(e) => setCustomKcal(e.target.value.replace(/[^\d,.]/g, ""))}
            />
            <button
              type="button"
              onClick={addCustom}
              className="shrink-0 rounded-xl bg-stone-900 px-4 text-sm font-semibold text-white"
            >
              Adicionar
            </button>
          </div>
          <p className="px-1 text-xs text-stone-400">Dica: o rótulo da embalagem mostra as calorias por porção.</p>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setShowCustom(true)}
          className="w-full text-center text-sm font-medium text-emerald-700 hover:underline"
        >
          Não achou? Adicione com as calorias do rótulo
        </button>
      )}

      <button type="button" className={primaryButton} disabled={selected.length === 0} onClick={finish}>
        {submitLabel} · {fmt(totals.kcal)} kcal
      </button>
    </div>
  );
}
