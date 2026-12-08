"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  FlaskConical,
  GraduationCap,
  ImagePlus,
  Lock,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { AppHeader, Card } from "@/components/AppHeader";
import { Sheet } from "@/components/Sheet";
import { ManualPicker } from "@/components/ManualPicker";
import { FoodSuggestions } from "@/components/FoodSuggestions";
import { ItemsList } from "@/components/MealFields";
import { ErrorBox, FullScreenLoader, Spinner, inputClass, primaryButton, secondaryButton } from "@/components/ui";
import { useProfileGuard } from "@/components/useProfileGuard";
import { compressImage } from "@/lib/image";
import { embedImage, embedderReady, loadEmbedder } from "@/lib/embedder";
import {
  deleteSamples,
  listLibrary,
  matchFood,
  saveSample,
  summarizeItems,
  type LibraryDish,
  type Suggestion,
} from "@/lib/foodlib";
import { normalize } from "@/lib/foods";
import { fmt } from "@/lib/dates";
import type { MealItem } from "@/lib/types";

interface Dish {
  label: string;
  items: MealItem[];
}

export default function TreinarPage() {
  const { loading, session, profile } = useProfileGuard();
  const [library, setLibrary] = useState<LibraryDish[] | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [train, setTrain] = useState<{ open: boolean; dish: Dish | null; n: number }>({ open: false, dish: null, n: 0 });
  const [testOpen, setTestOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const userId = session?.user.id;

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    listLibrary(userId)
      .then((l) => !cancelled && setLibrary(l))
      .catch(() => !cancelled && setLibrary([]));
    return () => {
      cancelled = true;
    };
  }, [userId, refreshKey]);

  const refresh = useCallback(() => setRefreshKey((k) => k + 1), []);

  if (loading || !session || !profile) return <FullScreenLoader />;

  const totalExamples = library?.reduce((s, d) => s + d.total, 0) ?? 0;
  const mine = library?.reduce((s, d) => s + d.mine, 0) ?? 0;

  async function removeMine(d: LibraryDish) {
    if (confirmDelete !== d.key) return setConfirmDelete(d.key);
    setError(null);
    try {
      await deleteSamples(d.myIds);
      setConfirmDelete(null);
      refresh();
    } catch {
      setError("Não foi possível apagar. Tente novamente.");
    }
  }

  const openTrain = (dish: Dish | null) => setTrain((t) => ({ open: true, dish, n: t.n + 1 }));

  return (
    <main className="mx-auto w-full max-w-3xl px-5 pb-20 pt-6">
      <AppHeader name={profile.name} />

      <div className="mt-6 flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-violet-100 text-violet-700">
          <GraduationCap className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Treinar o app</h1>
          <p className="text-sm text-stone-500">Ensine os pratos da família e ele passa a reconhecê-los pela foto.</p>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-3 gap-3">
        <Stat value={library ? library.length : "…"} label="pratos conhecidos" />
        <Stat value={library ? totalExamples : "…"} label="fotos ensinadas" />
        <Stat value={library ? mine : "…"} label="ensinadas por você" />
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => openTrain(null)}
          className="flex items-center gap-4 rounded-3xl bg-violet-600 p-5 text-left text-white shadow-lg shadow-violet-600/25 transition hover:bg-violet-700"
        >
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/15">
            <Plus className="h-6 w-6" />
          </span>
          <span>
            <span className="block text-base font-semibold">Ensinar um prato</span>
            <span className="block text-sm text-violet-100">Fotos + o que tem nele</span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => setTestOpen(true)}
          className="flex items-center gap-4 rounded-3xl bg-white p-5 text-left ring-1 ring-stone-200 transition hover:ring-violet-300"
        >
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700">
            <FlaskConical className="h-6 w-6" />
          </span>
          <span>
            <span className="block text-base font-semibold text-stone-900">Testar reconhecimento</span>
            <span className="block text-sm text-stone-500">Veja o que o app acha de uma foto</span>
          </span>
        </button>
      </div>

      <Card className="mt-6" title="Como funciona">
        <ul className="space-y-3 text-sm leading-relaxed text-stone-600">
          <li className="flex gap-3">
            <span className="mt-0.5 w-4 shrink-0 text-center">🧠</span>
            <span>
              Um modelo de visão gratuito roda <b>no seu celular</b> e transforma a foto numa “impressão digital”. Quando
              uma foto nova é parecida com um prato já ensinado, o app sugere esse prato com os alimentos e as porções.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="mt-0.5 w-4 shrink-0 text-center">📸</span>
            <span>
              Ensine <b>3 a 5 fotos de cada prato</b>, de ângulos e lugares diferentes. Toda refeição salva com foto
              também vira um exemplo — o app melhora sozinho com o uso.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="mt-0.5 w-4 shrink-0 text-center">👨‍👩‍👧</span>
            <span>O que um ensina vale para a família toda.</span>
          </li>
          <li className="flex gap-3">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" />
            <span>A foto nunca é enviada nem guardada — só a impressão digital, o nome do prato e os alimentos.</span>
          </li>
        </ul>
      </Card>

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-semibold tracking-tight">Pratos que o app já conhece</h2>
        <ErrorBox message={error} />
        {!library ? (
          <div className="space-y-2">
            <div className="shimmer h-16 rounded-2xl" />
            <div className="shimmer h-16 rounded-2xl" />
          </div>
        ) : library.length === 0 ? (
          <div className="rounded-3xl border-2 border-dashed border-stone-200 bg-white/50 px-6 py-10 text-center">
            <p className="text-[15px] font-medium text-stone-700">Nenhum prato ensinado ainda</p>
            <p className="mt-1 text-sm text-stone-400">Comece pelos pratos que vocês mais comem.</p>
          </div>
        ) : (
          <ul className="space-y-2">
            {library.map((d) => (
              <li key={d.key} className="flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-stone-200/70">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold text-stone-900 first-letter:uppercase">{d.label}</p>
                  <p className="truncate text-xs text-stone-500">
                    {fmt(d.latest.calories)} kcal · {d.total} {d.total === 1 ? "foto" : "fotos"}
                    {d.mine > 0 && ` (${d.mine} sua${d.mine > 1 ? "s" : ""})`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openTrain({ label: d.label, items: d.latest.items })}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-700 ring-1 ring-violet-200 hover:bg-violet-100"
                >
                  <Plus className="h-3.5 w-3.5" /> Fotos
                </button>
                {d.mine > 0 && (
                  <button
                    type="button"
                    onClick={() => removeMine(d)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ${
                      confirmDelete === d.key
                        ? "bg-rose-600 text-white ring-rose-600"
                        : "bg-white text-rose-600 ring-rose-200 hover:bg-rose-50"
                    }`}
                    aria-label={`Apagar suas fotos de ${d.label}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" /> {confirmDelete === d.key ? "Apagar?" : ""}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <Sheet open={train.open} onClose={() => setTrain((t) => ({ ...t, open: false }))} title="Ensinar um prato">
        <TrainFlow
          key={train.n}
          library={library ?? []}
          preset={train.dish}
          onSaved={refresh}
          onClose={() => setTrain((t) => ({ ...t, open: false }))}
        />
      </Sheet>
      <Sheet open={testOpen} onClose={() => setTestOpen(false)} title="Testar reconhecimento">
        <TestFlow />
      </Sheet>
    </main>
  );
}

function Stat({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="rounded-2xl bg-white px-3 py-3 text-center ring-1 ring-stone-200/70">
      <p className="text-2xl font-semibold tabular-nums text-stone-900">{value}</p>
      <p className="text-[11px] leading-tight text-stone-500">{label}</p>
    </div>
  );
}

interface TrainPhoto {
  id: string;
  blob: Blob;
  url: string;
}

function usePhotoInputs(onFiles: (files: File[]) => void) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const inputs = (
    <>
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          onFiles(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
      <input
        ref={galleryRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          onFiles(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
    </>
  );
  return { inputs, openCamera: () => cameraRef.current?.click(), openGallery: () => galleryRef.current?.click() };
}

type TrainStep = "photos" | "dish" | "items" | "confirm" | "saving" | "done";

function TrainFlow({
  library,
  preset,
  onSaved,
  onClose,
}: {
  library: LibraryDish[];
  preset: Dish | null;
  onSaved: () => void;
  onClose: () => void;
}) {
  const [step, setStep] = useState<TrainStep>("photos");
  const [photos, setPhotos] = useState<TrainPhoto[]>([]);
  const [dish, setDish] = useState<Dish | null>(preset);
  const [name, setName] = useState(preset?.label ?? "");
  const [query, setQuery] = useState("");
  const [progress, setProgress] = useState({ done: 0, total: 0, msg: "" });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadEmbedder().catch(() => undefined);
  }, []);

  const photosRef = useRef(photos);
  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  async function addFiles(files: File[]) {
    setError(null);
    for (const f of files.slice(0, 12)) {
      try {
        const { blob } = await compressImage(f, 800);
        setPhotos((list) =>
          list.length >= 12 ? list : [...list, { id: `${Date.now()}-${Math.random()}`, blob, url: URL.createObjectURL(blob) }],
        );
      } catch {
        setError("Uma das fotos não pôde ser aberta.");
      }
    }
  }
  const { inputs, openCamera, openGallery } = usePhotoInputs(addFiles);

  function removePhoto(id: string) {
    setPhotos((list) => {
      const p = list.find((x) => x.id === id);
      if (p) URL.revokeObjectURL(p.url);
      return list.filter((x) => x.id !== id);
    });
  }

  const filtered = useMemo(() => {
    const q = normalize(query.trim());
    return q ? library.filter((d) => d.key.includes(q)) : library;
  }, [library, query]);

  async function teach() {
    if (!dish) return;
    setStep("saving");
    setError(null);
    const t = summarizeItems(dish.items);
    let ok = 0;
    setProgress({
      done: 0,
      total: photos.length,
      msg: embedderReady() ? "" : "Preparando o reconhecimento (só na primeira vez)…",
    });
    for (const p of photos) {
      try {
        const embedding = await embedImage(p.blob);
        await saveSample({
          label: dish.label,
          items: dish.items,
          calories: t.calories,
          protein_g: t.protein_g,
          carbs_g: t.carbs_g,
          fat_g: t.fat_g,
          embedding,
          source: "train",
        });
        ok += 1;
      } catch {
        /* segue com as outras fotos */
      }
      setProgress((pr) => ({ ...pr, done: pr.done + 1, msg: "" }));
    }
    if (ok === 0) {
      setError("Não foi possível ensinar agora. Verifique a internet e tente de novo.");
      setStep("confirm");
      return;
    }
    setProgress((pr) => ({ ...pr, done: ok }));
    onSaved();
    setStep("done");
  }

  return (
    <>
      {inputs}

      {step === "photos" && (
        <div className="space-y-4">
          {preset && (
            <p className="rounded-xl bg-violet-50 px-4 py-3 text-sm text-violet-800 ring-1 ring-violet-100">
              Adicionando fotos de <b>{preset.label}</b>.
            </p>
          )}
          <p className="text-sm text-stone-600">
            Tire ou escolha <b>fotos do mesmo prato</b> — de preferência 3 a 5, de ângulos diferentes.
          </p>
          {photos.length > 0 && (
            <div className="grid grid-cols-3 gap-2">
              {photos.map((p) => (
                <div key={p.id} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.url} alt="" className="aspect-square w-full rounded-xl object-cover" />
                  <button
                    type="button"
                    onClick={() => removePhoto(p.id)}
                    className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-black/55 text-white"
                    aria-label="Remover foto"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={openCamera} className={secondaryButton}>
              <Camera className="h-4 w-4" /> Câmera
            </button>
            <button type="button" onClick={openGallery} className={secondaryButton}>
              <ImagePlus className="h-4 w-4" /> Galeria
            </button>
          </div>
          <ErrorBox message={error} />
          <button
            type="button"
            className={primaryButton}
            disabled={photos.length === 0}
            onClick={() => setStep(preset ? "confirm" : "dish")}
          >
            Continuar{photos.length > 0 && ` · ${photos.length} foto${photos.length > 1 ? "s" : ""}`}
          </button>
        </div>
      )}

      {step === "dish" && (
        <div className="space-y-4">
          <p className="text-[15px] font-semibold text-stone-900">Que prato é esse?</p>
          <button
            type="button"
            className={primaryButton}
            onClick={() => {
              setName("");
              setDish(null);
              setStep("items");
            }}
          >
            <Plus className="h-4 w-4" /> Prato novo
          </button>
          {library.length > 0 && (
            <>
              <p className="pt-1 text-sm text-stone-500">…ou um prato que o app já conhece:</p>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  className={`${inputClass} pl-10`}
                  placeholder="Buscar prato"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <ul className="max-h-72 overflow-y-auto rounded-2xl ring-1 ring-stone-200">
                {filtered.map((d) => (
                  <li key={d.key} className="border-b border-stone-100 last:border-0">
                    <button
                      type="button"
                      onClick={() => {
                        setDish({ label: d.label, items: d.latest.items });
                        setName(d.label);
                        setStep("confirm");
                      }}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-stone-50"
                    >
                      <span className="min-w-0 truncate text-[15px] text-stone-800 first-letter:uppercase">{d.label}</span>
                      <span className="shrink-0 text-sm tabular-nums text-stone-400">{fmt(d.latest.calories)} kcal</span>
                    </button>
                  </li>
                ))}
                {filtered.length === 0 && (
                  <li className="px-4 py-6 text-center text-sm text-stone-400">Nenhum prato encontrado.</li>
                )}
              </ul>
            </>
          )}
        </div>
      )}

      {step === "items" && (
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-stone-700">Nome do prato</span>
            <input
              className={inputClass}
              placeholder="Ex.: Café da manhã da vó, Marmita de frango…"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={120}
            />
          </label>
          <p className="text-sm font-medium text-stone-700">O que tem em uma porção deste prato?</p>
          <ManualPicker
            initial={dish?.items}
            submitLabel="Continuar"
            onDone={(items) => {
              setDish({ label: name.trim() || summarizeItems(items).name, items });
              setStep("confirm");
            }}
          />
        </div>
      )}

      {step === "confirm" && dish && (
        <div className="space-y-4">
          <div className="flex -space-x-3">
            {photos.slice(0, 5).map((p) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={p.id} src={p.url} alt="" className="h-14 w-14 rounded-xl object-cover ring-2 ring-white" />
            ))}
          </div>
          <div>
            <p className="text-sm text-stone-500">Prato</p>
            <p className="text-xl font-semibold first-letter:uppercase">{dish.label}</p>
            <p className="text-sm text-stone-500">{fmt(summarizeItems(dish.items).calories)} kcal por porção</p>
          </div>
          <ItemsList items={dish.items} />
          <button
            type="button"
            onClick={() => {
              setName(dish.label);
              setStep("items");
            }}
            className="w-full rounded-xl py-2 text-center text-sm font-medium text-emerald-700 hover:bg-emerald-50"
          >
            Ajustar nome, alimentos ou porções
          </button>
          <ErrorBox message={error} />
          <button type="button" className={primaryButton} onClick={teach}>
            <GraduationCap className="h-4 w-4" /> Ensinar {photos.length} foto{photos.length > 1 ? "s" : ""}
          </button>
        </div>
      )}

      {step === "saving" && (
        <div className="space-y-4 py-6 text-center">
          <Spinner className="mx-auto h-7 w-7 text-violet-600" />
          <p className="text-[15px] font-medium text-stone-700">
            {progress.msg || `Aprendendo… ${progress.done} de ${progress.total}`}
          </p>
          <div className="mx-auto h-2 max-w-xs overflow-hidden rounded-full bg-stone-100">
            <div
              className="h-full rounded-full bg-violet-500 transition-all"
              style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }}
            />
          </div>
        </div>
      )}

      {step === "done" && dish && (
        <div className="space-y-4 py-2 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
          <div>
            <p className="text-lg font-semibold">Aprendi!</p>
            <p className="mt-1 text-sm text-stone-500">
              {progress.done} foto{progress.done > 1 ? "s" : ""} de <b className="first-letter:uppercase">{dish.label}</b>{" "}
              ensinada{progress.done > 1 ? "s" : ""}. Na próxima foto parecida, o app sugere este prato.
            </p>
          </div>
          <button
            type="button"
            className={primaryButton}
            onClick={() => {
              photos.forEach((p) => URL.revokeObjectURL(p.url));
              setPhotos([]);
              setDish(null);
              setName("");
              setStep("photos");
            }}
          >
            <Plus className="h-4 w-4" /> Ensinar outro prato
          </button>
          <button type="button" className={secondaryButton} onClick={onClose}>
            Fechar
          </button>
        </div>
      )}
    </>
  );
}

function TestFlow() {
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "working" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");
  const [results, setResults] = useState<Suggestion[]>([]);

  useEffect(() => {
    loadEmbedder().catch(() => undefined);
  }, []);

  async function onFiles(files: File[]) {
    const f = files[0];
    if (!f) return;
    try {
      const { blob } = await compressImage(f, 800);
      setPhotoUrl((old) => {
        if (old) URL.revokeObjectURL(old);
        return URL.createObjectURL(blob);
      });
      setMsg(embedderReady() ? "Procurando pratos parecidos…" : "Preparando o reconhecimento (só na primeira vez)…");
      setState("working");
      const vec = await embedImage(blob);
      setResults(await matchFood(vec));
      setState("done");
    } catch {
      setState("error");
    }
  }
  const { inputs, openCamera, openGallery } = usePhotoInputs(onFiles);

  return (
    <div className="space-y-4">
      {inputs}
      <p className="text-sm text-stone-500">Nada é salvo no teste — é só para ver o que o app reconhece.</p>
      {photoUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photoUrl} alt="Foto de teste" className="h-44 w-full rounded-2xl object-cover" />
      )}
      {state === "working" && (
        <div className="flex items-center justify-center gap-3 py-2 text-stone-600">
          <Spinner className="h-5 w-5 text-violet-600" /> <span className="text-[15px] font-medium">{msg}</span>
        </div>
      )}
      {state === "done" &&
        (results.length ? (
          <div>
            <p className="mb-2 text-sm font-medium text-stone-700">O app acha que é…</p>
            <FoodSuggestions suggestions={results} />
          </div>
        ) : (
          <p className="rounded-xl bg-violet-50 px-4 py-3 text-sm text-violet-800 ring-1 ring-violet-100">
            Não reconheci este prato. Ensine algumas fotos dele em “Ensinar um prato”.
          </p>
        ))}
      {state === "error" && (
        <ErrorBox message="Não consegui analisar a foto (sem internet ou aparelho incompatível)." />
      )}
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={openCamera} className={photoUrl ? secondaryButton : primaryButton}>
          <Camera className="h-4 w-4" /> {photoUrl ? "Outra foto" : "Câmera"}
        </button>
        <button type="button" onClick={openGallery} className={secondaryButton}>
          <ImagePlus className="h-4 w-4" /> Galeria
        </button>
      </div>
    </div>
  );
}
