import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));
export default defineConfig({
  root: here("./"),
  publicDir: here("../public/"),
  base: "/table-des-brumes/",
  plugins: [react()],
  build: { outDir: here("../outputs/pages/"), emptyOutDir: true },
  css: { postcss: { plugins: [] } },
});
