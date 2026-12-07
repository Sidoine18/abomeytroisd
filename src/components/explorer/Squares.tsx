import { useEffect, useMemo } from 'react';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import type { SquareRec } from '@/lib/data/types';
import { project } from '@/lib/geo/projection';
import { sceneColor } from './palette';
import { Button } from '@/components/ui/button';

const LABEL = { place: 'Place publique', marche: 'Marché', parc: 'Parc / espace public', pietonne: 'Voie piétonne' } as const;

/** Mapped public squares and markets: real OSM outlines paved; point-only squares get a label, no invented extent. */
export function Squares({ items, origin, here, onSelect }: { items: SquareRec[]; origin: { lat: number; lon: number }; here: { lat: number; lon: number }; onSelect: (s: SquareRec) => void }) {
  const geometry = useMemo(() => {
    const pos: number[] = [], col: number[] = [], plaza = new THREE.Color(sceneColor('--scene-plaza')), market = new THREE.Color(sceneColor('--scene-market')), park = new THREE.Color(sceneColor('--scene-grass'));
    for (const s of items) {
      if (!s.outline || s.outline.length < 4) continue;
      const pts = s.outline.slice(0, -1).map(([lon, lat]) => new THREE.Vector2(...project(lat, lon, origin)));
      const c = s.k === 'marche' ? market : s.k === 'parc' ? park : plaza;
      for (const triangle of THREE.ShapeUtils.triangulateShape(pts, [])) for (const k of triangle) {
        const v = pts[k];
        if (!v) continue;
        pos.push(v.x, 0.025, v.y); col.push(c.r, c.g, c.b);
      }
    }
    if (!pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    return g;
  }, [items, origin]);
  useEffect(() => () => geometry?.dispose(), [geometry]);
  const labels = useMemo(() => items.filter(s => s.n).map(s => ({ s, at: project(s.c[1], s.c[0], origin) })), [items, origin]);
  const [x,z] = project(here.lat,here.lon,origin);
  return <>
    {geometry && <mesh geometry={geometry} receiveShadow><meshStandardMaterial vertexColors roughness={0.95} side={THREE.DoubleSide} /></mesh>}
    {labels.filter(({ at }) => Math.hypot(at[0] - x, at[1] - z) < 220).map(({ s, at }) =>
      <Html key={s.id} position={[at[0], 3, at[1]]} center zIndexRange={[10, 0]}>
        <Button variant="outline" aria-label={`Informations : ${s.n}`} onPointerDown={e => e.stopPropagation()} onClick={() => onSelect(s)} className="h-auto max-w-40 flex-col gap-0 whitespace-normal bg-card/90 px-2 py-1 text-center text-[11px] shadow-sm">
          <span className="block font-semibold">{s.n}</span>
          <span className="block text-[9px] text-muted-foreground">{LABEL[s.k]} · {s.outline ? 'contour OSM' : 'emprise non cartographiée'}</span>
        </Button>
      </Html>)}
  </>;
}
