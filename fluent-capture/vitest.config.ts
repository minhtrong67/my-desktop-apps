import { defineConfig } from "vitest/config";
import solid from "@solidjs/vite-plugin";
export default defineConfig({
  plugins: [solid()],
  resolve: { conditions: ["browser", "development"] },
  test: { environment: "jsdom", include: ["tests/**/*.test.tsx", "tests/**/*.test.ts"], server: { deps: { inline: [/solid-js/, /@solidjs/] } } },
});
