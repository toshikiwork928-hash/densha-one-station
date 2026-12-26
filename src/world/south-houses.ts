import type { Route } from '../route/types';
import { M, P, type GeoBatch } from './batch';
import { photoTile } from '../render/suwa-materials';

// Keep the treatment within the actual adjacent pair, even on through trains.
const runs = [
  '泉佐野 羽倉崎 吉見ノ里 岡田浦 樽井 尾崎 鳥取ノ荘 箱作 淡輪 みさき公園',
  'みさき公園 孝子 和歌山大学前 紀ノ川',
  '和歌山市 和歌山港',
  '泉佐野 りんくうタウン 関西空港',
  '紀ノ川 和歌山市',
].map(line => line.split(' '));
export function southHomes(route:Route) {
  const spans = route.stations.slice(1).flatMap((b,i)=>{
    const a=route.stations[i];
    const line=runs.find(line=>line.includes(a.name)&&line.includes(b.name)&&
      Math.abs(line.indexOf(a.name)-line.indexOf(b.name))===1);
    if(!line)return [];
    const zone=Math.min(line.indexOf(a.name),line.indexOf(b.name));
    const tone=line!==runs[0] ? (line===runs[1]?0x756857:0x7f878b) : zone>=7 ? 0x756857 : 0x746e69;
    return [{from:(a.platform.from+a.platform.to)/2,to:(b.platform.from+b.platform.to)/2,tone}];
  });
  return (s:number)=>spans.find(q=>q.from<=s&&s<q.to)?.tone;
}

// Rear service and stair windows on previously blank walls. Leave the utility
// at -.29w, the central rain pipe and the end gutter at .45w unobstructed.
export function rearJoinery(b:GeoBatch,w:number,d:number,floors:number,tone:number,full:boolean) {
  if(w<4.1)return;
  const style=Math.floor(13*w+23*d)%4;
  const z=d/2;
  const panel=(x:number,y:number,offset:number,width:number,height:number,color:number)=>
    b.add('body',P.plane,M(x,y,z+offset,0,width,height,1),color);
  const bay=(x:number,y:number,width:number,h:number)=>{
    panel(x,y,.02,width+.13,h+.14,tone);
    b.add('photoFacade',P.plane,M(x,y,z+.026,0,width,h,1),0xd6dde0,photoTile(11,true));
    panel(x,y,.034,.052,h,0x939692);
    panel(x,y+h*.5-.06,.038,width,.12,0x41474a);
    b.add('body',P.box,M(x,y-h*.5-.072,z+.061,0,width+.18,.08,.149),tone);
    if(full) b.add('body',P.box,M(x,y+h*.5+.115,z+.122,0,width+.23,.085,.288),0x666866);
  };
  const width=Math.min(1.63,w*.29);
  bay(.225*w,1.95,width*.82,style%2===0?.62:.93);
  if(floors===2){
    bay(-.234*w,4.6,width,1.12);
    if(style!==1)bay(.225*w,4.6,width,style===3?.72:1.12);
  }
}
