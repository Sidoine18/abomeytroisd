import type { Manifest, Poi, SectorData } from "./types";

const cache = new Map<string, Promise<unknown>>();

function getJSON<T>(url: string): Promise<T> {
  if (!cache.has(url)) {
    cache.set(
      url,
      fetch(url).then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`);
        return r.json();
      }).catch((e) => {
        cache.delete(url);
        throw e;
      }),
    );
  }
  return cache.get(url) as Promise<T>;
}

export const loadManifest = () => getJSON<Manifest>("/data/manifest.json");
export const loadPois = () => getJSON<Poi[]>("/data/pois.json");
export const loadSquares = () => getJSON<import("./types").SquaresFile>("/data/squares.json");
export const loadSector = (id: string) => getJSON<SectorData>(`/data/sectors/${id}.json`);

export const PLAYER_POS_KEY = "abomey3d:lastPosition";
