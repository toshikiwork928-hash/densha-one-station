// 駐車マスは地図の外接矩形でなく、実際に描く舗装の三角形に合わせる。
// 線路のカーブで敷地の形が変わっても車体を曲げたり、隣に重ねたりしない。
import * as THREE from 'three';
import type { GameContext } from '../core/context';
import { type GeoBatch, P, M } from './batch';
import { emitParkedCar } from './parked-car';
import { reserveParking } from './road-verge';

// 下層の植栽面 (.04〜.065) より上、車道 (.09)・水面 (.075) より下。
export const LOT_LEVEL = .073;
const paints = [0xececec, 0x313844, 0x92a2b3, 0xe9e7e0, 0x9b4943, 0x365879, 0xd9d4c4, 0x535a60, 0xadb1b4];
const width = 2.72, depth = 5.1, drive = 5.8, pitch = drive + 2 * depth;
type Spot = {reverse:boolean; x:number; y:number; z:number; s:number; l:number; yaw:number; seed:number; b:GeoBatch; close:boolean; rot:THREE.Matrix4};
type Safe = (s:number,l:number) => boolean;
type LotAudit = (spot: Omit<Spot,'b'>, occupied: boolean) => void;
const audits = new WeakMap<GameContext, LotAudit>();
export function observeParking(ctx:GameContext, fn:LotAudit) { audits.set(ctx,fn); return () => audits.delete(ctx); }

// 最も長い敷地境界を基準に、前列と後列の間に車路を確保する。
// 中心と四隅、車路に出る側の地点が舗装からはみ出す区画は作らない。
export function parkingBays(ctx:GameContext, buildings:number[][], safe:Safe) {
  const {track} = ctx;
  const candidates = new Map<number, Spot[]>();
  const built = new Map<number, number[][]>();
  for (const row of buildings) {
    const radius = Math.hypot(row[2],row[3]) / 2 + 5;
    for (let cell = Math.floor((row[0]-radius)/40); cell <= Math.floor((row[0]+radius)/40); cell++) {
      const list = built.get(cell);
      if (list) list.push(row); else built.set(cell,[row]);
    }
  }
  function occupied(s:number,l:number) {
    for (const [x,z,w,d,a] of built.get(Math.floor(s/40)) ?? []) {
      const ds = s-x, dl = l-z;
      if (Math.max(Math.abs(ds),Math.abs(dl)) > (w+d)/2 + 4) continue;
      const c = Math.cos(a*Math.PI/180), t = Math.sin(a*Math.PI/180);
      if (Math.abs(ds*c+dl*t) < w/2+3.5 && Math.abs(dl*c-ds*t) < d/2+3.5) return true;
    }
    return false;
  }
  function lot(b:GeoBatch, poly:number[], tris:number[]) {
    let max = 0, yaw = 0, s0 = Infinity, s1 = -Infinity, l0 = Infinity, l1 = -Infinity;
    let a = track.at(poly[poly.length-2],poly[poly.length-1],0);
    for (let i=0; i<poly.length; i+=2) {
      const p = track.at(poly[i],poly[i+1],0), dx=p.x-a.x, dz=p.z-a.z;
      if (Math.hypot(dx,dz)>max) { max=Math.hypot(dx,dz); yaw=Math.atan2(-dz,dx); }
      s0=Math.min(s0,poly[i]); s1=Math.max(s1,poly[i]); l0=Math.min(l0,poly[i+1]); l1=Math.max(l1,poly[i+1]);
      a=p;
    }
    if (!tris.length || l0>186 || l1< -186 || max<4) return;
    const c=Math.cos(yaw), t=Math.sin(yaw), u=(x:number,z:number)=>c*x-t*z, v=(x:number,z:number)=>t*x+c*z;
    let u0=Infinity, u1=-Infinity, v0=Infinity, v1=-Infinity;
    for (let i=0;i<tris.length;i+=3) {
      const x=u(tris[i],tris[i+2]), z=v(tris[i],tris[i+2]);
      u0=Math.min(u0,x);u1=Math.max(u1,x);v0=Math.min(v0,z);v1=Math.max(v1,z);
    }
    if (u1-u0 < width || v1-v0 < depth+drive*.65) return;
    // 同じ三角形から舗装の標高を得る。高さを線路中心から流用しない。
    function height(x:number,z:number) {
      for (let i=0;i<tris.length;i+=9) {
        const ax=tris[i], az=tris[i+2], bx=tris[i+3]-ax, bz=tris[i+5]-az, cx=tris[i+6]-ax, cz=tris[i+8]-az;
        const det=bx*cz-bz*cx;
        if (Math.abs(det)<1e-6) continue;
        const j=((x-ax)*cz-(z-az)*cx)/det, k=((z-az)*bx-(x-ax)*bz)/det;
        if (j>=0 && k>=0 && j+k<=1) return tris[i+1]*(1-j-k)+tris[i+4]*j+tris[i+7]*k;
      }
      return NaN;
    }
    const rows=Math.max(1,Math.floor((v1-v0+.1)/pitch)), columns=Math.floor((u1-u0)/width);
    const single = v1-v0 < pitch;
    for (let r=0;r<rows;r++) for (const side of single?[1]:[-1,1]) {
      const row=single?v0+depth/2+.08:(v1+v0)/2+(r-(rows-1)/2)*pitch-side*(depth+drive)/2;
      for (let j=0;j<columns;j++) {
        // 大きな敷地の端に、各列を行き来する横断通路を通す。
        if (rows>1 && columns>9 && (j<2 || j>=columns-2)) continue;
        const col=(u0+u1)/2+(j-(columns-1)/2)*width;
        const x=c*col+t*row, z=-t*col+c*row, y=height(x,z);
        if (!Number.isFinite(y) || !Number.isFinite(height(x+t*side*4.25,z+c*side*4.25))) continue;
        let s=(s0+s1)/2;
        for (let k=0;k<4;k++) {
          const p=track.trackAt(s);s+=(x-p.x)*p.rz-(z-p.z)*p.rx;
        }
        const q=track.trackAt(s), l=(x-q.x)*q.rx+(z-q.z)*q.rz;
        if (Math.abs(l)>180 || Math.abs((x-q.x)*q.rz-(z-q.z)*q.rx)>.3 || occupied(s,l) || !safe(s,l)) continue;
        const h=(i:number,k:number)=>height(x+c*1.31*i+t*2.46*k,z-t*1.31*i+c*2.46*k);
        const a=h(-1,-1), b1=h(1,-1), d=h(-1,1), e=h(1,1);
        const slopeX=(b1+e-a-d)/5.24, slopeZ=(d+e-a-b1)/9.84;
        // 隣り合う三角形で段差がある場合は浮かせず、そのマスを空ける。
        if (!(Math.hypot(slopeX,slopeZ)<.07 && Math.abs(a+e-2*y)<.045 && Math.abs(b1+d-2*y)<.045)) continue;
        const rot=M(x,y+.002,z,yaw,1,1,1,-Math.atan(slopeZ),Math.atan(slopeX)).clone();
        // 連続するマスで色と空き具合を繰り返さない。上り下りとも敷地内の座標で決める。
        const n = Math.imul(j*9349+r*449+side*3863+Math.round(max*15),0x9e3779b1);
        const seed = Math.imul(n^(n>>>16),0x85ebca6b)>>>0;
        const spot={reverse:side<0,x,y,z,s,l,yaw:yaw+(side<0?Math.PI:0),seed,b,close:Math.abs(l)<70,rot};
        const cell=Math.floor(s/500), list=candidates.get(cell);
        if (list) list.push(spot); else candidates.set(cell,[spot]);
      }
    }
  }
  function draw() {
    const audit=audits.get(ctx);
    const seen = new Map<number,Spot[]>(), key=(i:number,j:number)=>65536*i+j;
    for (const spots of candidates.values()) {
      let count=0;
      spots.sort((a,b)=>Number(b.close)-Number(a.close) || a.seed-b.seed);
      for (const spot of spots) {
        const {b,rot,x,z,seed,close,yaw} = spot;
        // 道路や車路を残し、重なって登録された駐車場にも車を二重に置かない。
        const i=Math.floor(x/6), j=Math.floor(z/6);
        let overlaps=false;
        for(let m=i-1;m<=i+1;m++) for(let n=j-1;n<=j+1;n++) {
          for (const other of seen.get(key(m,n))??[]) {
            const dx=x-other.x, dz=z-other.z;
            if (dx*dx+dz*dz>30) continue;
            const ca=Math.abs(Math.cos(yaw-other.yaw)), sa=Math.abs(Math.sin(yaw-other.yaw));
            if ([yaw,other.yaw].every(a=>Math.abs(dx*Math.cos(a)-dz*Math.sin(a))<1.27*(1+ca)+2.5*sa &&
              Math.abs(dx*Math.sin(a)+dz*Math.cos(a))<2.5*(1+ca)+1.27*sa)) overlaps=true;
          }
        }
        if (overlaps) continue;
        const k=key(i,j), list=seen.get(k);
        if (list) list.push(spot); else seen.set(k,[spot]);
        const t=Math.sin(yaw), c=Math.cos(yaw);
        reserveParking(ctx,[{x:x-1.55*t,z:z-1.55*c},{x:x+1.55*t,z:z+1.55*c}],2.5);
        b.parent=rot;
        // 区画線は面でまとめる。遠方では白飛びしない程度の色に落とす。
        for (const side of [-1,1]) b.add('body',P.plane,M(side*1.29,.017,0,0,.09,4.78,1,-Math.PI/2),close?0xd8d8ce:0xb8b9b4);
        // 全線一律の先着順にせず、500mごとに独立した予算。長距離コースの終盤も描く。
        const car = count < 54 && seed%100 < (close?59:34);
        if (close && spot.seed%37===0 && !car) {
          // 照明は空けたマスの緑地内。車路や車体に樹木を重ねない。
          b.add('body',P.boxB,M(0,.018,0,0,2.08,.18,4.25),0xa8aba3);
          b.add('body',P.boxB,M(0,.20,0,0,1.83,.32,3.95),0x667e4d);
          b.add('body',P.boxB,M(0,.52,0,0,.12,4.6,.12),0x757f84);
          b.add('body',P.boxB,M(0,5.12,0,0,1.22,.12,.36),0xd6d6d1);
        }
        if (car) {
          emitParkedCar(b,0,0,0,spot.reverse?Math.PI:0,
            paints[(seed>>>11)%paints.length],close,(seed>>>17)%3);
          count++;
        }
        if (audit) audit(spot,car);
        b.parent=null;
      }
    }
  }
  return {lot,draw};
}
