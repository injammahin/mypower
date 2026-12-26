import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { seoFiles } from "./seo/plugin.js";

const root = path.dirname(fileURLToPath(import.meta.url));

// The address used in link previews and the sitemap. Set VITE_SITE_URL to change it.
const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const site = (process.env.VITE_SITE_URL || (vercel ? `https://${vercel}` : "https://www.mypowerbd.com")).replace(/\/$/, "");

// `npm run build` makes the normal website.
// `npm run build:single` makes one self-contained HTML file for quick demos.
export default defineConfig(({ command, mode }) => {
  const single = mode === "single";
  if (command === "build" && !single) process.env.VITE_SITE_URL = site;
  return {
    plugins: [react(), tailwindcss(), ...(single ? [viteSingleFile()] : [seoFiles(site)])],
    resolve: { alias: { "@": path.resolve(root, "src") } },
    define: { __HASH_ROUTER__: JSON.stringify(single) },
    build: { outDir: single ? "dist-single" : "dist", chunkSizeWarningLimit: 900 },
  };
});
