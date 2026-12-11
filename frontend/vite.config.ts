import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type Plugin } from "vite";
import { nodePolyfills } from "vite-plugin-node-polyfills";

import { type DiditEnv, diditEnabled, kycRoutes } from "./server/didit";

// Identity verification routes (/api/kyc/*). They hold the Didit API key, so
// they run in the dev and preview servers, never in the browser bundle: the
// DIDIT_* variables have no VITE_ prefix and are not exposed to the client.
function kyc(env: DiditEnv): Plugin {
  const routes = kycRoutes(env);
  return {
    name: "fundora-kyc",
    configureServer(server) {
      server.middlewares.use(routes);
      server.httpServer?.once("listening", () => console.log(`  KYC: ${diditEnabled(env) ? "Didit" : "demo (set DIDIT_API_KEY and DIDIT_WORKFLOW_ID to use Didit)"}`));
    },
    configurePreviewServer(server) {
      server.middlewares.use(routes);
    },
  };
}

// The app uses the off-chain library as source (../off-chain/src), so the
// transactions it builds are exactly the ones the CLI and tests build. Mesh
// is resolved once, from this package.
export default defineConfig(({ mode }) => ({
  plugins: [
    kyc({ ...(loadEnv(mode, process.cwd(), ["DIDIT_", "FUNDORA_"]) as DiditEnv) }),
    react(),
    tailwindcss(),
    // Browser builds need these; tests run in Node, which has the real modules (the KYC server needs node:crypto).
    ...(process.env.VITEST ? [] : [nodePolyfills({ include: ["buffer", "crypto", "stream", "util", "events", "process"], globals: { Buffer: true, process: true, global: true } })]),
  ],
  resolve: {
    alias: { "fundora-off-chain": fileURLToPath(new URL("../off-chain/src/index.ts", import.meta.url)) },
    dedupe: ["@meshsdk/core", "@contracts-library/meshjs"],
  },
  server: { port: 5173, fs: { allow: [".."] } },
  build: { target: "es2022", chunkSizeWarningLimit: 6000 },
  optimizeDeps: { esbuildOptions: { target: "es2022" } },
}));
