import type { Manifest, SectorData } from './types';
import { loadSector } from './loaders';

/** Empty mapped cells are traversable, unlike unavailable data. */
export async function loadMappedSector(id: string, manifest: Manifest): Promise<SectorData> {
  const sector = manifest.sectors.find(s => s.id === id);
  if (!sector) throw new Error(`Unknown sector ${id}`);
  if (sector.buildings === 0 && sector.roads === 0 && !sector.trees && !sector.areas) return { buildings: [], roads: [] };
  return loadSector(id);
}

export function retainSectors(active: Record<string, SectorData>, wanted: string[]) {
  const ids = new Set(wanted);
  return Object.fromEntries(Object.entries(active).filter(([id]) => ids.has(id)));
}