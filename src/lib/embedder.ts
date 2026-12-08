"use client";

// Reconhecimento de pratos 100% gratuito e no próprio celular.
// Um modelo de visão gratuito (MobileNetV3 Large, via MediaPipe) transforma a foto numa
// "impressão digital" (vetor de números). A foto nunca sai do aparelho: só o vetor
// vai para o banco, onde é comparado com os pratos que a família já ensinou.

import type { ImageEmbedder } from "@mediapipe/tasks-vision";

const WASM_PATH = "/mediapipe";
const MODEL_PATH = "/models/food-embedder-large.tflite";
export const EMBEDDING_DIM = 1280;

let embedderPromise: Promise<ImageEmbedder> | null = null;
let ready = false;

export function embedderReady() {
  return ready;
}

/** Carrega o modelo (baixa ~11 MB na primeira vez; depois fica no cache do navegador). */
export function loadEmbedder(): Promise<ImageEmbedder> {
  if (!embedderPromise) {
    embedderPromise = (async () => {
      const { FilesetResolver, ImageEmbedder } = await import("@mediapipe/tasks-vision");
      const fileset = await FilesetResolver.forVisionTasks(WASM_PATH);
      const embedder = await ImageEmbedder.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL_PATH, delegate: "CPU" },
        runningMode: "IMAGE",
        l2Normalize: true,
        quantize: false,
      });
      ready = true;
      return embedder;
    })().catch((err) => {
      embedderPromise = null;
      throw err;
    });
  }
  return embedderPromise;
}

/** Gera a impressão digital da foto. */
export async function embedImage(blob: Blob): Promise<number[]> {
  const embedder = await loadEmbedder();
  const bitmap = await createImageBitmap(blob);
  try {
    const result = embedder.embed(bitmap);
    const vec = result.embeddings[0]?.floatEmbedding;
    if (!vec || vec.length === 0) throw new Error("Não foi possível analisar a foto.");
    return Array.from(vec, (v) => Math.round(v * 1e6) / 1e6);
  } finally {
    bitmap.close();
  }
}

/** Formato aceito pela coluna vector do Postgres */
export function toPgVector(v: number[]) {
  return `[${v.join(",")}]`;
}
