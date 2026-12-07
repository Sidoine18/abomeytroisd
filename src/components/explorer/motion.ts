export const WALK_SPEED = 1.65;
export const RUN_SPEED = 4.5;
export const MIN_CAMERA_DISTANCE = 2.5;
export const MAX_CAMERA_DISTANCE = 18;

export function damp(current: number, target: number, rate: number, dt: number) {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}

export function turnTowards(current: number, target: number, dt: number) {
  const difference = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + difference * (1 - Math.exp(-12 * dt));
}

export function cameraZoom(distance: number, delta: number) {
  return Math.max(MIN_CAMERA_DISTANCE, Math.min(MAX_CAMERA_DISTANCE, distance + delta));
}

/** Liang–Barsky clipping, keeping geographic road segments continuous at sector edges. */
export function clipSegment(a: [number, number], b: [number, number], bounds: [number, number, number, number]): [[number, number], [number, number]] | null {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  let lo = 0, hi = 1;
  const p = [-dx, dx, -dy, dy];
  const q = [a[0] - bounds[0], bounds[2] - a[0], a[1] - bounds[1], bounds[3] - a[1]];
  for (let i = 0; i < 4; i++) {
    const pi = p[i] ?? 0, qi = q[i] ?? 0;
    if (Math.abs(pi) < 1e-12) { if (qi < 0) return null; continue; }
    const t = qi / pi;
    if (pi < 0) lo = Math.max(lo, t); else hi = Math.min(hi, t);
    if (lo > hi) return null;
  }
  return [[a[0] + lo * dx, a[1] + lo * dy], [a[0] + hi * dx, a[1] + hi * dy]];
}