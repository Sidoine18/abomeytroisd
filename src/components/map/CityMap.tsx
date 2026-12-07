import { useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
maplibregl.setWorkerUrl(workerUrl);
import { Link } from "@tanstack/react-router";
import { loadManifest, loadPois } from "@/lib/data/loaders";
import { filterPlaces } from "@/lib/data/navigation";
import { CATEGORY_LABEL, STATUS_LABEL, type Manifest, type Poi, type PoiCategory, type SectorStatus } from "@/lib/data/types";

/** Resolve a CSS token (any color syntax, incl. oklch) to rgb() for MapLibre. */
function token(name: string): string {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const c = document.createElement("canvas"); c.width = c.height = 1;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = raw || "#888"; ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return `rgb(${r},${g},${b})`;
}

const STATUS_TOKEN: Record<SectorStatus, string> = {
  imported: "--verified", partial: "--provisional", roads_only: "--pending", pending: "--pending", empty: "--muted",
};

export default function CityMap() {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [pois, setPois] = useState<Poi[]>([]);
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("all");
  const [selected, setSelected] = useState<Poi | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([loadManifest(), loadPois()]).then(([m, p]) => { setManifest(m); setPois(p.filter(x => x.name)); })
      .catch(() => setError("Impossible de charger les données cartographiques."));
  }, []);

  useEffect(() => {
    if (!manifest || !box.current || map.current) return;
    const [w, s, e, n] = manifest.grid.bbox;
    const m = new maplibregl.Map({
      container: box.current,
      bounds: [[w, s], [e, n]],
      maxBounds: [[w - 0.03, s - 0.03], [e + 0.03, n + 0.03]],
      attributionControl: { compact: true },
      style: {
        version: 8,
        sources: {
          osm: { type: "raster", tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"], tileSize: 256, maxzoom: 19, attribution: manifest.source.attribution },
        },
        layers: [
          { id: "bg", type: "background", paint: { "background-color": token("--background") } },
          { id: "osm", type: "raster", source: "osm", paint: { "raster-opacity": 0.85 } },
        ],
      },
    });
    m.addControl(new maplibregl.NavigationControl(), "top-right");
    m.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-left");
    m.addControl(new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true } }), "top-right");
    m.on("load", () => {
      // Vector layers from bundled data: usable even if the raster basemap fails.
      m.addSource("sectors", { type: "geojson", data: {
        type: "FeatureCollection",
        features: manifest.sectors.map(sec => {
          const [a, b, c, d] = sec.bounds;
          return { type: "Feature", properties: { status: sec.status, color: token(STATUS_TOKEN[sec.status]), id: sec.id },
            geometry: { type: "Polygon", coordinates: [[[a, b], [c, b], [c, d], [a, d], [a, b]]] } };
        }),
      } });
      m.addLayer({ id: "sectors-fill", type: "fill", source: "sectors", paint: { "fill-color": ["get", "color"], "fill-opacity": 0.14 } });
      m.addLayer({ id: "sectors-line", type: "line", source: "sectors", paint: { "line-color": ["get", "color"], "line-width": 1, "line-opacity": 0.6 } });
      m.addSource("pois", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      m.addLayer({ id: "pois", type: "circle", source: "pois", paint: {
        "circle-radius": ["case", ["==", ["get", "cat"], "patrimoine"], 7, 5],
        "circle-color": ["case", ["==", ["get", "cat"], "patrimoine"], token("--primary"), token("--secondary")],
        "circle-stroke-color": token("--background"), "circle-stroke-width": 1.5 } });
      m.on("click", "pois", (ev: maplibregl.MapLayerMouseEvent) => {
        const id = ev.features?.[0]?.properties?.["id"] as string | undefined;
        if (id) setSelected(prev => (window as unknown as { __poiIndex?: Map<string, Poi> }).__poiIndex?.get(id) ?? prev);
      });
      m.on("mouseenter", "pois", () => { m.getCanvas().style.cursor = "pointer"; });
      m.on("mouseleave", "pois", () => { m.getCanvas().style.cursor = ""; });
      setReady(true);
    });
    map.current = m;
    return () => { m.remove(); map.current = null; };
  }, [manifest]);

  const [ready, setReady] = useState(false);
  const results = useMemo(() => filterPlaces(pois, query, cat), [pois, query, cat]);

  useEffect(() => {
    (window as unknown as { __poiIndex?: Map<string, Poi> }).__poiIndex = new Map(pois.map(p => [p.id, p]));
    const src = map.current?.getSource("pois") as maplibregl.GeoJSONSource | undefined;
    if (!ready || !src) return;
    src.setData({ type: "FeatureCollection", features: results.map(p => ({
      type: "Feature", properties: { id: p.id, cat: p.cat }, geometry: { type: "Point", coordinates: [p.lon, p.lat] } })) });
  }, [results, ready, pois]);

  useEffect(() => {
    if (selected) map.current?.flyTo({ center: [selected.lon, selected.lat], zoom: 17, speed: 1.4 });
  }, [selected]);

  const cats = useMemo(() => Array.from(new Set(pois.map(p => p.cat))) as PoiCategory[], [pois]);

  return (
    <div className="grid h-[calc(100vh-4rem)] grid-rows-[auto_1fr] md:grid-cols-[22rem_1fr] md:grid-rows-1">
      <aside className="flex max-h-[45vh] flex-col border-b border-border bg-card md:max-h-none md:border-b-0 md:border-r">
        <div className="space-y-2 p-4">
          <label className="sr-only" htmlFor="q">Rechercher un lieu</label>
          <input id="q" value={query} onChange={e => setQuery(e.target.value)} placeholder="Rechercher un lieu…"
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
          <select aria-label="Catégorie" value={cat} onChange={e => setCat(e.target.value)}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
            <option value="all">Toutes catégories</option>
            {cats.map(c => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
          </select>
          <p className="text-xs text-muted-foreground">{results.length} lieux OSM</p>
        </div>
        {selected ? (
          <div className="border-t border-border p-4 text-sm">
            <button className="mb-2 text-xs text-muted-foreground underline" onClick={() => setSelected(null)}>← Liste</button>
            <p className="eyebrow text-primary">{CATEGORY_LABEL[selected.cat]}</p>
            <h2 className="mt-1 text-lg font-semibold">{selected.name}</h2>
            <p className="mt-2 font-mono text-xs text-muted-foreground">{selected.lat.toFixed(5)}, {selected.lon.toFixed(5)}</p>
            <dl className="mt-3 space-y-1 text-xs">
              {Object.entries(selected.tags).filter(([k]) => !k.startsWith("name")).slice(0, 8).map(([k, v]) => (
                <div key={k} className="flex gap-2"><dt className="text-muted-foreground">{k}</dt><dd className="break-all">{v}</dd></div>
              ))}
            </dl>
            <p className="mt-3 text-xs text-muted-foreground">Source : OpenStreetMap (ODbL), données non vérifiées sur le terrain.</p>
            <Link to="/explorer" search={{ lat: selected.lat, lon: selected.lon }}
              className="mt-4 inline-block rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">Voir en 3D</Link>
          </div>
        ) : (
          <ul className="flex-1 overflow-y-auto border-t border-border">
            {results.slice(0, 200).map(p => (
              <li key={p.id}><button onClick={() => setSelected(p)} className="w-full px-4 py-2 text-left text-sm hover:bg-muted">
                <span className="block font-medium">{p.name}</span>
                <span className="text-xs text-muted-foreground">{CATEGORY_LABEL[p.cat]}</span>
              </button></li>
            ))}
          </ul>
        )}
      </aside>
      <div className="relative">
        <div ref={box} className="h-full min-h-[50vh] w-full" data-map-ready={ready ? "" : undefined} />
        {error && <p className="absolute inset-x-4 top-4 rounded-md bg-card p-3 text-sm text-destructive">{error}</p>}
        <div className="glass absolute bottom-8 right-3 rounded-md p-3 text-xs">
          <p className="mb-1 font-semibold">Couverture des secteurs</p>
          {(["imported", "partial", "roads_only"] as SectorStatus[]).map(s => (
            <p key={s} className="flex items-center gap-2">
              <span className={`inline-block h-3 w-3 rounded-sm ${s === "imported" ? "bg-verified" : s === "partial" ? "bg-provisional" : "bg-pending"}`} />
              {STATUS_LABEL[s]}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}
