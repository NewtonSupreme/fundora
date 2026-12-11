import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type Plugin } from "vite";
import { nodePolyfills } from "vite-plugin-node-polyfills";

import { describeKyc, type KycEnv, kycRoutes } from "./server/kyc";

// Identity verification routes (/api/kyc/*). They check zkPassport proofs and
// hold the Didit API key, so they run in the dev and preview servers, never in
// the browser bundle: their variables have no VITE_ prefix and stay server-side.
function kyc(env: KycEnv): Plugin {
  const routes = kycRoutes(env);
  return {
    name: "fundora-kyc",
    configureServer(server) {
      server.middlewares.use(routes);
      server.httpServer?.once("listening", () => console.log(`  KYC: ${describeKyc(env)}`));
    },
    configurePreviewServer(server) {
      server.middlewares.use(routes);
    },
  };
}

function kycEnv(mode: string): KycEnv {
  const env = loadEnv(mode, process.cwd(), ["DIDIT_", "FUNDORA_", "ZKPASSPORT_"]) as KycEnv;
  // The dev server also accepts zkPassport's mock passports unless told otherwise; preview and builds do not.
  return { ...env, ZKPASSPORT_DEV_MODE: env.ZKPASSPORT_DEV_MODE ?? (mode === "development" ? "1" : "0") };
}

// The app uses the off-chain library as source (../off-chain/src), so the
// transactions it builds are exactly the ones the CLI and tests build. Mesh
// is resolved once, from this package.
export default defineConfig(({ mode }) => ({
  plugins: [
    kyc(kycEnv(mode)),
    react(),
    tailwindcss(),
    // Browser builds need these; tests run in Node, which has the real modules (the KYC server needs node:crypto).
    ...(process.env.VITEST ? [] : [nodePolyfills({ include: ["buffer", "crypto", "stream", "util", "events", "process"], globals: { Buffer: true, process: true, global: true } })]),
  ],
  resolve: {
    alias: { "fundora-off-chain": fileURLToPath(new URL("../off-chain/src/index.ts", import.meta.url)) },
    dedupe: ["@meshsdk/core", "@contracts-library/meshjs"],
  },
  server: { port: 5173, fs: { allow: [".."] }, watch: { ignored: ["**/.data/**"] } },
  build: { target: "es2022", chunkSizeWarningLimit: 6000 },
  // The zkPassport SDK loads on demand; pre-bundling it up front avoids a reload the first time it is used.
  optimizeDeps: { include: ["@zkpassport/sdk"], esbuildOptions: { target: "es2022" } },
}));
