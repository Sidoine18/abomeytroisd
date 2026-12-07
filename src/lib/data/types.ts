export type SectorStatus = "imported" | "partial" | "roads_only" | "pending" | "empty";

export interface SectorMeta {
  id: string;
  i: number;
  j: number;
  bounds: [number, number, number, number];
  buildings: number;
  roads: number;
  status: SectorStatus;
  verification: "unverified" | "verified";
  trees?: number;
  areas?: number;
}

export interface Manifest {
  version: number;
  origin: { lat: number; lon: number };
  cell: number;
  grid: { ni: number; nj: number; bbox: [number, number, number, number] };
  buildingBbox: [number, number, number, number];
  source: { name: string; license: string; attribution: string; url: string; snapshot: string };
  sectors: SectorMeta[];
}

export interface BuildingRec {
  id: number;
  c: [number, number][]; // [lon, lat]
  l?: number;
  h?: number;
  t?: string;
  n?: string;
}
export interface RoadRec {
  id: number;
  k: string;
  n?: string | null;
  c: [number, number][];
}
/** Arbre cartographié individuellement (OSM natural=tree). s/g/l = species/genus/leaf_type. */
export interface TreeRec { id: number; c: [number, number]; h?: number; s?: string; g?: string; l?: string }
/** Surface végétale ou de loisir OSM (park, garden, pitch, grass, scrub, village_green, cemetery…). */
export interface AreaRec { id: number; k: string; n?: string; c: [number, number][] }
export interface SectorData {
  buildings: BuildingRec[];
  roads: RoadRec[];
  trees?: TreeRec[];
  areas?: AreaRec[];
}

export type PoiCategory = "patrimoine" | "culte" | "tourisme" | "public" | "equipement" | "commerce" | "lieu" | "autre";

export interface Poi {
  id: string;
  name: string;
  lat: number;
  lon: number;
  cat: PoiCategory;
  tags: Record<string, string>;
  outline?: [number, number][];
}

export const STATUS_LABEL: Record<SectorStatus, string> = {
  imported: "Bâtiments importés",
  partial: "Import partiel",
  roads_only: "Routes seulement",
  pending: "En attente",
  empty: "Aucune donnée",
};

export const CATEGORY_LABEL: Record<PoiCategory, string> = {
  patrimoine: "Patrimoine",
  culte: "Lieu de culte",
  tourisme: "Hébergement / tourisme",
  public: "Service public",
  equipement: "Équipement",
  commerce: "Commerce",
  lieu: "Lieu-dit",
  autre: "Autre",
};

/** Place publique, marché ou parc cartographié (OSM). Sans "outline", seule la position est connue. */
export interface SquareRec { id: string; k: "place" | "marche" | "parc" | "pietonne"; n?: string | null; wikidata?: string; c: [number, number]; outline?: [number, number][]; line?: [number, number][] }
export interface SquaresFile { source: string; snapshot?: string; items: SquareRec[] }
