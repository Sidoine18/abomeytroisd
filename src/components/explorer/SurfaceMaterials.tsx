import { useTexture } from '@react-three/drei';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import ground from '@/assets/materials/ground-Diffuse.jpg.asset.json';
import groundNormal from '@/assets/materials/ground-nor_gl.jpg.asset.json';
import groundRough from '@/assets/materials/ground-Rough.jpg.asset.json';
import wall from '@/assets/materials/wall-Diffuse.jpg.asset.json';
import wallNormal from '@/assets/materials/wall-nor_gl.jpg.asset.json';
import wallRough from '@/assets/materials/wall-Rough.jpg.asset.json';

export function SurfaceMaterials({ kind, low = false }: { kind: 'ground' | 'wall'; low?: boolean }) {
  const sources = kind === 'ground' ? [ground.url,groundNormal.url,groundRough.url] : [wall.url,wallNormal.url,wallRough.url];
  const loaded = useTexture(sources);
  const maps = useMemo(() => loaded.map((source, i) => {
    const t=source.clone();
    t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.repeat.setScalar(kind === 'ground' ? 1800 : 0.3);
    t.colorSpace=i===0 ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy=low ? 1 : 4;
    t.needsUpdate=true;
    return t;
  }), [loaded,kind,low]);
  useEffect(() => () => maps.forEach(t => t.dispose()), [maps]);
  return <meshStandardMaterial map={maps[0] ?? null} normalMap={low ? null : maps[1] ?? null} roughnessMap={low ? null : maps[2] ?? null} vertexColors={kind==='wall'} roughness={1} />;
}