// Original front-display artwork, projected only onto each car's existing cab face.
// The car body, time table and actual train service are not changed here.
import * as T from 'three';
import { FONT } from '../../core/config';
import type { TrainKind } from '../../route/types';
import { cv, type CarParts } from './common';
import { putHeadSignArt } from './headsign-art';

export type HeadSignMode = 'type' | 'dest' | 'combined';
export type HeadSignTechnology = 'led' | 'roll';
type P2 = readonly [number, number];
type P3 = [number, number, number];
type Bounds = readonly [number, number, number, number]; // minX, maxX, minY, maxY in metres
export interface HeadSignMount {
  mode: HeadSignMode;
  bounds: Bounds;
  tech: HeadSignTechnology;
  bilingual?: boolean;
  airportUnderline?: boolean;
  family?: '1000-front' | '1000-side' | '9000-led' | '8000-front' | '8000-side' | 'sazan-stack' | 'classic-roll';
}

// The first pair are inside the recessed windscreen pockets, not the nominal
// width of the plate. The old nominal +X edges (1.23/1.20m) were wider both
// than the glass and than the cab fascia at roof-shoulder height.
const paired = (x1:number,x2:number,y1:number,y2:number,tech:HeadSignTechnology,bilingual=false,airportUnderline=false): readonly HeadSignMount[] => [
  {mode:'type',bounds:[x1,x2,y1,y2],tech,bilingual,airportUnderline},
  {mode:'dest',bounds:[-x2,-x1,y1,y2],tech,bilingual},
];
const FACE_MOUNTS: Partial<Record<TrainKind, readonly HeadSignMount[]>> = {
  // 1502: the two displays sit behind the dark upper glass. Measure the
  // insert only, without an external bezel. The artwork stays at 104 × 48.
  'commuter-1000': [
    {mode:'type',bounds:[.623,1.063,3.204,3.398],tech:'led',bilingual:true,airportUnderline:true,family:'1000-front'},
    {mode:'dest',bounds:[-1.068,-.618,3.204,3.401],tech:'led',bilingual:true,family:'1000-front'},
  ],
  'commuter-2000': [
    {mode:'type',bounds:[.600,1.035,3.251,3.477],tech:'roll',bilingual:true,airportUnderline:true},
    {mode:'dest',bounds:[-1.035,-.600,3.257,3.471],tech:'roll',bilingual:true},
  ],
  'commuter-8000': paired(.620,1.102,3.232,3.479,'led',true,true).map(x=>({...x,family:'8000-front'})),
  'commuter-9000': [{mode:'combined',bounds:[-.342,.342,3.351,3.571],tech:'led',bilingual:true,airportUnderline:true,family:'9000-led'}],
  'commuter-2300': paired(.649,1.063,3.230,3.348,'roll',true),
  'southern-10000': [{mode:'combined',bounds:[-.318,.318,3.352,3.545],tech:'roll',bilingual:true,family:'classic-roll'}],
  'southern-12000': [{mode:'combined',bounds:[.649,1.093,3.312,3.471],tech:'led',family:'sazan-stack'}],
};
const CLASSIC_ROLL: ReadonlySet<TrainKind> = new Set(['commuter-old','commuter-7100-restored','commuter-6300']);
export const headSignMounts = (kind:TrainKind): readonly HeadSignMount[] => FACE_MOUNTS[kind] ?? [];
export const hasHeadSignProfile = (kind:TrainKind) => !!FACE_MOUNTS[kind] || CLASSIC_ROLL.has(kind);

function rounded(bounds:Bounds):P2[] {
  const [l,r,b,t]=bounds,z=Math.min(.014,(t-b)*.12), out:P2[]=[];
  for(const [x,y,first] of [[r-z,b+z,-90],[r-z,t-z,0],[l+z,t-z,90],[l+z,b+z,180]]) {
    for(let i=0;i<=3;i++) {
      const q=(first+i*30)*Math.PI/180;
      out.push([x+z*Math.cos(q),y+z*Math.sin(q)]);
    }
  }
  return out;
}
const signGeometries = new WeakMap<T.BufferGeometry,Map<HeadSignMount,T.BufferGeometry>>();
const signed = (p:P3,a:P2,b:P2)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
const mix = (a:P3,b:P3,s:number):P3 => [a[0]+s*(b[0]-a[0]),a[1]+s*(b[1]-a[1]),a[2]+s*(b[2]-a[2])];

/** Put the sign exactly on the existing cab triangles, then clip to its
 * physical opening. No forward translation, stencil pass or full-face texture.
 * We retain the sampled Z for every intersection so an oblique camera cannot
 * see a rectangular corner suspended off the painted fascia. */
export function projectHeadSign(face:T.BufferGeometry,mount:HeadSignMount):T.BufferGeometry {
  let byMount=signGeometries.get(face);
  if(!byMount){byMount=new Map();signGeometries.set(face,byMount);}
  const hit=byMount.get(mount); if(hit)return hit;
  const outline=rounded(mount.bounds), [l,r,b,t]=mount.bounds, p=face.getAttribute('position'), idx=face.getIndex();
  const at=(i:number)=>{const j=idx?idx.getX(i):i;return [p.getX(j),p.getY(j),p.getZ(j)] as P3;};
  const pos:number[]=[],uv:number[]=[];
  let coverage=0;
  for(let i=0;i<(idx?.count??p.count);i+=3) {
    let poly=[at(i),at(i+1),at(i+2)];
    if(poly.every(v=>v[0]<l)||poly.every(v=>v[0]>r)||poly.every(v=>v[1]<b)||poly.every(v=>v[1]>t))continue;
    for(let e=0;e<outline.length&&poly.length;e++){
      const a=outline[e],bb=outline[(e+1)%outline.length], out:P3[]=[];
      let before=poly[poly.length-1], k=signed(before,a,bb);
      for(const current of poly){
        const q=signed(current,a,bb);
        if((k<0)!==(q<0))out.push(mix(before,current,k/(k-q)));
        if(q>=0)out.push(current);
        before=current;k=q;
      }
      poly=out;
    }
    for(let j=1;j+1<poly.length;j++){
      const a=poly[0],bb=poly[j],c=poly[j+1], area=Math.abs((bb[0]-a[0])*(c[1]-a[1])-(bb[1]-a[1])*(c[0]-a[0]))*.5;
      if(area<1e-9)continue;
      coverage+=area;
      for(const v of [a,bb,c]){pos.push(...v);uv.push((r-v[0])/(r-l),(v[1]-b)/(t-b));}
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  g.userData.headSignCoverage=coverage/((r-l)*(t-b));
  byMount.set(mount,g);
  return g;
}

// User-supplied sRGB references for backgrounds that are filled on the actual sign.
export const HEAD_SIGN_SERVICE_PIGMENTS = { express:'#e8350f', limitedExpress:'#e0121d', semiExpress:'#0069ea' } as const;
const catalog:Record<string,[string,string,string]> = {
  普通:['普通','Local','#131a1d'], 各停:['各停','Local','#131a1d'], 準急:['準急','Semi Express',HEAD_SIGN_SERVICE_PIGMENTS.semiExpress],
  区急:['区急','Sub Express','#167053'], 急行:['急行','Express',HEAD_SIGN_SERVICE_PIGMENTS.express], 快急:['快急','Rapid Express','#a52d3a'],
  空港急行:['空港急行','Airport Express','#191e1e'], 特急:['特急','Limited Express',HEAD_SIGN_SERVICE_PIGMENTS.limitedExpress],
  特急サザン:['サザン','SOUTHERN',HEAD_SIGN_SERVICE_PIGMENTS.limitedExpress], サザン:['サザン','SOUTHERN',HEAD_SIGN_SERVICE_PIGMENTS.limitedExpress],
  回送:['回送','Not in Service','#121b20'],
};
export function headSignLabel(label:string) {
  const key=({区間急行:'区急',快速急行:'快急',準急行:'準急'} as Record<string,string>)[label]??label;
  const [jp,en,color]=catalog[key]??[key,'','#141b1d'];
  return {key,jp,en,color};
}
const destEnglish:Record<string,string> = {
  なんば:'NAMBA',難波:'NAMBA',関西空港:'KANSAI-AIRPORT',和歌山市:'WAKAYAMASHI',和歌山港:'WAKAYAMAKO',
  羽倉崎:'HAGURAZAKI',泉佐野:'IZUMISANO',岸和田:'KISHIWADA',貝塚:'KAIZUKA',樽井:'TARUI',尾崎:'OZAKI',
  みさき公園:'MISAKIKŌEN',泉大津:'IZUMIŌTSU',堺:'SAKAI',春木:'HARUKI',天下茶屋:'TENGACHAYA',新今宮:'SHIN-IMAMIYA',
  新今宮方面:'SHIN-IMAMIYA',高師浜:'TAKASHINOHAMA',汐見橋:'SHIOMIBASHI',橋本:'HASHIMOTO',極楽橋:'GOKURAKUBASHI',
  三日市町:'MIKKAICHICHŌ',千代田:'CHIYODA',林間田園都市:'RINKAN-DENENTOSHI',金剛:'KONGŌ',
  和泉中央:'IZUMI-CHŪŌ',白鷺:'SHIRASAGI',北野田:'KITANODA',河内長野:'KAWACHINAGANO',
  紀伊清水:'KII-SHIMIZU',高野下:'KŌYASHITA',住ノ江:'SUMINOE',高石:'TAKAISHI',浜寺公園:'HAMADERAKŌEN',
};

type InkSpec=Pick<HeadSignMount,'mode'|'tech'|'bilingual'|'airportUnderline'|'family'>;
const inks=new Map<string,T.MeshBasicMaterial>();
const alternate=new Map<T.MeshBasicMaterial,readonly [T.CanvasTexture,T.CanvasTexture]>();
let englishPhase=false;
/** Only configured displays switch languages, in the existing paused view clock.
 * Select an already-created texture, not per-vehicle work or texture upload. */
export function setHeadSignViewTime(sec:number) {
  const next=Math.floor(sec/3.5)%2===1;
  if(next===englishPhase)return;
  englishPhase=next;
  for(const [mat,maps] of alternate)mat.map=maps[next?1:0];
}
function plane(g:CanvasRenderingContext2D,x:number,y:number,scale:number,color:string){
  const points=[[-5,-.8],[-1,-.8],[-2,-4],[-.3,-4],[1.5,-.9],[4.5,-.9],[5.5,0],[4.5,.9],[1.5,.9],[-.3,4],[-2,4],[-1,.8],[-5,.8],[-5.8,2],[-6,2],[-5.7,0],[-6,-2],[-5.8,-2]];
  g.fillStyle=color;g.beginPath();
  points.forEach(([a,b],i)=>i?g.lineTo(x+b*scale,y-a*scale):g.moveTo(x+b*scale,y-a*scale));
  g.closePath();g.fill();
}
function familyArt(family:InkSpec['family'],mode:'type'|'dest',key:string,english:boolean){
  if(family==='1000-front'||family==='1000-side')return mode==='type'
    ? ({急行:'1000-express',準急:'1000-semi',空港急行:'1000-airport'} as Record<string,string>)[key]
    : ({関西空港:'1000-kix',なんば:'1000-namba',難波:'1000-namba'} as Record<string,string>)[key];
  if(family==='8000-front')return mode==='type'&&(key==='サザン'||key==='特急サザン')
    ? '8000-southern-'+(english?'en':'ja'):undefined;
  if(family==='8000-side'||family==='sazan-stack'){
    if(mode==='dest')return key==='関西空港' ? '8000-kix-'+(english?'en':'ja') : undefined;
    if(key==='空港急行')return '8000-airport-'+(english?'en':'ja');
    if(key==='サザン'||key==='特急サザン')return '8000-southern-'+(english?'en':'ja');
    if(!english)return ({急行:'8000-express',準急:'8000-semi'} as Record<string,string>)[key];
  }
}

function centered(g:CanvasRenderingContext2D,text:string,x:number,y:number,h:number,w:number,color:string,english=false){
  if(!text||w<=0)return;
  g.fillStyle=color;g.textAlign='center';g.textBaseline='middle';
  g.font=(english?'600 ':'700 ')+Math.floor(h)+'px '+(english?'Arial, sans-serif':FONT);
  g.fillText(text,x,y,w);
}
/** Draw the Japanese presentation captured in service. Where the roller sign
 * carries both languages, fit the smaller English line in the same glass.
 * Alternating LED languages are not squeezed into a single invented frame. */
function signInk(spec:InkSpec,aspect:number,label:string,dest:string,lit:boolean) {
  const inset=spec.family==='1000-front';
  const x=inset?2:10,y=inset?3:8,vh=48;
  const h=vh+2*y,w=Math.ceil(Math.max(1.8,Math.min(6.7,aspect))*h),vw=w-2*x;
  const key=[spec.mode,spec.tech,spec.bilingual,spec.airportUnderline,spec.family,w,lit?label:'',lit?dest:'',lit].join('|');
  const existing=inks.get(key);if(existing)return existing;
  const changeLanguage=lit&&(spec.family==='8000-side'||spec.family==='sazan-stack'
    ||spec.family==='8000-front'&&spec.mode==='type'&&label.includes('サザン'));
  const makeMap=(english:boolean)=>{
    const [canvas,g]=cv(w,h), finish=spec.tech;
    if(!inset){
      g.fillStyle=finish==='roll'?'#161d21':'#141c22';g.fillRect(0,0,w,h);
      g.strokeStyle='#29343a';g.lineWidth=2;g.beginPath();g.roundRect(2,2,w-4,h-4,4);g.stroke();
    }
    const rim=inset?0:6;
    g.fillStyle=finish==='roll'?'#101416':'#0c1215';g.fillRect(rim,rim,w-2*rim,h-2*rim);
    const pale='#edf0e7';
    if(lit){
      const sign=headSignLabel(label), dual=spec.mode==='combined', stacked=spec.family==='sazan-stack';
      const typeW=stacked||spec.mode==='type'?vw:Math.round(vw*(spec.family==='8000-side'?1/3:.39));
      const setW=dual&&!stacked?vw-typeW-4:vw,destX=dual&&!stacked?x+typeW+4:x;
      const topH=stacked?Math.round(vh*.58):vh, narrow=spec.family==='9000-led';
      const name=destEnglish[dest]??dest;
      if(spec.mode!=='dest'){
        const art=familyArt(spec.family,'type',sign.key,english);
        // 1000-series photograph shows a small, nearly 2:1 indicator inside
        // the broad windscreen black; don't stretch ink edge-to-edge.
        const artW=spec.family==='1000-front'?Math.min(typeW,Math.round(topH*2.17)):typeW;
        const artX=x+(typeW-artW)*.5;
        if(!art||!putHeadSignArt(g,art,artX,y,artW,topH)){
          const tx=spec.family==='1000-front'?artX:x, tw=spec.family==='1000-front'?artW:typeW;
          g.fillStyle=sign.color;g.beginPath();g.roundRect(tx,y,tw,topH,2.5);g.fill();
          if(sign.key==='空港急行'){
            centered(g,'空港',tx+tw*.24,y+topH*(narrow?.267:.30),topH*(narrow?.38:.48),tw*.40,pale);
            centered(g,'急行',tx+tw*.69,y+topH*(narrow?.28:.36),topH*(narrow?.47:.65),tw*.56,pale);
            if(spec.airportUnderline){
              const bandY=y+Math.round(topH*(narrow?.54:.72));
              g.fillStyle='#f35b2c';g.fillRect(tx,bandY,tw,y+topH-bandY);
              const printedAirport=spec.family==='classic-roll'&&dest==='関西空港';
              if(printedAirport){
                g.fillStyle='#93999b';g.fillRect(tx,bandY,tw*.17,y+topH-bandY);
                plane(g,tx+tw*.084,bandY+4.5,.65,pale);
              }
              if(narrow) {
                centered(g,'Airport',tx+tw*.50,bandY+5.4,topH*.23,tw-3,pale,true);
                centered(g,'Exp.',tx+tw*.50,bandY+15.4,topH*.22,tw-3,pale,true);
              } else centered(g,'Airport Exp.',tx+tw*(printedAirport?.57:.5),bandY+(y+topH-bandY)*.47,topH*.22,tw*(printedAirport?.76:.91),pale,true);
            }
          }else if(english && changeLanguage){
            centered(g,sign.en||sign.jp,tx+tw*.5,y+topH*.50,topH*.62,tw-6,pale,true);
          }else{
            const shown=sign.jp.length===2 ? sign.jp[0]+' '+sign.jp[1]:sign.jp;
            centered(g,shown,tx+tw*.5,y+topH*(spec.bilingual?.38:.50),topH*(spec.bilingual?.69:.73),tw-6,pale);
            if(spec.bilingual)centered(g,sign.key==='特急'?(spec.family==='1000-front'?'Ltd.Express':'Ltd. Exp.'):sign.en,tx+tw*.5,y+topH*.835,topH*.23,tw-5,pale,true);
          }
        }
      }
      if(spec.mode!=='type'){
        const destY=stacked?y+topH:y,destH=stacked?vh-topH:vh;
        const art=familyArt(spec.family,'dest',dest,english);
        const artW=spec.family==='1000-front'?Math.min(setW,Math.round(destH*2.17)):setW;
        if(!art||!putHeadSignArt(g,art,destX+(setW-artW)*.5,destY,artW,destH)){
          if(english&&changeLanguage){
            centered(g,name,destX+setW*.5,destY+destH*.50,destH*.74,setW-6,pale,true);
          }else{
            const bilingual=spec.bilingual&&name!==dest;
            if(narrow&&dest==='関西空港'){
              centered(g,'関西',destX+setW*.23,destY+destH*.29,destH*.51,setW*.40,pale);
              centered(g,'空港',destX+setW*.67,destY+destH*.29,destH*.58,setW*.55,pale);
            } else centered(g,dest,destX+setW*.5,destY+destH*(bilingual?.37:.50),destH*(bilingual?.65:.76),setW-6,pale);
            if(bilingual){
              const airport=dest==='関西空港'&&finish==='led'&&setW>=63;
              if(airport)plane(g,destX+setW*.12,destY+destH*.82,.8,pale);
              if(narrow&&airport){
                centered(g,'KANSAI-',destX+setW*.59,destY+destH*.67,destH*.23,setW*.69,pale,true);
                centered(g,'AIRPORT',destX+setW*.59,destY+destH*.89,destH*.24,setW*.69,pale,true);
              } else centered(g,name,destX+setW*(airport?.57:.5),destY+destH*.82,destH*.23,setW-(airport?setW*.24:7),pale,true);
            }
          }
        }
      }
      if(finish!=='roll'){
        g.fillStyle='rgba(4,7,9,.23)';
        for(let i=x+2;i<x+vw;i+=4)g.fillRect(i,y,1,vh);
        for(let i=y+2;i<y+vh;i+=4)g.fillRect(x,i,vw,1);
      }
    }
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    return map;
  };
  const first=makeMap(false),second=changeLanguage?makeMap(true):undefined;
  const mat=new T.MeshBasicMaterial({map:englishPhase&&second?second:first,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4});
  if(second)alternate.set(mat,[first,second]);
  inks.set(key,mat);
  return mat;
}

// The 7100 has a single printed roller behind a common rubber surround.
// Keep the airport pictogram and underline from the existing special artwork.
function roll7100(label: string, dest: string, lit: boolean) {
  const sign = headSignLabel(label);
  if (sign.key === '空港急行') {
    return signInk({mode:'combined',tech:'roll',bilingual:true,airportUnderline:true,family:'classic-roll'},3.5,label,dest,lit);
  }
  const key = JSON.stringify(['7100-front', lit, lit && label, lit && dest]);
  const cached = inks.get(key);
  if (cached) return cached;
  const [canvas, g] = cv(252, 72);
  g.fillStyle = '#12141a';
  g.fillRect(0, 0, 252, 72);
  if (lit) {
    const southern = sign.jp === 'サザン';
    const local = sign.jp === '普通' || sign.jp === '各停';
    const split = southern ? 116 : 108;
    const english = destEnglish[dest];
    const pale = '#fff6de';
    g.fillStyle = local ? '#1b1c24' : sign.color;
    g.fillRect(0, 0, split, 72);
    const jp = sign.jp.length === 2 ? sign.jp.split('').join(' ') : sign.jp;
    centered(g, jp, split / 2, 25, 38, split - 11, pale);
    centered(g, southern ? 'Ltd. Exp. ' + sign.en : sign.en, split / 2, 57, 16, split - 10, pale, true);
    const center = (split + 252) / 2;
    centered(g, dest, center, english ? 25 : 35, 38, 240 - split, pale);
    if (english) centered(g, english, center, 57, 16, 240 - split, pale, true);
  }
  const glass = g.createLinearGradient(0, 0, 6, 72);
  glass.addColorStop(0, 'rgba(0,0,0,.48)');
  glass.addColorStop(.25, 'rgba(184,204,232,.04)');
  glass.addColorStop(.53, 'rgba(184,204,232,.13)');
  glass.addColorStop(.57, 'rgba(184,204,232,.04)');
  glass.addColorStop(1, 'rgba(0,0,0,.16)');
  g.fillStyle = glass;
  g.fillRect(0, 0, 252, 72);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const mat = new T.MeshBasicMaterial({map, toneMapped:false});
  inks.set(key, mat);
  return mat;
}

/** On the classic cars keep the existing recessed roller box. No LEDs on
 * the 2000/2300 or historic commuter roller displays. */
export function buildHeadSigns(kind:TrainKind,parts:CarParts,label:string,dest:string,lit:boolean):T.Mesh[] {
  const mounts=FACE_MOUNTS[kind];
  if(mounts&&parts.face)return mounts.map((m,i)=>{
    const [x1,x2,y1,y2]=m.bounds;
    const mesh=new T.Mesh(projectHeadSign(parts.face!,m),signInk(m,(x2-x1)/(y2-y1),label,dest,lit));
    mesh.name='cab-headsign-'+(i+1);
    mesh.userData.headSign={mode:m.mode,tech:m.tech,lit};
    return mesh;
  });
  if(CLASSIC_ROLL.has(kind)&&parts.led){
    const mesh=new T.Mesh(parts.led,kind !== 'commuter-6300' ? roll7100(label, dest, lit) : signInk({mode:'combined',tech:'roll',bilingual:true,airportUnderline:true,family:'classic-roll'},3.8,label,dest,lit));
    mesh.name='cab-headsign-1';
    mesh.userData.headSign={mode:'combined',tech:'roll',lit};
    return [mesh];
  }
  return [];
}

// Keep each existing side housing and its measured position. Only the insert
// switches from parallel generic pigments to the verified technology. The
// 8000's Japanese LED frame and the 2000's bilingual curtain are not the same.
export function sideHeadSignInk(kind:TrainKind, mode:HeadSignMode, aspect:number, label:string, dest:string):T.MeshBasicMaterial|undefined {
  switch(kind){
    case 'commuter-1000': return signInk({mode,tech:'led',bilingual:true,airportUnderline:true,family:'1000-side'},aspect,label,dest,true);
    case 'commuter-2000': return signInk({mode,tech:'roll',bilingual:true,airportUnderline:true},aspect,label,dest,true);
    case 'commuter-6300':
    case 'commuter-old':
    case 'commuter-7100-restored': return signInk({mode,tech:'roll',bilingual:true,airportUnderline:true},aspect,label,dest,true);
    case 'commuter-2300': return signInk({mode,tech:'roll',bilingual:true},aspect,label,dest,true);
    case 'southern-10000': return signInk({mode,tech:'roll',bilingual:true,family:'classic-roll'},aspect,label,dest,true);
    case 'southern-12000': return signInk({mode,tech:'led',family:'8000-side'},aspect,label,dest,true);
    case 'commuter-new':
      if (label !== '空港急行') return undefined;
      return signInk({mode,tech:'led',family:'8000-side'},aspect,label,dest,true);
    case 'commuter-8000': return signInk({mode,tech:'led',family:'8000-side'},aspect,label,dest,true);
    case 'commuter-9000': return signInk({mode,tech:'led',bilingual:true,airportUnderline:true,family:'9000-led'},aspect,label,dest,true);
    default:return undefined;
  }
}
