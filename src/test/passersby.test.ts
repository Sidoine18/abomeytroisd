import { describe, it, expect } from 'vitest';
import { spawnWalkers, stepWalker, type Walker } from '@/components/explorer/passersby';

const mk = (): Walker => ({ path: [[0, 0], [10, 0], [10, 10]], seg: 0, t: 0, dir: 1, speed: 2, side: 0, x: 0, z: 0, heading: 0 });

describe('passers-by', () => {
  it('walks along the polyline across segments', () => {
    const w = stepWalker(mk(), 7); // 14 m
    expect(w.seg).toBe(1); expect(w.x).toBeCloseTo(10); expect(w.z).toBeCloseTo(4);
  });
  it('turns back at the end of the road instead of leaving it', () => {
    const w = stepWalker(mk(), 12); // 24 m on a 20 m path
    expect(w.dir).toBe(-1); expect(w.x).toBeCloseTo(10); expect(w.z).toBeCloseTo(6);
  });
  it('only spawns on roads near the visitor', () => {
    expect(spawnWalkers([[[500, 500], [510, 500]]], 0, 0, 5, 100)).toHaveLength(0);
    expect(spawnWalkers([[[0, 0], [10, 0]]], 0, 0, 5, 100)).toHaveLength(5);
  });
  it('finds a nearby road even when both endpoints are far away', () => {
    const walkers = spawnWalkers([[[-500, 0], [500, 0]]], 0, 0, 8, 100);
    expect(walkers).toHaveLength(8);
    for (const w of walkers) expect(Math.hypot(w.x, w.z)).toBeLessThan(101);
  });
  it('keeps the same side when turning around', () => {
    const w = { ...mk(), path: [[0, 0], [10, 0]] as [number, number][], side: 2 };
    stepWalker(w, 4.9);
    expect(w.z).toBe(-2);
    stepWalker(w, 0.2);
    expect(w.dir).toBe(-1);
    expect(w.z).toBe(-2);
  });
});
