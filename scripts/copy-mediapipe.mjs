// Copia os arquivos WebAssembly do MediaPipe para /public/mediapipe,
// para o reconhecimento de pratos rodar no próprio celular sem depender de CDN.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "node_modules", "@mediapipe", "tasks-vision", "wasm");
const dest = join(root, "public", "mediapipe");

if (!existsSync(src)) {
  console.warn("[copy-mediapipe] pacote @mediapipe/tasks-vision não encontrado — pulei a cópia.");
  process.exit(0);
}
mkdirSync(dest, { recursive: true });
for (const file of ["vision_wasm_internal.js", "vision_wasm_internal.wasm"]) {
  copyFileSync(join(src, file), join(dest, file));
}
console.log("[copy-mediapipe] arquivos copiados para public/mediapipe");
