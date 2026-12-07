import { Canvas } from '@react-three/fiber';
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { Link } from '@tanstack/react-router';
import { palaceReferences } from '@/lib/data/palaceReferences';
import { ArrowLeft, Map, Navigation, Pause, Play, RotateCcw, Settings2, X, Eye, PersonStanding, Footprints, Maximize, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { loadManifest, loadPois, loadSquares, PLAYER_POS_KEY } from '@/lib/data/loaders';
import type { Manifest, Poi, SectorData, SquareRec } from '@/lib/data/types';
import { CATEGORY_LABEL, STATUS_LABEL } from '@/lib/data/types';
import { DEFAULT_START, filterPlaces, validPosition } from '@/lib/data/navigation';
import { CityScene, type Controls, type SceneReport } from './CityScene';
import { MiniMap } from './MiniMap';
import { cameraZoom } from './motion';

export default function ExplorerExperience({ lat, lon }: { lat?: number | undefined; lon?: number | undefined }) {
  const [manifest, setManifest] = useState<Manifest>();
  const [pois, setPois] = useState<Poi[]>([]);
  const [squares, setSquares] = useState<SquareRec[]>([]);
  const [squareError, setSquareError] = useState('');
  const [destination, setDestination] = useState(DEFAULT_START);
  const [report, setReport] = useState<SceneReport>();
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState({ n: 0, approximate: 0, loading: true });
  const [quality, setQuality] = useState('balanced');
  const [settings, setSettings] = useState(false);
  const [places, setPlaces] = useState(false);
  const [query, setQuery] = useState('');
  const [paused, setPaused] = useState(false);
  const [running, setRunning] = useState(false);
  const [aerial, setAerial] = useState(false);
  const [sectors, setSectors] = useState<Record<string, SectorData>>({});
  const [detail, setDetail] = useState<Poi>();
  const controls = useRef<Controls>({ keys: new Set(), x: 0, y: 0, yaw: 0.25, pitch: 0.22, zoom: 7, paused: false, running: false, aerial: false });
  const drag = useRef<{id: number; x: number; y: number; yaw: number; pitch: number} | null>(null);
  const joystick = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const shell = useRef<HTMLDivElement>(null);
  const latest = useRef<SceneReport | undefined>(undefined);
  useEffect(() => {
    let cancelled = false;
    Promise.all([loadManifest(),loadPois(),loadSquares().catch(() => { if (!cancelled) setSquareError('Les données des places sont indisponibles.'); return {items: [] as SquareRec[]}; })]).then(([m,p,s]) => {
      if (cancelled) return;
      setManifest(m); setSquares(s.items);
      const publicPlaces: Poi[] = s.items.filter(item => item.n && !p.some(place => place.id === item.id)).map(item => ({id:item.id,name:item.n ?? 'Espace public',lat:item.c[1],lon:item.c[0],cat:'lieu',tags:{'abomey:public_space':'yes', 'abomey:outline':item.outline?'mapped':'unknown',source:'OpenStreetMap'}}));
      setPois([...p,...publicPlaces]);
      if (lat !== undefined && lon !== undefined && validPosition(lat,lon,m)) setDestination({lat,lon});
      else {
        try { const stored = JSON.parse(localStorage.getItem(PLAYER_POS_KEY) ?? 'null'); if (stored && validPosition(stored.lat,stored.lon,m)) setDestination(stored); } catch { /* unavailable storage */ }
      }
    }).catch(() => { if (!cancelled) setError('Les données de la ville sont indisponibles.'); });
    return () => { cancelled = true; };
  }, [lat,lon]);
  useEffect(() => {
    controls.current.paused = paused || settings;
    controls.current.running = running; controls.current.aerial = aerial;
  }, [paused,running,aerial,places,settings]);
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.code === 'Escape') { setPaused(v => !v); return; }
      if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
      controls.current.keys.add(e.code);
    };
    const up = (e: KeyboardEvent) => { controls.current.keys.delete(e.code); };
    const clear = () => { controls.current.keys.clear(); controls.current.x = 0; controls.current.y = 0; };
    const save = () => { try { if (latest.current) localStorage.setItem(PLAYER_POS_KEY, JSON.stringify({lat:latest.current.lat,lon:latest.current.lon})); } catch { /* storage disabled */ } };
    const interval = window.setInterval(save,3000);
    window.addEventListener('keydown',down); window.addEventListener('keyup',up); window.addEventListener('blur',clear); window.addEventListener('pagehide',save);
    return () => { save(); clearInterval(interval); window.removeEventListener('keydown',down); window.removeEventListener('keyup',up); window.removeEventListener('blur',clear); window.removeEventListener('pagehide',save); };
  }, []);
  const onReport = useCallback((r: SceneReport) => { latest.current = r; setReport(r); }, []);
  const onLoaded = useCallback((n: number, approximate: number, loading: boolean, problem?: string) => { setLoaded({n,approximate,loading}); setError(problem ?? ''); }, []);
  const onSectors = useCallback((data: Record<string, SectorData>) => setSectors(data), []);
  const onSquareSelect = useCallback((s: SquareRec) => {
    setDetail({id:s.id,name:s.n ?? 'Espace public',lat:s.c[1],lon:s.c[0],cat:'lieu',tags:{'abomey:public_space':'yes','abomey:outline':s.outline?'mapped':'unknown'}});
  }, []);
  const sector = manifest?.sectors.find(s => s.id === report?.sector);
  const releaseJoystick = () => { controls.current.x = controls.current.y = 0; if (knob.current) knob.current.style.transform = 'translate(0px,0px)'; };
  const moveJoystick = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const radius = r.width * 0.32;
    let x = (e.clientX-r.left-r.width/2)/radius, y = (e.clientY-r.top-r.height/2)/radius;
    const length = Math.max(1,Math.hypot(x,y)); x/=length; y/=length;
    controls.current.x=x; controls.current.y=y;
    if (knob.current) knob.current.style.transform=`translate(${x*radius}px,${y*radius}px)`;
  };
  return <div className="experience-shell" ref={shell}>
    <header className="flex shrink-0 items-center justify-between border-b bg-card px-4 py-3">
      <div className="flex items-center gap-3"><Button asChild variant="ghost" size="icon" title="Accueil"><Link to="/"><ArrowLeft /></Link></Button><Link to="/" className="font-display text-xl font-bold">ABOMEY <span className="text-primary">3D</span></Link><span className="hidden border-l pl-4 text-sm text-muted-foreground sm:block">Exploration de la ville</span></div>
      <Button asChild variant="outline" size="sm"><Link to="/carte"><Map /> Carte</Link></Button>
    </header>
    <main className="experience-stage">
      <div className="absolute inset-0 touch-none" data-scene-ready={loaded.n > 0 && !loaded.loading ? '' : undefined} onPointerDown={e => { if (e.target instanceof HTMLCanvasElement && !drag.current) { e.currentTarget.setPointerCapture(e.pointerId); drag.current = {id:e.pointerId,x:e.clientX,y:e.clientY,yaw:controls.current.yaw,pitch:controls.current.pitch}; } }} onPointerMove={e => { const d=drag.current; if (d?.id===e.pointerId) { controls.current.yaw=d.yaw-(e.clientX-d.x)*0.005; controls.current.pitch=Math.max(0.08,Math.min(1.2,d.pitch+(e.clientY-d.y)*0.004)); } }} onPointerUp={e => { if (drag.current?.id===e.pointerId) drag.current=null; }} onPointerCancel={() => { drag.current=null; }} onLostPointerCapture={() => { drag.current=null; }} onWheel={e => { controls.current.zoom=cameraZoom(controls.current.zoom,e.deltaY*0.01); }}>
        {manifest && <Canvas shadows={quality !== 'low'} dpr={quality === 'high' ? [1,2] : 1} camera={{fov:55,near:0.1,far:2000}} gl={{antialias:quality !== 'low'}}><CityScene manifest={manifest} pois={pois} squares={squares} here={report ?? destination} onSquareSelect={onSquareSelect} destination={destination} controls={controls} quality={quality} onReport={onReport} onLoaded={onLoaded} onSectors={onSectors} /></Canvas>}
      </div>
      <div className="pointer-events-none absolute inset-0 p-4">
        <div className="flex items-start justify-between gap-4">
          <div className="scene-toolbar max-w-[65%] rounded-md border px-3 py-2 sm:px-4 sm:py-3">
            <p className="eyebrow text-secondary">Abomey · Bénin</p><h1 className="mt-1 text-base font-semibold leading-tight sm:text-xl">{report?.nearest?.name ?? 'Centre-ville'}</h1>
            <p className="mt-1 text-[10px] text-muted-foreground sm:text-xs">{loaded.loading ? 'Chargement des secteurs…' : `${loaded.n} secteurs chargés`} · {sector ? STATUS_LABEL[sector.status] : 'Données OSM'}</p>
          </div>
          <div className="pointer-events-auto flex flex-col gap-2">
            <Button variant="outline" size="icon" title="Lieux" aria-label="Lieux" onClick={() => setPlaces(v => !v)}><Navigation /></Button>
            {report?.nearest && <Button variant="outline" size="icon" title="Informations du lieu" aria-label="Informations du lieu" onClick={() => setDetail(report.nearest)}><Info /></Button>}
            <Button variant="outline" size="icon" title="Réglages" aria-label="Réglages" onClick={() => setSettings(v => !v)}><Settings2 /></Button>
            <Button variant="outline" size="icon" title={paused ? 'Reprendre' : 'Pause'} aria-label={paused ? 'Reprendre' : 'Pause'} onClick={() => setPaused(v => !v)}>{paused ? <Play /> : <Pause />}</Button>
            <Button variant="outline" size="icon" title={aerial ? 'Vue piétonne' : 'Vue aérienne'} aria-label={aerial ? 'Vue piétonne' : 'Vue aérienne'} onClick={() => setAerial(v => !v)}>{aerial ? <PersonStanding /> : <Eye />}</Button>
            <Button variant="outline" size="icon" title="Plein écran" aria-label="Plein écran" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void shell.current?.requestFullscreen().catch(() => {}); }}><Maximize /></Button>
          </div>
        </div>
        {paused && <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-md border bg-card p-6 text-center pointer-events-auto"><h2 className="text-2xl">Exploration en pause</h2><Button className="mt-4" onClick={() => setPaused(false)}><Play /> Reprendre</Button></div>}
        {(error || squareError) && <div role="alert" className="pointer-events-auto absolute bottom-28 left-4 max-w-sm rounded-md bg-card p-4 text-sm text-destructive">{error || squareError}<Button variant="outline" className="mt-3" onClick={() => window.location.reload()}><RotateCcw /> Réessayer</Button></div>}
        <div className="absolute bottom-4 left-4 flex items-end gap-4">
          <div ref={joystick} className="joystick pointer-events-auto" role="group" aria-label="Joystick de déplacement" onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); moveJoystick(e); }} onPointerMove={e => {
            if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
            moveJoystick(e);
          }} onPointerUp={releaseJoystick} onPointerCancel={releaseJoystick} onLostPointerCapture={releaseJoystick}><div ref={knob} className="joystick-knob" /></div>
          <Button className="pointer-events-auto mb-2" variant={running ? 'secondary' : 'outline'} size="icon" title="Courir" aria-label="Courir" aria-pressed={running} onClick={() => setRunning(v => !v)}><Footprints /></Button>
        </div>
        <div className="explorer-location absolute bottom-4 right-4 text-right text-xs text-muted-foreground">
          {manifest && report && <MiniMap manifest={manifest} sectors={sectors} report={report} />}
          <div className="mt-1 rounded-md bg-card/90 px-2 py-1">
          <p className="font-mono" data-testid="coordinates">{report ? `${report.lat.toFixed(6)} N · ${report.lon.toFixed(6)} E` : 'Localisation…'}</p>
          <p className="mt-1">{report?.sector} · {report && Number.isFinite(report.distance) ? `${Math.round(report.distance)} m du lieu le plus proche` : ''}</p>
          </div>
        </div>
      </div>
      {(places || settings) && <aside className="scene-toolbar absolute right-4 top-4 z-20 max-h-[80%] w-[min(350px,calc(100%-32px))] overflow-auto rounded-md border p-5 shadow-elevated">
        <div className="flex items-center justify-between"><h2 className="text-xl">{places ? 'Lieux d’Abomey' : 'Réglages'}</h2><Button variant="ghost" size="icon" aria-label="Fermer" onClick={() => { setPlaces(false);setSettings(false); }}><X /></Button></div>
        {places ? <><Input className="mt-4" placeholder="Rechercher un lieu" aria-label="Rechercher un lieu" value={query} onChange={e => setQuery(e.target.value)} /><ul className="mt-3 divide-y">{filterPlaces(pois,query,'all').filter(p => manifest && validPosition(p.lat,p.lon,manifest)).map(p => <li key={p.id}><Button variant="ghost" className="h-auto w-full justify-start whitespace-normal px-1 py-3 text-left" onClick={() => { setDetail(p); setPlaces(false); }}><Info className="shrink-0" /><span>{p.name}<span className="block text-xs text-muted-foreground">{CATEGORY_LABEL[p.cat]}</span></span></Button></li>)}</ul></> : <div className="mt-5 space-y-5">
          <label className="block text-sm">Qualité graphique<select className="mt-2 w-full rounded-md border bg-background p-2" aria-label="Qualité graphique" value={quality} onChange={e => setQuality(e.target.value)}><option value="low">Économique</option><option value="balanced">Équilibrée</option><option value="high">Élevée</option></select></label>
          <label className="block text-sm">Distance de caméra<input type="range" min="2.5" max="18" step="0.5" defaultValue={controls.current.zoom} aria-label="Distance de caméra" className="mt-2 w-full accent-primary" onChange={e => { controls.current.zoom=Number(e.target.value); }} /></label>
          <p className="text-sm text-muted-foreground">{loaded.approximate} bâtiments chargés ont une hauteur estimée. Toits, portes et fenêtres sont générés par typologie à partir de l'emprise réelle : ce ne sont pas les façades réelles.</p>
          <Button variant="outline" onClick={() => { setDestination({...DEFAULT_START}); controls.current.yaw = 0.25; setSettings(false); }}><RotateCcw /> Revenir au centre</Button>
          <p className="text-xs text-muted-foreground">Visiteur : Kenney Mini Characters · CC0</p>
        </div>}
      </aside>}
      {detail && !places && !settings && <aside className="explorer-place scene-toolbar absolute left-4 top-28 z-20 w-[min(340px,calc(100%-80px))] rounded-md border p-4 shadow-elevated" aria-label="Fiche du lieu">
        <div className="flex items-start gap-2"><h2 className="min-w-0 flex-1 break-words text-lg">{detail.name}</h2><Button variant="ghost" size="icon" aria-label="Fermer la fiche" onClick={() => setDetail(undefined)}><X /></Button></div>
        <p className="text-xs text-secondary">{CATEGORY_LABEL[detail.cat]}</p>
        <p className="mt-3 font-mono text-xs">{detail.lat.toFixed(6)} N · {detail.lon.toFixed(6)} E</p>
        <p className="mt-2 text-xs text-muted-foreground">Lieu cartographié dans OpenStreetMap · informations non vérifiées sur le terrain.</p>
        {squares.some(s => s.id === detail.id) && <p className="mt-2 text-xs text-muted-foreground">{squares.find(s => s.id === detail.id)?.outline ? 'Contour réel importé d’OSM ; revêtement indicatif, aménagements non relevés.' : 'Position connue ; emprise et aménagements non cartographiés. Aucune surface inventée.'}</p>}
        {(() => { const refs = palaceReferences(detail.name); return refs && <div className="mt-3"><p className="text-xs font-medium">Photos de référence (Wikimedia Commons)</p><ul className="mt-1 space-y-1">{refs.photos.map(ph => <li key={ph.url} className="text-xs"><a className="underline" href={ph.url} target="_blank" rel="noreferrer">{ph.author} · {ph.date.slice(0,4)}</a> <span className="text-muted-foreground">({ph.licence})</span></li>)}</ul><p className="mt-1 text-[10px] text-muted-foreground">Le volume 3D reste approximatif : aucune modélisation tirée de ces photos.</p></div>; })()}
        <Button variant="outline" className="mt-3" onClick={() => { setDestination({lat:detail.lat,lon:detail.lon}); setDetail(undefined); setPaused(false); }}><Navigation /> Rejoindre en 3D</Button>
      </aside>}
    </main>
    <footer className="flex shrink-0 flex-wrap justify-between gap-2 border-t bg-card px-4 py-2 text-[10px] text-muted-foreground"><span>© contributeurs OpenStreetMap · ODbL</span><span>Passants fictifs d’ambiance · reconstruction partielle non vérifiée</span></footer>
  </div>;
}