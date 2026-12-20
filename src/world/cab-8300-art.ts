// 8300系の計器と機器表面。ここで描くのは筐体に貼る文字盤・銘板だけ。
// 針、押しボタン、ふち、モニターの奥行きは cab-8300.ts の立体部品で作る。
import { FONT, notchName, NOTCH_EB } from '../core/config';
import { fmtClock } from '../core/dom';
import type { GameContext } from '../core/context';
import { destOf } from '../route/service';

export type Canvas = CanvasRenderingContext2D;
type Fill = string | CanvasGradient;
export const SWEEP = 244 * Math.PI / 180;
const DARK = '#222423';
const TAU = Math.PI * 2;
export function box(g: Canvas, x: number, y: number, w: number, h: number, color: Fill, radius = 0) {
  g.fillStyle = color;
  if (!radius) { g.fillRect(x, y, w, h); return; }
  g.beginPath(); g.roundRect(x, y, w, h, radius); g.fill();
}
function disk(g: Canvas, x: number, y: number, r: number, color: Fill) {
  g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
}
export function label(g: Canvas, text: string, x: number, y: number, size: number, color: string, width?: number, weight = 600) {
  g.font = weight + ' ' + size + 'px ' + FONT; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = color;
  if (width) g.fillText(text, x, y, width); else g.fillText(text, x, y);
}
function fade(g: Canvas, x: number, y: number, w: number, h: number, ...colors: string[]) {
  const v = g.createLinearGradient(x, y, x + w, y + h);
  colors.forEach((c, i) => v.addColorStop(i / (colors.length - 1), c));
  return v;
}
/** 固定の乱数列で梨地の細かなムラを再現。フレームごとに描き直さない。 */
function grain(g: Canvas, w: number, h: number) {
  let seed = 1267;
  for (let i = 0; i < w * h / 13; i++) {
    seed = (1664525 * seed + 1013904223) >>> 0;
    g.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,.067)' : 'rgba(255,255,240,.061)';
    g.fillRect(seed % w, (seed >>> 14) % h, 1.3, 1.3);
  }
}
function fastener(g: Canvas, x: number, y: number, r = 7) {
  disk(g,x,y+1,r+1,'#111315');
  disk(g,x,y,r,fade(g,x-r,y-r,r,r*1.8,'#a7a6a2','#595b59','#292825'));
  g.save(); g.translate(x,y); g.rotate((x+y) % 7 * .31);
  box(g,-r*.63,-1.3,r*1.26,2.6,'#161818',1); box(g,-1.2,-r*.63,2.4,r*1.26,'#1b1e1c',1); g.restore();
}
function panel(g: Canvas, x: number, y: number, w: number, h: number, cream = false) {
  box(g,x-2,y+3,w+4,h,cream?'#534e47':'#090a0b',13);
  box(g,x,y,w,h,cream?'#e4ded1':'#484749',12);
  box(g,x+1,y+2,w-2,h-3,cream ? fade(g,x,y,w,h,'#beb3a3','#ddd4c5','#b2a99b') :
    fade(g,x,y,w,h,'#363738','#202123','#2b2a2d'),11);
  for (const i of [x+17,x+w-17]) for (const j of [y+17,y+h-17]) fastener(g,i,j);
}

type Dial = 'ammeter' | 'pressure' | 'speed' | 'voltage';
const ranges:Record<Dial,[number,number,number,string]> = {
  ammeter:[1000,200,20,'A'],pressure:[1200,200,20,'kPa'],speed:[140,20,2,'km/h'],voltage:[2000,500,50,'V'],
};
function gauge(g: Canvas, x: number, y: number, type: Dial) {
  g.save(); g.translate(x,y);
  const dual=type==='pressure', speed=type==='speed';
  const [max,major,step,unit]=ranges[type];
  disk(g,0,3,177,'#08090b');
  disk(g,0,0,174,fade(g,-90,-170,127,340,'#70716a','#242729','#121416','#52554f'));
  disk(g,0,0,169,'#161a1c');
  disk(g,0,0,164,fade(g,-117,-132,251,285,'#494c49','#a0a098','#252826','#aaa9a2'));
  const paper=g.createRadialGradient(6,21,10,-1,-4,164);
  paper.addColorStop(0,'#cecec4'); paper.addColorStop(.68,speed?'#e7e7db':'#d4d7ca');
  paper.addColorStop(.89,'#b7b9af'); paper.addColorStop(.98,'#878c84'); paper.addColorStop(1,'#565b57');
  disk(g,0,0,161,paper);
  const mark=(value:number)=>SWEEP*(value/max-.5);
  for(let v=0;v<=max;v+=step) {
    const main=v%major===0, sub=v%(major/2)===0;
    g.save(); g.rotate(mark(v));
    box(g,main?-2.25:-1,-153,main?4.5:2,main?23:sub?16:10,DARK);
    if(speed && v>=110 && v<=120) box(g,-1.75,-158,3.5,12,'#b33626');
    if(dual) box(g,-1,-99,2,main?15:sub?10:5,'#9f402d');
    g.restore();
    if(main) {
      const a=mark(v), s=Math.sin(a), c=-Math.cos(a);
      label(g,String(v),111*s,111*c,speed?25:21,DARK,54,650);
      if(dual) label(g,String(v/2),73*s,73*c,14,'#823826',32);
    }
  }
  if(dual) {
    label(g,'BC',-34,39,13,'#913525'); label(g,'MR',34,39,13,'#2f3432');
  } else {
    const hub=g.createRadialGradient(-11,-13,3,0,0,56);
    hub.addColorStop(0,'#929590'); hub.addColorStop(.65,'#bfc0b6'); hub.addColorStop(1,'#80847e');
    disk(g,0,0,54,hub);
  }
  label(g,unit,0,77,speed?21:25,DARK);
  label(g,type==='speed'?'速度計':type==='pressure'?'複式圧力計':type==='voltage'?'架線電圧':'主回路電流',0,103,12,'#575950');
  label(g,'JIS   1.5',0,124,10,'#5c5d57');
  for(const a of [-55,55]) fastener(g,a,115,5);
  g.beginPath(); g.arc(0,0,159,0,TAU); g.clip();
  box(g,-177,-176,354,200,fade(g,-116,-116,64,95,'rgba(255,252,240,.18)','rgba(255,252,240,0)'));
  g.restore();
}

/** 中央のベースプレートは幅1248・高さ648。メッシュ側で同じ座標を使う。 */
export const CENTERS = [224,624,1024];
export function gaugePlate(g: Canvas) {
  box(g,0,0,1248,648,fade(g,0,0,66,648,'#202021','#141618','#353639','#19191a'));
  const types:Dial[]=['ammeter','pressure','speed'];
  CENTERS.forEach((x,i)=>{
    panel(g,x-193,12,386,388);
    gauge(g,x,205,types[i]);
  });
  panel(g,30,419,1188,206);
  grain(g,1248,648);
}
export function leftTower(g: Canvas) {
  box(g,0,0,408,1216,fade(g,0,0,408,30,'#414246','#797977','#4c4c4b'));
  panel(g,23,18,362,654,true);
  panel(g,42,67,324,553,true);
  box(g,80,111,247,70,'#898278',6);
  box(g,80,107,247,67,'#ddd9ce',6);
  label(g,'ATS 表示パネル',204,141,26,'#773b31',228);
  label(g,'開 放',129,226,20,'#843e36');
  label(g,'復 帰',270,228,20,'#843e36');
  disk(g,126,299,17,'#211d1c'); box(g,120,298,12,27,'#211d1c');
  label(g,'非常',118,418,19,'#4f392e');
  label(g,'確 認',276,418,20,'#563b32');
  box(g,99,490,210,79,'#756d63',39);
  box(g,103,494,202,71,'#171917',36);
  panel(g,9,718,390,404);
  gauge(g,204,920,'voltage');
  for (const x of [31,377]) for (const y of [700,1150]) fastener(g,x,y,8);
  grain(g,408,1216);
}
export function intercomFace(g: Canvas) {
  box(g,0,0,288,408,'#504e49');
  panel(g,9,9,270,390,true);
  label(g,'放送音量',92,61,20,DARK);
  for(let i=0;i<=10;i++) {
    const a=(i-5)*.43;
    label(g,String(i),92+56*Math.sin(a),142-56*Math.cos(a),12,DARK);
  }
  label(g,'車内放送',144,219,21,DARK); box(g,56,243,176,10,'#312f2c');
  for(let i=0;i<4;i++) {
    const x=37+i*55;
    box(g,x,292,45,51,'#181818',3); box(g,x+5,297,35,40,'#635f57',4);
    box(g,x+6,298,33,5,'#e9e7d5');
    label(g,['車内','車外','連絡','予備'][i],x+22,364,15,'#433f3a',43);
  }
  grain(g,288,408);
}
export function clockFace(g: Canvas) {
  disk(g,128,128,128,'#504f46'); disk(g,128,128,121,'#a19577'); disk(g,128,128,116,'#252521');
  disk(g,128,128,110,fade(g,0,0,144,200,'#a9a79d','#e3ded0','#c5c1b2'));
  for(let i=0;i<60;i++) {
    const a=i*TAU/60;
    g.save(); g.translate(128,128); g.rotate(a); box(g,-1.7,-105,3.4,i%5?7:14,DARK); g.restore();
    if(i%5===0) label(g,String(i/5||12),128+78*Math.sin(a),128-78*Math.cos(a),24,DARK,34);
  }
}

/** 状態変化時のみ更新する表示灯。ゲームにない故障状態を勝手に発生させない。 */
export function statusLights(g: Canvas, ctx: GameContext) {
  const s=ctx.state, n=s.train.notch, moving=s.state==='run';
  const data:[string,boolean,string][]=[
    ['連結',(ctx.service?.units?.length??1)>1,'#f0d08a'],['常用',n<0 && n!==NOTCH_EB,'#f4bb64'],
    ['非常',n===NOTCH_EB,'#ef4539'],['戸閉',s.doors==='closed','#f5b956'],
    ['回生',moving && n<0 && s.train.v>2,'#76e262'],['力行',moving && n>0,'#81f465'],
    ['電源',true,'#89f67a'],['ブレーキ',n<0,'#77eb70'],['確認',s.ats.state!=='normal','#ff7856'],
    ['予備',false,'#b3aca6'],['抑速',false,'#e9af57'],['直通',false,'#f8d288'],
  ];
  g.clearRect(0,0,960,132);
  for(let i=0;i<data.length;i++) {
    const [word,on,shade]=data[i], x=i*80+40;
    box(g,x-29,2,58,128,'#535559',26); box(g,x-28,3,56,126,'#08090a',25);
    const size=word.length===2?25:21, step=word.length===2?43:23;
    if(on) { g.shadowColor=shade; g.shadowBlur=5; }
    for(let j=0;j<word.length;j++) label(g,word[j],x,65+(j-(word.length-1)/2)*step,size,on?shade:'#737472');
    g.shadowBlur=0;
  }
}

export function trainDisplay(g: Canvas, ctx: GameContext) {
  const s=ctx.state,n=s.train.notch, cars=ctx.service?.cars ?? 4;
  box(g,0,0,536,300,'#080c0c');
  box(g,10,9,475,44,'#131c1b');
  label(g,'車両状態',83,31,25,'#8de77e');
  label(g,cars+' 両編成',257,31,21,'#d6f8c4');
  label(g,notchName(n),434,31,25,n<0?'#ffd586':'#95fa9d');
  box(g,486,10,41,43,'#1632b3',4);
  label(g,'戻',506,31,20,'#efefef');
  const labels=['扉','力 行','常 用','非 常','A T S'];
  const on=[s.doors==='closed',s.state==='run'&&n>0,n<0 && n!==NOTCH_EB,n===NOTCH_EB,s.ats.state==='normal'];
  const w=Math.min(87,403/cars);
  for(let j=0;j<5;j++) {
    const y=98+j*28;
    box(g,10,y,106,26,'#e8e8d5'); label(g,labels[j],63,y+13,19,'#262b21');
    for(let i=0;i<cars;i++) {
      const x=119+i*w;
      if(!j) {
        box(g,x,77,w-2,18,'#e9edda'); label(g,String(i+1),x+w/2,86,16,'#142619');
        box(g,x+3,57,w-9,16,'#83ca66',3);
        for(let a=0;a<4;a++) box(g,x+7+a*(w-13)/4,60,(w-13)/6,9,'#295424');
      }
      box(g,x,y,w-2,26,'#2a592e'); box(g,x+1,y+1,w-4,24,'#0d1711');
      disk(g,x+w/2,y+13,6,on[j]?j===3?'#ff4949':'#9bfe8f':'#304535');
    }
  }
  ['編成','運転','空調','扉','車両','記録','設定'].forEach((t,i)=>{
    box(g,11+i*74,245,71,43,i===0?'#2476b5':'#1629ab',4);
    label(g,t,46+i*74,267,20,'#f1f4fe');
  });
}

export function timetableDisplay(g: Canvas, ctx: GameContext) {
  const s=ctx.state, r=ctx.route, service=ctx.service;
  const green='#81ce76', amber='#ede565';
  box(g,0,0,338,504,'#141413');
  label(g,destOf(r,service??undefined)+' 行',76,43,23,amber,140);
  box(g,153,10,173,75,'#f8faf4');
  label(g,service?.name??'普通',238,47,51,'#1c201e',157,850);
  label(g,'運 転 時 刻 表',101,107,22,amber);
  label(g,(service?.cars??4)+' 両',272,107,22,amber);
  const focus=s.target<0?r.stations.length-1:s.target;
  const from=Math.max(0,Math.min(r.stations.length-10,focus-3));
  for (let i=0;i<10;i++) {
    const item=r.stations[from+i], y=136+i*29;
    if (!item) continue;
    const here=focus===i+from;
    box(g,11,y,315,28,here?'#49512e':'#2c2c26');
    box(g,12,y+1,313,26,here?'#354128':'#131514');
    box(g,148,y,2,27,'#4d5035');
    const col=here?'#fff376':item.pass?'#929e86':'#e9e6d6';
    label(g,item.name,80,y+14,19,col,128);
    label(g,item.pass?'通過':fmtClock(r.startClock+item.scheduledArrival),233,y+14,19,col,155);
  }
  box(g,12,441,115,48,amber);
  label(g,s.state==='dwell'?'停車中':'次 駅',70,464,23,'#1e2517');
  label(g,r.stations[focus]?.name??'',224,464,25,green,181);
}
