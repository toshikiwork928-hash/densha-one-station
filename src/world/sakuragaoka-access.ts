// 架空コースの駅前。線路沿いの生活道路と駅前広場の間に、車と歩行者の取付けを作る。
import { MeshLambertMaterial } from 'three';
import type { GameContext } from '../core/context';
import { GeoBatch } from './batch';
import { cullByDistance } from './cull';
import { paveRoad } from './road-profile';
import { reserveRoad } from './road-verge';
import { getTerrain } from './terrain';

export function sakuragaokaEntries(ctx: GameContext): [number,number][][] {
  if (ctx.route.id !== 'sakuragaoka') return [];
  return ctx.route.stations.map(({platform}) => {
    // 縦に40mずつ描く生活道路の端に合わせ、駅舎と駐車枠より手前で広場へ入る。
    const end = (platform.from + platform.to) / 2 - 24;
    const start = ctx.route.extent.from + 40 * Math.floor((platform.from - 20 - ctx.route.extent.from) / 40);
    const points: [number,number][] = [];
    const n = Math.ceil((end-start)/5);
    for (let i=0; i<=n; i++) {
      const u=i/n, fade=u*u*(3-2*u);
      points.push([start-.25+(end-start+.25)*u, -13-17.3*fade]);
    }
    return points;
  });
}

export function buildSakuragaokaEntries(ctx: GameContext) {
  const terrain = getTerrain(ctx);
  for (const points of sakuragaokaEntries(ctx)) {
    const outline = new GeoBatch();
    const toWorld = (p: [number,number], y: number) => {
      const q=ctx.track.at(p[0],p[1],0);
      q.y=terrain.terrainY(p[0],p[1])+y;
      return q;
    };
    const width = 4.1;
    const drive = points.map(p=>toWorld(p,.091));
    const asphalt = paveRoad(outline, drive, points, width, 3, () => 0);
    reserveRoad(ctx, drive, asphalt);
    // 住宅と校庭の側ではなく駅舎側に幅1.4mの歩道。同じ広場へ着く短い導線。
    const walk: [number,number][] = points.map(([s,l]) => [s,l + 2.7]);
    for(let i=1;i<walk.length;i++){
      const a=walk[i-1],b=walk[i];
      const p=toWorld([a[0],a[1]-.7],.122),q=toWorld([a[0],a[1]+.7],.122);
      const r=toWorld([b[0],b[1]-.7],.122),z=toWorld([b[0],b[1]+.7],.122);
      outline.addTris('body', [...p.toArray(),...q.toArray(),...r.toArray(),
        ...q.toArray(),...z.toArray(),...r.toArray()], 0xc4c1b7);
    }
    reserveRoad(ctx, walk.map(p=>toWorld(p,.122)), 1.4);
    const mat = new MeshLambertMaterial({vertexColors:true});
    for(const m of outline.build({road:mat,body:mat},ctx.scene)) {
      m.name='sakuragaoka-station-entry'; cullByDistance(ctx,m,700);
    }
  }
}
