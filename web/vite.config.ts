import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// BASE_PATH lets the same build serve from a sub-path (GitHub Pages project
// sites live at /<repo>/). Vercel and local preview use "/".
export default defineConfig({
  base: process.env.BASE_PATH ?? "/",
  plugins: [react()],
  build: { target: "es2022", chunkSizeWarningLimit: 600, reportCompressedSize: false },
  optimizeDeps: { exclude: ["onnxruntime-web"] },
  // jsdom is opted into per file (tests/ui/**) via `// @vitest-environment jsdom`.
  test: { environment: "node", setupFiles: ["tests/setup.ts"] },
});
