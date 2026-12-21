// Vite config used only to render the real UI with demo data (see capture.mjs) — not part of the app build.
import { defineConfig } from "vite";
import solid from "@solidjs/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));
export default defineConfig({
  root,
  plugins: [solid(), tailwindcss()],
  resolve: { alias: [{ find: /^(\.\.?\/)+lib\/tauri$/, replacement: fileURLToPath(new URL("./tauri.mock.ts", import.meta.url)) }] },
  server: { port: 5199, strictPort: true, fs: { allow: [root] } },
});
