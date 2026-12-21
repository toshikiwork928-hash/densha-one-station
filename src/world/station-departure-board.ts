import { PLATFORM_TOP } from './platform-level';
import * as THREE from 'three';
import { FONT } from '../core/config';
import type { GameContext } from '../core/context';
import { fmtClock } from '../core/dom';
import { departureTime } from '../game/state';
import { ROUTES } from '../route';
import { realDayOf } from '../route/real-diagram';
import { destOf } from '../route/service';
import { canvasTex } from './canvas-tex';
import { cullByDistance } from './cull';
import { registerNameboardFinish } from './scenery-pilot-cab-station';

// A local working can use a board at an express stop. Use the network's
// actual timetable patterns, not the currently selected train or short-course endpoints.
const expressBoardStations = new Set<string>();
for (const route of Object.values(ROUTES)) {
  for (const tod of ['morning', 'noon', 'evening', 'night'] as const) {
    for (const train of realDayOf(route, tod)?.trains ?? []) {
      if (!['express', 'airport', 'southern', 'limited'].includes(train.svc)) continue;
      for (const name of [train.from, ...Object.keys(train.dep), train.end]) expressBoardStations.add(name);
    }
  }
}
export function isDepartureBoardStation(name: string) { return expressBoardStations.has(name); }

interface DepartureRow { clock: string; service: string; destination: string }
interface DepartureBoard extends DepartureRow { track: string; next?: DepartureRow }
export function departureBoardInfo(ctx: GameContext, name: string): DepartureBoard | undefined {
  const { state, route, service } = ctx;
  const index = route.stations.findIndex(s => s.name === name);
  const sta = route.stations[index];
  if (!sta || sta.pass || index < state.fromIndex || index >= state.endIndex) return;
  if ((state.state === 'dwell' || state.state === 'run') && index < state.target) return;
  const track = (sta.enterLoop ? sta.loopTrack : sta.mainTrack) ?? '';
  const seconds = route.startClock + departureTime(route, index);
  const time = (t: number) => fmtClock(t).split(':').slice(0,2).join(':');
  // 収録便のうち、同じ方向・駅・番線の発車を確認できる便だけ。種別や時刻から番線を推測しない。
  // 現在の便より後の別便に限定し、コース終点からの出発は収録されていないため除く。
  const next = track ? (realDayOf(route)?.trains ?? []).flatMap(train => {
    const spec = route.services?.find(row => row.id === train.svc);
    if (!spec || !spec.stops.includes(index) || train.end === name) return [];
    // Track names in ServiceSpec describe the main platform. Match the configured
    // loop platform only when that service's wait/encounter actually uses it.
    const waitsHere = index === 0 || index === route.stations.length - 1 || !!sta.loop?.outside
      || !!spec.waits?.some(wait => wait.station === index);
    const encounter = train.encounters?.find(item => item.station === name);
    let usesLoop = !!sta.loop && (sta.loopPriority ? !spec.useLoop : !!spec.useLoop && waitsHere);
    if (sta.loop && !sta.loop.outside && encounter)
      usesLoop = sta.loopPriority ? encounter.role !== 'waiting' : encounter.role === 'waiting';
    if ((usesLoop ? sta.loopTrack : spec.trackNames?.[index]) !== track) return [];
    const relative = train.from === name ? 0 : train.dep[name];
    if (relative == null) return [];
    const departure = train.start + relative;
    if (Math.floor(departure / 60) <= Math.floor(seconds / 60)) return [];
    return [{ departure, clock: time(departure), service: train.name ?? spec.name, destination: train.to }];
  }).sort((a,b) => a.departure - b.departure)[0] : undefined;
  return { clock: time(seconds), service: service?.name ?? '普通', destination: destOf(route, service), track, next };
}

export function facesSelectedTrack(ctx: GameContext, name: string, s: number, edge: number, face: number) {
  const sta = ctx.route.stations.find(x => x.name === name);
  if (!sta || face !== (sta.platform.side === 'L' ? 1 : -1)) return false;
  const gap = (ctx.track.pathLat(s) - edge) * face;
  return gap >= 1.25 && gap <= 2.35;
}

// Keep the existing roof attachment height, but give the raised platform
// 1.93 m of pedestrian headroom under the board housing.
const BOARD_TOP = 4.12, BOARD_BOTTOM = PLATFORM_TOP + 1.93;
const BOARD_Y = (BOARD_TOP + BOARD_BOTTOM) / 2, BOARD_HEIGHT = BOARD_TOP - BOARD_BOTTOM;
const HANGER_X = .70, FASTENER_OVERLAP = .018;
type BoardMount = { kind: 'roof' | 'post'; x: number; from: number; to: number }[];

/** Actual station meshes define the upper and lower attachment points. */
export function departureBoardMounts(scene: THREE.Scene, group: THREE.Group, name: string,
  x: number, z: number, face: number): BoardMount {
  const stationGroups = scene.children.filter(obj =>
    obj.name === 'station-board-canopy-' + (name === '難波' ? 'なんば' : name)
    || obj.name === 'indoor-hall-shell-' + name || obj.name === 'indoor-hall-inner-' + name
    || (name === '堺' && obj.name === '堺駅・改札階と番線案内')
    || (name === '関西空港' && obj.name === 'airport-kix-cut-and-cover-station')
    || (name === 'りんくうタウン' && obj.name === 'airport-rinku-central-canopy'));
  const surfaces = [group, ...stationGroups.filter(obj => obj !== group)];
  for (const obj of surfaces) obj.updateWorldMatrix(true, true);
  const ray = new THREE.Raycaster(), up = new THREE.Vector3(0, 1, 0);
  const intersect = (offset: number, y: number, rise: boolean) => {
    const origin = group.localToWorld(new THREE.Vector3(x + offset, y, z));
    ray.set(origin, rise ? up : up.clone().negate());
    ray.near = .006; ray.far = rise ? 7 : 2.25;
    return ray.intersectObjects(surfaces, true).map(hit => group.worldToLocal(hit.point.clone()).y);
  };
  const roof = [-HANGER_X, HANGER_X].map(offset => ({ offset, y: intersect(offset, BOARD_TOP, true)[0] }));
  if (roof.every(hit => hit.y != null))
    return roof.map(hit => ({ kind: 'roof', x: hit.offset, from: BOARD_TOP - FASTENER_OVERLAP, to: hit.y + FASTENER_OVERLAP }));
  // Without an actual roof over both anchors, use a mount on the inner platform
  // side only if the ray hits a solid surface at platform level.
  const offset = -face * HANGER_X;
  const floor = intersect(offset, BOARD_BOTTOM, false).find(y => Math.abs(y - PLATFORM_TOP) < .045);
  return floor == null ? [] : [{ kind: 'post', x: offset, from: floor - FASTENER_OVERLAP, to: BOARD_TOP - .035 }];
}

export function registerDepartureBoard(ctx: GameContext, group: THREE.Group,
  name: string, s: number, edge: number, face: number, x: number, z: number) {
  if (!isDepartureBoardStation(name)) return;
  let enabled = false, groupNode: THREE.Group | undefined, screen: THREE.CanvasTexture | undefined, prior = '';
  function build() {
    const mounts = departureBoardMounts(ctx.scene, group, name, x, z, face);
    if (!mounts.length) return; // No safe attachment: never show a floating housing.
    const node = new THREE.Group(); node.name = 'pilot-departure-board';
    node.userData.departureMounts = mounts;
    node.userData.stationName = name;
    // ホームを歩く両方向から読めるよう、板面を線路に直交させる。
    node.position.set(x, BOARD_Y, z);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(1.82, BOARD_HEIGHT, .25),
      new THREE.MeshLambertMaterial({ color: 0x32363d }));
    for (const mount of mounts) {
      const size = mount.kind === 'roof' ? .045 : .095;
      const support = new THREE.Mesh(new THREE.BoxGeometry(size, mount.to - mount.from, size), housing.material);
      support.position.set(mount.x, (mount.from + mount.to) / 2 - BOARD_Y, 0);
      node.add(support);
    }
    screen = canvasTex(900, 430, () => {});
    const front = new THREE.Mesh(new THREE.PlaneGeometry(1.76, BOARD_HEIGHT - .04),
      new THREE.MeshBasicMaterial({ map: screen, color: 0xd3d9dd, toneMapped: false }));
    front.position.z = .128;
    const back = new THREE.Mesh(front.geometry, front.material);
    back.position.z = -.128; back.rotation.y = Math.PI;
    node.add(housing, front, back);
    groupNode = node;
    const near = new THREE.Group(); near.add(node); group.add(near);
    near.updateWorldMatrix(true,false);
    cullByDistance(ctx, near, 115);
  }
  function refresh() {
    const data = enabled && facesSelectedTrack(ctx, name, s, edge, face) ? departureBoardInfo(ctx, name) : undefined;
    if (!data) { if (groupNode) groupNode.visible = false; return; }
    if (!groupNode) build();
    if (!groupNode) return;
    const key = JSON.stringify(data);
    groupNode.visible = true;
    if (prior === key) return;
    prior = key;
    const t = screen!, g = (t.image as HTMLCanvasElement).getContext('2d')!;
    g.fillStyle = '#292d34'; g.fillRect(0, 0, 900, 430);
    g.fillStyle = '#151719'; g.fillRect(265, 68, 603, 326);
    g.fillStyle = '#ededec'; g.textAlign = 'left';
    const trackNo = data.track.match(/^(\d+)(?:番線|番のりば)?$/u)?.[1] ?? data.track;
    g.font = `800 130px ${FONT}`;
    g.fillText(trackNo || '–', 28, 170, 202);
    const lineColor = ctx.route.theme === 'mountain' ? '#489960'
      : ctx.route.lineId === 'airport' ? '#7965b6' : '#387bb5';
    g.fillStyle = lineColor; g.fillRect(31, 204, 198, 10);
    g.fillStyle = '#ededec'; g.font = `800 35px ${FONT}`;
    g.fillText(data.destination, 28, 265, 200);
    g.font = `700 27px ${FONT}`; g.fillText('方面', 28, 307, 200);
    g.font = `700 23px ${FONT}`;
    g.fillText('発車時刻', 279, 44, 152);
    g.fillText('列車 / 行先', 460, 44, 225);
    g.fillStyle = '#9ea2a5'; g.font = `600 17px ${FONT}`;
    g.fillText('収録便', 788, 44, 78);
    const rows = [data, data.next] as const;
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i], y = 78 + i * 157;
      g.fillStyle = i === 0 ? '#141b19' : '#15181b'; g.fillRect(276, y, 580, 140);
      g.fillStyle = i === 0 ? '#c7d9c2' : '#b8c2cc'; g.fillRect(281, y + 6, 121, 40);
      g.fillStyle = i === 0 ? '#722234' : '#303d49'; g.font = `800 27px ${FONT}`;
      g.fillText(i === 0 ? '先発' : '次発', 295, y + 35, 97);
      g.fillStyle = row ? '#e5f0e9' : '#80878e'; g.font = '700 48px monospace';
      g.fillText(row?.clock ?? '—', 282, y + 110, 170);
      g.font = `700 29px ${FONT}`;
      g.fillText(row?.service ?? '—', 461, y + 65, 383);
      g.font = `800 41px ${FONT}`;
      g.fillText(row?.destination ?? '—', 461, y + 114, 383);
    }
    t.needsUpdate = true;
  }
  registerNameboardFinish(ctx, on => { enabled = on; refresh(); });
  ctx.events.on('serviceChange', refresh);
  ctx.events.on('reset', refresh);
  ctx.events.on('depart', ({station}) => { if (station.name === name) refresh(); });
}

/** なんばは標準のホーム生成を通らない。空港・岸和田方面など発車コースの外部ホームに追加する。 */
export function addNambaDepartureBoards(ctx: GameContext) {
  const sta = ctx.route.stations[0];
  if (sta?.name !== 'なんば' && sta?.name !== '難波') return;
  for (const p of sta.customPlatforms?.filter(x => x.external) ?? []) {
    const from = p.from ?? sta.platform.from, to = p.to ?? sta.platform.to;
    const sc = THREE.MathUtils.clamp(sta.stopS + 30, from + 14, to - 14);
    const sides = p.kind === 'island' ? [-1, 1] : [p.side === 'L' ? 1 : -1];
    const anchor = new THREE.Group();
    const t = ctx.track.trackAt(sc);
    anchor.position.copy(ctx.track.at(sc, p.lat, 0));
    anchor.rotation.y = -t.phi; ctx.scene.add(anchor);
    for (const face of sides) {
      const edge = p.kind === 'island' ? face * p.width / 2 : -face * 1.6;
      registerDepartureBoard(ctx,anchor,sta.name,sc,p.lat+edge,face,edge-face*1.5,0);
    }
  }
}
