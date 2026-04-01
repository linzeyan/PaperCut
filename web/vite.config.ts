import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const webRoot = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: webRoot,
  base: "./",
  build: {
    outDir: resolve(webRoot, "dist"),
    emptyOutDir: true,
  },
  plugins: [react()],
});
