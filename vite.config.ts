/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Base "/borneaselfie/" : indispensable pour que les ressources se chargent
// correctement sous https://franckgaliniephoto.github.io/borneaselfie/
export default defineConfig({
  plugins: [react()],
  base: "/borneaselfie/",
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
