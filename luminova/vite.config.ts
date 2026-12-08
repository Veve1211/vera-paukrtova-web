import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: "./",
  build: {
    target: "es2022",
    chunkSizeWarningLimit: 1600,
  },
  preview: { allowedHosts: true },
  test: { environment: "node", globals: true, include: ["src/**/*.test.ts"] },
});
