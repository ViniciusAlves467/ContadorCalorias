// Copia para /public os arquivos que rodam no próprio celular, sem depender de CDN:
// - MediaPipe (reconhecimento de pratos)  → public/mediapipe
// - Tesseract (leitura do rótulo, OCR)     → public/tesseract
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const nm = join(root, "node_modules");

const groups = [
  {
    dest: "mediapipe",
    files: [
      ["@mediapipe/tasks-vision/wasm/vision_wasm_internal.js", "vision_wasm_internal.js"],
      ["@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm", "vision_wasm_internal.wasm"],
    ],
  },
  {
    dest: "tesseract",
    files: [
      ["tesseract.js/dist/worker.min.js", "worker.min.js"],
      // só as versões LSTM (usadas com OEM 1); o navegador baixa apenas uma delas
      ["tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js", "tesseract-core-relaxedsimd-lstm.wasm.js"],
      ["tesseract.js-core/tesseract-core-simd-lstm.wasm.js", "tesseract-core-simd-lstm.wasm.js"],
      ["tesseract.js-core/tesseract-core-lstm.wasm.js", "tesseract-core-lstm.wasm.js"],
      ["@tesseract.js-data/por/4.0.0_best_int/por.traineddata.gz", "por.traineddata.gz"],
    ],
  },
];

for (const { dest, files } of groups) {
  const out = join(root, "public", dest);
  mkdirSync(out, { recursive: true });
  for (const [from, to] of files) {
    const src = join(nm, from);
    if (!existsSync(src)) {
      console.warn(`[copy-assets] ${from} não encontrado — pulei.`);
      continue;
    }
    copyFileSync(src, join(out, to));
  }
  console.log(`[copy-assets] arquivos copiados para public/${dest}`);
}
