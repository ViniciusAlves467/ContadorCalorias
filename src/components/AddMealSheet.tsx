"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, ListChecks, PencilLine, RotateCcw, Sparkles } from "lucide-react";
import { Sheet } from "./Sheet";
import { ConfidenceBadge, ItemsList, MealFields, parseNum, type MealDraft } from "./MealFields";
import { ErrorBox, Spinner, inputClass, primaryButton, secondaryButton } from "./ui";
import { AiUnavailableError, analyzeMeal } from "@/lib/api";
import { ManualPicker } from "./ManualPicker";
import { compressImage } from "@/lib/image";
import { PHOTO_BUCKET, supabase } from "@/lib/supabase";
import { guessMealType, type MealAnalysis, type MealItem } from "@/lib/types";
import { isSameDay, toLocalInputValue } from "@/lib/dates";

type Step = "pick" | "describe" | "preview" | "analyzing" | "manual" | "review";

// Lembra (enquanto a página estiver aberta) que a IA não está configurada,
// para ir direto ao modo manual nas próximas refeições.
let aiUnavailable = false;
const AI_OFF_NOTICE =
  "A análise automática por foto não está ativada. Escolha os alimentos e as quantidades abaixo.";

interface Photo {
  blob: Blob;
  base64: string;
  mediaType: string;
  url: string;
}

const LOADING_MESSAGES = [
  "Identificando os alimentos…",
  "Estimando o tamanho das porções…",
  "Calculando calorias e macros…",
  "Quase pronto…",
];

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  day: Date;
  userId: string;
}

export function AddMealSheet(props: Props) {
  // O conteúdo só existe enquanto o painel está aberto, então o estado
  // recomeça do zero a cada abertura.
  return (
    <Sheet open={props.open} onClose={props.onClose} title="Nova refeição">
      <AddMealContent {...props} />
    </Sheet>
  );
}

function AddMealContent({ onClose, onSaved, day, userId }: Props) {
  const [step, setStep] = useState<Step>("pick");
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [note, setNote] = useState("");
  const [analysis, setAnalysis] = useState<MealAnalysis | null>(null);
  const [draft, setDraft] = useState<MealDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [msgIndex, setMsgIndex] = useState(0);
  const [aiOff, setAiOff] = useState(aiUnavailable);
  const [notice, setNotice] = useState<string | null>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.url);
  }, [photo]);

  useEffect(() => {
    if (step !== "analyzing") return;
    const id = setInterval(() => setMsgIndex((i) => Math.min(i + 1, LOADING_MESSAGES.length - 1)), 3500);
    return () => clearInterval(id);
  }, [step]);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      const { blob, base64, mediaType } = await compressImage(file);
      setPhoto({ blob, base64, mediaType, url: URL.createObjectURL(blob) });
      setStep("preview");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível abrir a foto.");
    }
  }

  function mealTime() {
    const now = new Date();
    return isSameDay(day, now)
      ? now
      : new Date(day.getFullYear(), day.getMonth(), day.getDate(), now.getHours(), now.getMinutes());
  }

  function goReview(result: MealAnalysis) {
    const when = mealTime();
    setAnalysis(result);
    setDraft({
      name: result.meal_name,
      meal_type: guessMealType(when),
      eaten_at: toLocalInputValue(when),
      calories: String(Math.round(result.total_calories)),
      protein_g: String(Math.round(result.protein_g)),
      carbs_g: String(Math.round(result.carbs_g)),
      fat_g: String(Math.round(result.fat_g)),
    });
    setStep("review");
  }

  function finishManual(items: MealItem[]) {
    const sum = (k: "calories" | "protein_g" | "carbs_g" | "fat_g") =>
      items.reduce((acc, it) => acc + it[k], 0);
    const names = items.map((it, i) => (i === 0 ? it.name : it.name.charAt(0).toLowerCase() + it.name.slice(1)));
    goReview({
      is_food: true,
      meal_name: names.length > 3 ? `${names.slice(0, 3).join(", ")} e mais` : names.join(", ").replace(/, ([^,]*)$/, " e $1"),
      items,
      total_calories: sum("calories"),
      protein_g: sum("protein_g"),
      carbs_g: sum("carbs_g"),
      fat_g: sum("fat_g"),
      confidence: "manual",
      notes: "",
    });
  }

  function openManual(withNotice: string | null = null) {
    setError(null);
    setNotice(withNotice);
    setStep("manual");
  }

  async function runAnalysis() {
    setError(null);
    setMsgIndex(0);
    setStep("analyzing");
    try {
      const result = await analyzeMeal({
        image: photo?.base64,
        mediaType: photo?.mediaType,
        note: note.trim() || undefined,
      });
      if (!result.is_food) {
        setError("Não encontramos comida nesta foto. Tente outra imagem ou descreva a refeição.");
        setStep(photo ? "preview" : "describe");
        return;
      }
      goReview(result);
    } catch (err) {
      if (err instanceof AiUnavailableError) {
        aiUnavailable = true;
        setAiOff(true);
        openManual(AI_OFF_NOTICE);
        return;
      }
      setError(err instanceof Error ? err.message : "Falha na análise.");
      setStep(photo ? "preview" : "describe");
    }
  }

  async function save() {
    if (!draft || !analysis) return;
    const calories = parseNum(draft.calories);
    if (calories === null) return setError("Informe as calorias.");
    setSaving(true);
    setError(null);
    try {
      let photoPath: string | null = null;
      if (photo) {
        photoPath = `${userId}/${crypto.randomUUID()}.jpg`;
        const { error: upErr } = await supabase.storage
          .from(PHOTO_BUCKET)
          .upload(photoPath, photo.blob, { contentType: "image/jpeg" });
        if (upErr) throw new Error("Falha ao enviar a foto: " + upErr.message);
      }
      const { error: insErr } = await supabase.from("cc_meals").insert({
        name: draft.name.trim() || analysis.meal_name,
        meal_type: draft.meal_type,
        eaten_at: new Date(draft.eaten_at).toISOString(),
        calories: Math.round(calories),
        protein_g: parseNum(draft.protein_g),
        carbs_g: parseNum(draft.carbs_g),
        fat_g: parseNum(draft.fat_g),
        items: analysis.items,
        confidence: analysis.confidence,
        ai_notes: analysis.notes,
        note: note.trim() || null,
        photo_path: photoPath,
      });
      if (insErr) throw new Error("Falha ao salvar: " + insErr.message);
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao salvar.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          handleFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={galleryRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          handleFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {step === "pick" && (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => cameraRef.current?.click()}
            className="flex w-full flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-emerald-200 bg-emerald-50/60 px-6 py-10 text-emerald-800 transition hover:bg-emerald-50"
          >
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-emerald-600 text-white shadow-md shadow-emerald-600/30">
              <Camera className="h-7 w-7" />
            </span>
            <span className="text-base font-semibold">Tirar foto do prato</span>
            <span className="text-sm text-emerald-700/70">
              {aiOff
                ? "Guarde a foto e escolha os alimentos que estão no prato"
                : "A IA identifica os alimentos e estima as calorias"}
            </span>
          </button>
          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={() => galleryRef.current?.click()} className={secondaryButton}>
              <ImagePlus className="h-4 w-4" /> Galeria
            </button>
            {aiOff ? (
              <button type="button" onClick={() => openManual()} className={secondaryButton}>
                <ListChecks className="h-4 w-4" /> Sem foto
              </button>
            ) : (
              <button type="button" onClick={() => setStep("describe")} className={secondaryButton}>
                <PencilLine className="h-4 w-4" /> Descrever
              </button>
            )}
          </div>
          <ErrorBox message={error} />
        </div>
      )}

      {step === "describe" && (
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-stone-700">O que você comeu?</span>
            <textarea
              className={`${inputClass} min-h-28 resize-none`}
              placeholder="Ex.: 1 pão francês com manteiga e um café com leite sem açúcar"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              autoFocus
            />
          </label>
          <ErrorBox message={error} />
          <button type="button" className={primaryButton} disabled={!note.trim()} onClick={runAnalysis}>
            <Sparkles className="h-4 w-4" /> Calcular calorias
          </button>
          <button type="button" className={secondaryButton} onClick={() => openManual()}>
            <ListChecks className="h-4 w-4" /> Escolher alimentos de uma lista
          </button>
        </div>
      )}

      {step === "preview" && photo && (
        <div className="space-y-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo.url} alt="Foto da refeição" className="aspect-[4/3] w-full rounded-2xl object-cover" />
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-stone-700">
              Observação <span className="font-normal text-stone-400">(opcional)</span>
            </span>
            <input
              className={inputClass}
              placeholder="Ex.: comi só metade, refrigerante zero…"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <ErrorBox message={error} />
          {aiOff ? (
            <button type="button" className={primaryButton} onClick={() => openManual()}>
              <ListChecks className="h-4 w-4" /> Escolher alimentos
            </button>
          ) : (
            <>
              <button type="button" className={primaryButton} onClick={runAnalysis}>
                <Sparkles className="h-4 w-4" /> Analisar calorias
              </button>
              <button type="button" className={secondaryButton} onClick={() => openManual()}>
                <ListChecks className="h-4 w-4" /> Escolher alimentos manualmente
              </button>
            </>
          )}
          <button
            type="button"
            className="w-full text-center text-sm font-medium text-stone-500 hover:text-stone-800"
            onClick={() => setStep("pick")}
          >
            <RotateCcw className="mr-1 inline h-3.5 w-3.5" /> Trocar foto
          </button>
        </div>
      )}

      {step === "analyzing" && (
        <div className="space-y-5 py-2">
          {photo ? (
            <div className="relative overflow-hidden rounded-2xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.url} alt="" className="aspect-[4/3] w-full object-cover opacity-80" />
              <div className="absolute inset-0 bg-gradient-to-t from-white/90 via-white/20 to-transparent" />
            </div>
          ) : null}
          <div className="flex items-center justify-center gap-3 text-stone-600">
            <Spinner className="h-5 w-5 text-emerald-600" />
            <span className="text-[15px] font-medium" aria-live="polite">
              {LOADING_MESSAGES[msgIndex]}
            </span>
          </div>
          <div className="space-y-2">
            <div className="shimmer h-12 rounded-xl" />
            <div className="shimmer h-12 rounded-xl" />
            <div className="shimmer h-12 w-2/3 rounded-xl" />
          </div>
        </div>
      )}

      {step === "manual" && (
        <ManualPicker photoUrl={photo?.url} notice={notice} onDone={finishManual} />
      )}

      {step === "review" && analysis && draft && (
        <div className="space-y-5">
          <div className="flex items-start gap-4">
            {photo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo.url} alt="" className="h-20 w-20 shrink-0 rounded-2xl object-cover" />
            )}
            <div className="min-w-0">
              <p className="text-sm text-stone-500">
                {analysis.confidence === "manual" ? "Total da refeição" : "Estimativa da IA"}
              </p>
              <p className="text-3xl font-semibold tracking-tight tabular-nums">
                {draft.calories || 0} <span className="text-base font-normal text-stone-400">kcal</span>
              </p>
              <div className="mt-1">
                <ConfidenceBadge value={analysis.confidence} />
              </div>
            </div>
          </div>
          <ItemsList items={analysis.items} />
          {analysis.notes && <p className="text-sm leading-relaxed text-stone-500">{analysis.notes}</p>}
          <details className="group rounded-2xl ring-1 ring-stone-200 open:bg-stone-50/50" open>
            <summary className="cursor-pointer list-none px-4 py-3 text-sm font-medium text-stone-700">
              Revisar e ajustar
            </summary>
            <div className="px-4 pb-4">
              <MealFields draft={draft} onChange={setDraft} />
            </div>
          </details>
          <ErrorBox message={error} />
          <button type="button" className={primaryButton} onClick={save} disabled={saving}>
            {saving && <Spinner className="h-4 w-4" />} Salvar refeição
          </button>
        </div>
      )}
    </>
  );
}
