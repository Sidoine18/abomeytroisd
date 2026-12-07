import { pointInPolygon } from "@/lib/geo/projection";

type Poly = { pts: [number, number][]; minX: number; minZ: number; maxX: number; maxZ: number; height: number };

/** Grille de hachage spatial des empreintes de bâtiments (plan XZ, mètres). */
export class CollisionWorld {
  private cell = 16;
  private grid = new Map<string, Set<Poly>>();
  private bySector = new Map<string, Poly[]>();

  addSector(sectorId: string, footprints: [number, number][][], heights: number[] = []) {
    this.removeSector(sectorId);
    const polys: Poly[] = [];
    for (const pts of footprints) {
      let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
      for (const [x, z] of pts) {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
      }
      const p = { pts, minX, minZ, maxX, maxZ, height: heights[polys.length] ?? 3.2 };
      polys.push(p);
      for (const k of this.keys(minX, minZ, maxX, maxZ)) {
        let s = this.grid.get(k);
        if (!s) this.grid.set(k, (s = new Set()));
        s.add(p);
      }
    }
    this.bySector.set(sectorId, polys);
  }

  removeSector(sectorId: string) {
    const polys = this.bySector.get(sectorId);
    if (!polys) return;
    for (const p of polys) for (const k of this.keys(p.minX, p.minZ, p.maxX, p.maxZ)) this.grid.get(k)?.delete(p);
    this.bySector.delete(sectorId);
  }

  private *keys(minX: number, minZ: number, maxX: number, maxZ: number) {
    const c = this.cell;
    for (let i = Math.floor(minX / c); i <= Math.floor(maxX / c); i++)
      for (let j = Math.floor(minZ / c); j <= Math.floor(maxZ / c); j++) yield `${i},${j}`;
  }

  /** Vrai si un cercle de rayon r centré en (x,z) pénètre un bâtiment. */
  collides(x: number, z: number, r = 0.35): boolean {
    const s = new Set<Poly>();
    for (const key of this.keys(x - r, z - r, x + r, z + r)) {
      for (const poly of this.grid.get(key) ?? []) s.add(poly);
    }
    for (const p of s) {
      if (x < p.minX - r || x > p.maxX + r || z < p.minZ - r || z > p.maxZ + r) continue;
      if (pointInPolygon(x, z, p.pts)) return true;
      for (let i = 0; i < p.pts.length - 1; i++) {
        const a = p.pts[i], b = p.pts[i + 1];
        if (!a || !b) continue;
        const dx = b[0] - a[0], dz = b[1] - a[1];
        const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
        if (Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz) <= r) return true;
      }
    }
    return false;
  }

  /** Sweep the camera boom against actual footprint extrusions, including roof height. */
  cameraFraction(from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }, radius = 0.25): number {
    const candidates = new Set<Poly>();
    for (const key of this.keys(Math.min(from.x,to.x)-radius, Math.min(from.z,to.z)-radius, Math.max(from.x,to.x)+radius, Math.max(from.z,to.z)+radius))
      for (const p of this.grid.get(key) ?? []) candidates.add(p);
    const length = Math.hypot(to.x-from.x,to.y-from.y,to.z-from.z);
    const steps = Math.max(1, Math.ceil(length / 0.15));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps, x = from.x + (to.x-from.x)*t, y = from.y + (to.y-from.y)*t, z = from.z + (to.z-from.z)*t;
      for (const p of candidates) {
        if (y > p.height + radius || x < p.minX-radius || x > p.maxX+radius || z < p.minZ-radius || z > p.maxZ+radius) continue;
        if (pointInPolygon(x,z,p.pts)) return Math.max(0,(i-2)/steps);
        for (let j = 0; j < p.pts.length - 1; j++) {
          const a = p.pts[j], b = p.pts[j+1];
          if (!a || !b) continue;
          const dx=b[0]-a[0], dz=b[1]-a[1];
          const v=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz || 1)));
          if (Math.hypot(x-a[0]-v*dx,z-a[1]-v*dz) <= radius) return Math.max(0,(i-2)/steps);
        }
      }
    }
    return 1;
  }

  /** Trouve la position libre la plus proche (spirale). */
  nearestFree(x: number, z: number): [number, number] {
    if (!this.collides(x, z)) return [x, z];
    for (let rad = 1; rad < 200; rad += 1)
      for (let a = 0; a < 16; a++) {
        const nx = x + Math.cos((a * Math.PI) / 8) * rad;
        const nz = z + Math.sin((a * Math.PI) / 8) * rad;
        if (!this.collides(nx, nz)) return [nx, nz];
      }
    return [x, z];
  }
}
