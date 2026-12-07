/** Ambient passers-by walking along mapped OSM roads. Plain TS: no React/three. */
export type Path = [number, number][];
export interface Walker { path: Path; seg: number; t: number; dir: 1 | -1; speed: number; side: number; x: number; z: number; heading: number }

/** Road kinds people walk along in Abomey (motorways absent). */
export const WALKABLE = new Set(['primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'service', 'pedestrian', 'footway', 'path', 'track']);

/** Advance a walker by `dt` seconds; reverses at path ends. Mutates and returns the walker. */
export function stepWalker(w: Walker, dt: number): Walker {
  let left = w.speed * dt;
  for (let guard = 0; left > 0 && guard < 64; guard++) {
    const a = w.path[w.seg], b = w.path[w.seg + 1];
    if (!a || !b) return w;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6;
    const remain = (w.dir === 1 ? 1 - w.t : w.t) * len;
    if (left < remain) { w.t += (w.dir * left) / len; left = 0; }
    else {
      left -= remain;
      if (w.dir === 1) { if (w.seg + 2 < w.path.length) { w.seg++; w.t = 0; } else { w.t = 1; w.dir = -1; } }
      else { if (w.seg > 0) { w.seg--; w.t = 1; } else { w.t = 0; w.dir = 1; } }
    }
  }
  const a = w.path[w.seg], b = w.path[w.seg + 1];
  if (!a || !b) return w;
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1;
  // Keep to one side of the road centreline.
  w.x = a[0] + (b[0] - a[0]) * w.t + (dz / len) * w.side;
  w.z = a[1] + (b[1] - a[1]) * w.t - (dx / len) * w.side;
  w.heading = Math.atan2(dx * w.dir, dz * w.dir);
  return w;
}

/** Deterministic PRNG so spawns are stable between renders. */
export function rng(seed: number) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/** Spawn on the portion of mapped road segments inside the visitor's radius. */
export function spawnWalkers(paths: Path[], px: number, pz: number, count: number, radius: number, seed = 7): Walker[] {
  const near: Path[] = [];
  for (const path of paths) for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1];
    if (!a || !b) continue;
    const dx = b[0] - a[0], dz = b[1] - a[1], length2 = dx * dx + dz * dz;
    if (length2 < 0.01) continue;
    const t = ((px - a[0]) * dx + (pz - a[1]) * dz) / length2;
    const distance2 = (a[0] + t * dx - px) ** 2 + (a[1] + t * dz - pz) ** 2;
    if (distance2 >= radius * radius) continue;
    const half = Math.sqrt((radius * radius - distance2) / length2);
    const lo = Math.max(0, t - half), hi = Math.min(1, t + half);
    if (hi - lo < 0.001) continue;
    near.push([[a[0] + lo * dx, a[1] + lo * dz], [a[0] + hi * dx, a[1] + hi * dz]]);
  }
  if (!near.length) return [];
  const r = rng(seed), out: Walker[] = [];
  for (let i = 0; i < count; i++) {
    const path = near[Math.floor(r() * near.length)];
    if (!path) continue;
    const w: Walker = { path, seg: Math.floor(r() * (path.length - 1)), t: r(), dir: r() < 0.5 ? 1 : -1, speed: 1.1 + r() * 0.5, side: (r() < 0.5 ? -1 : 1) * (1.6 + r() * 0.8), x: 0, z: 0, heading: 0 };
    out.push(stepWalker(w, 0));
  }
  return out;
}
