"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, RotateCcw, ScanText } from "lucide-react";
import { ErrorBox, Spinner, inputClass, primaryButton, secondaryButton } from "./ui";
import { parseNum } from "./MealFields";
import { compressImage } from "@/lib/image";
import { preloadOcr, readLabelText } from "@/lib/ocr";
import { parseNutritionLabel } from "@/lib/nutritionLabel";
import type { MealItem } from "@/lib/types";

type Phase = "pick" | "reading" | "form";

interface Fields {
  name: string;
  portion: string;
  unit: "g" | "ml";
  kcal: string;
  protein: string;
  carbs: string;
  fat: string;
}

const EMPTY: Fields = { name: "", portion: "", unit: "g", kcal: "", protein: "", carbs: "", fat: "" };
const SERVINGS = [0.5, 1, 2];

const str = (n: number | null) => (n === null ? "" : String(n).replace(".", ","));
const r1 = (n: number) => Math.round(n * 10) / 10;
const fmt = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

/**
 * Segunda foto da refeição: o rótulo (tabela nutricional). O texto é lido no
 * próprio celular; a pessoa confere os valores e diz quanto comeu.
 */
export function LabelReader({
  defaultName = "",
  onDone,
  onCancel,
}: {
  defaultName?: string;
  onDone: (item: MealItem) => void;
  onCancel: () => void;
}) {
  const [phase, setPhase] = useState<Phase>("pick");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [progress, setProgress] = useState({ fraction: 0, message: "Lendo o rótulo…" });
  const [found, setFound] = useState<number | null>(null);
  const [fields, setFields] = useState<Fields>({ ...EMPTY, name: defaultName });
  const [servings, setServings] = useState(1);
  const [grams, setGrams] = useState("");
  const [error, setError] = useState<string | null>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    preloadOcr();
  }, []);

  useEffect(
    () => () => {
      if (photoUrl) URL.revokeObjectURL(photoUrl);
    },
    [photoUrl],
  );

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      // mais resolução que a foto do prato: as letras do rótulo são pequenas
      const { blob } = await compressImage(file, 2000, 0.9);
      setPhotoUrl(URL.createObjectURL(blob));
      setPhase("reading");
      setProgress({ fraction: 0, message: "Lendo o rótulo…" });
      const text = await readLabelText(blob, (fraction, message) => setProgress({ fraction, message }));
      const parsed = parseNutritionLabel(text);
      setFound(parsed.found);
      setFields((f) => ({
        ...f,
        portion: str(parsed.portion),
        unit: parsed.unit,
        kcal: str(parsed.perPortion.kcal),
        protein: str(parsed.perPortion.protein_g),
        carbs: str(parsed.perPortion.carbs_g),
        fat: str(parsed.perPortion.fat_g),
      }));
    } catch {
      setFound(0);
      setError("Não consegui ler o rótulo agora. Preencha os valores olhando a embalagem.");
    }
    setPhase("form");
  }

  const set = (k: keyof Fields) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setFields((f) => ({ ...f, [k]: e.target.value }));

  const portion = parseNum(fields.portion);
  const gramsEaten = parseNum(grams);
  const factor = gramsEaten !== null && portion ? gramsEaten / portion : servings;
  const kcal = parseNum(fields.kcal);
  const total = {
    kcal: kcal === null ? null : Math.round(kcal * factor),
    protein: r1((parseNum(fields.protein) ?? 0) * factor),
    carbs: r1((parseNum(fields.carbs) ?? 0) * factor),
    fat: r1((parseNum(fields.fat) ?? 0) * factor),
  };

  function amountLabel() {
    const unit = fields.unit;
    if (gramsEaten !== null) return `${fmt(gramsEaten)} ${unit}`;
    const n = servings === 0.5 ? "½ porção" : servings === 1 ? "1 porção" : `${servings} porções`;
    return portion ? `${n} (${fmt(r1(portion * servings))} ${unit})` : n;
  }

  function finish() {
    if (total.kcal === null) return setError("Informe as calorias da porção (valor energético em kcal).");
    if (gramsEaten !== null && !portion) return setError(`Informe o tamanho da porção do rótulo (em ${fields.unit}).`);
    onDone({
      name: fields.name.trim() || "Produto (rótulo)",
      portion: amountLabel(),
      calories: total.kcal,
      protein_g: total.protein,
      carbs_g: total.carbs,
      fat_g: total.fat,
    });
  }

  const fileInputs = (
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
    </>
  );

  const thumb = photoUrl && (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={photoUrl} alt="Foto do rótulo" className="h-24 w-24 shrink-0 rounded-2xl object-cover ring-1 ring-stone-200" />
  );

  if (phase === "pick") {
    return (
      <div className="space-y-3">
        {fileInputs}
        <button
          type="button"
          onClick={() => cameraRef.current?.click()}
          className="flex w-full flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-sky-200 bg-sky-50/60 px-6 py-9 text-sky-900 transition hover:bg-sky-50"
        >
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-sky-600 text-white shadow-md shadow-sky-600/30">
            <ScanText className="h-7 w-7" />
          </span>
          <span className="text-base font-semibold">Fotografar o rótulo</span>
          <span className="text-sm text-sky-800/70">A tabela de informação nutricional, de frente e bem iluminada</span>
        </button>
        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => galleryRef.current?.click()} className={secondaryButton}>
            <ImagePlus className="h-4 w-4" /> Galeria
          </button>
          <button type="button" onClick={() => setPhase("form")} className={secondaryButton}>
            Digitar valores
          </button>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="w-full text-center text-sm font-medium text-stone-500 hover:text-stone-800"
        >
          Voltar
        </button>
      </div>
    );
  }

  if (phase === "reading") {
    return (
      <div className="space-y-5 py-1">
        <div className="flex items-center gap-4">
          {thumb}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-stone-700">
              <Spinner className="h-4 w-4 text-sky-600" />
              <span className="text-[15px] font-medium" aria-live="polite">
                {progress.message}
              </span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-stone-100">
              <div
                className="h-full rounded-full bg-sky-500 transition-all"
                style={{ width: `${Math.round(Math.max(0.05, progress.fraction) * 100)}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-stone-400">A foto é lida no celular e não é enviada.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {fileInputs}
      <div className="flex items-start gap-4">
        {thumb}
        <div className="min-w-0 text-sm leading-relaxed">
          {found === null ? (
            <p className="text-stone-600">Preencha com os valores da tabela nutricional da embalagem.</p>
          ) : found === 4 ? (
            <p className="text-stone-600">
              <span className="font-semibold text-sky-700">Li os 4 valores.</span> Confira com o rótulo antes de
              continuar.
            </p>
          ) : (
            <p className="text-stone-600">
              <span className="font-semibold text-amber-700">
                {found === 0 ? "Não consegui ler os valores." : `Li ${found} de 4 valores.`}
              </span>{" "}
              Complete olhando a embalagem{found <= 1 ? " ou tire outra foto, de frente, reta e mais de perto" : ""}.
            </p>
          )}
          {photoUrl && (
            <button
              type="button"
              onClick={() => cameraRef.current?.click()}
              className="mt-1 inline-flex items-center gap-1 font-medium text-sky-700 hover:underline"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Tirar outra foto
            </button>
          )}
        </div>
      </div>

      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-stone-700">Produto</span>
        <input className={inputClass} placeholder="Ex.: Iogurte natural" value={fields.name} onChange={set("name")} />
      </label>

      <div>
        <span className="mb-1.5 block text-sm font-medium text-stone-700">Porção do rótulo</span>
        <div className="flex gap-2">
          <input
            className={`${inputClass} flex-1`}
            inputMode="decimal"
            placeholder="Ex.: 30"
            value={fields.portion}
            onChange={set("portion")}
            aria-label="Tamanho da porção"
          />
          <div className="grid grid-cols-2 rounded-xl bg-stone-100 p-1">
            {(["g", "ml"] as const).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setFields((f) => ({ ...f, unit: u }))}
                className={`rounded-lg px-4 text-sm font-semibold ${
                  fields.unit === u ? "bg-white text-stone-900 shadow-sm" : "text-stone-500"
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div>
        <span className="mb-1.5 block text-sm font-medium text-stone-700">Valores de 1 porção</span>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ["kcal", "Calorias (kcal)"],
              ["carbs", "Carboidratos (g)"],
              ["protein", "Proteínas (g)"],
              ["fat", "Gorduras totais (g)"],
            ] as const
          ).map(([k, label]) => (
            <label key={k} className="block">
              <span className="mb-1 block text-xs text-stone-500">{label}</span>
              <input className={inputClass} inputMode="decimal" value={fields[k]} onChange={set(k)} />
            </label>
          ))}
        </div>
      </div>

      <div>
        <span className="mb-1.5 block text-sm font-medium text-stone-700">Quanto você comeu?</span>
        <div className="grid grid-cols-3 gap-2">
          {SERVINGS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setServings(s);
                setGrams("");
              }}
              className={`rounded-xl py-2.5 text-sm font-semibold ring-1 transition ${
                gramsEaten === null && servings === s
                  ? "bg-sky-600 text-white ring-sky-600"
                  : "bg-white text-stone-600 ring-stone-200 hover:bg-stone-50"
              }`}
            >
              {s === 0.5 ? "½ porção" : s === 1 ? "1 porção" : `${s} porções`}
            </button>
          ))}
        </div>
        <label className="mt-2 flex items-center gap-2 text-sm text-stone-500">
          ou
          <input
            className={`${inputClass} w-28`}
            inputMode="decimal"
            placeholder="0"
            value={grams}
            onChange={(e) => setGrams(e.target.value)}
            aria-label={`Quantidade em ${fields.unit}`}
          />
          {fields.unit}
        </label>
      </div>

      <div className="rounded-2xl bg-sky-50 px-4 py-3 ring-1 ring-sky-100">
        <p className="text-xs font-medium uppercase tracking-wide text-sky-700/70">Você comeu {amountLabel()}</p>
        <p className="mt-0.5 text-2xl font-semibold tabular-nums text-sky-950">
          {total.kcal === null ? "—" : fmt(total.kcal)} <span className="text-sm font-normal text-sky-800/60">kcal</span>
        </p>
        <p className="text-xs tabular-nums text-sky-800/70">
          C {fmt(total.carbs)} g · P {fmt(total.protein)} g · G {fmt(total.fat)} g
        </p>
      </div>

      <ErrorBox message={error} />
      <button type="button" className={primaryButton} onClick={finish}>
        Usar estes valores
      </button>
      <button
        type="button"
        onClick={onCancel}
        className="w-full text-center text-sm font-medium text-stone-500 hover:text-stone-800"
      >
        Voltar
      </button>
    </div>
  );
}

export function LabelButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" className={secondaryButton} onClick={onClick}>
      <ScanText className="h-4 w-4" /> {children}
    </button>
  );
}

