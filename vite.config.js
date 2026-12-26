import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const root = path.dirname(fileURLToPath(import.meta.url));

// `npm run build` makes the normal website.
// `npm run build:single` makes one self-contained HTML file for quick demos.
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), ...(mode === "single" ? [viteSingleFile()] : [])],
  resolve: { alias: { "@": path.resolve(root, "src") } },
  define: { __HASH_ROUTER__: JSON.stringify(mode === "single") },
  build: { outDir: mode === "single" ? "dist-single" : "dist", chunkSizeWarningLimit: 900 },
}));
