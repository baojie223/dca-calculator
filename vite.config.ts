import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { handleLocalApi } from "./server/local-api.ts";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "dca-api",
      configureServer(server) {
        server.middlewares.use((request, response, next) => {
          if (!request.url?.startsWith("/api/")) return next();
          void handleLocalApi(request, response);
        });
      },
    },
  ],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  build: { outDir: "build/web", target: ["es2020", "safari16.4"] },
});
