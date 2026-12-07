import { useEffect, useMemo } from 'react';
import { Html } from '@react-three/drei';
import type { CollisionWorld } from './collision';
import { project } from '@/lib/geo/projection';
import { sceneColor } from './palette';

/** Mapped monuments placed at their exact OSM node. Volumes are indicative: no measured model exists. */
export const MONUMENTS = [
  { id: 'n2435529937', name: 'Statue du Roi Béhanzin', place: 'Place Goho', lat: 7.184286, lon: 2.00774, source: 'OSM node 2435529937 (historic=memorial)' },
] as const;

export function Monuments({ origin, world }: { origin: { lat: number; lon: number }; world: CollisionWorld }) {
  const items = useMemo(() => MONUMENTS.map(m => ({ ...m, at: project(m.lat, m.lon, origin) })), [origin]);
  useEffect(() => {
    const polys = items.map(({ at: [x, z] }) => [[x - 1.6, z - 1.6], [x + 1.6, z - 1.6], [x + 1.6, z + 1.6], [x - 1.6, z + 1.6], [x - 1.6, z - 1.6]] as [number, number][]);
    world.addSector('monuments', polys, polys.map(() => 6));
    return () => world.removeSector('monuments');
  }, [items, world]);
  const stone = sceneColor('--scene-plaza'), bronze = sceneColor('--scene-roof-2');
  return <>{items.map(m => <group key={m.id} position={[m.at[0], 0, m.at[1]]}>
    <mesh position={[0, 0.3, 0]} castShadow receiveShadow><boxGeometry args={[3.2, 0.6, 3.2]} /><meshStandardMaterial color={stone} roughness={0.9} /></mesh>
    <mesh position={[0, 1.6, 0]} castShadow receiveShadow><boxGeometry args={[1.6, 2, 1.6]} /><meshStandardMaterial color={stone} roughness={0.85} /></mesh>
    <mesh position={[0, 3.6, 0]} castShadow><capsuleGeometry args={[0.35, 1.3, 4, 12]} /><meshStandardMaterial color={bronze} roughness={0.45} metalness={0.6} /></mesh>
    <mesh position={[0, 4.75, 0]} castShadow><sphereGeometry args={[0.24, 16, 12]} /><meshStandardMaterial color={bronze} roughness={0.45} metalness={0.6} /></mesh>
    <Html position={[0, 6, 0]} center zIndexRange={[10, 0]} distanceFactor={18}>
      <div className="max-w-44 rounded-md border bg-card/90 px-2 py-1 text-center text-[11px] shadow-sm">
        <span className="block font-semibold">{m.name}</span>
        <span className="block text-[9px] text-muted-foreground">{m.place} · position OSM · volume indicatif, statue non modélisée</span>
      </div>
    </Html>
  </group>)}</>;
}
