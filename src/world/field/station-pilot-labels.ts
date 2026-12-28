import * as THREE from 'three';
import { FONT } from '../../core/config';
import type { GameContext } from '../../core/context';
import { GeoBatch, M, P } from '../batch';
import { canvasTex } from '../canvas-tex';
import { cullByDistance } from '../cull';

// A single draw per station. Reuse the game's own CJK fonts, no lettering in the GLB.
const signs: Record<string, [string,string?]> = {
  east: ['南海 蛸地蔵駅'], west: ['南 海','蛸地蔵駅'], shichido: ['七 道 駅','SHICHIDO'],
  exit: ['↓ 出 口  Exit'], es: ['↑ 上り専用'], up: ['↑ 1・2　のりば'],
  track1: ['1','和歌山市方面'], track2: ['2','なんば方面'], lift: ['EV'], waiting: ['待合室'],
  tickets: ['きっぷ　Tickets'], office: ['駅務室'], wc: ['お手洗い'], guide: ['ご 案 内'], clock: [''],
};

function paint(g:CanvasRenderingContext2D, key:string, w:number, h:number) {
  const [main,sub] = signs[key];
  const dark = ['exit','es','up','waiting','office','lift','tickets'].includes(key);
  const track = key.startsWith('track');
  g.fillStyle = dark ? '#203659' : '#f0ecdf';
  g.fillRect(0,0,w,h);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const text = (t:string, y:number, size:number, color:string, width=.94) => {
    g.fillStyle = color; g.font = 'bold '+size+'px '+FONT;
    const fit = track ? (t.length === 1 ? .43 : .79) : key === 'west' ? (size < 40 ? .40 : .83) : 0;
    g.save();
    g.translate(w/2,y*h);
    if (fit) {
      const measured = g.measureText(t).width;
      if (Number.isFinite(measured) && measured > 0) g.scale(w*fit/measured,1);
    }
    g.fillText(t,0,0,w*width);
    g.restore();
  };
  const ink = dark ? '#fffef7' : '#222932';
  if (key==='clock') {
    g.fillStyle='#1b2626';g.fillRect(0,0,w,h);
    g.save();g.translate(w/2,h/2);g.scale(2.95,1);
    g.fillStyle='#dedf83';
    for (let j=0;j<12;j++) {g.fillRect(-2,48,4,8);g.rotate(Math.PI/6);}
    g.rotate(-.34);g.fillRect(-2,-46,4,50);g.rotate(2.21);g.fillRect(-3,-35,6,41);g.restore();
  } else if (key==='guide') {
    text(main,.16,32,ink);
    for (let j=0;j<5;j++) {
      g.fillStyle = ['#5077a0','#b2ac9b','#918f84'][j%3];
      g.fillRect(34,41+j*14,420-j*9,6);
    }
  } else if (track) {
    g.fillStyle='#53647a'; g.fillRect(35,4,w-70,76);
    text(main,.35,80,'#fff'); text(sub!,.789,24,ink);
    g.fillStyle='#255694';g.fillRect(0,h-15,w,15);
  } else if (key==='west') {
    text(main,.22,34,ink);text(sub!,.622,62,ink);
  } else {
    text(main,sub?.length ? .392 : .5,key==='shichido'?73:86,ink);
    if (sub) {
      g.fillStyle='#b94035';g.fillRect(0,88,w,40);text(sub,.848,24,'#fff');
    }
  }
}

export function stationLabels(ctx:GameContext, group:THREE.Group, list:(string|number)[][], ground:number) {
  const keys=[...new Set(list.map(row=>String(row[0])))];
  const ny=Math.ceil(keys.length/2), w=512, h=128;
  const atlas=canvasTex(w*2,h*ny,g=>{
    keys.forEach((key,i)=>{
      g.save();g.translate((i%2)*w,Math.floor(i/2)*h);paint(g,key,w,h);g.restore();
    });
  });
  const batch=new GeoBatch(new Set(['labels']));
  for (const row of list) {
    const [x,z,y,width,height]=row.slice(1,6).map(Number);
    const angle={E:Math.PI/2,W:-Math.PI/2,S:0,N:Math.PI}[String(row[6])]!;
    const i=keys.indexOf(String(row[0])), u=(i%2)/2, v=1-Math.floor(i/2)/ny;
    batch.add('labels', P.plane, M(x,y+ground,z,angle,width,height,1), 0xffffff,
      [u+.003,v-.976/ny,u+.497,v-.024/ny]);
  }
  const mat=new THREE.MeshLambertMaterial({map:atlas,emissiveMap:atlas,emissive:0xffffff,emissiveIntensity:.075});
  const board=new THREE.Mesh(batch.geometry('labels')!,mat);
  board.name='StationLabels';group.add(board);board.updateWorldMatrix(true,false);
  cullByDistance(ctx,board,144);
  ctx.events.on('frame',()=>{mat.emissiveIntensity=.075+.64*ctx.light.night;});
}
