import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { SiteHeader } from "@/components/site/SiteHeader";
import { pageHead } from "@/lib/seo";

const CityMap = lazy(() => import("@/components/map/CityMap"));
const DESC = "Carte interactive d'Abomey : recherche des lieux OpenStreetMap, couverture des secteurs et accès direct à la vue 3D.";

export const Route = createFileRoute("/carte")({
  head: () => pageHead({ path: "/carte", title: "Carte interactive — ABOMEY 3D", description: DESC }),
  component: () => (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <h1 className="sr-only">Carte interactive d'Abomey</h1>
      <ClientOnly fallback={<p className="p-8">Chargement de la carte…</p>}>
        <Suspense fallback={<p className="p-8">Chargement de la carte…</p>}><CityMap /></Suspense>
      </ClientOnly>
    </div>
  ),
});
