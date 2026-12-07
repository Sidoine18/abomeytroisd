import { useGLTF } from '@react-three/drei';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import asset from '@/assets/visitor-human.glb.asset.json';

/** Textured CC0 human (embedded textures). Clips available: `walk`, `run`. */
const WALK_REF_SPEED = 1.65;
const RUN_REF_SPEED = 4.5;
const FADE = 0.25;
/** The model ships no idle clip: hold the walk cycle at its feet-together passing frame. */
const STANCE_PHASE = 0.25;

export function Visitor({ motion }: { motion: RefObject<{ speed: number; paused: boolean }> }) {
  const { scene, animations } = useGLTF(asset.url);
  const model = useMemo(() => {
    const object = clone(scene);
    // Precise bounds follow the skinned pose; bind-pose bounds of rigged meshes are often in the wrong units.
    object.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(object, true);
    object.scale.multiplyScalar(1.75 / (box.max.y - box.min.y || 1));
    object.updateMatrixWorld(true);
    const scaled = new THREE.Box3().setFromObject(object, true);
    const center = scaled.getCenter(new THREE.Vector3());
    object.position.set(-center.x, -scaled.min.y, -center.z);
    object.traverse(o => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
    return object;
  }, [scene]);
  // Mixer bound directly to the cloned model so track names resolve against its own bones.
  const rig = useMemo(() => {
    const mixer = new THREE.AnimationMixer(model);
    const actions: Record<string, THREE.AnimationAction> = {};
    for (const c of animations) {
      // Drop position/scale tracks: root motion would fight the controller and the units differ from the rig.
      const clip = new THREE.AnimationClip(c.name, c.duration, c.tracks.filter(t => t.name.endsWith('.quaternion')));
      actions[c.name] = mixer.clipAction(clip);
    }
    return { mixer, actions };
  }, [model, animations]);
  const previous = useRef<string | null>(null);
  // Only stop on cleanup: StrictMode re-runs effects on the same memoised rig, and uncaching would orphan its actions.
  useEffect(() => () => { rig.mixer.stopAllAction(); previous.current = null; }, [rig]);
  useFrame((_, delta) => {
    const { speed, paused } = motion.current;
    const moving = !paused && speed > 0.05;
    const clip = moving && speed > 2.5 && rig.actions['run'] ? 'run' : 'walk';
    const action = rig.actions[clip];
    if (action) {
      if (previous.current !== clip) {
        if (previous.current) rig.actions[previous.current]?.fadeOut(FADE);
        action.reset().fadeIn(FADE).play();
        previous.current = clip;
      }
      // Scale playback to ground speed to limit foot sliding.
      action.timeScale = moving ? Math.min(1.6, Math.max(0.4, speed / (clip === 'run' ? RUN_REF_SPEED : WALK_REF_SPEED))) : 0;
      if (!moving) action.time = THREE.MathUtils.damp(action.time, action.getClip().duration * STANCE_PHASE, 6, Math.min(delta, 0.05));
    }
    rig.mixer.update(Math.min(delta, 0.05));
  });
  return <primitive object={model} />;
}
