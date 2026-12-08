"use client";

// Leitura do rótulo (tabela nutricional) 100% gratuita e no próprio celular,
// com Tesseract (OCR) em português. A foto do rótulo nunca sai do aparelho.
// Os arquivos ficam em /public/tesseract (copiados por scripts/copy-assets.mjs);
// na primeira vez o navegador baixa ~5 MB e depois guarda no cache.

import type { Worker } from "tesseract.js";

type Progress = (fraction: number, message: string) => void;

let workerPromise: Promise<Worker> | null = null;
let onProgress: Progress | null = null;

const STATUS: Record<string, string> = {
  "loading tesseract core": "Preparando o leitor de rótulos (só na primeira vez)…",
  "initializing tesseract": "Preparando o leitor de rótulos…",
  "loading language traineddata": "Baixando o português (só na primeira vez)…",
  "initializing api": "Preparando o leitor de rótulos…",
  "recognizing text": "Lendo o rótulo…",
};

function getWorker(): Promise<Worker> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker, OEM } = await import("tesseract.js");
      const worker = await createWorker("por", OEM.LSTM_ONLY, {
        workerPath: "/tesseract/worker.min.js",
        corePath: "/tesseract",
        langPath: "/tesseract",
        logger: (m: { status: string; progress: number }) =>
          onProgress?.(m.progress ?? 0, STATUS[m.status] ?? "Lendo o rótulo…"),
      });
      return worker;
    })().catch((err) => {
      workerPromise = null;
      throw err;
    });
  }
  return workerPromise;
}

/** Deixa a foto mais fácil de ler: tamanho bom, tons de cinza e mais contraste. */
async function prepare(blob: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(blob, { imageOrientation: "from-image" });
  const longSide = Math.max(bitmap.width, bitmap.height);
  const scale = Math.min(2.5, 2000 / longSide);
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Não foi possível processar a foto do rótulo.");
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();

  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  // tons de cinza + histograma para esticar o contraste (ignora 2% das pontas)
  const hist = new Uint32Array(256);
  for (let i = 0; i < d.length; i += 4) {
    const g = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;
    d[i] = g;
    hist[g | 0]++;
  }
  const total = w * h;
  let lo = 0;
  let hi = 255;
  for (let acc = 0; lo < 255 && (acc += hist[lo]) < total * 0.02; lo++);
  for (let acc = 0; hi > 0 && (acc += hist[hi]) < total * 0.02; hi--);
  const range = Math.max(1, hi - lo);
  for (let i = 0; i < d.length; i += 4) {
    const v = Math.max(0, Math.min(255, ((d[i] - lo) * 255) / range));
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Já começa a baixar o leitor (ex.: quando a pessoa abre a tela do rótulo). */
export function preloadOcr() {
  getWorker().catch(() => undefined);
}

export async function readLabelText(blob: Blob, progress?: Progress): Promise<string> {
  onProgress = progress ?? null;
  try {
    const [worker, canvas] = await Promise.all([getWorker(), prepare(blob)]);
    const { data } = await worker.recognize(canvas);
    return data.text ?? "";
  } finally {
    onProgress = null;
  }
}
