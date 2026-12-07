import { describe, expect, it } from 'vitest';
import { CollisionWorld } from '@/components/explorer/collision';
import { cameraZoom, clipSegment, damp, turnTowards } from '@/components/explorer/motion';
import { loadMappedSector, retainSectors } from '@/lib/data/streaming';
import type { Manifest } from '@/lib/data/types';

describe('Third-person exploration', () => {
  it('prevents the human collider penetrating narrow walls', () => {
    const world = new CollisionWorld();
    world.addSector('wall', [[[0,0],[0.05,0],[0.05,10],[0,10],[0,0]]]);
    expect(world.collides(-0.3,5)).toBe(true);
    expect(world.collides(-0.5,5)).toBe(false);
  });
  it('shortens the camera boom before a building and permits it above the roof', () => {
    const world = new CollisionWorld();
    world.addSector('house', [[[2,-2],[4,-2],[4,2],[2,2],[2,-2]]], [3.2]);
    expect(world.cameraFraction({x:0,y:1.6,z:0},{x:8,y:2,z:0})).toBeLessThan(0.25);
    expect(world.cameraFraction({x:0,y:5,z:0},{x:8,y:5,z:0})).toBe(1);
  });
  it('smooths direction changes across the angular wrap without reversing', () => {
    const result=turnTowards(Math.PI-0.01,-Math.PI+0.01,1/60);
    expect(result).toBeGreaterThan(Math.PI-0.01);
    expect(result).toBeLessThan(Math.PI+0.01);
  });
  it('damps consistently at different frame rates', () => {
    let slow=0, fast=0;
    for(let i=0;i<30;i++) slow=damp(slow,1,8,1/30);
    for(let i=0;i<120;i++) fast=damp(fast,1,8,1/120);
    expect(slow).toBeCloseTo(fast,10);
  });
  it('limits camera zoom to usable third-person distances', () => {
    expect(cameraZoom(7,-100)).toBe(2.5);
    expect(cameraZoom(7,100)).toBe(18);
  });
  it('keeps road segments crossing a sector without vertices inside it', () => {
    expect(clipSegment([-1,0.5],[2,0.5],[0,0,1,1])).toEqual([[0,0.5],[1,0.5]]);
    expect(clipSegment([-1,2],[2,2],[0,0,1,1])).toBeNull();
  });
  it('allows legitimate empty sectors to load without a missing-file request', async () => {
    const manifest={sectors:[{id:'empty',buildings:0,roads:0}]} as Manifest;
    await expect(loadMappedSector('empty',manifest)).resolves.toEqual({buildings:[],roads:[]});
  });
  it('retains useful neighbors and evicts only distant sectors', () => {
    const data={buildings:[],roads:[]};
    expect(retainSectors({a:data,b:data},['b','c'])).toEqual({b:data});
  });
});