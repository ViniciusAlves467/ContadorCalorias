"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Sheet } from "./Sheet";
import { ConfidenceBadge, ItemsList, MealFields, parseNum, type MealDraft } from "./MealFields";
import { ErrorBox, Spinner, primaryButton } from "./ui";
import { PHOTO_BUCKET, supabase } from "@/lib/supabase";
import type { Meal } from "@/lib/types";
import { toLocalInputValue } from "@/lib/dates";

interface Props {
  meal: Meal | null;
  photoUrl?: string;
  onClose: () => void;
  onChanged: () => void;
}

export function MealDetailSheet(props: Props) {
  return (
    <Sheet open={!!props.meal} onClose={props.onClose} title={props.meal?.name ?? "Refeição"}>
      {props.meal && <MealDetail key={props.meal.id} {...props} meal={props.meal} />}
    </Sheet>
  );
}

function MealDetail({ meal, photoUrl, onClose, onChanged }: Props & { meal: Meal }) {
  const [draft, setDraft] = useState<MealDraft>(() => ({
    name: meal.name,
    meal_type: meal.meal_type,
    eaten_at: toLocalInputValue(new Date(meal.eaten_at)),
    calories: String(meal.calories),
    protein_g: meal.protein_g?.toString() ?? "",
    carbs_g: meal.carbs_g?.toString() ?? "",
    fat_g: meal.fat_g?.toString() ?? "",
  }));
  const [busy, setBusy] = useState<"save" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function save() {
    const calories = parseNum(draft.calories);
    if (calories === null) return setError("Informe as calorias.");
    setBusy("save");
    const { error: err } = await supabase
      .from("cc_meals")
      .update({
        name: draft.name.trim() || meal.name,
        meal_type: draft.meal_type,
        eaten_at: new Date(draft.eaten_at).toISOString(),
        calories: Math.round(calories),
        protein_g: parseNum(draft.protein_g),
        carbs_g: parseNum(draft.carbs_g),
        fat_g: parseNum(draft.fat_g),
      })
      .eq("id", meal.id);
    setBusy(null);
    if (err) return setError("Não foi possível salvar: " + err.message);
    onChanged();
    onClose();
  }

  async function remove() {
    if (!confirmDelete) return setConfirmDelete(true);
    setBusy("delete");
    const { error: err } = await supabase.from("cc_meals").delete().eq("id", meal.id);
    if (!err && meal.photo_path) {
      await supabase.storage.from(PHOTO_BUCKET).remove([meal.photo_path]);
    }
    setBusy(null);
    if (err) return setError("Não foi possível excluir: " + err.message);
    onChanged();
    onClose();
  }

  return (
        <div className="space-y-5">
          {photoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photoUrl} alt={meal.name} className="aspect-[4/3] w-full rounded-2xl object-cover" />
          )}
          <div className="flex flex-wrap items-center gap-2">
            <ConfidenceBadge value={meal.confidence} />
            {meal.note && (
              <span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs text-stone-600">“{meal.note}”</span>
            )}
          </div>
          <ItemsList items={meal.items ?? []} />
          {meal.ai_notes && <p className="text-sm leading-relaxed text-stone-500">{meal.ai_notes}</p>}
          <MealFields draft={draft} onChange={setDraft} />
          <ErrorBox message={error} />
          <div className="flex gap-3">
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
            <button type="button" onClick={save} disabled={busy !== null} className={primaryButton}>
              {busy === "save" && <Spinner className="h-4 w-4" />} Salvar
            </button>
          </div>
        </div>
  );
}
