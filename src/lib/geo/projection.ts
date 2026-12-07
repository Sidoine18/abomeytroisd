// Projection locale équirectangulaire (précision < 0,1 % sur l'emprise d'Abomey, ~5 km).
// Axe X = est (m), axe Z = sud (m) — convention Three.js (Z négatif = nord).
export interface Origin {
  lat: number;
  lon: number;
}

const M_PER_DEG_LAT = 110574;
const M_PER_DEG_LON_EQ = 111320;

export function project(lat: number, lon: number, o: Origin): [number, number] {
  const kx = M_PER_DEG_LON_EQ * Math.cos((o.lat * Math.PI) / 180);
  return [(lon - o.lon) * kx, -(lat - o.lat) * M_PER_DEG_LAT];
}

export function unproject(x: number, z: number, o: Origin): { lat: number; lon: number } {
  const kx = M_PER_DEG_LON_EQ * Math.cos((o.lat * Math.PI) / 180);
  return { lat: o.lat - z / M_PER_DEG_LAT, lon: o.lon + x / kx };
}

/** Distance géodésique (haversine) en mètres. */
export function haversine(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const R = 6371008.8;
  const r = Math.PI / 180;
  const dLat = (bLat - aLat) * r;
  const dLon = (bLon - aLon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export interface Grid {
  ni: number;
  nj: number;
  bbox: [number, number, number, number]; // W S E N
}

/** Secteur (i,j) contenant un point, ou null hors grille. */
export function sectorAt(lat: number, lon: number, grid: Grid, cell: number): { i: number; j: number } | null {
  const [W, S] = grid.bbox;
  const i = Math.floor((lon - W) / cell);
  const j = Math.floor((lat - S) / cell);
  if (i < 0 || j < 0 || i >= grid.ni || j >= grid.nj) return null;
  return { i, j };
}

/** Identifiants des secteurs à charger autour d'un point (rayon en nombre de cellules). */
export function sectorsAround(lat: number, lon: number, grid: Grid, cell: number, radius: number): string[] {
  const c = sectorAt(lat, lon, grid, cell);
  if (!c) return [];
  const ids: string[] = [];
  for (let di = -radius; di <= radius; di++)
    for (let dj = -radius; dj <= radius; dj++) {
      const i = c.i + di;
      const j = c.j + dj;
      if (i >= 0 && j >= 0 && i < grid.ni && j < grid.nj) ids.push(`s${i}_${j}`);
    }
  return ids;
}

/** Test point-dans-polygone (ray casting) sur coordonnées planes. */
export function pointInPolygon(x: number, y: number, poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (!a || !b) continue;
    const [xi, yi] = a;
    const [xj, yj] = b;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export const DEFAULT_BUILDING_HEIGHT = 3.2;
export const LEVEL_HEIGHT = 3;

/** Hauteur d'un bâtiment : donnée OSM si présente, sinon valeur par défaut marquée approximative. */
export function buildingHeight(b: { h?: number; l?: number }): { height: number; approximate: boolean } {
  if (b.h && b.h > 0) return { height: b.h, approximate: false };
  if (b.l && b.l > 0) return { height: b.l * LEVEL_HEIGHT, approximate: false };
  return { height: DEFAULT_BUILDING_HEIGHT, approximate: true };
}
