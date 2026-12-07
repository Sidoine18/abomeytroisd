import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { SiteHeader, SiteFooter } from "@/components/site/SiteHeader";
import { loadPois } from "@/lib/data/loaders";
import { ROYAL_PALACES_FACTS } from "@/lib/data/heritage";
import { palaceReferences } from "@/lib/data/palaceReferences";
import { CATEGORY_LABEL, type Poi } from "@/lib/data/types";
import { pageHead } from "@/lib/seo";

const TITLE = "Patrimoine d'Abomey — ABOMEY 3D";
const DESC = "Sites patrimoniaux d'Abomey issus d'OpenStreetMap, faits UNESCO sourcés et photographies publiques référencées.";

export const Route = createFileRoute("/patrimoine")({
  head: () => pageHead({ path: "/patrimoine", title: TITLE, description: DESC }),
  component: HeritagePage,
});

function HeritagePage() {
  const [pois, setPois] = useState<Poi[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    loadPois().then(setPois).catch(() => setError(true));
  }, []);

  const sites = useMemo(
    () =>
      (pois ?? [])
        .filter((p) => p.cat === "patrimoine" || p.cat === "tourisme")
        .sort((a, b) => Number(!!palaceReferences(b.name)) - Number(!!palaceReferences(a.name)) || a.name.localeCompare(b.name, "fr")),
    [pois],
  );

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-20">
        <p className="eyebrow text-primary">Patrimoine</p>
        <h1 className="mt-3 text-4xl font-bold md:text-5xl">Sites patrimoniaux d'Abomey</h1>
        <p className="mt-4 max-w-2xl text-muted-foreground">
          Lieux enregistrés dans OpenStreetMap comme patrimoine ou site touristique. Positions issues de la carte,
          non vérifiées sur le terrain. Les volumes 3D des palais restent approximatifs.
        </p>

        <section className="mt-10 rounded-lg border bg-card p-6">
          <h2 className="text-xl font-semibold">Palais royaux — faits sourcés</h2>
          <ul className="mt-4 space-y-3">
            {ROYAL_PALACES_FACTS.map((f) => (
              <li key={f.text} className="text-sm">
                {f.text}{" "}
                <a href={f.source.url} target="_blank" rel="noreferrer" className="text-primary underline">
                  {f.source.label}
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-10">
          <h2 className="text-xl font-semibold">Catalogue des lieux {pois && `(${sites.length})`}</h2>
          {error && <p className="mt-4 text-destructive">Impossible de charger les lieux. Réessayez plus tard.</p>}
          {!pois && !error && <p className="mt-4 text-muted-foreground">Chargement des lieux…</p>}
          <div className="mt-6 grid gap-4 md:grid-cols-2" data-heritage-list>
            {sites.map((p) => {
              const refs = palaceReferences(p.name);
              return (
                <article key={p.id} className="flex flex-col rounded-lg border bg-card p-5">
                  <p className="eyebrow text-xs text-muted-foreground">{CATEGORY_LABEL[p.cat]}</p>
                  <h3 className="mt-1 text-lg font-semibold">{p.name}</h3>
                  <p className="mt-1 font-mono text-xs text-muted-foreground">
                    {p.lat.toFixed(5)}, {p.lon.toFixed(5)} · OSM, non vérifié
                  </p>
                  {refs && (
                    <div className="mt-3 text-sm">
                      <p className="font-medium">Photos publiques ({refs.photos.length})</p>
                      <ul className="mt-1 space-y-1">
                        {refs.photos.slice(0, 3).map((ph) => (
                          <li key={ph.url}>
                            <a href={ph.url} target="_blank" rel="noreferrer" className="text-primary underline">
                              {ph.author}, {ph.date.slice(0, 4)}
                            </a>{" "}
                            <span className="text-muted-foreground">· {ph.licence} · Wikimedia Commons</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="mt-auto flex gap-3 pt-4 text-sm">
                    <Link to="/explorer" search={{ lat: p.lat, lon: p.lon }} className="rounded-md bg-primary px-3 py-1.5 text-primary-foreground">
                      Voir en 3D
                    </Link>
                    <Link to="/carte" className="rounded-md border px-3 py-1.5">Carte</Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
