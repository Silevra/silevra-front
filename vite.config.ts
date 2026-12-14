import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, "SILEVRA_DEV_API_URL");
  const commit = process.env.RENDER_GIT_COMMIT || process.env.VERCEL_GIT_COMMIT_SHA || null;

  return {
    plugins: [react(), {
      name: "silevra-version",
      apply: "build",
      generateBundle() {
        this.emitFile({
          type: "asset",
          fileName: "version.json",
          source: JSON.stringify({ commit }),
        });
      },
    }],
    server: {
      proxy: { "/api": env.SILEVRA_DEV_API_URL ?? "http://127.0.0.1:3001" },
    },
  };
});
