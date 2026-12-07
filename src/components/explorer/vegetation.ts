import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { project, type Origin } from '@/lib/geo/projection';
import type { AreaRec, TreeRec } from '@/lib/data/types';
import { sceneColor } from './palette';

/** Height used when OSM gives none — marked approximate in the UI. */
export const DEFAULT_TREE_HEIGHT = 8;
const AREA_COLOR: Record<string, string> = {
  park: '--scene-grass', garden: '--scene-grass', grass: '--scene-grass', village_green: '--scene-grass', meadow: '--scene-grass',
  cemetery: '--scene-grass', scrub: '--scene-scrub', grassland: '--scene-scrub', wood: '--scene-foliage-2', forest: '--scene-foliage-2',
  pitch: '--scene-pitch', farmland: '--scene-scrub', orchard: '--scene-grass',
};

function seeded(n: number) { const x = Math.sin(n * 78.233) * 43758.5453; return x - Math.floor(x); }

function colorize(g: THREE.BufferGeometry, c: THREE.Color) {
  const n = g.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

/** One merged mesh per sector: each OSM tree node at its exact projected position. Species is unknown, so the form is generic. */
export function buildTrees(trees: TreeRec[], origin: Origin) {
  if (!trees.length) return { geometry: null as THREE.BufferGeometry | null, trunks: [] as { x: number; z: number }[], approximate: 0 };
  const bark = new THREE.Color(sceneColor('--scene-bark'));
  const leaves = [1, 2].map(i => new THREE.Color(sceneColor(`--scene-foliage-${i}`)));
  const parts: THREE.BufferGeometry[] = [], trunks: { x: number; z: number }[] = [];
  let approximate = 0;
  for (const t of trees) {
    const [x, z] = project(t.c[1], t.c[0], origin);
    const h = t.h && t.h > 1 && t.h < 60 ? t.h : (approximate++, DEFAULT_TREE_HEIGHT);
    const r = seeded(t.id), crownR = h * (0.3 + r * 0.08), trunkH = h * 0.45;
    const trunk = new THREE.CylinderGeometry(h * 0.025, h * 0.04, trunkH, 6).toNonIndexed();
    trunk.translate(x, trunkH / 2, z);
    parts.push(colorize(trunk, bark));
    for (let k = 0; k < 3; k++) {
      const lobe = new THREE.IcosahedronGeometry(crownR * (k ? 0.72 : 1), 1);
      const ang = r * 6.28 + k * 2.1, off = k ? crownR * 0.55 : 0;
      lobe.scale(1, 0.75, 1);
      lobe.translate(x + Math.cos(ang) * off, trunkH + crownR * (k ? 0.45 : 0.6), z + Math.sin(ang) * off);
      parts.push(colorize(lobe, (leaves[(t.id + k) % 2] ?? bark).clone().offsetHSL(0, 0, (seeded(t.id + k) - 0.5) * 0.06)));
    }
    trunks.push({ x, z });
  }
  const geometry = mergeGeometries(parts);
  parts.forEach(p => p.dispose());
  geometry.computeVertexNormals();
  return { geometry, trunks, approximate };
}

/** Flat OSM land-use polygons (parks, pitches, scrub…), drawn just above the ground. */
export function buildAreas(areas: AreaRec[], origin: Origin) {
  const pos: number[] = [], cols: number[] = [];
  for (const a of areas) {
    const pts = a.c.slice(0, -1).map(([lon, lat]) => { const [x, z] = project(lat, lon, origin); return new THREE.Vector2(x, z); });
    if (pts.length < 3) continue;
    const c = new THREE.Color(sceneColor(AREA_COLOR[a.k] ?? '--scene-grass'));
    const y = a.k === 'pitch' ? 0.025 : 0.02;
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts, [])) {
      for (const v of [pts[i!], pts[k!], pts[j!]]) { if (!v) continue; pos.push(v.x, y, v.y); cols.push(c.r, c.g, c.b); }
    }
  }
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.computeVertexNormals();
  return g;
}
