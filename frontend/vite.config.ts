import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { nodePolyfills } from "vite-plugin-node-polyfills";

// The app uses the off-chain library as source (../off-chain/src), so the
// transactions it builds are exactly the ones the CLI and tests build. Mesh
// is resolved once, from this package.
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    nodePolyfills({ include: ["buffer", "crypto", "stream", "util", "events", "process"], globals: { Buffer: true, process: true, global: true } }),
  ],
  resolve: {
    alias: { "fundora-off-chain": fileURLToPath(new URL("../off-chain/src/index.ts", import.meta.url)) },
    dedupe: ["@meshsdk/core", "@contracts-library/meshjs"],
  },
  server: { port: 5173, fs: { allow: [".."] } },
  build: { target: "es2022", chunkSizeWarningLimit: 6000 },
  optimizeDeps: { esbuildOptions: { target: "es2022" } },
});
