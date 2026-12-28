// 街区の表裏を道路断面に合わせて地割りする。敷地単位で世界座標の離隔を検証し、
// 屋根・階段・駐輪場・生垣もその矩形の内側だけに描く。走行時には再計算しない。
import * as THREE from 'three';
import { emitParkedCar } from './parked-car';
import type { GameContext } from '../core/context';
import { createRng } from '../core/rng';
import { groundCourts } from './field/ground-stations';
import { M, P, GeoBatch } from './batch';
import type { OsmKit } from './osm-town';
import { getTerrain } from './terrain';
import type { TreeSpot } from './town-jp';
import { viaductClearance } from './viaduct-clearance';
import type { TadaokaPlan } from './tadaoka-plan';
import type { TadaokaStreets } from './tadaoka-streets';

const roofs=[0x50595b,0x404857,0x58626b,0x6b5349,0x484747,0x56606a,0x4c4d53];
const walls=[0xddd3c4,0xd0c8b9,0xb5b1a5,0xdedbd0,0xd3c1ad,0xb9bcb8];
const vehicles=[0xe9e7e0,0xd1d3cc,0x6f787c,0x3b4857,0x6d3130,0xc3c0b7];
const hedges=[0x506344,0x5c7046,0x415b3b,0x586a3f];

function plane(b:GeoBatch,x:number,z:number,y:number,w:number,d:number,tint:number) {
  b.add('body',P.plane,M(x,y,z,0,w,d,1,-Math.PI/2),tint);
}
function box(b:GeoBatch,x:number,z:number,y:number,w:number,d:number,h:number,tint:number) {
  b.add('body',P.boxB,M(x,y,z,0,w,h,d),tint);
}
function parked(b:GeoBatch,x:number,z:number,col:number) {
  emitParkedCar(b,x,.063,z,Math.PI,col);
}

export function makeTadaokaBlocks(ctx:GameContext,plan:TadaokaPlan,streets:TadaokaStreets,K:OsmKit,
  trees:TreeSpot[],bridge:ReturnType<typeof viaductClearance>) {
  const {track}=ctx, T=getTerrain(ctx), rnd=createRng(88041);
  const taken = viaductClearance(track,T);
  const entrances = groundCourts(ctx,T,'忠岡');
  const discarded = new GeoBatch();
  discarded.add=()=>{};
  const pick = (v:number[])=>v[Math.floor(rnd()*v.length)];
  const {mapS,mapL}=plan;
  // 駅前広場・駅舎、ホーム裏と競輪場の敷地。背面の立体は車道へ張り出さない。
  const fixed=(from:number,to:number,left:number,right:number)=>{
    const s=mapS((from+to)/2), p=track.at(s,mapL(2+(left+right)/2),0), t=track.trackAt(s);
    taken.add({x:p.x,z:p.z,nx:t.rz,nz:-t.rx,rw:(to-from)/2,rl:(right-left)/2,bottom:-3,top:100});
  };
  fixed(1895,2125,-10,10);
  fixed(1979,2041,9,37.2);
  fixed(2063,2085,9,17);
  fixed(2768.5,3078.5,9.6,201.6);
  fixed(2461,2559,55,173); // 今池
  // 曲線部は線路境界自体も短い矩形に区切る。
  for(let i=1470;i<3070;i+=10) fixed(i-.4,i+10.4,-6.8,6.8);
  const tree = (x:number,z:number,s:number,h:number)=>{
    for(let i=0;i<3;i++) {
      const q=track.trackAt(s);
      s += (x-q.x)*q.rz - (z-q.z)*q.rx;
    }
    const q=track.trackAt(s), lat=(x-q.x)*q.rx+(z-q.z)*q.rz;
    trees.push({s,lat,k:1,y:T.dryY(s),gardenHeight:h});
  };
  // 線路の裾・橋下・池の周りはまとまった緑地にする。地表と宅地の間に
  // 連続した一枚の地被を敷き、道路はその上を常に同じ高さで通す。
  const verge=(lo:number,hi:number,left:number,right:number,y:number,color:number)=>{
    const strip:number[]=[];
    const pt=(s:number,d:number)=>{
      const p=track.at(mapS(s),mapL(d+2),0);
      return [p.x,y,p.z];
    };
    for(let i=lo;i<hi;i+=12) {
      const j=Math.min(i+12,hi);
      const a=pt(i,left), b=pt(j,left), c=pt(j,right), d=pt(i,right);
      strip.push(...a,...d,...b,...b,...d,...c);
    }
    const batch=K.chunks.at(mapS((lo+hi)/2));
    batch.parent=null;
    batch.addTris('body',strip,color);
  };
  for(const side of [-1,1]) {
    for(const [lo,hi] of [[1530,1885],[2128,2425],[2425,2700],[2700,2980]])
      verge(lo,hi,side<0?-13:5.7,side<0?-5.7:13,.022,0x828764);
  }
  verge(2434,2634,43,192,.015,0x899469);
  verge(2628,2795,13,235,.012,0x74815e);
  verge(2686,2855,-216,-13,.012,0x818965);
  verge(2770,3010,201,233,.02,0x7e8c67);
  let homes=0;
  for (const {a:arm,b:back,frontage} of plan.links) {
    if (!frontage) continue;
    const {node,to}=arm;
    const {p,v,n,length,r}=streets.rays.get(arm)!;
    const mid=(node.base+to.base)/2;
    const station=mid>1895&&mid<2190, industrial=mid>2270&&mid<2440&&node.d<0;
    const near=Math.abs(node.d)<90;
    for (const side of [-1,1]) {
      const zaxis=n.clone().multiplyScalar(side), yaw=Math.atan2(zaxis.x,zaxis.y);
      const pad=(m:typeof arm)=>m.node.mouths.length>2?m.cut+.7:.65;
      const left=pad(arm),right=length-pad(back);
      const pitch=Math.abs(node.d)>130?20:industrial?17:14;
      const sizes = Array.from({length:Math.max(1,Math.round((right-left)/pitch))},()=>.8+rnd()*.4);
      const ratio=(right-left)/sizes.reduce((a,b)=>a+b);
      let x=left;
      for(const scale of sizes) {
        const step=scale*ratio, center=x+step/2, s=node.s+(to.s-node.s)*center/length;
        x+=step;
        const frontageCenter=p.clone().addScaledVector(v,center).addScaledVector(zaxis,r+.13);
        // 詰まった角地は小さな敷地を試し、無理な場所では家を描かない。
        let lot: { w:number; d:number; origin:THREE.Vector2 }|undefined;
        for (const [shrink,depth] of [[0,near?15.3:19],[0,13.8],[1.8,12.3],[3.2,11.2]]) {
          const w=step-.12-shrink;
          if (w<8.4) continue;
          const c=frontageCenter.clone().addScaledVector(zaxis,depth/2);
          const rect={x:c.x,z:c.y,nx:zaxis.x,nz:zaxis.y,rw:depth/2,rl:w/2,bottom:-.1,top:40};
          if (taken.hits(rect) || streets.envelope.hits(rect) || bridge.hits(rect)) continue;
          taken.add(rect);
          lot={w,d:depth,origin:c}; break;
        }
        if (!lot) continue;
        const {w,d,origin}=lot;
        const dist=Math.abs(node.d), close=dist<70;
        // Keep the allocation and random stream of all other parcels unchanged.
        const covered=entrances?.hits({x:origin.x,z:origin.y,nx:zaxis.x,nz:zaxis.y,
          rw:d/2,rl:w/2,bottom:-.1,top:40});
        const b=covered ? discarded : (close?K.detail:K.chunks).at(s);
        const base=M(origin.x,0,origin.y,yaw).clone();
        b.parent=base;
        const front=-d/2, backZ=d/2;
        const service=station&&dist<74&&rnd()<.4, yard=rnd()<.10&&!service;
        const park=yard&&rnd()<.62;
        const tone = park?0x85916a:yard?0x797e7c:service?0xa09f97:0xa9a597;
        plane(b,0,0,.035,w,d,tone);
        const sapling=(u:number,t:number,h:number)=>{
          const q=new THREE.Vector3(u,0,t).applyMatrix4(base);
          if (!covered) tree(q.x,q.z,s,h);
        };
        // 小公園は樹冠をまとめて置き、月極駐車場は通路を必ず表の道路へ開ける。
        if (yard) {
          if (park) {
            for(let j=0;j<4;j++) sapling((j%2?1:-1)*(w/2-2.5-rnd()),(j<2?-1:1)*(d/2-2.5-rnd()),4.7+rnd()*3);
            plane(b,0,front*.5,.055,1.6,d*.5,0xc4baa0);
            box(b,0,.4,.06,3,.48,.45,0x8f7660);
          } else if (near) {
            const count=Math.floor((w-1)/2.65);
            for(let j=0;j<=count;j++) {
              const u=(j-count/2)*2.65;
              plane(b,u,backZ-3.3,.07,.1,5.3,0xe2ded0);
              if (j<count&&rnd()>.48) parked(b,u+1.33,backZ-3.35,pick(vehicles));
            }
          }
          continue;
        }
        if (!covered) homes++;
        const apartment=!service&&w>14.5&&rnd()<.22;
        const tall=apartment&&rnd()<(station?.55:.16);
        const width=Math.min(w-(apartment&&!tall?6:2.6),service?17:apartment?24:12);
        const drive=near&&w>11.2&&d>14&&rnd()<.31&&!service;
        const depth=Math.min(d-(drive?6.6:4.5),10.2);
        const z=backZ-depth/2-1.45;
        const entry=z-depth/2;
        // 庭先は宅地全体でなく、玄関の前だけをコンクリートに。建物の足元は一段暗く。
        plane(b,0,z,.046,width+1.45,depth+1.45,0x8f8b7f);
        if (near) {
          const gate=drive?3.3:2.1;
          const left=-w*.5+gate*.5+.4;
          plane(b,left,(front+entry)*.5,.064,gate,entry-front,0xc5c2b8);
          if (drive) parked(b,left,front+2.6,pick(vehicles));
          const green=rnd()>.35, extent=w-gate-1.3;
          if (!service) {
            const tint=green?pick(hedges):0xaca99e;
            box(b,gate/2+.18,front+.57,.04,extent,green?.68:.18,green?1.03:.85,tint);
            box(b,w*.5-.18,0,.04,.17,d-.7,.81,0x98978e);
            if (d>=13.8 && !drive && rnd()<.39) sapling(w*.5-2.4,front+2.3,3.8+rnd()*1.3);
          }
        }
        b.parent=base.clone().multiply(new THREE.Matrix4().makeTranslation(0,0,z));
        if (close) {
          // The curb and parcels here are local to this district, outside
          // the OSM house loop. Mark the two existing rear window bays.
          const skip=covered?'tadaoka':undefined;
          const kit=service||apartment
            ? K.kit(b,rnd,undefined,undefined,undefined,undefined,skip)
            : K.kit(b,rnd,s,'tadaoka-house',dist,undefined,skip);
          if (tall) K.mansion(kit,width,depth,4+Math.floor(rnd()*3));
          else if (service) K.shop(kit,width,depth);
          else if (apartment) K.apartment(kit,width,depth);
          else K.house(kit,width,depth);
          // 住宅の裏側も電車から見える。水回りの小窓と軒下の影を追加。
          if (!tall) {
            for (const dx of [-.27,.23]) b.add('body',P.plane,M(width*dx,1.7,depth/2+.04,0,1.45,.93,1),0x4c5b60);
            b.add('body',P.plane,M(0,2.86,depth/2+.045,0,width-.12,.1,1),0x827f77);
          }
        } else {
          const h=tall?15.6:apartment?9.4:5.8+rnd()*.45;
          b.add('body',P.boxB,M(0,0,0,0,width,h,depth),pick(walls));
          if (apartment) {
            box(b,0,0,h,width+.2,depth+.2,.55,0xb8b6ab);
            box(b,width*.24,0,h+.55,2.8,2.9,1.7,0xcfcec4);
          } else b.add('body',P.gable,M(0,h,0,Math.PI/2,depth+.85,2.2,width+.85),pick(roofs));
          if (dist<130) for(const sign of [-1,1]) for(let floor=1;floor<h-1;floor+=3)
            b.add('body',P.plane,M(0,floor+.52,sign*(depth/2+.015),sign<0?Math.PI:0,width*.7,1.05,1),0x465355);
        }
      }
    }
  }
  // まとまった樹冠を公園の余白に。車道・宅地・橋桁の空間には置かない。
  for(const [from,to,d] of [[2440,2470,78],[2570,2620,81],[2582,2640,116],
                            [2710,2760,102],[2750,2775,45],[2767,2850,-98],[2767,2850,-120]]) {
    for(let i=from;i<to;i+=5.3+rnd()*2.7) {
      const s=mapS(i), p=track.at(s,mapL(2+d+rnd()*6),0);
      const rect={x:p.x,z:p.z,nx:1,nz:0,rw:3.3,rl:3.3,bottom:0,top:9};
      if (taken.hits(rect) || streets.envelope.hits(rect) || bridge.hits(rect)) continue;
      tree(p.x,p.z,s,5+rnd()*2.1);
    }
  }
  return homes;
}
