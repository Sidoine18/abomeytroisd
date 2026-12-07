import type { Manifest, Poi } from './types';
import { project, sectorAt } from '@/lib/geo/projection';

export const DEFAULT_START = { lat: 7.183637, lon: 1.99314 };

export function validPosition(lat: number, lon: number, manifest: Manifest) {
  return Number.isFinite(lat) && Number.isFinite(lon) && sectorAt(lat, lon, manifest.grid, manifest.cell) !== null;
}

export function filterPlaces(pois: Poi[], query: string, category: string) {
  const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return pois.filter(p => (category === 'all' || p.cat === category) && normalize(p.name).includes(normalize(query.trim())));
}

export function nearestPlace(pois: Poi[], x: number, z: number, manifest: Manifest) {
  let best: Poi | undefined;
  let distance = Infinity;
  for (const poi of pois) {
    const [px, pz] = project(poi.lat, poi.lon, manifest.origin);
    const d = Math.hypot(px - x, pz - z);
    if (d < distance) { best = poi; distance = d; }
  }
  return { place: best, distance };
}