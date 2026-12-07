import { useEffect, useMemo, useRef, useState, Suspense, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { Environment, Lightformer, Html } from '@react-three/drei';
import * as THREE from 'three';
import type { Manifest, Poi, SectorData, SquareRec } from '@/lib/data/types';
import { loadMappedSector, retainSectors } from '@/lib/data/streaming';
import { project, unproject, sectorAt, sectorsAround } from '@/lib/geo/projection';
import { nearestPlace, validPosition } from '@/lib/data/navigation';
import { CollisionWorld } from './collision';
import { buildSector, makeGroundTexture, makeWallTexture } from './geometry';
import { buildTrees, buildAreas } from './vegetation';
import { sceneColor } from './palette';
import { Visitor } from './Visitor';
import { SurfaceMaterials } from './SurfaceMaterials';
import { damp, turnTowards, WALK_SPEED, RUN_SPEED } from './motion';
import { Squares } from './Squares';
import { Monuments } from './Monuments';
import { Passersby, type PassersbyHandle } from './Passersby';

export interface Controls { keys: Set<string>; x: number; y: number; yaw: number; pitch: number; zoom: number; paused: boolean; running: boolean; aerial: boolean }
const MIN_BOOM = 1.4, OVERHEAD_LIFT = 4.5, HIDE_AVATAR_DISTANCE = 0.9;
export interface SceneReport { lat: number; lon: number; sector: string; nearest?: Poi | undefined; distance: number; moving: boolean; speed: number; yaw: number }
interface Props { manifest: Manifest; pois: Poi[]; squares: SquareRec[]; here: { lat: number; lon: number }; onSquareSelect: (s: SquareRec) => void; destination: { lat: number; lon: number }; controls: RefObject<Controls>; quality: string; onReport: (r: SceneReport) => void; onLoaded: (n: number, approximate: number, loading: boolean, error?: string) => void; onSectors?: (data: Record<string,SectorData>) => void }

function Sector({ id, data, manifest, world, wall, low }: { id: string; data: SectorData; manifest: Manifest; world: CollisionWorld; wall: THREE.Texture; low: boolean }) {
  const built = useMemo(() => buildSector(data, manifest.origin, manifest.sectors.find(s=>s.id===id)?.bounds, !low), [data, manifest,id,low]);
  const veg = useMemo(() => ({ trees: buildTrees(data.trees ?? [], manifest.origin), areas: buildAreas(data.areas ?? [], manifest.origin) }), [data, manifest]);
  useEffect(() => {
    const T = 0.3, trunkPolys = veg.trees.trunks.map(({x,z}) => [[x-T,z-T],[x+T,z-T],[x+T,z+T],[x-T,z+T]] as [number,number][]);
    world.addSector(id, [...built.footprints, ...trunkPolys], [...built.heights.slice(0, built.footprints.length), ...trunkPolys.map(() => 1.5)]);
    return () => { world.removeSector(id); built.buildings?.dispose(); built.roads?.dispose(); built.details?.dispose(); veg.trees.geometry?.dispose(); veg.areas?.dispose(); };
  }, [id,built,veg,world]);
  return <group>
    {built.buildings && <mesh geometry={built.buildings} castShadow receiveShadow><Suspense fallback={<meshStandardMaterial vertexColors map={wall} roughness={1} />}><SurfaceMaterials kind="wall" low={low} /></Suspense></mesh>}
    {built.details && <mesh geometry={built.details} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.75} metalness={0.25} side={THREE.DoubleSide} /></mesh>}
    {veg.areas && <mesh geometry={veg.areas} receiveShadow><meshStandardMaterial vertexColors roughness={1} /></mesh>}
    {built.roads && <mesh geometry={built.roads} receiveShadow><meshStandardMaterial vertexColors roughness={1} side={THREE.DoubleSide} /></mesh>}
    {veg.trees.geometry && <mesh geometry={veg.trees.geometry} castShadow={!low} receiveShadow><meshStandardMaterial vertexColors roughness={0.9} flatShading /></mesh>}
  </group>;
}

export function CityScene({ manifest, pois, squares, here, onSquareSelect, destination, controls, quality, onReport, onLoaded, onSectors }: Props) {
  const [world] = useState(() => new CollisionWorld());
  const [active,setActive] = useState<Record<string,SectorData>>({});
  const [cell,setCell] = useState('');
  const player=useRef<THREE.Group>(null), sunlight=useRef<THREE.DirectionalLight>(null);
  const position=useRef(new THREE.Vector3()), velocity=useRef(new THREE.Vector3());
  const passersby = useRef<PassersbyHandle>(null);
  const animation=useRef({speed:0,paused:false});
  const timer=useRef(0), initialized=useRef(false), cameraYaw=useRef(0.25), cameraPitch=useRef(0.22), cameraDistance=useRef(7);
  const activeRef=useRef(active);
  activeRef.current=active;
  const vectors=useMemo(()=>({forward:new THREE.Vector3(),right:new THREE.Vector3(),move:new THREE.Vector3(),camera:new THREE.Vector3(),target:new THREE.Vector3(),safe:new THREE.Vector3()}),[]);
  const colors=useMemo(()=>({sky:sceneColor('--scene-sky'),ground:sceneColor('--scene-ground'),light:sceneColor('--scene-light')}),[]);
  const textures=useMemo(()=>{const ground=makeGroundTexture();ground.repeat.set(1800,1800);return {ground,wall:makeWallTexture()};},[]);
  useEffect(()=>()=>{textures.ground.dispose();textures.wall.dispose();},[textures]);
  useEffect(()=>{
    const [x,z]=project(destination.lat,destination.lon,manifest.origin);
    position.current.set(x,0.045,z);velocity.current.set(0,0,0);initialized.current=false;
    const c=sectorAt(destination.lat,destination.lon,manifest.grid,manifest.cell);
    setCell(c?`s${c.i}_${c.j}`:'');
  },[destination,manifest]);
  useEffect(()=>{
    if(!cell) return;
    let cancelled=false;
    const center=unproject(position.current.x,position.current.z,manifest.origin);
    const ids=sectorsAround(center.lat,center.lon,manifest.grid,manifest.cell,quality==='high'?2:1);
    const retained=retainSectors(activeRef.current,ids);
    setActive(retained);
    const missing=ids.filter(id=>!retained[id]);
    let remaining=missing.length, failures=0;
    const reportLoad=(data:Record<string,SectorData>)=>{
      const count=Object.values(data).reduce((n,d)=>n+d.buildings.filter(b=>!b.h&&!b.l).length,0);
      onLoaded(Object.keys(data).length,count,remaining>0,failures?'Un secteur est indisponible ; les autres restent accessibles.':undefined);
    };
    reportLoad(retained);
    for(const id of missing) void loadMappedSector(id,manifest).then(data=>{
      if(cancelled) return;
      remaining--;
      setActive(previous=>{const next={...previous,[id]:data};return next;});
    }).catch(()=>{if(!cancelled){remaining--;failures++;onLoaded(Object.keys(activeRef.current).length,0,remaining>0,'Un secteur est indisponible ; les autres restent accessibles.');}});
    return ()=>{cancelled=true;};
  },[cell,manifest,quality,onLoaded]);
  useEffect(()=>{
    onSectors?.(active);
    const count=Object.values(active).reduce((n,d)=>n+d.buildings.filter(b=>!b.h&&!b.l).length,0);
    const center=unproject(position.current.x,position.current.z,manifest.origin);
    const expected=sectorsAround(center.lat,center.lon,manifest.grid,manifest.cell,quality==='high'?2:1).length;
    onLoaded(Object.keys(active).length,count,Object.keys(active).length<expected);
    // Sector child effects have registered all newly loaded footprints before this effect.
    const [x,z]=world.nearestFree(position.current.x,position.current.z);
    position.current.set(x,0.045,z);
  },[active,world,onSectors,onLoaded,manifest,quality]);
  useFrame(({camera},rawDelta)=>{
    const dt=Math.min(rawDelta,0.05), c=controls.current, p=position.current, k=c.keys;
    cameraYaw.current=turnTowards(cameraYaw.current,c.yaw,dt);
    cameraPitch.current=damp(cameraPitch.current,c.pitch,12,dt);
    cameraDistance.current=damp(cameraDistance.current,c.zoom,8,dt);
    const forward=(k.has('KeyW')||k.has('KeyZ')||k.has('ArrowUp')?1:0)-(k.has('KeyS')||k.has('ArrowDown')?1:0)-c.y;
    const strafe=(k.has('KeyD')||k.has('ArrowRight')?1:0)-(k.has('KeyA')||k.has('KeyQ')||k.has('ArrowLeft')?1:0)+c.x;
    const run=c.running||k.has('ShiftLeft')||k.has('ShiftRight');
    vectors.forward.set(-Math.sin(cameraYaw.current),0,-Math.cos(cameraYaw.current));
    vectors.right.crossVectors(vectors.forward,camera.up).normalize();
    vectors.move.set(0,0,0).addScaledVector(vectors.forward,forward).addScaledVector(vectors.right,strafe);
    const magnitude=Math.min(1,vectors.move.length());
    if(magnitude>0.08&&!c.paused) vectors.move.normalize().multiplyScalar((run?RUN_SPEED:WALK_SPEED)*magnitude);else vectors.move.set(0,0,0);
    velocity.current.lerp(vectors.move,1-Math.exp(-(magnitude>0.08?9:14)*dt));
    if(c.paused) velocity.current.set(0,0,0);
    const oldX=p.x,oldZ=p.z;
    const nx=p.x+velocity.current.x*dt,nz=p.z+velocity.current.z*dt;
    const coord=unproject(nx,nz,manifest.origin), at=sectorAt(coord.lat,coord.lon,manifest.grid,manifest.cell);
    if(validPosition(coord.lat,coord.lon,manifest)&&at&&active[`s${at.i}_${at.j}`]){
      if(!world.collides(nx,p.z)) p.x=nx;else velocity.current.x=0;
      if(!world.collides(p.x,nz)) p.z=nz;else velocity.current.z=0;
    }
    const speed=dt>0?Math.hypot(p.x-oldX,p.z-oldZ)/dt:0;
    animation.current.speed=speed;animation.current.paused=c.paused;
    passersby.current?.step(dt,c.paused);
    if(player.current){
      player.current.position.copy(p);
      if(speed>0.05) player.current.rotation.y=turnTowards(player.current.rotation.y,Math.atan2(velocity.current.x,velocity.current.z),dt);
    }
    vectors.target.set(p.x,1.5,p.z);
    const distance=c.aerial?85:cameraDistance.current, pitch=c.aerial?0.92:cameraPitch.current;
    vectors.camera.set(p.x+Math.sin(cameraYaw.current)*distance*Math.cos(pitch),1.5+Math.sin(pitch)*distance,p.z+Math.cos(cameraYaw.current)*distance*Math.cos(pitch));
    vectors.camera.y=Math.max(0.5,vectors.camera.y);
    let fraction=world.cameraFraction(vectors.target,vectors.camera);
    if(fraction*distance<MIN_BOOM){
      // Wall right behind the visitor: rise over the shoulder instead of entering the head.
      vectors.camera.set(p.x+Math.sin(cameraYaw.current)*1.6,1.5+OVERHEAD_LIFT,p.z+Math.cos(cameraYaw.current)*1.6);
      fraction=world.cameraFraction(vectors.target,vectors.camera);
    }
    vectors.safe.copy(vectors.target).lerp(vectors.camera,fraction);
    if(!initialized.current){camera.position.copy(vectors.safe);initialized.current=true;}
    else camera.position.lerp(vectors.safe,1-Math.exp(-8*dt));
    // Recheck the interpolated boom so smoothing never drags the lens through a wall.
    const safety=world.cameraFraction(vectors.target,camera.position);
    if(safety<1) camera.position.copy(vectors.target).lerp(camera.position.clone(),safety);
    if(player.current) player.current.visible=camera.position.distanceTo(vectors.target)>HIDE_AVATAR_DISTANCE;
    camera.lookAt(vectors.target);
    if(camera instanceof THREE.PerspectiveCamera){camera.fov=damp(camera.fov,55+speed*1.5,5,dt);camera.updateProjectionMatrix();}
    if(sunlight.current){sunlight.current.position.set(p.x+35,65,p.z+25);sunlight.current.target.position.copy(p);sunlight.current.target.updateMatrixWorld();}
    timer.current+=dt;
    if(timer.current>0.2){timer.current=0;const geo=unproject(p.x,p.z,manifest.origin),s=sectorAt(geo.lat,geo.lon,manifest.grid,manifest.cell),id=s?`s${s.i}_${s.j}`:'';
      if(id!==cell) setCell(id);
      const nearby=nearestPlace(pois,p.x,p.z,manifest);
      onReport({...geo,sector:id,nearest:nearby.place,distance:nearby.distance,moving:speed>0.05,speed,yaw:cameraYaw.current});
    }
  });
  return <>
    <color attach="background" args={[colors.sky]} /><fog attach="fog" args={[colors.sky,quality==='low'?220:500,quality==='high'?1400:850]} />
    <hemisphereLight args={[colors.sky,colors.ground,0.65]} />
    <directionalLight ref={sunlight} intensity={2.4} color={colors.light} castShadow={quality!=='low'} shadow-mapSize-width={quality==='high'?2048:1024} shadow-mapSize-height={quality==='high'?2048:1024} shadow-camera-left={-65} shadow-camera-right={65} shadow-camera-top={65} shadow-camera-bottom={-65} shadow-camera-far={180} shadow-normalBias={0.03} />
    <Environment resolution={64}><Lightformer intensity={0.7} position={[0,50,0]} rotation-x={Math.PI/2} scale={[100,100,1]} /><Lightformer intensity={0.4} color={colors.sky} position={[-30,15,0]} rotation-y={Math.PI/2} scale={[50,20,1]} /></Environment>
    <mesh rotation-x={-Math.PI/2} receiveShadow><planeGeometry args={[10000,10000]} /><Suspense fallback={<meshStandardMaterial map={textures.ground} roughness={1} />}><SurfaceMaterials kind="ground" low={quality==='low'} /></Suspense></mesh>
    {Object.entries(active).map(([id,data])=><Sector key={id} id={id} data={data} manifest={manifest} world={world} wall={textures.wall} low={quality==='low'} />)}
    <Squares items={squares} origin={manifest.origin} here={here} onSelect={onSquareSelect} />
    <Monuments origin={manifest.origin} world={world} />
    <Suspense fallback={null}><Passersby ref={passersby} active={active} origin={manifest.origin} player={position} world={world} count={quality==='low'?4:quality==='high'?12:8} /></Suspense>
    <group ref={player}><Suspense fallback={<Html center><span className="rounded bg-card p-2 text-xs">Chargement du visiteur…</span></Html>}><Visitor motion={animation} /></Suspense></group>
  </>;
}
