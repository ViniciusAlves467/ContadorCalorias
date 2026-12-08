"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Camera, GraduationCap, ImagePlus, ListChecks, PencilLine, RotateCcw, ScanText, Sparkles } from "lucide-react";
import { Sheet } from "./Sheet";
import { ConfidenceBadge, ItemsList, MealFields, parseNum, type MealDraft } from "./MealFields";
import { ErrorBox, Spinner, inputClass, primaryButton, secondaryButton } from "./ui";
import { FoodSuggestions } from "./FoodSuggestions";
import { ManualPicker } from "./ManualPicker";
import { LabelButton, LabelReader } from "./LabelReader";
import { AiUnavailableError, analyzeMeal } from "@/lib/api";
import { compressImage } from "@/lib/image";
import { supabase } from "@/lib/supabase";
import { embedImage, embedderReady, loadEmbedder } from "@/lib/embedder";
import {
  DUPLICATE_SIMILARITY,
  analysisFromItems,
  matchFood,
  saveSample,
  scaleItems,
  type Suggestion,
} from "@/lib/foodlib";
import { guessMealType, type MealAnalysis, type MealItem } from "@/lib/types";
import { isSameDay, toLocalInputValue } from "@/lib/dates";

type Step = "pick" | "describe" | "recognizing" | "suggest" | "analyzing" | "manual" | "label" | "review";

// A IA paga (Claude) fica desligada por padrão. Para usar, configure a chave
// ANTHROPIC_API_KEY no Supabase e NEXT_PUBLIC_CLAUDE_AI=on na Vercel.
const CLAUDE_ENABLED = process.env.NEXT_PUBLIC_CLAUDE_AI === "on";
let aiUnavailable = false;

const PORTIONS = [0.5, 1, 1.5, 2];

interface Photo {
  blob: Blob;
  base64: string;
  mediaType: string;
  url: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  day: Date;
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

function AddMealContent({ onClose, onSaved, day }: Props) {
  const [step, setStep] = useState<Step>("pick");
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [note, setNote] = useState("");
  const [embedding, setEmbedding] = useState<number[] | null>(null);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [recognizeMsg, setRecognizeMsg] = useState("");
  const [recognizeFailed, setRecognizeFailed] = useState(false);
  const [chosen, setChosen] = useState<Suggestion | null>(null);
  const [portion, setPortion] = useState(1);
  const [edited, setEdited] = useState(false);
  const [analysis, setAnalysis] = useState<MealAnalysis | null>(null);
  const [draft, setDraft] = useState<MealDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [manualInitial, setManualInitial] = useState<MealItem[] | undefined>(undefined);
  const [aiOff, setAiOff] = useState(!CLAUDE_ENABLED || aiUnavailable);
  // rótulo: "replace" usa só o produto do rótulo; "append" soma ao que já está na refeição
  const [labelMode, setLabelMode] = useState<"replace" | "append">("replace");
  const [labelReturn, setLabelReturn] = useState<Step>("pick");
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  // Já começa a preparar o reconhecimento enquanto a pessoa escolhe a foto
  useEffect(() => {
    loadEmbedder().catch(() => undefined);
  }, []);

  useEffect(
    () => () => {
      if (photo) URL.revokeObjectURL(photo.url);
    },
    [photo],
  );

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressImage(file);
      const p = { ...compressed, url: URL.createObjectURL(compressed.blob) };
      setPhoto(p);
      recognize(p);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível abrir a foto.");
    }
  }

  async function recognize(p: Photo) {
    setRecognizeMsg(
      embedderReady() ? "Procurando pratos parecidos…" : "Preparando o reconhecimento (só na primeira vez)…",
    );
    setRecognizeFailed(false);
    setSuggestions([]);
    setEmbedding(null);
    setStep("recognizing");
    try {
      const vec = await embedImage(p.blob);
      setEmbedding(vec);
      setRecognizeMsg("Procurando pratos parecidos…");
      setSuggestions(await matchFood(vec));
    } catch {
      setRecognizeFailed(true);
    }
    setStep("suggest");
  }

  function mealTime() {
    const now = new Date();
    return isSameDay(day, now)
      ? now
      : new Date(day.getFullYear(), day.getMonth(), day.getDate(), now.getHours(), now.getMinutes());
  }

  function goReview(result: MealAnalysis, keepDraft = false) {
    const when = mealTime();
    setAnalysis(result);
    setDraft((prev) => ({
      name: keepDraft && prev ? prev.name : result.meal_name,
      meal_type: keepDraft && prev ? prev.meal_type : guessMealType(when),
      eaten_at: keepDraft && prev ? prev.eaten_at : toLocalInputValue(when),
      calories: String(Math.round(result.total_calories)),
      protein_g: String(Math.round(result.protein_g)),
      carbs_g: String(Math.round(result.carbs_g)),
      fat_g: String(Math.round(result.fat_g)),
    }));
    setStep("review");
  }

  function pickSuggestion(s: Suggestion) {
    setChosen(s);
    setPortion(1);
    setEdited(false);
    const items: MealItem[] = s.items.length
      ? s.items
      : [{ name: s.label, portion: "porção", calories: s.calories, protein_g: s.protein_g, carbs_g: s.carbs_g, fat_g: s.fat_g }];
    goReview(analysisFromItems(items, "aprendido", s.label));
  }

  function changePortion(f: number) {
    if (!chosen) return;
    setPortion(f);
    const base = chosen.items.length
      ? chosen.items
      : [{ name: chosen.label, portion: "porção", calories: chosen.calories, protein_g: chosen.protein_g, carbs_g: chosen.carbs_g, fat_g: chosen.fat_g }];
    goReview(analysisFromItems(scaleItems(base, f), "aprendido", chosen.label), true);
  }

  function openManual(initial?: MealItem[]) {
    setError(null);
    setManualInitial(initial);
    setStep("manual");
  }

  function finishManual(items: MealItem[]) {
    const keep = !!draft && step === "manual" && !!manualInitial;
    if (manualInitial) setEdited(true);
    else setChosen(null);
    goReview(analysisFromItems(items, chosen && manualInitial ? "aprendido" : "manual"), keep);
  }

  function openLabel(mode: "replace" | "append") {
    setError(null);
    setLabelMode(mode);
    setLabelReturn(step);
    setStep("label");
  }

  function finishLabel(item: MealItem) {
    setError(null);
    if (labelMode === "append" && analysis) {
      setEdited(true);
      const conf = analysis.confidence === "aprendido" || analysis.confidence === "rotulo" ? analysis.confidence : "manual";
      goReview(analysisFromItems([...analysis.items, item], conf), true);
      return;
    }
    setChosen(null);
    goReview(analysisFromItems([item], "rotulo", item.name));
  }

  async function runAnalysis() {
    setError(null);
    setStep("analyzing");
    try {
      const result = await analyzeMeal({
        image: photo?.base64,
        mediaType: photo?.mediaType,
        note: note.trim() || undefined,
      });
      if (!result.is_food) {
        setError("Não encontramos comida nesta foto.");
        setStep(photo ? "suggest" : "describe");
        return;
      }
      setChosen(null);
      goReview(result);
    } catch (err) {
      if (err instanceof AiUnavailableError) {
        aiUnavailable = true;
        setAiOff(true);
      }
      setError(err instanceof Error ? err.message : "Falha na análise.");
      setStep(photo ? "suggest" : "pick");
    }
  }

  async function save() {
    if (!draft || !analysis) return;
    const calories = parseNum(draft.calories);
    if (calories === null) return setError("Informe as calorias.");
    setSaving(true);
    setError(null);
    const name = draft.name.trim() || analysis.meal_name;
    try {
      // A foto NÃO é guardada. Só a "impressão digital" dela (gerada no celular)
      // vai para a biblioteca de pratos da família, para reconhecer da próxima vez.
      const { error: insErr } = await supabase.from("cc_meals").insert({
        name,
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
        photo_path: null,
      });
      if (insErr) throw new Error("Falha ao salvar: " + insErr.message);

      const duplicate =
        chosen && !edited && portion === 1 && chosen.similarity >= DUPLICATE_SIMILARITY && name === chosen.label;
      if (embedding && !duplicate) {
        await saveSample({
          label: name,
          items: analysis.items,
          calories,
          protein_g: parseNum(draft.protein_g),
          carbs_g: parseNum(draft.carbs_g),
          fat_g: parseNum(draft.fat_g),
          embedding,
          source: "meal",
        }).catch(() => undefined); // aprender é um bônus: não impede salvar a refeição
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao salvar.");
    } finally {
      setSaving(false);
    }
  }

  const photoThumb = photo && (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={photo.url} alt="Foto da refeição" className="h-44 w-full rounded-2xl object-cover" />
  );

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
            <span className="text-sm text-emerald-700/70">O app reconhece os pratos que a família já ensinou</span>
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
          <LabelButton onClick={() => openLabel("replace")}>Ler rótulo de um produto</LabelButton>
          <ErrorBox message={error} />
          <Link
            href="/treinar"
            className="flex items-center justify-center gap-2 pt-1 text-sm font-medium text-violet-700 hover:underline"
          >
            <GraduationCap className="h-4 w-4" /> Ensinar pratos ao app
          </Link>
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

      {(step === "recognizing" || step === "analyzing") && (
        <div className="space-y-5 py-1">
          {photoThumb}
          <div className="flex items-center justify-center gap-3 text-stone-600">
            <Spinner className="h-5 w-5 text-violet-600" />
            <span className="text-[15px] font-medium" aria-live="polite">
              {step === "analyzing" ? "Analisando com a IA avançada…" : recognizeMsg}
            </span>
          </div>
          <div className="space-y-2">
            <div className="shimmer h-16 rounded-2xl" />
            <div className="shimmer h-16 rounded-2xl" />
          </div>
        </div>
      )}

      {step === "suggest" && photo && (
        <div className="space-y-4">
          {photoThumb}
          {recognizeFailed ? (
            <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800 ring-1 ring-amber-100">
              Não consegui usar o reconhecimento agora (sem internet ou aparelho incompatível). Escolha os alimentos
              abaixo.
            </p>
          ) : suggestions.length > 0 ? (
            <div>
              <p className="mb-2 text-sm font-medium text-stone-700">Parece com…</p>
              <FoodSuggestions suggestions={suggestions} onPick={pickSuggestion} />
            </div>
          ) : (
            <div className="rounded-2xl bg-violet-50 px-4 py-4 ring-1 ring-violet-100">
              <p className="text-[15px] font-semibold text-violet-900">Ainda não conheço este prato</p>
              <p className="mt-1 text-sm leading-relaxed text-violet-800/80">
                Escolha os alimentos uma vez. Na próxima foto parecida, eu sugiro sozinho — para toda a família.
              </p>
            </div>
          )}
          <ErrorBox message={error} />
          <button
            type="button"
            className={suggestions.length > 0 ? secondaryButton : primaryButton}
            onClick={() => openManual()}
          >
            <ListChecks className="h-4 w-4" /> {suggestions.length > 0 ? "Não é nenhum desses" : "Escolher alimentos"}
          </button>
          <LabelButton onClick={() => openLabel("replace")}>Ler o rótulo (2ª foto)</LabelButton>
          {!aiOff && (
            <button type="button" className={secondaryButton} onClick={runAnalysis}>
              <Sparkles className="h-4 w-4" /> Analisar com IA avançada
            </button>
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

      {step === "manual" && (
        <ManualPicker
          key={manualInitial ? "ajuste" : "novo"}
          photoUrl={photo?.url}
          initial={manualInitial}
          onDone={finishManual}
        />
      )}

      {step === "label" && (
        <LabelReader
          defaultName={labelMode === "replace" ? (chosen?.label ?? "") : ""}
          onDone={finishLabel}
          onCancel={() => setStep(labelReturn)}
        />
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
                {analysis.confidence === "aprendido"
                  ? "Prato reconhecido"
                  : analysis.confidence === "manual"
                    ? "Total da refeição"
                    : "Estimativa da IA"}
              </p>
              <p className="text-3xl font-semibold tracking-tight tabular-nums">
                {draft.calories || 0} <span className="text-base font-normal text-stone-400">kcal</span>
              </p>
              <div className="mt-1">
                <ConfidenceBadge value={analysis.confidence} />
              </div>
            </div>
          </div>

          {chosen && !edited && (
            <div>
              <p className="mb-2 text-sm font-medium text-stone-700">Quanto você comeu, comparado a esse prato?</p>
              <div className="grid grid-cols-4 gap-2">
                {PORTIONS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => changePortion(f)}
                    className={`rounded-xl py-2.5 text-sm font-semibold ring-1 transition ${
                      portion === f ? "bg-violet-600 text-white ring-violet-600" : "bg-white text-stone-600 ring-stone-200 hover:bg-stone-50"
                    }`}
                  >
                    {f === 0.5 ? "Metade" : f === 1 ? "Igual" : `${f.toLocaleString("pt-BR")}×`}
                  </button>
                ))}
              </div>
            </div>
          )}

          <ItemsList items={analysis.items} />
          {analysis.notes && <p className="text-sm leading-relaxed text-stone-500">{analysis.notes}</p>}
          <button
            type="button"
            onClick={() => openManual(analysis.items)}
            className="w-full rounded-xl py-2 text-center text-sm font-medium text-emerald-700 hover:bg-emerald-50"
          >
            <ListChecks className="mr-1.5 inline h-4 w-4" /> Ajustar alimentos e porções
          </button>
          <button
            type="button"
            onClick={() => openLabel("append")}
            className="-mt-3 w-full rounded-xl py-2 text-center text-sm font-medium text-sky-700 hover:bg-sky-50"
          >
            <ScanText className="mr-1.5 inline h-4 w-4" /> Adicionar item pelo rótulo
          </button>

          <details className="group rounded-2xl ring-1 ring-stone-200 open:bg-stone-50/50" open>
            <summary className="cursor-pointer list-none px-4 py-3 text-sm font-medium text-stone-700">
              Revisar e ajustar
            </summary>
            <div className="space-y-4 px-4 pb-4">
              <MealFields draft={draft} onChange={setDraft} />
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-stone-700">
                  Observação <span className="font-normal text-stone-400">(opcional)</span>
                </span>
                <input
                  className={inputClass}
                  placeholder="Ex.: refrigerante zero, comi fora…"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </label>
            </div>
          </details>
          {embedding && (
            <p className="-mt-2 flex gap-2 px-1 text-xs leading-relaxed text-violet-700/80">
              <GraduationCap className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Ao salvar, o app aprende este prato com o nome acima (a foto não é guardada).
            </p>
          )}
          <ErrorBox message={error} />
          <button type="button" className={primaryButton} onClick={save} disabled={saving}>
            {saving && <Spinner className="h-4 w-4" />} Salvar refeição
          </button>
        </div>
      )}
    </>
  );
}
