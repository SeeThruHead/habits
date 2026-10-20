import stylex from "@stylexjs/unplugin/vite"
import { defineConfig } from "vite"

const server = "http://127.0.0.1:3000"

export default defineConfig({
  plugins: [stylex({ devMode: "full" })],
  build: { outDir: "dist/client", emptyOutDir: true, target: "es2022" },
  worker: { format: "es" },
  optimizeDeps: { exclude: ["@livestore/wa-sqlite"] },
  server: {
    port: 5173,
    proxy: { "/rpc": server, "/sync": server, "/auth": server, "/mcp": server, "/healthz": server }
  }
})
