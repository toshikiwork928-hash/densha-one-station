import { Color } from 'three';
import { M, P, type GeoBatch } from './batch';
import { massTile } from '../render/suwa-materials';

export type MidriseKind='neutral'|'residential'|'commercial';
export type MidriseOrigin=readonly [section:string,s:number,lat:number];
export interface MidriseStyle {kind:MidriseKind;variant:number}
const byRow=new WeakMap<number[],MidriseOrigin>();
export function markMidriseOrigin(row:number[],origin:MidriseOrigin){byRow.set(row,origin);}
export function midriseOrigin(row:number[]){return byRow.get(row);}

export function priorBuildingModel(near:boolean,type:string,w:number,d:number,floors:number) {
  if(near&&type==='h'&&w<16&&d<16)return 'house';
  if(near&&(type==='a'||type==='h')&&floors<=3&&w<40)return 'apartment';
  if(near&&type==='c'&&floors<=3&&w<24)return 'shop';
  if(near&&(type==='a'||type==='c')&&floors>=4&&w<60&&d<30)return 'mansion';
  return null;
}

/** データの分類から外観候補を選ぶ。用途不明・要件外なら元の部品を残す。 */
export function midriseKind(type:string,w:number,d:number,floors:number,g:number,protectedLot:boolean):MidriseKind|null{
  if(protectedLot||g<12||g>105||priorBuildingModel(g<45,type,w,d,floors))return null;
  const wide=Math.max(w,d), narrow=Math.min(w,d);
  if(type==='h'){
    // h の既定値は2階なので、高いものだけが明示的な階数/高さを持つ。実際の用途は断定しない。
    return floors>=6&&floors<=14&&narrow>=5.8&&wide<=31&&wide/narrow<=4.1?'neutral':null;
  }
  // 既存のガラス付き外観 (g < 82) は保護し、窓がない面をもつ元の簡易箱だけ。
  if(g<82||floors<4||floors>10||narrow<8.5||wide>45||wide/narrow>3.1||w*d>1150)return null;
  if(type==='a')return floors>=5?'residential':null;
  if(type==='c')return 'commercial';
  return null;
}

export interface MidriseEntry {row:number[];origin:MidriseOrigin;kind:MidriseKind;gap:number}
const LIMIT_PER_300=7;
export function chooseMidrises(rows:readonly MidriseEntry[]):Map<number[],MidriseStyle>{
  const groups=new Map<string,MidriseEntry[]>(),result=new Map<number[],MidriseStyle>();
  for(const e of rows){
    const key=e.origin[0]+':'+Math.floor(e.origin[1]/300);
    const set=groups.get(key);if(set)set.push(e);else groups.set(key,[e]);
  }
  for(const set of groups.values()){
    // 元区間の座標で、上下線・通しでも同じ種と色を選べる。線路に近い建物を優先する。
    set.sort((a,b)=>a.gap-b.gap||a.origin[1]-b.origin[1]||a.origin[2]-b.origin[2]);
    for(const e of set.slice(0,LIMIT_PER_300)){
      const salt=Math.abs(Math.round(e.origin[1]*19.1+e.origin[2]*53.9));
      result.set(e.row,{kind:e.kind,variant:salt%193});
    }
  }
  return result;
}

/** 無地の既存外殻を同じ矩形内の沿線建物へ。開口のガラスは不透明、周囲の見込みは立体。 */
export function buildTracksideMidrise(
  b: GeoBatch, w: number, d: number, H: number, floors: number,
  railFace: number, wall: number, style:MidriseStyle,
): void {
  const {kind,variant}=style;
  const neutral=kind==='neutral', commercial=kind==='commercial';
  const pitch = H/floors;
  const facing = neutral ? railFace : railFace || (variant%2===0?1:3);
  const shade = new Color(wall);
  const facade = shade.clone().multiplyScalar(1.48).getHex();
  const pale = shade.clone().multiplyScalar(1.23).lerp(new Color(0xd6d4c7),.13).getHex();
  const faceTrim = shade.clone().lerp(new Color(0x8a8c84),.28).getHex();
  const edgeDark = 0x797e80, trim = 0xa8aaa3;
  const glass = [0x58646b,0x63747d,0x748484,0x818888,0x536473];
  for(let f=0;f<4;f++){
    const side=f%2===1, sign=f<2?-1:1, length=side?d:w, edge=side?w/2:d/2;
    const yaw=side?sign*Math.PI/2:sign<0?Math.PI:0;
    const tx=Math.cos(yaw),tz=-Math.sin(yaw),nx=Math.sin(yaw),nz=Math.cos(yaw);
    const plane=(u:number,y:number,into:number,ww:number,hh:number,color:number,tile?:number,turn=0,tilt=0) => {
      if(ww<=1e-5||hh<=1e-5)return;
      b.add(tile===undefined?'body':'buildingMass',P.plane,M(tx*u+nx*(edge-into),y,tz*u+nz*(edge-into),
        yaw+turn,ww,hh,1,tilt),color,tile===undefined?undefined:massTile(tile));
    };
    const box=(u:number,y:number,into:number,ww:number,hh:number,depth:number,color:number) =>
      b.add('body',P.box,M(tx*u+nx*(edge-into),y,tz*u+nz*(edge-into),yaw,ww,hh,depth),color);
    // 運転席から見える二面のほか、反対面は既存の無地の袖壁を維持する。
    if((!neutral&&f===0)||(f!==facing&&f!==(facing+1)%4&&f!==(facing+3)%4)){
      plane(0,H/2,0,length,H,facade,2);
      continue;
    }
    const bays=Math.max(2,Math.min(neutral?4:5,Math.round(length/(commercial?5.6:neutral?(variant%3===1?3.25:3.85):4.4))));
    const margin=Math.min(.79,length*.13), bayW=(length-2*margin)/bays;
    const nominal=bayW*(commercial?.81:neutral?(f===facing?.68:.55):.66);
    const leftEdge=-length/2;
    const depth=f===facing?.31:.23;
    if(neutral&&f===facing) {
      // 入り口も開口にして奥へ。庇は元の外壁面を越えない浅さ。
      const wide = Math.min(2.65,length*.34), head=2.39, lip=.17;
      const wing=(length-wide)/2;
      plane(-length/2+wing/2,pitch/2,0,wing,pitch,facade,2);
      plane(length/2-wing/2,pitch/2,0,wing,pitch,facade,2);
      plane(0,(head+pitch)/2,0,wide,pitch-head,facade,2);
      plane(0,head/2,lip,wide,head,0x586772);
      plane(-wide/2,head/2,lip/2,lip,head,trim,undefined,Math.PI/2);
      plane(wide/2,head/2,lip/2,lip,head,edgeDark,undefined,-Math.PI/2);
      plane(0,head,lip/2,wide,lip,edgeDark,undefined,0,Math.PI/2);
      plane(0,0,lip/2,wide,lip,0x8b8e86,undefined,0,-Math.PI/2);
      plane(0,head/2,lip-.005,.072,head,trim);
      box(0,head-.062,.075,wide,.12,.15,faceTrim);
    } else plane(0,pitch/2,0,length,pitch,facade,2);
    for(let level=1;level<floors;level++){
      const y0=level*pitch, sill=y0+pitch*(commercial?.22:neutral?.28:.35), head=y0+pitch*(commercial?.78:neutral?.80:.76), wh=head-sill;
      plane(0,(y0+sill)/2,0,length,sill-y0,facade,2);
      plane(0,(head+y0+pitch)/2,0,length,y0+pitch-head,commercial?pale:facade,2);
      let prev=leftEdge;
      for(let j=0;j<bays;j++) {
        const u=leftEdge+margin+(j+.5)*bayW;
        const opening=nominal*(bays>2 && (j+variant)%4===0?.79:1);
        const x0=u-opening/2,x1=u+opening/2,y=(sill+head)/2;
        plane((prev+x0)/2,y,0,x0-prev,wh,pale,2);
        // ガラスは壁の奥。左右・上下を塞ぐため裏抜けや壁面とのZ-fightが発生しない。
        plane(u,y,depth,opening,wh,glass[(variant+3*level+2*j+f)%glass.length]);
        plane(x0,y,depth/2,depth,wh,trim,undefined,Math.PI/2);
        plane(x1,y,depth/2,depth,wh,edgeDark,undefined,-Math.PI/2);
        plane(u,sill,depth/2,opening,depth,faceTrim,undefined,0,-Math.PI/2);
        plane(u,head,depth/2,opening,depth,edgeDark,undefined,0,Math.PI/2);
        plane(u+(variant%2?.035:-.048),y,depth-.004,.065,wh,trim);
        if ((j+level+variant)%4===0)
          plane(u-opening*.26,y,depth-.003,opening*.45,wh,0xa7a6a0);
        // 庇は壁の外に張り出させず、外端から見込みの内へ納める。
        if (f===facing && (level+variant)%(commercial?5:3)!==0)
          box(u,head-.045,.078,opening,.079,.156,faceTrim);
        prev=x1;
      }
      plane((prev+length/2)/2,(sill+head)/2,0,length/2-prev,wh,pale,2);
    }
  }
}

/** 遠方の550mカリング後も、以前の色と輪郭をそのまま縮尺に合わせて残す。 */
export function buildMidriseBase(b:GeoBatch,w:number,d:number,H:number,wall:number,style:MidriseStyle):void {
  // 詳細の窓奥 .31m より内側。近距離では外壁がすべて覆い、壁を貫通しない。
  b.add('buildingMass',P.boxB,M(0,0,0,0,w-.83,H,d-.83),new Color(wall).multiplyScalar(1.48).getHex(),massTile(2),'midrise-'+style.kind);
  if(style.kind!=='neutral')return;
  const variant=style.variant;
  // 元の屋根の敷地内。切妻の最高点より低く、パラペットに小さな設備だけ立てる。
  const roof=0x777a75, coping=0xb9b8af;
  b.add('body',P.boxB,M(0,H,0,0,w,.16,d),roof);
  for(const z of [-d/2+.075,d/2-.075]) b.add('body',P.boxB,M(0,H+.16,z,0,w,.46,.15),coping);
  for(const x of [-w/2+.075,w/2-.075]) b.add('body',P.boxB,M(x,H+.16,0,0,.15,.46,d-.3),coping);
  const cw=Math.min(w*.33,3.4),cd=Math.min(d*.31,3.6);
  b.add('body',P.boxB,M(w*.08,H+.16,-d*.10,0,cw,.89,cd),variant%2?0xa09e94:0x8e9494);
  b.add('body',P.boxB,M(w*.08,H+1.05,-d*.10,0,cw+.08,.09,cd+.08),0xa8a7a0);
}
