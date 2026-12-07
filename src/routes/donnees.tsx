import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { SiteHeader, SiteFooter } from "@/components/site/SiteHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { loadManifest, loadPois, loadSquares } from "@/lib/data/loaders";
import type { Manifest, SectorMeta, SectorStatus } from "@/lib/data/types";
import { sendContribution } from "@/lib/forms/formspree";
import { pageHead } from "@/lib/seo";

const DESC = "Couverture réelle d'ABOMEY 3D secteur par secteur : sources, licences, ce qui est importé, partiel ou manquant.";

export const Route = createFileRoute("/donnees")({
  head: () => pageHead({ path: "/donnees", title: "Données & couverture — ABOMEY 3D", description: DESC }),
  component: DataPage,
});

const STATUS: Record<SectorStatus, { label: string; cls: string; desc: string }> = {
  imported: { label: "Bâtiments importés", cls: "bg-verified", desc: "Empreintes OSM présentes ; volumes 3D générés, hauteurs estimées." },
  partial: { label: "Import partiel", cls: "bg-provisional", desc: "Quelques bâtiments seulement : la cartographie est incomplète." },
  roads_only: { label: "Routes seulement", cls: "bg-secondary", desc: "Réseau routier présent, aucun bâtiment cartographié." },
  pending: { label: "En attente", cls: "bg-pending", desc: "Aucune donnée exploitable pour l'instant." },
  empty: { label: "Vide", cls: "bg-muted", desc: "Aucune donnée." },
};

const SOURCES = [
  { n: "OpenStreetMap", l: "ODbL 1.0", u: "https://www.openstreetmap.org/copyright", use: "Routes, empreintes de bâtiments, lieux, végétation, places publiques" },
  { n: "UNESCO — fiche 323", l: "Citation", u: "https://whc.unesco.org/fr/list/323", use: "Faits historiques sur les Palais royaux" },
  { n: "Wikimedia Commons", l: "CC BY / CC BY-SA", u: "https://commons.wikimedia.org", use: "Références photographiques des palais (liens, non intégrées en 3D)" },
  { n: "Poly Haven", l: "CC0", u: "https://polyhaven.com", use: "Textures de sol et de murs" },
  { n: "Kenney / Quaternius", l: "CC0", u: "https://kenney.nl", use: "Modèle du visiteur et des passants d'ambiance" },
];

const MISSING = [
  "Hauteurs réelles des bâtiments (OSM n'en contient presque pas : hauteurs estimées).",
  "Trottoirs : aucun n'est cartographié à Abomey, donc aucun n'est dessiné.",
  "Relevés et plans des Palais royaux : volumes approximatifs, pas de reconstruction exacte.",
  "Modèle mesuré de la statue du Roi Béhanzin : volume indicatif seulement.",
  "Bâtiments des secteurs « routes seulement » et « partiels ».",
  "Services publics et commerces vérifiés sur le terrain.",
];

const contribSchema = z.object({
  type: z.string().min(1),
  location: z.string().trim().min(2, "Indiquez un lieu ou des coordonnées").max(200),
  message: z.string().trim().min(10, "Décrivez la donnée (10 caractères minimum)").max(2000),
  source: z.string().trim().max(300),
  email: z.union([z.literal(""), z.string().trim().email("Adresse invalide").max(255)]),
});

function DataPage() {
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [counts, setCounts] = useState<{ pois: number; squares: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState<SectorMeta | null>(null);

  useEffect(() => {
    loadManifest().then(setManifest).catch(() => setFailed(true));
    Promise.all([loadPois(), loadSquares()])
      .then(([p, s]) => setCounts({ pois: p.length, squares: s.items.length }))
      .catch(() => undefined);
  }, []);

  const stats = useMemo(() => {
    if (!manifest) return null;
    const by: Record<SectorStatus, number> = { imported: 0, partial: 0, roads_only: 0, pending: 0, empty: 0 };
    let buildings = 0, roads = 0, trees = 0, areas = 0;
    for (const s of manifest.sectors) {
      by[s.status] += 1;
      buildings += s.buildings; roads += s.roads; trees += s.trees ?? 0; areas += s.areas ?? 0;
    }
    return { by, buildings, roads, trees, areas, verified: manifest.sectors.filter((s) => s.verification === "verified").length };
  }, [manifest]);

  const rows = useMemo(() => {
    if (!manifest) return [];
    const { ni, nj } = manifest.grid;
    const grid: (SectorMeta | undefined)[][] = [];
    for (let j = nj - 1; j >= 0; j--) {
      const row: (SectorMeta | undefined)[] = [];
      for (let i = 0; i < ni; i++) row.push(manifest.sectors.find((s) => s.i === i && s.j === j));
      grid.push(row);
    }
    return grid;
  }, [manifest]);

  const center = (s: SectorMeta) => ({ lat: (s.bounds[1] + s.bounds[3]) / 2, lon: (s.bounds[0] + s.bounds[2]) / 2 });

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-20">
        <p className="eyebrow text-primary">Transparence</p>
        <h1 className="mt-3 text-4xl font-bold md:text-5xl">Données & couverture</h1>
        <p className="mt-4 max-w-2xl text-muted-foreground">
          Ce que la plateforme contient réellement, d'où viennent les données, et ce qui manque encore.
          Rien n'est vérifié sur le terrain à ce jour : tout est marqué comme provisoire.
        </p>

        {failed && <p className="mt-8 text-destructive">Impossible de charger le manifeste des données.</p>}

        {stats && manifest && (
          <>
            <dl className="mt-10 grid grid-cols-2 gap-3 md:grid-cols-4">
              {[
                ["Secteurs", manifest.sectors.length],
                ["Bâtiments (empreintes)", stats.buildings],
                ["Segments de routes", stats.roads],
                ["Lieux référencés", counts?.pois ?? "…"],
                ["Places & marchés", counts?.squares ?? "…"],
                ["Arbres cartographiés", stats.trees],
                ["Surfaces vertes", stats.areas],
                ["Secteurs vérifiés terrain", stats.verified],
              ].map(([k, v]) => (
                <div key={String(k)} className="rounded-lg border bg-card p-4">
                  <dt className="text-xs text-muted-foreground">{k}</dt>
                  <dd className="mt-1 font-display text-2xl font-bold">{typeof v === "number" ? v.toLocaleString("fr-FR") : v}</dd>
                </div>
              ))}
            </dl>

            <section className="mt-14 grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
              <div>
                <h2 className="text-2xl font-bold">Grille de couverture</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  {manifest.grid.ni}×{manifest.grid.nj} secteurs d'environ 550 m. Nord en haut. Touchez un secteur pour le détail.
                </p>
                <div className="mt-4 grid gap-1" style={{ gridTemplateColumns: `repeat(${manifest.grid.ni}, minmax(0, 1fr))` }}>
                  {rows.flat().map((s, k) =>
                    s ? (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSelected(s)}
                        aria-label={`Secteur ${s.id} : ${STATUS[s.status].label}`}
                        className={`aspect-square rounded-sm ${STATUS[s.status].cls} transition hover:opacity-80 ${selected?.id === s.id ? "ring-3 ring-ring" : ""}`}
                      />
                    ) : (
                      <div key={k} className="aspect-square rounded-sm bg-muted" />
                    ),
                  )}
                </div>
                <ul className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
                  {(["imported", "partial", "roads_only", "pending"] as SectorStatus[]).map((k) => (
                    <li key={k} className="flex items-start gap-2">
                      <span className={`mt-1 size-3 shrink-0 rounded-sm ${STATUS[k].cls}`} />
                      <span><strong>{STATUS[k].label}</strong> ({stats.by[k]}) — <span className="text-muted-foreground">{STATUS[k].desc}</span></span>
                    </li>
                  ))}
                </ul>
              </div>
              <aside className="rounded-lg border bg-card p-5">
                {selected ? (
                  <>
                    <p className="eyebrow text-primary">Secteur {selected.id}</p>
                    <p className="mt-2 font-semibold">{STATUS[selected.status].label}</p>
                    <ul className="mt-3 space-y-1 text-sm">
                      <li>{selected.buildings} bâtiments</li>
                      <li>{selected.roads} segments de routes</li>
                      <li>{selected.trees ?? 0} arbres · {selected.areas ?? 0} surfaces vertes</li>
                      <li className="text-muted-foreground">Centre : {center(selected).lat.toFixed(4)} N, {center(selected).lon.toFixed(4)} E</li>
                      <li className="text-muted-foreground">Non vérifié sur le terrain</li>
                    </ul>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Button asChild size="sm"><Link to="/explorer" search={center(selected)}>Voir en 3D</Link></Button>
                      <Button asChild size="sm" variant="outline"><Link to="/carte">Carte</Link></Button>
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">Sélectionnez un secteur dans la grille.</p>
                )}
              </aside>
            </section>

            <p className="mt-6 text-xs text-muted-foreground">
              Instantané OSM du {new Date(manifest.source.snapshot).toLocaleDateString("fr-FR")} · {manifest.source.attribution} ({manifest.source.license}).
            </p>
          </>
        )}

        <section className="mt-16 grid gap-10 md:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold">Sources & licences</h2>
            <ul className="mt-4 space-y-3 text-sm">
              {SOURCES.map((s) => (
                <li key={s.n} className="rounded-lg border p-3">
                  <a href={s.u} target="_blank" rel="noreferrer" className="font-semibold underline">{s.n}</a>
                  <span className="ml-2 text-xs text-muted-foreground">{s.l}</span>
                  <p className="mt-1 text-muted-foreground">{s.use}</p>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-2xl font-bold">Ce qui manque</h2>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-muted-foreground">
              {MISSING.map((m) => <li key={m}>{m}</li>)}
            </ul>
          </div>
        </section>

        <section className="mt-16 max-w-2xl">
          <h2 className="text-2xl font-bold">Contribuer une donnée</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Une erreur, un bâtiment manquant, une photo ou un document fiable ? Envoyez-le : chaque contribution est relue avant intégration.
          </p>
          <ContributionForm />
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

function ContributionForm() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  return (
    <form
      className="mt-6 grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const fd = Object.fromEntries(new FormData(form));
        const r = contribSchema.safeParse(fd);
        if (!r.success) {
          setErrors(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message])));
          return;
        }
        setErrors({});
        setSending(true);
        void sendContribution({ ...r.data, _subject: `ABOMEY 3D — contribution (${r.data.type})` }).then((ok) => {
          setSending(false);
          if (ok) { form.reset(); toast.success("Contribution envoyée. Merci !"); }
          else toast.error("L'envoi a échoué. Réessayez dans un instant.");
        });
      }}
    >
      <select name="type" aria-label="Type de contribution" className="h-10 rounded-md border bg-background px-3 text-sm">
        <option value="correction">Correction d'une donnée</option>
        <option value="manquant">Bâtiment ou lieu manquant</option>
        <option value="photo">Photo ou document</option>
        <option value="autre">Autre</option>
      </select>
      <Input name="location" placeholder="Lieu ou coordonnées" aria-label="Lieu" />
      {errors["location"] && <p className="text-xs text-destructive">{errors["location"]}</p>}
      <Textarea name="message" rows={4} placeholder="Description" aria-label="Description" />
      {errors["message"] && <p className="text-xs text-destructive">{errors["message"]}</p>}
      <Input name="source" placeholder="Source (lien, document…) — facultatif" aria-label="Source" />
      <Input name="email" type="email" placeholder="Email — facultatif" aria-label="Email" />
      {errors["email"] && <p className="text-xs text-destructive">{errors["email"]}</p>}
      <Button type="submit" className="justify-self-start" disabled={sending}>{sending ? "Envoi…" : "Envoyer la contribution"}</Button>
    </form>
  );
}
