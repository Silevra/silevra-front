import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, "SILEVRA_DEV_API_URL");

  return {
    plugins: [react()],
    server: {
      proxy: { "/api": env.SILEVRA_DEV_API_URL ?? "http://127.0.0.1:3001" },
    },
  };
});
