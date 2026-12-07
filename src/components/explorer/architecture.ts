/**
 * Générateur architectural typologique (niveau N2).
 * Il ne produit AUCUN détail réel vérifié : il habille l'empreinte OSM réelle
 * (position, emprise, orientation) d'une typologie générique — toit à quatre pans
 * en tôle pour les maisons rectangulaires, toit-terrasse pour les grandes emprises
 * ou les formes irrégulières, soubassement, porte et fenêtres réparties.
 * Les bâtiments ainsi produits restent « typologiques, non vérifiés ».
 */
import * as THREE from "three";

export type Typology = "maison-tole" | "terrasse";
type P = [number, number];

export function polygonArea(pts: P[]): number {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!, b = pts[(i + 1) % pts.length]!;
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s / 2;
}

export interface OBB { cx: number; cz: number; ux: number; uz: number; a: number; b: number }

/** Rectangle orienté d'aire minimale (directions des arêtes). a ≥ b, u = axe long. */
export function orientedBox(pts: P[]): OBB {
  let best: OBB | null = null; let bestArea = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!, q = pts[(i + 1) % pts.length]!;
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (L < 1e-6) continue;
    const ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L;
    let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
    for (const [x, z] of pts) {
      const u = x * ux + z * uz, v = -x * uz + z * ux;
      minU = Math.min(minU, u); maxU = Math.max(maxU, u); minV = Math.min(minV, v); maxV = Math.max(maxV, v);
    }
    const area = (maxU - minU) * (maxV - minV);
    if (area < bestArea) {
      bestArea = area;
      const cu = (minU + maxU) / 2, cv = (minV + maxV) / 2;
      let A = (maxU - minU) / 2, B = (maxV - minV) / 2, ax = ux, az = uz;
      if (B > A) { [A, B] = [B, A]; ax = -uz; az = ux; }
      best = { cx: cu * ux - cv * uz, cz: cu * uz + cv * ux, ux: ax, uz: az, a: A, b: B };
    }
  }
  return best ?? { cx: 0, cz: 0, ux: 1, uz: 0, a: 0, b: 0 };
}

export function classify(pts: P[]): { typology: Typology; obb: OBB } {
  const obb = orientedBox(pts);
  const area = Math.abs(polygonArea(pts));
  const rect = area / Math.max(1e-6, 4 * obb.a * obb.b);
  return { typology: rect > 0.82 && area < 320 ? "maison-tole" : "terrasse", obb };
}

/** Accumulateur de triangles colorés, normales orientées. */
export class TriBuilder {
  pos: number[] = []; col: number[] = [];
  tri(a: number[], b: number[], c: number[], color: THREE.Color, up = false) {
    if (up) {
      const n = (b[2]! - a[2]!) * (c[0]! - a[0]!) - (b[0]! - a[0]!) * (c[2]! - a[2]!);
      if (n < 0) [b, c] = [c, b];
    }
    this.pos.push(...a, ...b, ...c);
    for (let k = 0; k < 3; k++) this.col.push(color.r, color.g, color.b);
  }
  quad(a: number[], b: number[], c: number[], d: number[], color: THREE.Color, up = false) {
    this.tri(a, b, c, color, up); this.tri(a, c, d, color, up);
  }
  geometry(): THREE.BufferGeometry | null {
    if (!this.pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    return g;
  }
}

/** Toit à quatre pans au-dessus du rectangle orienté, avec débord. */
export function hipRoof(t: TriBuilder, o: OBB, h: number, color: THREE.Color, overhang = 0.45) {
  const A = o.a + overhang, B = o.b + overhang;
  const rise = Math.min(B * 0.45, 2.2);
  const vx = -o.uz, vz = o.ux;
  const at = (u: number, v: number, y: number) => [o.cx + o.ux * u + vx * v, y, o.cz + o.uz * u + vz * v];
  const e = h - 0.08, r = Math.max(0, A - B);
  const c1 = at(-A, -B, e), c2 = at(A, -B, e), c3 = at(A, B, e), c4 = at(-A, B, e);
  const r1 = at(-r, 0, h + rise), r2 = at(r, 0, h + rise);
  t.quad(c1, c2, r2, r1, color, true);
  t.quad(c3, c4, r1, r2, color, true);
  t.tri(c2, c3, r2, color, true);
  t.tri(c4, c1, r1, color, true);
  // sous-face du débord (visible depuis la rue)
  t.quad(c1, c4, c3, c2, color.clone().multiplyScalar(0.55), false);
}

/** Dalle de toit-terrasse légèrement débordante. */
export function flatRoof(t: TriBuilder, pts: P[], h: number, color: THREE.Color) {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const ring = pts.map(([x, z]) => [cx + (x - cx) * 1.03, cz + (z - cz) * 1.03] as P);
  const shape = new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, z)));
  const tris = THREE.ShapeUtils.triangulateShape(shape.getPoints(), []);
  const y = h + 0.18;
  for (const [i, j, k] of tris) {
    const a = ring[i!]!, b = ring[j!]!, c = ring[k!]!;
    t.tri([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], color, true);
  }
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!, b = ring[(i + 1) % ring.length]!;
    t.quad([a[0], h - 0.05, a[1]], [b[0], h - 0.05, b[1]], [b[0], y, b[1]], [a[0], y, a[1]], color.clone().multiplyScalar(0.8));
  }
}

/** Soubassement, porte et fenêtres plaqués sur les façades (décalés vers l'extérieur). */
export function openings(t: TriBuilder, pts: P[], h: number, opening: THREE.Color, plinth: THREE.Color) {
  const sign = polygonArea(pts) > 0 ? 1 : -1;
  let longest = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!, b = pts[(i + 1) % pts.length]!;
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) > Math.hypot(pts[(longest + 1) % pts.length]![0] - pts[longest]![0], pts[(longest + 1) % pts.length]![1] - pts[longest]![1])) longest = i;
  }
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!, b = pts[(i + 1) % pts.length]!;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 1.2) continue;
    const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
    const nx = dz * sign * 0.03, nz = -dx * sign * 0.03;
    const q = (s0: number, s1: number, y0: number, y1: number, c: THREE.Color) => {
      const p0 = [a[0] + dx * s0 + nx, a[1] + dz * s0 + nz], p1 = [a[0] + dx * s1 + nx, a[1] + dz * s1 + nz];
      t.quad([p0[0]!, y0, p0[1]!], [p1[0]!, y0, p1[1]!], [p1[0]!, y1, p1[1]!], [p0[0]!, y1, p0[1]!], c);
    };
    q(0, L, 0, 0.45, plinth);
    if (L < 2.4 || h < 2.4) continue;
    const n = Math.max(1, Math.floor(L / 3.2));
    const door = i === longest ? Math.floor(n / 2) : -1;
    for (let k = 0; k < n; k++) {
      const m = (L / n) * (k + 0.5);
      if (k === door) q(m - 0.48, m + 0.48, 0.45, Math.min(2.15, h - 0.3), opening);
      else q(m - 0.45, m + 0.45, 1.05, Math.min(2.0, h - 0.4), opening);
    }
  }
}
