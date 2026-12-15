import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // The lazy canvas chunk's measured floor is the three.js + fiber runtime
  // itself (~947 kB minified; three alone ~893 kB, drei helpers ~2 kB of
  // it), and it only loads when the WebGL canvas mounts. Raising
  // chunkSizeWarningLimit from the Vite default (500 kB) to 1000 kB is a
  // warning-threshold change, not a bundle-size reduction: the measured
  // canvas chunk stays 946.89 kB. The 1000 kB limit keeps the warning for
  // regressions beyond that expected engine size.
  build: {
    chunkSizeWarningLimit: 1000,
  },
  server: {
    host: "127.0.0.1",
    port: 5173,
  },
  preview: {
    host: "127.0.0.1",
    port: 4173,
  },
});
