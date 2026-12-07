import { useEffect, useMemo, useRef } from 'react';
import type { Manifest, SectorData } from '@/lib/data/types';
import { project } from '@/lib/geo/projection';
import type { SceneReport } from './CityScene';

export function MiniMap({ manifest, sectors, report }: { manifest: Manifest; sectors: Record<string, SectorData>; report: SceneReport }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const features = useMemo(() => {
    const buildings = new Map<number, [number, number][]>();
    const roads = new Map<number, [number, number][]>();
    for (const sector of Object.values(sectors)) {
      for (const b of sector.buildings) buildings.set(b.id, b.c.map(([lon, lat]) => project(lat, lon, manifest.origin)));
      for (const r of sector.roads) roads.set(r.id, r.c.map(([lon, lat]) => project(lat, lon, manifest.origin)));
    }
    return { buildings: [...buildings.values()], roads: [...roads.values()] };
  }, [manifest, sectors]);
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    const css = getComputedStyle(document.documentElement);
    const color = (token: string) => css.getPropertyValue(token).trim();
    const [x, z] = project(report.lat, report.lon, manifest.origin);
    ctx.clearRect(0, 0, 320, 320);
    ctx.fillStyle = color('--card'); ctx.fillRect(0, 0, 320, 320);
    const draw = (points: [number, number][], fill: boolean) => {
      if (!points.some(([px, pz]) => Math.abs(px-x) < 230 && Math.abs(pz-z) < 230)) return;
      ctx.beginPath();
      points.forEach(([px, pz], i) => { const sx=160+(px-x)*0.8, sy=160+(pz-z)*0.8; if (i===0) ctx.moveTo(sx,sy); else ctx.lineTo(sx,sy); });
      if (fill) { ctx.closePath(); ctx.fill(); } else ctx.stroke();
    };
    ctx.fillStyle = color('--border'); features.buildings.forEach(p => draw(p,true));
    ctx.strokeStyle = color('--muted-foreground'); ctx.lineWidth = 3; features.roads.forEach(p => draw(p,false));
    ctx.save(); ctx.translate(160,160); ctx.rotate(-report.yaw);
    ctx.fillStyle = color('--secondary'); ctx.strokeStyle = color('--card'); ctx.lineWidth=3;
    ctx.beginPath(); ctx.moveTo(0,-13); ctx.lineTo(9,10); ctx.lineTo(0,5); ctx.lineTo(-9,10); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }, [features, manifest, report]);
  return <figure className="explorer-minimap overflow-hidden rounded-md border bg-card" aria-label="Mini-carte OpenStreetMap centrée sur le visiteur">
    <div className="relative"><canvas ref={canvas} width={320} height={320} className="block aspect-square w-full" /><span className="absolute right-2 top-1 text-xs font-bold text-secondary">N ↑</span><span className="absolute bottom-1 left-2 border-t-2 border-foreground text-[10px] text-foreground">50 m</span></div>
    <figcaption className="border-t px-2 py-1 text-[9px] text-muted-foreground">OSM · empreintes approximatives</figcaption>
  </figure>;
}