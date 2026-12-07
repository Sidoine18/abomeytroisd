import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense } from 'react';
import { pageHead } from "@/lib/seo";

const ExplorerExperience = lazy(() => import('@/components/explorer/ExplorerExperience'));

export const Route = createFileRoute("/explorer")({
  validateSearch: (search: Record<string, unknown>): { lat?: number; lon?: number } => {
    const result: { lat?: number; lon?: number } = {};
    const lat = search['lat'], lon = search['lon'];
    if (lat !== undefined && Number.isFinite(Number(lat))) result.lat = Number(lat);
    if (lon !== undefined && Number.isFinite(Number(lon))) result.lon = Number(lon);
    return result;
  },
  head: () =>
    pageHead({
      path: "/explorer",
      title: "Explorer en 3D — ABOMEY 3D",
      description:
        "Explorez Abomey à pied en 3D parmi les routes et empreintes de bâtiments OpenStreetMap, avec chargement progressif des secteurs.",
      shareDescription:
        "Visite interactive d’Abomey en 3D, données géographiques ouvertes et reconstruction partielle.",
    }),
  component: ExplorerPage,
});

function ExplorerPage() {
  const search = Route.useSearch();
  return <ClientOnly fallback={<div className="p-8"><h1 className="sr-only">Explorer Abomey en 3D</h1>Chargement d’Abomey 3D…</div>}><Suspense fallback={<div className="p-8">Chargement de l’exploration…</div>}><ExplorerExperience lat={search.lat} lon={search.lon} /></Suspense></ClientOnly>;
}
