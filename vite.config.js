import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { fileURLToPath } from "url";

/* global process */

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  // I keep local API traffic on the Node server running on port 5000.
  const backendTarget = (env.VITE_PROXY_TARGET || "http://127.0.0.1:5000").replace(/\/$/, "");

  return {
    plugins: [react()],
    server: {
      allowedHosts: ["*"],
      port: 3000,
      hmr: { overlay: false },
      proxy: {
        // I preserve /api so Node receives the same /api/v1 routes used in production.
        "/api": {
          target: backendTarget,
          changeOrigin: true,
          secure: false,
          ws: true,
        },
        "/static": {
          target: backendTarget,
          changeOrigin: true,
          secure: false,
        },
      },
    },
    resolve: {
      alias: { "@": path.resolve(__dirname, "./src") },
    },
  };
});
