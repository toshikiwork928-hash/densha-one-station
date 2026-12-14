import * as THREE from 'three';
import { FONT } from '../core/config';
import type { GameContext } from '../core/context';
import { fmtClock } from '../core/dom';
import { departureTime } from '../game/state';
import { destOf } from '../route/service';
import { canvasTex } from './canvas-tex';
import { cullByDistance } from './cull';
import { registerNameboardFinish } from './scenery-pilot-cab-station';

interface DepartureBoard { clock: string; service: string; destination: string; track: string }
export function departureBoardInfo(ctx: GameContext, name: string): DepartureBoard | undefined {
  const { state, route, service } = ctx;
  const index = route.stations.findIndex(s => s.name === name);
  const sta = route.stations[index];
  if (!sta || sta.pass || index < state.fromIndex || index >= state.endIndex) return;
  if ((state.state === 'dwell' || state.state === 'run') && index < state.target) return;
  const track = (sta.enterLoop ? sta.loopTrack : sta.mainTrack) ?? '';
  const clock = fmtClock(route.startClock + departureTime(route, index)).split(':').slice(0,2).join(':');
  return { clock, service: service?.name ?? '普通', destination: destOf(route, service), track };
}

export function facesSelectedTrack(ctx: GameContext, name: string, s: number, edge: number, face: number) {
  const sta = ctx.route.stations.find(x => x.name === name);
  if (!sta || face !== (sta.platform.side === 'L' ? 1 : -1)) return false;
  const gap = (ctx.track.pathLat(s) - edge) * face;
  return gap >= 1.25 && gap <= 2.35;
}

export function registerDepartureBoard(ctx: GameContext, group: THREE.Group,
  name: string, s: number, edge: number, face: number, x: number, z: number) {
  let enabled = false, groupNode: THREE.Group | undefined, screen: THREE.CanvasTexture | undefined, prior = '';
  function build() {
    const node = new THREE.Group(); node.name = 'pilot-departure-board';
    node.position.set(x, 3.40, z); node.rotation.y = face < 0 ? -Math.PI / 2 : Math.PI / 2;
    const housing = new THREE.Mesh(new THREE.BoxGeometry(2.20, .58, .16),
      new THREE.MeshLambertMaterial({ color: 0x262d31 }));
    const support = new THREE.Mesh(new THREE.BoxGeometry(.07, 2.25, .08), housing.material);
    support.position.set(-.93,-1.15,-.062);
    screen = canvasTex(768, 192, () => {});
    const front = new THREE.Mesh(new THREE.PlaneGeometry(2.10,.49),
      new THREE.MeshBasicMaterial({ map: screen, color: 0xaabbcc, toneMapped: false }));
    front.position.z = .083; node.add(housing, support, front);
    groupNode = node;
    const near = new THREE.Group(); near.add(node); group.add(near);
    near.updateWorldMatrix(true,false);
    cullByDistance(ctx, near, 115);
  }
  function refresh() {
    const data = enabled && facesSelectedTrack(ctx, name, s, edge, face) ? departureBoardInfo(ctx, name) : undefined;
    if (!data) { if (groupNode) groupNode.visible = false; return; }
    if (!groupNode) build();
    const key = JSON.stringify(data);
    groupNode!.visible = true;
    if (prior === key) return;
    prior = key;
    const t = screen!, g = (t.image as HTMLCanvasElement).getContext('2d')!;
    g.fillStyle = '#10181d'; g.fillRect(0, 0, 768, 192);
    g.fillStyle = '#233949'; g.fillRect(0, 0, 768, 54);
    g.fillStyle = '#dcf2ff'; g.textAlign = 'left'; g.font = `700 36px ${FONT}`;
    g.fillText('発車案内　この列車の定刻', 22, 39, 580);
    g.textAlign = 'right'; g.fillText(data.track, 746, 39, 122);
    g.textAlign = 'left'; g.font = '700 59px monospace'; g.fillStyle = '#ffd97a'; g.fillText(data.clock, 20, 145, 202);
    g.font = `800 49px ${FONT}`; g.fillStyle = '#f5f2d5';
    g.fillText(data.service, 229, 142, 224); g.fillStyle = '#91e9ab';
    g.fillText(data.destination + '行き', 472, 142, 272);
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
