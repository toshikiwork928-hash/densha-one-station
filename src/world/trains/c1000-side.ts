// 1992年製狭幅車の側面。開口・夜間マスク・戸当たりは同じ寸法から作る。
// 青・橙の上帯は乗務員扉の途中を横切り、腰帯は先頭1か所だけ途切れる。
import { sideSheet, Y0, type Sheet, type V2 } from './common';
import { C1000_SIGN, C1000_UPPER_BANDS } from './c1000-side-display';
import { layout1000, ROOF_1000 } from './c1000-layout';
import { NANKAI_PAINTED_GREY as grey } from './c7100-side';
import { finishLeafGlazing } from './modern-leaf-glazing';

type Layout = ReturnType<typeof layout1000>;
export const bands1000 = { blue: '#2b439b', orange: '#ed8222' } as const;
const { blue, orange } = bands1000;
const lower: [V2,V2] = [[1.56,1.619],[1.483,1.548]];
const doorTop = 3.005, doorSill = 1.19;
const bottom = 2.025, top = 2.905;
function shade(s: Sheet, lo: number, hi: number, stops: [number,string][]) {
  const paint = s.c.createLinearGradient(0,s.Y(hi),0,s.Y(lo));
  for (const [f,c] of stops) paint.addColorStop(f,c);
  return paint;
}

function panel(s: Sheet, length: number, cab: boolean, l: Layout) {
  const h = length/2, a = -h, b = h;
  const coat = shade(s,Y0,ROOF_1000,[[0,'#a8aeb4'],[.12,'#c2c6cc'],[.19,grey.shoulder],
    [.35,'#c7cbd3'],[.59,grey.waist],[.67,'#c7cbd2'],[.8,'#bec4ce'],[.98,grey.lower],[1,'#8f959c']]);
  s.base(coat,.42,.13);
  s.rect(a,b,3.51,3.9,'#a7acaf',.58,.36);
  s.rect(a,b,3.412,3.454,'#969fa8',.43,.32);
  s.rect(a,b,3.423,3.438,'#e0e4e2');
  s.rect(a,b,1.063,1.086,'#9199a2',.41,.24);
  s.rect(a,b,1.087,1.103,'#d6d9db');
  const [hi,lo] = C1000_UPPER_BANDS;
  if (cab) {
    const z = (x: number) => length*(x-600)/1120;
    // 1002の海側。折れ点の左右で帯幅が変わる。扉を塗り潰して斜め線を切らない。
    s.poly([[a,1.47],[z(82),1.47],[z(89),1.537],[z(151),hi[0]],[b,hi[0]],
      [b,hi[1]],[z(132),hi[1]],[z(126),3.295],[z(71),1.88],[a,1.88]],blue,.34,.10);
    s.poly([[a,1.34],[z(84),1.34],[z(91),1.403],[z(156),lo[0]],[b,lo[0]],
      [b,lo[1]],[z(153),lo[1]],[z(88),1.47],[z(82),1.43],[a,1.43]],orange,.36,.09);
  } else {
    s.rect(a,b,...hi,blue,.34,.1);
    s.rect(a,b,...lo,orange,.36,.09);
  }
  waist(s,l.waistStart,b);
  return coat;
}
function waist(s: Sheet, left: number, right: number) {
  s.rect(left,right,...lower[0],blue,.35,.09);
  s.rect(left,right,...lower[1],orange,.35,.09);
}

function crewDoor(s: Sheet, l: Layout) {
  const c=l.crew, a=c-l.crewWidth/2, b=c+l.crewWidth/2;
  // 斜帯が入ったまま戸の縁だけを縁取る。下半分に窓ガラスや帯の穴を残さない。
  for(const x of [a,b]){
    s.rect(x-.016,x+.015,doorSill,doorTop,'#676f7a',.48,.28);
    s.rect(x+.015,x+.028,doorSill+.016,doorTop-.013,'#dfe2e2',.34,.47);
  }
  for (const y of [doorSill,doorTop]) s.rect(a,b,y-.011,y+.012,'#6e757a',.49,.3);
  s.rect(c-.158,c+.158,2.741,2.809,'#4f5964',.5,.13,.012);
  s.rect(c-.165,c+.165,2.007,2.719,'#aeb9c6',.41,.29,.027);
  s.cabGlass(c-.139,c+.139,2.04,2.69,'',.012,['#536979','#1e354e']);
  s.rect(c-.11,c+.11,2.08,2.131,'#546671');
  s.rect(c-.157,c+.157,1.984,2.01,'#525b68',.39,.4);
  s.rect(b-.063,b-.036,1.84,2.07,'#f1eeeb',.25,.55,.009);
  s.rect(a-.067,a-.042,1.72,2.166,'#83898e',.26,.53,.008);
  s.rect(a-.056,a-.041,1.783,2.14,'#e2e6e4');
  for(const y of [1.34,1.94,2.79])s.rect(a-.024,a+.023,y,y+.082,'#8c9092',.33,.53,.01);
  s.emit(a,b,doorSill,doorTop,'#000');
}

/** 2枚を別の開口にする。アルミ中桟、カーテン受け、向かいの手すりは発光層から除く。 */
function pane(s: Sheet, c: number, w: number, index: number, end: boolean) {
  const a=c-w/2,b=c+w/2;
  s.rect(a-.02,b+.02,bottom-.024,top+.018,'#d6dcdb',.32,.42,.044);
  s.rect(a-.011,b+.011,bottom-.009,top+.009,'#707e80',.36,.39,.04);
  s.glass(a,b,bottom,top,'',.045,['#aebcba','#657d80'],false);
  const g=s.c, x=s.X(a), y=s.Y(top), dx=s.X(b)-x, dy=s.Y(bottom)-y;
  g.save();g.clip();
  const bed=shade(s,bottom,top,[[0,'#596c70'],[.18,'#969c99'],[.25,'#bac6c0'],[.65,'#a5b1b0'],[1,'#758887']]);
  g.fillStyle=bed;g.fillRect(x,y,dx,dy);
  // 向かいの腰掛け、窓縁と荷棚。中桟を横切る光の高さは統一する。
  const rem = (a:number,y:number,w:number,h:number,color:string) => {
    g.fillStyle=color;g.fillRect(x+dx*a,s.Y(y+h),dx*w,s.Y(y)-s.Y(y+h));
  };
  rem(0,2.18,1,.04,'#788989');
  rem(0,2.22,1,.027,'#d3d8d4');
  rem(.04,2.04,.92,.092,end?'#8299a1':'#899d9f');
  rem(.06,2.039,.875,.023,'#627276');
  rem(0,2.779,1,.038,'#495e5e');
  rem(0,2.817,1,.014,'#afb8b3');
  const left=index%2===1;
  rem(left?.17:.80,2.145,.03,.66,'#637471');
  rem(left?.17:.80,2.145,.013,.66,'#c6d0c7');
  for (const p of [.16,.52,.84]){
    g.strokeStyle='rgba(41,55,56,.83)';g.lineWidth=1.25;
    g.beginPath();g.moveTo(x+dx*p,s.Y(2.79));g.lineTo(x+dx*p,s.Y(2.726));g.stroke();
    g.beginPath();g.ellipse(x+dx*p,s.Y(2.693),dx*.036,dy*.038,0,0,Math.PI*2);g.stroke();
  }
  // 1002と1802で確認した半降りの巻上げ日よけ。一定の明るさの鏡に見せない。
  const blind = end ? .057 : [.06,.047,.685,.30,.07,.052][index];
  const edge=top-blind;
  rem(0,edge,1,blind,'rgba(210,205,190,.84)');
  rem(.008,edge,1,.021,'rgba(80,86,79,.64)');
  rem(.012,edge+.022,.965,.012,'rgba(241,239,223,.48)');
  const gloss=g.createLinearGradient(x,y,x+dx*.33,y+dy);
  gloss.addColorStop(0,'rgba(161,203,213,.16)');
  gloss.addColorStop(.58,'rgba(196,220,227,.18)');
  gloss.addColorStop(.61,'rgba(96,143,152,.08)');
  gloss.addColorStop(1,'rgba(49,74,78,.20)');
  g.fillStyle=gloss;g.fillRect(x,y,dx,dy);
  // 窓上のゴム押縁と内側の細い銀縁。奥にある横桟よりも手前に見えるようにする。
  rem(.012,top-.045,.976,.045,'#394549');
  rem(.018,top-.022,.964,.015,'#edf0ec');
  g.restore();
  // 独立の粗さ・金属度マップと室内の夜光。サッシに光を通さない。
  s.r.fillStyle='rgb(0,42,31)';s.r.fillRect(x+2,y+2,dx-4,dy-4);
  s.emit(a+.01,b-.01,bottom+.01,top-.01,s.emitGrad(bottom,top,'#eadfcb','#7f7864'));
  s.emit(a,b,edge,top-.045,blind>.2?'#746c56':'#38352a');
  s.emit(a,b,top-.045,top,'#000');
  s.rect(a+.012,b-.012,bottom-.017,bottom+.009,'#5b6669',.43,.52);
  s.rect(a+.08,b-.08,bottom+.005,bottom+.022,'#e3e6e2',.28,.22);
}

function doors(s:Sheet, l: Layout, coat:CanvasGradient) {
  for(const d of l.doors) {
    const w=l.doorWidth, a=d-w/2, b=d+w/2;
    s.rect(a-.03,b+.03,doorSill-.028,doorTop+.025,'#828a91',.5,.31,.099);
    s.rect(a-.013,b+.013,doorSill-.009,doorTop+.008,'#cfd4d6',.34,.37,.089);
    s.rect(a,b,doorSill,doorTop,coat,.42,.13,.081);
    s.rect(a,b,doorSill-.033,doorSill-.016,'#687076',.5,.34);
    s.rect(a,b,doorSill-.016,doorSill+.005,'#e0dfd8',.45,.32);
    s.rect(d-.022,d+.022,doorSill+.007,doorTop,'#242d36',.61,.07);
    for(const leaf of [-1,1]) {
      const c=d+leaf*w/4, left=c-.196,right=c+.196;
      s.rect(c-.296,c+.296,1.982,2.006,'#a1a9b0',.46,.18);
      s.rect(c-.292,c+.292,2.006,2.018,'#d8dcde');
      s.rect(c-.305,c-.284,doorSill+.01,doorTop-.054,'#959fa9');
      s.rect(c+.291,c+.307,doorSill+.01,doorTop-.054,'#d2d7da');
      s.glass(left,right,bottom,top,'',.091,['#83a8ae','#466574']);
      finishLeafGlazing(s,left,right,bottom,top,'1000',leaf);
      // 向かい側のガラスから入る青い光と、窓の上端に落ちる戸当たりの影。
      s.rect(left+.022,right-.022,bottom+.026,top-.017,shade(s,bottom,top,[
        [0,'rgba(24,42,52,.84)'],[.13,'rgba(29,53,62,.70)'],
        [.15,'rgba(148,206,228,.44)'],[.48,'rgba(150,205,229,.52)'],
        [.8,'rgba(142,188,213,.27)'],[1,'rgba(69,114,132,.13)'],
      ]),undefined,undefined,.069);
      // 原図の戸当たりから約20px、裾から約78pxの掲示と下の赤い注意票。
      // 時期で変わる広告や文字は写さず、面積と配色を近似し、両方を葉とともに動かす。
      const sign=c+.036*leaf;
      s.rect(sign-.098,sign+.098,2.348,2.48,'#256785',.58,.12,.006);
      s.rect(sign-.091,sign+.091,2.364,2.443,'#318da2',.5,.06);
      s.rect(sign-.074,sign-.044,2.375,2.428,'#bbe3e2');
      s.rect(sign-.028,sign+.059,2.385,2.405,'#99c7ce');
      s.emit(sign-.098,sign+.098,2.348,2.48,'#364756');
      const p=c+.083*leaf;
      s.rect(p-.042,p+.042,2.226,2.307,'#cdc8ba',.54,.09,.009);
      s.rect(p-.034,p+.034,2.257,2.296,'#ad556b',.47,.08);
      s.emit(p-.042,p+.042,2.226,2.307,'#383029');
      if (d>l.waistStart) waist(s,d+leaf*.026,d+leaf*(w/2-.014));
    }
  }
}

function opening(s:Sheet, d:number, w:number) {
  const a=d-w/2,b=d+w/2;
  s.passengerDoor(d,doorSill,w,doorTop,0);
  s.rect(a,b,doorSill,doorTop,'#26313b',.48,.08,.045);
  s.rect(a+.06,b-.06,doorSill+.07,doorTop-.058,
    shade(s,doorSill,doorTop,[[0,'#a8a596'],[.68,'#777d79'],[.71,'#515557'],[1,'#414246']]),.63,.05);
  for (const leaf of [-1,1]){
    const c=d+leaf*w/4;
    s.rect(c-.263,c+.263,1.59,2.86,'#a0a39b',.55,.09,.025);
    s.rect(c-.185,c+.185,2.067,2.71,'#445c62',.33,.10,.044);
    s.rect(c-.156,c+.156,2.213,2.65,'#758583');
    s.rect(c+.21*leaf,c+.235*leaf,1.60,2.862,'#dcdbca');
  }
  s.rect(a+.048,b-.048,2.898,2.93,'#e9e8da');
  s.rect(a,b,doorSill,doorSill+.056,'#90908c',.56,.28);
  s.emit(a+.066,b-.066,doorSill+.075,doorTop-.063,s.emitGrad(doorSill,doorTop,'#fbf5dc','#756958'));
  s.emit(a+.053,b-.053,2.898,2.93,'#fff');
}

export function paint1000Side(length: number, cab: boolean, open: boolean) {
  const s=sideSheet(length,ROOF_1000,2048,320), l=layout1000(length,cab);
  const coat=panel(s,length,cab,l);
  if(cab)crewDoor(s,l);
  for(const [i,c] of l.pairs.entries()){
    const half=l.mullion/2;
    s.rect(c-half-.01,c+half+.01,bottom-.008,top+.012,'#a7b0b1',.36,.53);
    for(const d of [-1,1])pane(s,c+d*(l.paneWidth/2+half),l.paneWidth,2*i+(d+1)/2,false);
    // 細いアルミ中桟は左右の窓ゴムより手前。肩に反射する細い稜だけを明るく残す。
    s.rect(c-half+.008,c+half-.008,bottom,top,'#ebefed',.34,.08);
    s.rect(c-half+.008,c-.002,bottom,top,'#fbfcf8',.29,.06);
  }
  for(const c of l.ends)pane(s,c,l.paneWidth,0,true);
  doors(s,l,coat);
  if(open)for(const d of l.doors)opening(s,d,l.doorWidth);
  for(const z of [-.226*length,.226*length]){
    const y=C1000_SIGN.y;
    s.rect(z-.056,z+.056,y-.075,y+.075,'#b5bdc3',.35,.45,.03);
    s.rect(z-.031,z+.031,y-.045,y+.045,'#343f49',.28,.15,.015);
  }
  // 車端の小さな社章。中間車では難波寄りの戸袋、先頭車では助士側の車端。
  const z=(cab?.411:-.411)*length;
  s.poly([[z-.089,2.65],[z-.016,2.79],[z+.048,2.65]],'#ed8830',.42,.1);
  s.poly([[z-.005,2.65],[z+.055,2.775],[z+.09,2.65]],'#ba3e44',.42,.1);
  s.rect(z-.083,z+.083,2.598,2.618,'#315877',.47,.14);
  return s.textures();
}
