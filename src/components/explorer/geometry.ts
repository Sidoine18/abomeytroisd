import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { buildingHeight, project, type Origin } from "@/lib/geo/projection";
import type { SectorData } from "@/lib/data/types";
import { sceneColor } from './palette';
import { clipSegment } from './motion';
import { TriBuilder, classify, hipRoof, flatRoof, openings, type Typology } from './architecture';

const ROAD_WIDTH: Record<string, number> = { primary: 9, secondary: 8, tertiary: 7, unclassified: 5.5, residential: 5, service: 4, pedestrian: 4, footway: 1.6, path: 1.4, track: 3 };

function hash(n: number) {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

export interface BuiltSector {
  buildings: THREE.BufferGeometry | null;
  roads: THREE.BufferGeometry | null;
  footprints: [number, number][][];
  approximateCount: number;
  heights: number[];
  /** Toits, ouvertures et soubassements typologiques (non vérifiés). */
  details: THREE.BufferGeometry | null;
  typologies: Record<Typology, number>;
}

export function buildSector(data: SectorData, origin: Origin, bounds?: [number,number,number,number], detail = true): BuiltSector {
  const detailT = new TriBuilder();
  const typologies: Record<Typology, number> = { 'maison-tole': 0, terrasse: 0 };
  const OPENING = new THREE.Color(sceneColor('--scene-opening'));
  const PLINTH = new THREE.Color(sceneColor('--scene-earth-dark'));
  const WALLS = [1,2,3,4].map(i => new THREE.Color(sceneColor(`--scene-wall-${i}`)));
  const ROOFS = [1,2].map(i => new THREE.Color(sceneColor(`--scene-roof-${i}`)));
  const geoms: THREE.BufferGeometry[] = [];
  const footprints: [number, number][][] = [];
  const heights: number[] = [];
  let approximateCount = 0;
  for (const b of data.buildings) {
    if (b.c.length < 4) continue;
    const pts = b.c.map(([lon, lat]) => project(lat, lon, origin));
    footprints.push(pts);
    const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
    const { height, approximate } = buildingHeight(b);
    heights.push(height);
    if (approximate) approximateCount++;
    const g = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
    g.rotateX(-Math.PI / 2);
    const wall = WALLS[Math.floor(hash(b.id) * WALLS.length)];
    const roof = ROOFS[Math.floor(hash(b.id + 7) * ROOFS.length)];
    const n = g.getAttribute("normal");
    const col = new Float32Array(n.count * 3);
    for (let i = 0; i < n.count; i++) {
      const c = (n.getY(i) > 0.5 ? roof : wall) ?? WALLS[0];
      if (!c) continue;
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geoms.push(g.index ? g.toNonIndexed() : g);
    const { typology, obb } = classify(pts);
    typologies[typology]++;
    const rc = roof ?? ROOFS[0]!, wc = wall ?? WALLS[0]!;
    if (typology === 'maison-tole') hipRoof(detailT, obb, height, rc);
    else flatRoof(detailT, pts, height, rc.clone().lerp(wc, 0.5));
    if (detail) openings(detailT, pts, height, OPENING, PLINTH);
  }
  const details = detailT.geometry();
  const buildings = geoms.length ? mergeGeometries(geoms) : null;
  geoms.forEach((g) => g.dispose());

  // Routes : rubans plats
  const pos: number[] = [];
  const cols: number[] = [];
  const base = new THREE.Color(sceneColor('--scene-path'));
  for (const r of data.roads) {
    const w = (ROAD_WIDTH[r.k] ?? 4) / 2;
    const paved = ['primary','secondary','tertiary'].includes(r.k);
    const c = paved ? new THREE.Color(sceneColor('--scene-road')) : base;
    const y = paved ? 0.04 : 0.03;
    const p = r.c.map(([lon, lat]) => project(lat, lon, origin));
    for (let i = 0; i < p.length - 1; i++) {
      let start = p[i], end = p[i + 1];
      if (!start || !end) continue;
      if (bounds) {
        const sw=project(bounds[1],bounds[0],origin), ne=project(bounds[3],bounds[2],origin);
        const clipped=clipSegment(start,end,[sw[0],ne[1],ne[0],sw[1]]);
        if (!clipped) continue;
        [start,end]=clipped;
      }
      const [x1, z1] = start;
      const [x2, z2] = end;
      const dx = x2 - x1, dz = z2 - z1;
      const L = Math.hypot(dx, dz) || 1;
      const nx = (-dz / L) * w, nz = (dx / L) * w;
      const ex = 0, ez = 0; // no duplicated full-road ribbons at sector seams
      const a = [x1 + nx - ex, y, z1 + nz - ez], b = [x1 - nx - ex, y, z1 - nz - ez];
      const c2 = [x2 + nx + ex, y, z2 + nz + ez], d = [x2 - nx + ex, y, z2 - nz + ez];
      pos.push(...a, ...b, ...c2, ...b, ...d, ...c2);
      for (let k = 0; k < 6; k++) cols.push(c.r, c.g, c.b);
    }
  }
  let roads: THREE.BufferGeometry | null = null;
  if (pos.length) {
    roads = new THREE.BufferGeometry();
    roads.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    roads.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    roads.computeVertexNormals();
  }
  return { buildings, roads, footprints, approximateCount, heights, details, typologies };
}

/** Texture procédurale de latérite (sol). */
export function makeGroundTexture(): THREE.CanvasTexture {
  const s = 256;
  const cv = document.createElement("canvas");
  cv.width = cv.height = s;
  const ctx = cv.getContext("2d");
  if (!ctx) throw new Error('Texture indisponible');
  ctx.fillStyle = sceneColor('--scene-ground');
  ctx.fillRect(0, 0, s, s);
  const grass = sceneColor('--secondary'), light = sceneColor('--scene-earth-light'), dark = sceneColor('--scene-earth-dark');
  for (let i = 0; i < 5000; i++) {
    const v = Math.random();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = v > 0.7 ? grass : v > 0.35 ? light : dark;
    const r = Math.random() * 3 + 0.5;
    ctx.fillRect(Math.random() * s, Math.random() * s, r, r);
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Texture d'enduit (murs) — UV en mètres issues de l'extrusion. */
export function makeWallTexture(): THREE.CanvasTexture {
  const s = 128;
  const cv = document.createElement("canvas");
  cv.width = cv.height = s;
  const ctx = cv.getContext("2d");
  if (!ctx) throw new Error('Texture indisponible');
  ctx.fillStyle = sceneColor('--scene-texture-base');
  ctx.fillRect(0, 0, s, s);
  const grain = sceneColor('--scene-texture-grain');
  for (let i = 0; i < 2500; i++) {
    ctx.fillStyle = grain;
    ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
  }
  ctx.globalAlpha = 0.12;
  ctx.fillStyle = sceneColor('--scene-earth-dark');
  ctx.fillRect(0, s - 14, s, 14); // soubassement taché de latérite
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(0.25, 0.3);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
