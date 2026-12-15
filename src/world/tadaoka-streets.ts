// 道路と街区で同じワールド座標・幅・交差点の角を使う。路面は交差点から交差点まで
// 切り出し、中央は角丸の多角形一枚に。旧市街の矩形の補修跡を表示しない。
import * as THREE from 'three';
import type { GameContext } from '../core/context';
import type { GeoBatch } from './batch';
import type { OsmKit } from './osm-town';
import { reserveRoad } from './road-verge';
import { registerPilotRoad } from './scenery-pilot-motion';
import type { Junction, Mouth, TadaokaPlan } from './tadaoka-plan';
import { viaductClearance } from './viaduct-clearance';
import { getTerrain } from './terrain';
import type { RoadApproaches } from './crossing-roads';

type V = THREE.Vector2;
type Ray = { p:V; v:V; n:V; r:number; length:number; arm:Mouth };
const TOP = .11, ASPHALT = 0x626467, CONCRETE = 0x979893, EDGE = 0xc8c7ba;
const move = (v:V, u:V, d:number) => v.clone().addScaledVector(u,d);
const local = (a: Ray, x:number, z:number) => move(move(a.p,a.v,x),a.n,z);
function polygon(b: GeoBatch, path: V[], col:number, y = TOP) {
  const out:number[] = [];
  for (let i = 2; i < path.length; i++) {
    const p = path[0], q = path[i-1], r = path[i];
    const area = (q.x-p.x)*(r.y-p.y) - (q.y-p.y)*(r.x-p.x);
    if (area < -1e-7) out.push(p.x,y,p.y,q.x,y,q.y,r.x,y,r.y);
    else if (area > 1e-7) out.push(p.x,y,p.y,r.x,y,r.y,q.x,y,q.y);
  }
  if (out.length) b.addTris('body',out,col);
}
function band(b:GeoBatch,a:Ray,x:number,to:number,z:number,w:number,col:number,h:number) {
  if (to <= x) return;
  polygon(b,[local(a,x,z),local(a,to,z),local(a,to,z+w),local(a,x,z+w)],col,h);
}
function fromWorld(ctx:GameContext,node:Junction) {
  const p = ctx.track.at(node.s,node.l,0);
  return new THREE.Vector2(p.x,p.z);
}

// 各道路の接線同士を交差させ、必要な切り下げ量を両端で共有する。
function junctions(ctx:GameContext, plan:TadaokaPlan) {
  const rays = new Map<Mouth, Ray>();
  const corners = new Map<Mouth,V>();
  for (const node of plan.nodes) {
    const p = fromWorld(ctx,node);
    for (const arm of node.mouths) {
      const v = fromWorld(ctx,arm.to).sub(p), length = v.length();
      v.normalize();
      rays.set(arm,{arm,p,v,n:new THREE.Vector2(-v.y,v.x),r:arm.w/2,length});
      arm.cut = node.gate ? 0 : 2;
    }
    if (node.mouths.length<2) continue;
    const list = node.mouths.sort((a,b)=>rays.get(a)!.v.angle()-rays.get(b)!.v.angle());
    for (const [i,arm] of list.entries()) {
      const a = rays.get(arm)!, b = rays.get(list[(i+1)%list.length])!;
      const sin = a.v.cross(b.v), cos = a.v.dot(b.v);
      if (sin < .18) continue;
      const u = (b.r + a.r*cos)/sin, v = (a.r+b.r*cos)/sin;
      if (Math.max(u,v) > .4*Math.min(a.length,b.length)) continue;
      const apron = node.mouths.length === 2 ? 3.8 : 2.1;
      arm.cut = Math.max(arm.cut, u + apron);
      b.arm.cut = Math.max(b.arm.cut, v + apron);
      corners.set(arm,local(a,u,a.r));
    }
  }
  return { rays,corners };
}

export function makeTadaokaStreets(ctx:GameContext, plan:TadaokaPlan, K:OsmKit, approaches:RoadApproaches) {
  const {rays,corners} = junctions(ctx,plan);
  const envelope = viaductClearance(ctx.track,getTerrain(ctx));
  const roads = plan.links.map(({a})=>[3,a.w,'',[a.node.s,a.node.l,a.to.s,a.to.l]]);
  // 交差点と一般部の外縁をそのまま宅地・樹木の配置禁止領域とする。
  for (const node of plan.nodes) {
    if (node.gate) { approaches.set(node.gate,[true,true]); continue; }
    const b = K.chunks.at(node.s); b.parent=null;
    const list = node.mouths, near = Math.abs(node.d)<110;
    for (const [i,arm] of list.entries()) {
      const a = rays.get(arm)!, next = rays.get(list[(i+1)%list.length])!;
      const left = local(a,arm.cut,-a.r), right = local(a,arm.cut,a.r);
      const end = local(next,next.arm.cut,-next.r);
      polygon(b,[a.p,left,right],ASPHALT);
      const control = corners.get(arm);
      // 曲がり角の外側を弦で短絡させない。道路端から節点の法線まで直進し、
      // 法線間だけ円弧で回す。内側は接線の交点を制御点にした曲線。
      function boundary(inset:number) {
        const from=move(right,a.n,-inset), to=move(end,next.n,inset);
        if (control) return new THREE.QuadraticBezierCurve(from,
          move(control,a.n,-inset).addScaledVector(next.n,inset),to).getPoints(5);
        if (a.v.cross(next.v) > -.12) return [from,to];
        const sweep=Math.acos(THREE.MathUtils.clamp(-a.v.dot(next.v),-1,1));
        const arc=[from], segments=Math.ceil(sweep/.28);
        for (let k=0;k<=segments;k++) {
          const t=k/segments, angle=a.n.angle()+sweep*t;
          arc.push(move(a.p,new THREE.Vector2(Math.cos(angle),Math.sin(angle)),a.r+(next.r-a.r)*t-inset));
        }
        arc.push(to); return arc;
      }
      const arc=boundary(0), inner=boundary(.24);
      for (let j=1;j<arc.length;j++) {
        polygon(b,[a.p,arc[j-1],arc[j]],ASPHALT);
        if (near && node.base!==2780.8) polygon(b,[arc[j-1],arc[j],inner[j],inner[j-1]],CONCRETE,TOP+.022);
      }
      const radius = Math.max(...arc.map(v=>v.distanceTo(a.p)),a.r);
      envelope.add({x:a.p.x,z:a.p.y,nx:a.v.x,nz:a.v.y,rw:radius*.82,rl:radius*.82,bottom:-1,top:50});
    }
  }
  for (const {a:arm,b:back} of plan.links) {
    const a = rays.get(arm)!, from=arm.cut, to=a.length-back.cut;
    const {node,to:other} = arm;
    const b = K.chunks.at(node.s); b.parent=null;
    const p = local(a,a.length/2,0);
    envelope.add({x:p.x,z:p.y,nx:a.v.x,nz:a.v.y,rw:a.length/2,rl:a.r,bottom:-1,top:50});
    band(b,a,from,to,-a.r,arm.w,ASPHALT,TOP);
    const exit = node.base===2600.6 && other.base===2709.4;
    const near = Math.abs(node.d)<115;
    if (near || a.r>=3.5) {
      for (const side of [-1,1]) {
        if (exit || (node.base===2780.8 && other.base===2780.8)) continue;
        band(b,a,from,to,side*a.r,-side*.24,CONCRETE,TOP+.022);
        if (a.r>=3 || node.gate) band(b,a,from,to,side*(a.r-.43),-side*.11,EDGE,TOP+.026);
      }
      if (a.r>=3.85) {
        for (let d=from+1; d+2<to; d+=9) band(b,a,d,Math.min(d+4,to-.5),-.07,.14,0xd8d4c3,TOP+.023);
      }
    }
    // 生活道路では幹線側だけに停止線。駅周辺に横断歩道を集める。
    if (near && !node.gate && !other.gate && to-from>20) {
      for (const q of [a,rays.get(back)!]) {
        const n=q.arm.node, start=q.arm.cut+.5;
        if (n.mouths.length<3) continue;
        const zebra = n.base>=1890 && n.base<=2190 && Math.abs(n.d)<50 && Math.abs(q.arm.to.d-n.d)<20;
        if (zebra) for (let z=-q.r+.6;z+.4<q.r-.35;z+=.82)
          band(b,q,start,start+2.65,z,.4,EDGE,TOP+.028);
        if (zebra || n.mouths.some(m=>m.w>q.arm.w+.5))
          band(b,q,start+(zebra?3.8:.2),start+(zebra?4.12:.52),-q.r+.56,q.r-.7,EDGE,TOP+.028);
      }
    }
    const points = [a.p,fromWorld(ctx,other)].map(v=>new THREE.Vector3(v.x,TOP,v.y));
    reserveRoad(ctx,points,arm.w);
  }
  const activate = (clear:(s0:number,l0:number,s1:number,l1:number,pad:number)=>boolean) => {
    // 住宅街は二〜三街区ずつまとめる。交差点をまたぐときは節点まで中心線上を進み、
    // 踏切や大きな曲がり角の手前でのみ停まる。高架本線の車列は橋側で動かす。
    const through = new Map(plan.links.filter(e=>e.frontage).map(e=>[e.a.node,e]));
    const used = new Set<Mouth>();
    for (const edge of plan.links) {
      if (used.has(edge.a) || edge.a.node.gate || edge.a.to.gate || Math.abs(edge.a.node.d)>110) continue;
      let link=edge, length=0;
      const points:THREE.Vector3[]=[], sl:[number,number][]=[];
      const point=(a:Mouth,x:number)=>{
        const q=rays.get(a)!, p=local(q,x,0), t=x/q.length;
        points.push(new THREE.Vector3(p.x,TOP,p.y));
        sl.push([a.node.s+(a.to.s-a.node.s)*t, a.node.l+(a.to.l-a.node.l)*t]);
      };
      point(edge.a,edge.a.cut);
      while (true) {
        const {a,b}=link, q=rays.get(a)!;
        length+=q.length;
        used.add(a);
        const next=link.frontage ? through.get(a.to) : undefined;
        if (!next || used.has(next.a) || next.a.w!==a.w || length>140 ||
            q.v.dot(rays.get(next.a)!.v)<.985 || a.to.mouths.some(m=>m.to.gate || m.w>a.w+.2) ||
            !clear(a.node.s,a.node.l,next.a.to.s,next.a.to.l,a.w/2+3)) {
          point(a,q.length-b.cut); break;
        }
        point(a,q.length); link=next;
      }
      registerPilotRoad(ctx,points,sl,edge.a.w,clear);
    }
  };
  return {rays,envelope,roads,activate};
}
export type TadaokaStreets = ReturnType<typeof makeTadaokaStreets>;
