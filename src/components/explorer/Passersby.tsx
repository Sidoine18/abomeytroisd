import { useGLTF } from '@react-three/drei';
import { useEffect, useImperativeHandle, useMemo, useRef, type RefObject } from 'react';
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import asset from '@/assets/visitor-human.glb.asset.json';
import type { SectorData } from '@/lib/data/types';
import { project } from '@/lib/geo/projection';
import { spawnWalkers, stepWalker, rng, WALKABLE, type Path, type Walker } from './passersby';
import { sceneColor } from './palette';
import type { CollisionWorld } from './collision';
import { turnTowards } from './motion';

const RESPAWN_DISTANCE = 90, SPAWN_RADIUS = 110, WALK_REF_SPEED = 1.65;
/** Clothing tints so ambient figures do not read as copies of the visitor. */
const TINTS = ['--scene-clothing-earth', '--scene-clothing-gold', '--scene-clothing-blue', '--scene-clothing-green', '--scene-clothing-red', '--scene-clothing-neutral'];
export interface PassersbyHandle { step: (dt: number, paused: boolean) => void }

/** Ambient figures (not real people) walking along mapped roads near the visitor. */
export function Passersby({ active, origin, player, count, world, ref }: { active: Record<string, SectorData>; origin: { lat: number; lon: number }; player: RefObject<THREE.Vector3>; count: number; world: CollisionWorld; ref: RefObject<PassersbyHandle | null> }) {
  const { scene, animations } = useGLTF(asset.url);
  const paths = useMemo(() => {
    const out: Path[] = [];
    const seen = new Set<number>();
    for (const d of Object.values(active)) for (const r of d.roads) if (WALKABLE.has(r.k) && !seen.has(r.id)) {
      seen.add(r.id);
      out.push(r.c.map(([lon, lat]) => project(lat, lon, origin)) as Path);
    }
    return out;
  }, [active, origin]);
  const figures = useMemo(() => {
    const r = rng(11), walk = animations.find(a => a.name === 'walk') ?? animations[0];
    return Array.from({ length: count }, (_, i) => {
      const object = clone(scene);
      object.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(object, true);
      object.scale.multiplyScalar((1.62 + r() * 0.2) / (box.max.y - box.min.y || 1));
      object.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(object, true), c = b.getCenter(new THREE.Vector3());
      object.position.set(-c.x, -b.min.y, -c.z);
      const tint = new THREE.Color(sceneColor(TINTS[i % TINTS.length] ?? '--scene-clothing-earth'));
      object.traverse(o => {
        if (o instanceof THREE.Mesh) {
          o.castShadow = false; o.receiveShadow = true; o.frustumCulled = false;
          const tintMaterial = (source: THREE.Material) => {
            const m = source.clone();
            if (m instanceof THREE.MeshStandardMaterial) m.color.lerp(tint, 0.35);
            return m;
          };
          o.material = Array.isArray(o.material) ? o.material.map(tintMaterial) : tintMaterial(o.material);
        }
      });
      const holder = new THREE.Group(); holder.add(object); holder.visible = false;
      const mixer = new THREE.AnimationMixer(object);
      const action = walk ? mixer.clipAction(new THREE.AnimationClip('walk', walk.duration, walk.tracks.filter(t => t.name.endsWith('.quaternion')))) : undefined;
      if (action && walk) action.time = r() * walk.duration;
      return { holder, mixer, action, ready: false };
    });
  }, [scene, animations, count]);
  useEffect(() => {
    for (const f of figures) f.action?.play();
    return () => { for (const f of figures) {
      f.mixer.stopAllAction();
      f.holder.traverse(o => { if (o instanceof THREE.Mesh) {
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.dispose();
      } });
    } };
  }, [figures, animations]);
  const walkers = useRef<Walker[]>([]), center = useRef<[number, number] | null>(null), seed = useRef(1);
  useEffect(() => { center.current = null; }, [paths]);
  useImperativeHandle(ref, () => ({ step(dt, paused) {
    const p = player.current;
    if (!p) return;
    if (!center.current || Math.hypot(p.x - center.current[0], p.z - center.current[1]) > RESPAWN_DISTANCE) {
      walkers.current = spawnWalkers(paths, p.x, p.z, figures.length, SPAWN_RADIUS, seed.current++);
      center.current = [p.x, p.z];
      for (const f of figures) f.ready = false;
    }
    figures.forEach((f, i) => {
      const w = walkers.current[i];
      f.holder.visible = !!w;
      if (!w) return;
      if (!paused) stepWalker(w, dt);
      f.holder.visible = !world.collides(w.x, w.z) && Math.hypot(w.x-p.x,w.z-p.z) < 125;
      f.holder.position.set(w.x, 0.045, w.z);
      f.holder.rotation.y = f.ready ? turnTowards(f.holder.rotation.y, w.heading, dt) : w.heading;
      f.ready = true;
      f.mixer.timeScale = w.speed / WALK_REF_SPEED;
      if (!paused) f.mixer.update(dt);
    });
  } }), [figures, paths, player, world]);
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const target = window as Window & { __abomeyAmbient?: { snapshot: () => { visible: boolean; x: number; z: number }[]; sim: (seconds: number) => void } };
    target.__abomeyAmbient = {
      snapshot: () => figures.map(f => ({visible:f.holder.visible,x:f.holder.position.x,z:f.holder.position.z})),
      sim: seconds => { for (let t = 0; t < Math.min(30,Math.max(0,seconds)); t += 1/60) ref.current?.step(1/60,false); },
    };
    return () => { delete target.__abomeyAmbient; };
  }, [figures, ref]);
  return <>{figures.map((f, i) => <primitive key={i} object={f.holder} />)}</>;
}
