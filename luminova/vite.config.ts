import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

const FONTS_LINK =
  '<link rel="preconnect" href="https://fonts.googleapis.com" />' +
  '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;1,400&family=Manrope:wght@300..700&display=swap" />';

export default defineConfig({
  plugins: [
    react(),
    {
      name: "luminova-cdn-fonts",
      transformIndexHtml: (html) =>
        process.env.VITE_FONTS_CDN ? html.replace("</title>", `</title>\n    ${FONTS_LINK}`) : html,
    },
  ],
  base: "./",
  build: {
    target: "es2022",
    chunkSizeWarningLimit: 1600,
  },
  preview: { allowedHosts: true },
  test: { environment: "node", globals: true, include: ["src/**/*.test.ts"] },
});
