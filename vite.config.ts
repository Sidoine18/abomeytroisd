import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import { nitro } from "nitro/vite";

// Configuration autonome d'ABOMEY 3D (TanStack Start + Nitro).
// Sur Vercel, Nitro détecte automatiquement l'environnement (variable VERCEL=1)
// et génère la sortie Build Output API (.vercel/output). En local, `npm run build`
// produit une sortie Node standard dans .output/.
export default defineConfig({
  server: { port: 5173 },
  resolve: {
    // Une seule copie de React / Three / TanStack, indispensable pour R3F.
    dedupe: [
      "react",
      "react-dom",
      "three",
      "@tanstack/react-router",
      "@tanstack/react-query",
      "@tanstack/react-start",
    ],
  },
  plugins: [
    tsConfigPaths({ projects: ["./tsconfig.json"] }),
    // Le point d'entrée serveur src/server.ts enveloppe le rendu SSR (page d'erreur de secours).
    tanstackStart({ server: { entry: "server" } }),
    nitro(),
    viteReact(),
    tailwindcss(),
  ],
});
