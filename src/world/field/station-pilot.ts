// Layout comes from the same source as the exported meshes. X is east, positive Z
// faces Wakayama, heights are above street level. The game keeps its own track datum.
import * as THREE from 'three';
import type { GameContext } from '../../core/context';
import { GeoBatch, M, P } from '../batch';
import { catenaryPoles } from '../catenary';
import { PLATFORM_TOP } from '../platform-level';
import { mountField, readFieldGlb } from './hamadera';
import { stationLabels } from './station-pilot-labels';
import plans from './station-pilot.json';

type Name = keyof typeof plans;
type Frame = { name: Name; s: number; lat: number; sign: number };
type Kit = { root: THREE.Group; low: boolean; frames: Frame[] };
const loaded = new WeakMap<THREE.Scene, Kit>();

// Check the physical station pair. A route id or the player's platform side
// alone does not identify which way the platform actually faces.
function frames(ctx: GameContext) {
  const stations = ctx.route.stations;
  const out: Frame[] = [];
  for (const name of ['七道', '蛸地蔵'] as const) {
    const island = name === '七道';
    const index = stations.findIndex(st => st.name === name);
    const south = stations.findIndex(st => st.name === (island ? '堺' : '貝塚'));
    if (index < 0 || Math.abs(south - index) !== 1 || south < 0) continue;
    const st = stations[index], p = st.customPlatforms?.[0];
    const { from, to } = st.platform;
    if (Math.abs(to - from - 220) > .001 || st.platformOpp || plans[name].slab !== PLATFORM_TOP) continue;
    if (island ? p?.kind !== 'island' || p.width !== 6 || !st.elevated
               : st.layout !== 'relative' || st.elevated || st.structure) continue;
    out.push({ name, s: (from + to) / 2, lat: p?.lat ?? 2, sign: index - south });
  }
  return out;
}

export async function loadStationPilot(ctx: GameContext, low: boolean) {
  const targets = frames(ctx);
  if (!targets.length) return;
  try {
    const root = await readFieldGlb(low ? new URL('./station-pilot-lite.glb.gz', import.meta.url)
                                        : new URL('./station-pilot.glb.gz', import.meta.url));
    // Commit all replacements together, before any opening is made in the viaduct.
    const needed = targets.flatMap(({ name }) => plans[name].pieces);
    if (targets.some(f => f.name === '蛸地蔵')) needed.push('TakoFlashing');
    for (const name of needed) {
      const part = root.getObjectByName('Shell_' + name);
      if (!(part instanceof THREE.Mesh) || !part.geometry.attributes.position ||
          !(part.material instanceof THREE.MeshStandardMaterial)) throw Error('missing ' + name);
    }
    loaded.set(ctx.scene, {root, low, frames: targets});
  } catch (e) {
    console.warn('駅の専用部品を読み込めないため、従来の駅舎を使用します', e);
  }
}

export function stationPilot(scene: THREE.Scene, name: string) {
  return loaded.get(scene)?.frames.find(f => f.name === name);
}

export function shichidoDeck(frame: Frame) {
  return plans.七道.deckCuts.map(([z, width, depth]) => {
    const s = frame.s - frame.sign * z;
    return { start:s-depth/2, end:s+depth/2, left:frame.lat-width/2, right:frame.lat+width/2 };
  });
}

// Preserve the continuous BoxGeometry reference and its parameters used by
// doors, benches and walkers. Only the triangles used for rendering change.
export function shichidoFloor(floor: THREE.BoxGeometry, sign: number) {
  const { width, height, depth } = floor.parameters;
  const contour = (x: number, y: number, w: number, h: number) =>
    [[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b]) => new THREE.Vector2(x+a*w/2,y+b*h/2));
  const outline = new THREE.Shape(contour(0,0,width,depth));
  for (const [z,w,d] of plans.七道.floorCuts)
    outline.holes.push(new THREE.Path(contour(0,-sign*z,w,d).reverse()));
  const cut = new THREE.ExtrudeGeometry(outline, {depth:height, bevelEnabled:false});
  cut.rotateX(-Math.PI/2).translate(0,-height/2,0);
  floor.clearGroups();
  floor.setIndex(null);
  for (const key of ['position','normal','uv']) floor.setAttribute(key, cut.getAttribute(key));
  floor.computeBoundingSphere();
  cut.dispose();
}

// Only these walking-height envelopes enter platformClearance. In particular,
// the bounding box of a complete canopy must never block the whole platform.
type StationPlan = {
  pieces: string[]; originX: number; ground: number;
  obstacles: (number|string)[][]; signs: (number|string)[][];
};

function obstacleMap(name: string, plan: StationPlan, group: THREE.Group) {
  const batch = GeoBatch.station();
  for (const entry of plan.obstacles) {
    const [x,z,w,d] = entry.slice(1).map(Number);
    batch.add('access', P.box, M(x, PLATFORM_TOP + 1, z, 0, w, 2, d));
  }
  const geometry = batch.geometry('access')!;
  const proxy = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
  proxy.name = 'StationFootprint_' + name;
  proxy.visible = false;
  proxy.userData.envelopes = plan.obstacles;
  group.add(proxy);
}

function flashing(ctx: GameContext, kit: Kit, frame: Frame, group: THREE.Group, mat: THREE.Material) {
  const [from,to,offset,y,r] = plans.蛸地蔵.flashing;
  const model = kit.root.getObjectByName('Shell_TakoFlashing') as THREE.Mesh;
  const geometry = model.geometry.clone().translate(-80,0,0);
  const pieces: THREE.Matrix4[] = [];
  for (const side of [-1,1]) {
    const poles = catenaryPoles(ctx.scene)
      .filter(p => Math.abs((p.lat-frame.lat)*frame.sign - side*offset)<r)
      .map(p => (frame.s-p.s)*frame.sign)
      .filter(z => z+r>from && z-r<to).sort((a,b)=>a-b);
    let edge = from;
    for (const z of [...poles,to+r]) {
      // M returns a scratch matrix shared across calls. Each sheet needs its own transform.
      if (z-r>edge) pieces.push(M(offset*side,y,(edge+z-r)/2,0,1,1,z-r-edge).clone());
      edge = z+r;
    }
  }
  const strip = new THREE.InstancedMesh(geometry, mat, pieces.length);
  pieces.forEach((m,i) => strip.setMatrixAt(i,m));
  strip.name = 'Shell_TakoFlashing';
  group.add(strip);
}

export function installStationPilot(ctx: GameContext) {
  const kit = loaded.get(ctx.scene);
  if (!kit) return;
  for (const frame of kit.frames) {
    mountStationKit(ctx, kit, frame, plans[frame.name], (group,mat) => {
      if (frame.name === '蛸地蔵') flashing(ctx,kit,frame,group,mat);
    });
  }
}

// One placement, culling, material and walking-envelope path for all surveyed stations.
export function mountStationKit(ctx: GameContext, kit: Pick<Kit, 'root'|'low'>,
  frame: { name:string; s:number; lat:number; sign:number }, plan: StationPlan,
  trim: (group:THREE.Group,mat:THREE.Material)=>void) {
  const { s, lat, sign, name } = frame;
  const group = new THREE.Group();
  group.name = 'StationPilot_' + name;
  group.position.copy(ctx.track.at(s,lat,0));
  group.rotation.y = -ctx.track.trackAt(s).phi + (sign<0 ? Math.PI : 0);
  const source = kit.root.getObjectByName('Shell_' + plan.pieces[0]) as THREE.Mesh;
  const mat = (source.material as THREE.MeshStandardMaterial).clone();
  for (const id of plan.pieces) {
    for (const prefix of ['Shell_', 'Detail_']) {
      const part = kit.root.getObjectByName(prefix+id)?.clone() as THREE.Mesh | undefined;
      if (!part) continue;
      part.position.x -= plan.originX;
      part.position.y += plan.ground;
      part.material = mat;
      group.add(part);
    }
  }
  trim(group, mat);
  group.updateMatrixWorld(true);
  mountField(ctx,group,kit.low,false);
  // The field atlas's cell 7 is reserved for lamps, indicators and high glass.
  mat.metalness = .035;
  const night = { value:0 };
  mat.customProgramCacheKey = () => 'platform-lamps-v2';
  mat.onBeforeCompile = shader => {
    shader.uniforms.stationDusk = night;
    shader.fragmentShader = 'uniform float stationDusk;\n' + shader.fragmentShader.replace(
      '#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      // Diffuse return from the light-coloured paving and the lit ticket hall.
      // Local to the station material, without changing the shared sun or fog.
      float down = max(0., -inverseTransformDirection(normal,viewMatrix).y);
      float bounce = mix(.24 + .34*down,.149 + .045*down,stationDusk);
      totalEmissiveRadiance += diffuseColor.rgb*bounce*vec3(1.,.984,.951);
      #ifdef USE_MAP
        if (vMapUv.x>.75 && vMapUv.y>.5 && vMapUv.y<.75)
          totalEmissiveRadiance += diffuseColor.rgb*(1.25 + 2.85*stationDusk);
        if (vMapUv.x>.5 && vMapUv.x<.75 && vMapUv.y>.5 && vMapUv.y<.75)
          totalEmissiveRadiance += diffuseColor.rgb*vec3(.57,.79,.95);
      #endif
    `);
  };
  ctx.events.on('frame', () => { night.value = ctx.light.night; });
  obstacleMap(name,plan,group);
  stationLabels(ctx, group, plan.signs, plan.ground);
}
