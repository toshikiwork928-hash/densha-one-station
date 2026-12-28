// Offline. Derive building lots from surveyed properties and validate the
// same rigid footprint in each of the eight through-service route frames.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { strict as assert } from 'node:assert';
const rad=Math.PI/180;
const key=(s,l)=>s.toFixed(1)+'/'+l.toFixed(1);
const sat=(a,b)=>{
  const x=b.x-a.x,z=b.z-a.z;
  const c=Math.abs(a.c*b.c+a.s*b.s),s=Math.abs(a.c*b.s-a.s*b.c);
  return Math.abs(x*a.c+z*a.s)<a.a+c*b.a+s*b.b &&
         Math.abs(z*a.c-x*a.s)<a.b+s*b.a+c*b.b &&
         Math.abs(x*b.c+z*b.s)<b.a+c*a.a+s*a.b &&
         Math.abs(z*b.c-x*b.s)<b.b+s*a.a+c*a.b;
};
const rect=(x,z,angle,w,d)=>({x,z,c:Math.cos(angle),s:Math.sin(angle),a:w/2,b:d/2});
function spread(row){
  const [s,l,w,d,a]=row,c=Math.abs(Math.cos(a*rad)),v=Math.abs(Math.sin(a*rad));
  return [s,l,(w*c+d*v)*.5,(w*v+d*c)*.5];
}
function scan(entry,lamps,trees){
  const {ctx,shichido:f,buildings,rangeForAudit,physicalStreetIndex,parcelLanes,NOFILL,inArea,polys,
    viaducts,nearLine,blocked,forecourt,gap,waterFootprint,ground,T,inReserved,northNeighbours,
    nearRiver,underNear,inSea,roadBlocksFootprint}=entry;
  const {track}=ctx;
  const replace=rangeForAudit(f,(s,l)=>inArea(s,l,NOFILL));
  const inRange=s=>(s-f.mapS(2950))*(s-f.mapS(8570))<=0;
  const other=buildings.filter(r=>inRange(r[0])&&!replace(r)&&Math.abs(r[1])<185).map(([s,l,w,d,a,lv,t])=>{
    const e=t===104?1.64:1.17;
    return [s,l,w+e,d+e,a,lv,t];
  });
  const neighbours=northNeighbours(ctx,other,true),changed=buildings.filter(replace);
  const lands=polys.filter(p=>NOFILL.has(p.type));
  const projected=physicalStreetIndex(parcelLanes.filter(({pc})=>pc.some((s,i)=>!(i%2)&&inRange(s)&&Math.abs(pc[i+1])<212))
    .map(lane=>{
      // The renderer mitres bends with a maximum factor of 1.25.
      const {pc,w,first,last}=lane;
      let factor=1;
      for(let i=2;i+3<pc.length;i+=2){
        const p=track.at(pc[i-2],pc[i-1],0),q=track.at(pc[i],pc[i+1],0),r=track.at(pc[i+2],pc[i+3],0);
        const a=q.clone().sub(p).normalize(),b=r.clone().sub(q).normalize();
        factor=Math.max(factor,Math.min(1.25,Math.sqrt(2/Math.max(.01,1+a.dot(b)))));
      }
      const width=Math.max(w,first,last)*factor+.135;
      return {...lane,w:width,first:width,last:width};
    }),(s,l)=>track.at(s,l,0));
  const obstructions=new Map();
  const insert=(s,b,kind)=>{
    for(let i=Math.floor((s-b.a-b.b)/40);i<=Math.floor((s+b.a+b.b)/40);i++){
      if(!obstructions.has(i))obstructions.set(i,[]);
      obstructions.get(i).push({...b,kind});
    }
  };
  for(const [s,l,,u,v] of lamps){
    if(!inRange(s))continue;
    const p=track.at(s,l,0);
    insert(s,rect(p.x,p.z,0,1.81,1.81),'pole');
    if(u!==undefined){
      const q=track.at(u,v,0),angle=Math.atan2(p.z-q.z,p.x-q.x);
      insert((s+u)/2,rect((p.x+q.x)/2,(p.z+q.z)/2,angle,Math.hypot(q.x-p.x,q.z-p.z),1.69),'wire');
    }
  }
  for(const {s,lat,small} of trees)if(inRange(s)&&Math.abs(lat)<150){
    const p=track.at(s,lat,0),d=small?1.26:2.06;
    insert(s,rect(p.x,p.z,0,d,d),'tree');
  }
  function test(site,register=true){
    const [u,v,w,d,angle,,height]=site;
    const s=f.mapS(u),l=f.mapL(v),a=angle*rad;
    const row=[s,l,w,d,angle];
    const [, ,hs,hl]=spread(row);
    const p=track.at(s,l,0),g=gap(s,l)-hl,phi=track.trackAt(s).phi+a-Math.PI*.5;
    if(u-hs<3210||u+hs>8350)return 'boundary';
    if(g<4.75||nearLine(s-hs,s+hs,l-hl,l+hl))return 'rail';
    if(inReserved(s-hs,s+hs,l-hl,l+hl)||blocked(s-hs,s+hs,l-hl,l+hl,g))return 'protected';
    if(waterFootprint(s,l,hs,hl,lands))return 'land';
    if(nearRiver(s,l,hs,hl)||underNear(s,l,Math.max(hs,hl)+2)||inSea(s,l,Math.max(hs,hl)))return 'water';
    if(forecourt(s,l,w+.25,d+.25,a))return 'station';
    if(roadBlocksFootprint(s,l,w+.19,d+.19,a)||projected.intersectsBuilding(p.x,p.z,w+.19,d+.19,phi))return 'road';
    if(viaducts.obstructs(s,l,w+.24,d+.24,a,height+.43))return 'viaduct';
    const candidate=rect(p.x,p.z,phi,w+.16,d+.16);
    for(let i=Math.floor((s-hs-5)/40);i<=Math.floor((s+hs+5)/40);i++){
      const block=obstructions.get(i)?.find(b=>sat(candidate,b));
      if(block)return block.kind;
    }
    const y=ground(s)+T.reliefY(s,l),c=Math.cos(a),b=Math.sin(a);
    for(const i of [-.5,0,.5])for(const j of [-.5,0,.5]){
      const x=s+w*i*c-d*j*b,z=l+w*i*b+d*j*c;
      if(Math.abs(T.terrainY(x,z)-y)>.065)return 'slope';
    }
    if(neighbours(row,-.12,register))return 'neighbour';
    return '';
  }
  return {changed,replace,test};
}
function shape(s,l,w,d,level,k){
  const variant=Math.abs(Math.round(s*19.1+l*53.9)),shop=k==='s'||k==='m'||k==='c';
  let name;
  if(s===5600.3&&l===-36.7)name='Tamade';
  else if(s===6183.9&&l===38.1)name='Kishi';
  else if(s===7070.6&&l===-14.9)name='Hanazono';
  else if(s===6711.9&&l===-89.3)name='Market';
  else if(s===6813.8&&l===-75.1)name='Court';
  else if(level>=13)name='Slab';
  else if(level>=10)name='Ivory';
  else if(level>=7)name=Math.max(w,d)>24?'Pearl':level===7&&variant%3===0?'Silver':'Brick';
  else if(level>=4)name=k==='c'&&level<=6?'Office':level<=4?'Mint':'Gallery';
  else if(level<=1)name='Shed';
  else if(shop)name=level<3?(variant%3?'Shop':'Awning'):'Mart';
  else if(level===3){
    if(k==='a'||Math.min(w,d)>7.9)name='Walk';
    else if(Math.min(w,d)<3.3)name='Slope';
    else name=['Machi','Deck','Steps','Slope'][Math.abs(Math.round(s*2.1-l*5.4))%4];
  }else if(Math.min(w,d)>=6.72&&Math.max(w,d)>8.83)name='Pair';
  else name=['Tile','Hip','Blue','Hip','Tile','Blue','Tile'][variant%7];
  return name;
}
const limit=(x,a,b)=>Math.max(a,Math.min(b,x));
const reduce=[[1,1],[.96,.92],[.91,.98],[.98,.82],[.81,.98],[.84,.84],[.96,.68],[.68,.97],[.77,.71],[.67,.79],[.63,.64],[.52,.84],[.87,.52],[.54,.54]];
function make(entry,data,catalog,test){
  const {frontage}=entry;
  assert.equal(data.id,'namba','Generate in the original northbound frame');
  const paired=new Map(catalog.pairs.map(([s,l,...other])=>[key(s,l),other]));
  const measured=new Set(data.osm.map(([s,l])=>key(s,l)));
  const all=[];
  for(const [s,l,w,d,angle,level,code] of data.source){
    if(s<=3210||s>=8240||Math.abs(l-5)>103||![97,99,104].includes(code))continue;
    // The dedicated Kanat Mall has its own model in express-osaka.ts.
    if(Math.max(w,d)>65||s===6931.1&&l===-72)continue;
    const p=paired.get(key(s,l)),k=p&&p[2]!=='u'?p[2]:String.fromCharCode(code);
    const landmark=s===5600.3&&l===-36.7||s===6183.9&&l===38.1||s===6711.9&&l===-89.3||
      s===6813.8&&l===-75.1||s===7070.6&&l===-14.9;
    let floors=p?.[0]??level,h=p?.[1]??(floors*3.04+.94);
    if(s===5600.3&&l===-36.7){floors=20;h=63.1}
    if(s===6183.9&&l===38.1){floors=12;h=44.6}
    if(s===6711.9&&l===-89.3){floors=1;h=8.5}
    if(s===6813.8&&l===-75.1){floors=14;h=44.4}
    if(!landmark){
      floors=limit(floors,1,15);
      h=limit(h,floors*2.53+.42,floors*3.83+1.61);
    }
    all.push([s,l,w,d,angle,floors,+h.toFixed(1),k,p?'mapped':'osm',
      (landmark?200:0)+Math.min(floors,16)*4+(p?4:0)+(measured.has(key(s,l))?2:0)]);
  }
  for(const row of catalog.extra)if(Math.abs(row[1]-5)<103)all.push([...row,'survey',Math.min(row[5],12)*2]);
  for(const [s,l,w,d,a,floors,code] of data.filler){
    if(s<=3210||s>=8240||Math.abs(l-5)>103||![97,99,104].includes(code))continue;
    all.push([s,l,w,d,+a.toFixed(1),floors,+(floors*3.04+.84).toFixed(1),String.fromCharCode(code),'inferred',-2]);
  }
  all.sort((a,b)=>b[9]-a[9]||Math.abs(a[1]-5)-Math.abs(b[1]-5)||a[0]-b[0]);
  const sites=[],omitted=[],sources={};
  for(const [s,l,w,d,angle,floors,h,k,tag] of all){
    let reason='size';
    // Preserve the long frontage of the 20-storey landmark at the bend.
    const lengths=s===5600.3&&l===-36.7?[
      [1,.79],[.96,.73],[.93,.67],[.86,.69],[1,.59],[.9,.59],[.79,.66],
      [.85,.56],[.74,.62],[.69,.61],[.61,.6],[.64,.54],...reduce,
    ]:reduce;
    for(const [m,n] of lengths){
      const x=Math.floor(w*m*100)/100,y=Math.floor(d*n*100)/100;
      const min=Math.min(x,y),max=Math.max(x,y);
      if(min<(floors>6?6.1:floors>3?4.52:2.8)||max<(floors>=7?8.3:4.26)||max>min*3.47)continue;
      const name=shape(s,l,x,y,floors,k);
      const large=floors>=4||['Walk','Pair','Market'].includes(name);
      if(!large&&max>19.6)continue;
      const swap=large?x<y:x>y;
      const a=(angle+(swap?90:0))*rad;
      const street=frontage(s,l);
      const direction=street?-(street.s-s)*Math.sin(a)+(street.l-l)*Math.cos(a):0;
      const towardRail=(l>5?-1:1)*Math.cos(a);
      const face=Math.abs(direction)>1.1&&floors<7?direction:towardRail;
      const turn=(swap?1:0)+(face>0?2:0);
      const site=[s,l,x,y,angle,turn,h,name,tag];
      reason=test(site);
      if(!reason){
        sites.push(site);
        sources[tag]=(sources[tag]??0)+1;
        break;
      }
    }
    if(reason)omitted.push([s,l,w,d,k,tag,reason]);
  }
  sites.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  return {sites,omitted,sources};
}
const counts=rows=>rows.reduce((o,p)=>{o[p.at(-1)]=(o[p.at(-1)]??0)+1;return o},{});
export function lots(entry,data,dir,lamps,trees){
  const {changed,test,replace}=scan(entry,lamps,trees);
  if(process.env.OSAKA_CATALOG){
    const catalog=JSON.parse(readFileSync(process.env.OSAKA_CATALOG,'utf8'));
    const report=make(entry,data,catalog,test);
    writeFileSync(resolve(dir,'draft.json'),JSON.stringify(report));
    console.log('new lots',report.sites.length,'replacing',changed.length,'sources',report.sources,'rejected',counts(report.omitted));
    console.log('landmarks',report.sites.filter(x=>['Market','Tamade','Kishi','Hanazono','Court'].includes(x[7])));
  }
  if(process.env.OSAKA_REVIEW){
    const {sites}=JSON.parse(readFileSync(process.env.OSAKA_REVIEW,'utf8'));
    const invalid=[];
    for(let i=0;i<sites.length;i++){
      const fail=test(sites[i]);
      if(fail)invalid.push([i,fail]);
    }
    writeFileSync(resolve(dir,data.id+'-excluded.json'),JSON.stringify({invalid,before:changed.length}));
    console.log(data.id,'checked',sites.length,'replacing',changed.length,'rejected',counts(invalid));
  }
}
