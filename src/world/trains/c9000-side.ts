// 9000系更新車の側板。塗装・開口・夜間マスク・乗降点を同じ窓割りで作る。
import { Shape, ShapeGeometry, type BufferGeometry } from 'three';
import { basePart, GeoBatch, M, P } from '../batch';
import { Y0, adder, canvasTexture, cv, sideSheet, type Sheet, type SheetMaps, type V2 } from './common';
import { skin, sideWindow } from './modern-car-finish';
import { finishLeafGlazing } from './modern-leaf-glazing';
import { DOOR_9000, WINDOW_9000, layout9000 } from './c9000-layout';

export const BLUE_9000 = '#263d89', ORANGE_9000 = '#f0961c';
const { width, sill, top } = DOOR_9000;
type Layout = ReturnType<typeof layout9000>;

function steel(s: Sheet, lo: number, hi: number, colors: string[]) {
  const g = s.c.createLinearGradient(0, s.Y(hi), 0, s.Y(lo));
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}

function outerPanel(s: Sheet, length: number, head: boolean, { brand, plate, crew }: Layout) {
  const h = length / 2, a = -h - 1, b = h + 1;
  // 直立した側板。窓下の筋から腰板までの浅い写り込みを独立させる。
  const sheet = s.c.createLinearGradient(0, s.Y(3.84), 0, s.Y(Y0));
  for (const [at, color] of [[0,'#abb3b8'],[.17,'#d4d9d9'],[.25,'#e8ebe6'],[.45,'#cfd4d1'],
    [.59,'#cdd2d3'],[.68,'#c5ced0'],[.70,'#dde1df'],[.77,'#e3e6e3'],[.84,'#c9cbc6'],
    [.93,'#b3b3ab'],[.985,'#c1c6c3'],[1,'#828581']] as const) sheet.addColorStop(at,color);
  s.base(sheet, .41, .61);
  skin(s, '9000');
  // 腰板は戸口で途切れる。小さな凹凸は色と粗さで描き、遠距離での縞のちらつきを抑える。
  const left = head ? crew + .31 : a;
  for (let y = 1.17; y < 1.66; y += .048) {
    s.rect(left, b, y, y+.016, 'rgba(69,79,80,.29)', .49, .65);
    s.rect(left, b, y+.018, y+.032, 'rgba(253,255,247,.35)', .35, .69);
  }
  s.rect(left, b, 1.88, 1.899, '#a9b6b9', .42, .69);
  s.rect(left, b, 1.899, 1.918, '#dce3e0', .36, .65);
  s.rect(a, b, 1.099, 1.121, '#838d90', .43, .65);
  s.rect(a, b, 1.121, 1.145, '#d3d9d6', .37, .64);
  s.rect(a, b, 3.48, 3.90, '#b9c0c3', .5, .49);
  s.rect(a, b, 3.497, 3.514, '#777f81', .44, .61);
  s.rect(a, b, 3.514, 3.538, '#e1e5df', .34, .66);

  const z = (pixel: number) => -h + pixel * length / 1120;
  if (head) {
    s.rect(crew-.27, crew+.27, 1.17, 3.04, steel(s, 1.17, 3.04, ['#bac3c6','#d5dbd7','#b3bdc0']), .4, .63, .058);
    // 青と橙の間の細い銀地。前面の高さを保ち、同じ折れ線の両側に色を乗せる。
    // 前面境界は丸みの内側まで延ばす。サッシと乗務員室ガラスはこの上に描く。
    // 乗務員扉の下で水平に戻る。内外でわずかに丸みを変えて細い銀地をつなぐ。
    const blue: V2[] = [[a,1.565],[z(37),1.565],[z(39),1.573],[z(40.75),1.603],
      [z(41.75),1.64],[z(98),3.255],[b,3.255]];
    const orange: V2[] = [[a,1.53],[z(38.25),1.53],[z(40.25),1.538],[z(42),1.564],
      [z(43.5),1.60],[z(99.75),3.215],[b,3.215]];
    s.poly([[a,2.03],[z(32.5),2.03],[z(81),3.47],[b,3.47],...blue.slice().reverse()], BLUE_9000, .35, .2);
    s.poly([...blue,...orange.slice().reverse()], '#d0d7d7', .34, .7);
    s.poly([...orange,[b,3.12],[z(103.5),3.12],[z(48.25),1.51],[z(45.5),1.448],
      [z(43.25),1.417],[z(39.75),1.4],[a,1.4]], ORANGE_9000, .35, .15);
  } else {
    s.rect(a, b, 3.255, 3.47, BLUE_9000, .35, .2);
    s.rect(a, b, 3.215, 3.255, '#d0d7d7', .34, .7);
    s.rect(a, b, 3.12, 3.215, ORANGE_9000, .35, .15);
  }
  const start = head ? brand + .52 : a;
  s.rect(start, b, 1.527, 1.591, BLUE_9000, .35, .2);
  s.rect(start, b, 1.506, 1.527, '#d0d7d7', .34, .7);
  s.rect(start, b, 1.445, 1.506, ORANGE_9000, .35, .15);
  s.rect(plate-.35, plate+.35, 1.287, 1.566, '#a5adae', .46, .59, .012);
  s.rect(plate-.337, plate+.337, 1.304, 1.548, '#dce1de', .43, .42, .01);
  if (head) {
    s.rect(brand-.525, brand+.51, 1.397, 1.64, '#d6dcda', .43, .52);
    for (const d of [-1, 1]) {
      const x = crew + .268*d;
      s.rect(x-.021, x+.021, 1.17, 3, '#ced3d0', .40, .58);
      s.rect(x-.01, x+.01, 1.17, 3, 'rgba(35,44,43,.78)', .55, .19);
    }
    s.rect(crew-.239,crew+.239,3.028,3.044,'#6b7374',.46,.47);
    s.rect(crew-.247,crew+.247,1.163,1.184,'#727a7b',.46,.48);
    s.rect(crew-.181,crew+.181,1.966,2.944,'#b7c1c0',.41,.63,.046);
    s.cabGlass(crew-.146, crew+.146, 1.993, 2.908, '', .028, ['#283436','#495955']);
    // 手前の戸の向こうに反対側の窓、上桟と薄い反射を重ねる。
    s.rect(crew-.134,crew+.099,2.219,2.813,steel(s,2.219,2.813,['#879997','#6c827e','#485b5e']),.5,.13,.025);
    s.rect(crew-.139,crew+.139,2.765,2.796,'#9eaca8',.42,.51);
    s.rect(crew-.106,crew+.043,2.199,2.507,'rgba(37,52,52,.40)',undefined,undefined,.036);
    s.rect(crew-.102,crew-.077,2.16,2.892,'rgba(213,226,218,.26)');
    s.poly([[crew-.142,2.62],[crew+.141,2.516],[crew+.141,2.331],[crew-.142,2.427]],
      'rgba(196,218,214,.13)');
    s.rect(crew-.138, crew+.138, 2.17, 2.19, '#9ba5a4', .42, .54);
    s.emit(crew-.146, crew+.146, 1.993, 2.908, '#22231f');
  }
}

// 既存のガラス発光の外縁を消してから、実際の内法に合わせて塗る。
// 扉の丸いゴム縁まで夜間に白く光らせない。
function lightPane(s: Sheet, l: number, r: number, lo: number, hi: number, radius: number, fill: CanvasGradient) {
  const e = s.e;
  s.emit(l-.027,r+.027,lo-.036,hi+.036,'#000');
  e.fillStyle = fill;
  e.beginPath();
  e.roundRect(s.X(l),s.Y(hi),s.X(r)-s.X(l),s.Y(lo)-s.Y(hi),radius*s.H/3);
  e.fill();
}

function passengerWindow(s: Sheet, z: number) {
  const { width, bottom, top, rim } = WINDOW_9000;
  const a = z-width/2, b = z+width/2, l = a+rim, r = b-rim, lo = bottom+rim, hi = top-rim;
  s.rect(a-.012, b+.012, bottom-.013, top+.014, '#999f9e', .47, .53, .056);
  s.rect(a, b, bottom, top, steel(s,bottom,top,['#eef0ea','#899497','#c6cdcb','#e7e9e3']), .36, .69, .05);
  s.rect(l-.017, r+.017, lo-.016, hi+.016, '#454f4e', .51, .24, .036);
  s.glass(l,r,lo,hi,'',.029);
  sideWindow(s,'9000',l,r,lo,hi);
  // 引き違い窓の連窓にはせず、独立した上桟と水切りを各ガラスに付ける。
  s.rect(l+.012,r-.012,hi-.082,hi-.058,'#aeb7b3',.41,.63);
  s.rect(l+.012,r-.012,hi-.098,hi-.082,'rgba(33,42,41,.58)');
  s.rect(l+.018,r-.018,lo+.023,lo+.041,'#9fa8a5',.4,.57);
  lightPane(s,l,r,lo,hi,.029,s.emitGrad(lo,hi,'#b7b7a6','#4c4f4a'));
  s.emit(l, r, hi-.09, hi-.054, '#090908');
  s.emit(l, r, lo+.021, lo+.042, '#050506');
  // 更新車の奥の腰掛け、荷棚、つり革。昼と夜の両方でガラスの向こうに残す。
  const rail = z + .23*Math.sin(z*1.65);
  s.rect(l+.013,r-.013,lo+.05,lo+.157,'rgba(45,50,53,.46)');
  s.emit(l+.013,r-.013,lo+.05,lo+.157,'#3b3937');
  s.rect(l+.04,r-.04,lo+.19,hi-.18,'rgba(112,151,139,.26)',undefined,undefined,.038);
  s.emit(l+.04,r-.04,lo+.19,hi-.18,'#737c74');
  s.rect(l+.018,r-.018,hi-.209,hi-.196,'rgba(50,63,59,.64)');
  s.emit(l+.018,r-.018,hi-.209,hi-.196,'#393e39');
  s.rect(rail-.012,rail+.013,lo+.13,hi-.126,'rgba(42,58,56,.67)');
  s.rect(rail+.003,rail+.012,lo+.13,hi-.126,'rgba(225,231,218,.65)');
  s.emit(rail-.011,rail+.012,lo+.13,hi-.126,'#444741');
  for(const x of [z-.158,z+.158]) {
    s.rect(x-.008,x+.008,hi-.244,hi-.101,'rgba(41,47,51,.81)');
    s.emit(x-.008,x+.008,hi-.244,hi-.101,'#282b29');
    for(const g of [s.c,s.e]) {
      g.beginPath();
      g.ellipse(s.X(x),s.Y(hi-.268),s.X(.032)-s.X(0),s.Y(0)-s.Y(.037),0,0,Math.PI*2);
      g.strokeStyle = g === s.c ? '#939f9a' : '#383b37';
      g.lineWidth = 1.6;
      g.stroke();
    }
  }
  const glint = z+.261*Math.sin(z*6.91);
  s.rect(glint-.034,glint+.033,lo+.042,hi-.097,'rgba(202,223,212,.105)');
}

function vestibule(s: Sheet, z: number) {
  const l = z-width/2, r = z+width/2;
  s.passengerDoor(z, sill, width, top);
  s.rect(l,r,sill,top,steel(s,sill,top,['#565951','#afb6a7','#a9a497','#878078','#363632']),.72,.04);
  // 反対側の閉扉・手すり・床を開口内に描く。戸袋に収まる葉の移動は共通シェーダー。
  s.rect(z-.44,z+.44,1.51,2.824,'#504f49',.64,.10,.036);
  s.rect(z-.416,z+.416,1.53,2.79,'#93917e',.61,.13,.025);
  s.rect(z-.012,z+.012,1.53,2.77,'#55554c');
  for (const d of [-1,1]) {
    const c = z+d*.204;
    s.rect(c-.126,c+.126,2.094,2.681,'#46524c',.54,.1,.044);
    s.rect(c-.11,c+.11,2.126,2.645,steel(s,2.126,2.645,['#8d9e99','#81948b','#556763']),.39,.12,.036);
    const h = z+d*.513;
    s.rect(h-.021,h+.021,1.421,2.878,'#555d58');
    s.rect(h-.010,h+.009,1.426,2.878,'#ccc9b9');
    s.rect(z+d*.566,z+d*.63,sill,top,'#383b39',.53,.24);
  }
  s.rect(l,r,2.87,top,'#464943');
  s.rect(z-.435,z+.435,2.881,2.916,'#d3d2be');
  s.poly([[l,sill],[r,sill],[z+.438,1.51],[z-.438,1.51]],'#746359',.69,.06);
  for(let i=-2;i<=2;i++)s.line(z+i*.17,1.50,z+i*.245,sill,'rgba(65,54,46,.48)',1);
  s.emit(l+.062,r-.062,sill+.02,top-.17,s.emitGrad(sill,top,'#939181','#473f36'));
  s.emit(z-.435,z+.435,2.881,2.916,'#dad7c6');
  s.emit(z-.44,z+.44,1.51,2.824,'#3c3933');
  s.emit(z-.416,z+.416,1.53,2.79,'#877f6b');
  s.emit(z-.012,z+.012,1.53,2.77,'#24231f');
  for (const d of [-1,1]) {
    const c = z+d*.204;
    s.emit(c-.119,c+.119,2.109,2.666,'#3b4846');
    const h = z+d*.513;
    s.emit(h-.021,h+.021,1.421,2.878,'#393933');
    s.emit(h-.010,h+.009,1.426,2.878,'#a8aa99');
  }
}

function doorway(s: Sheet, z: number, open: boolean) {
  const l = z-width/2, r = z+width/2;
  // 固定枠の奥に左右の葉を収める。枠は閉扉・途中・全開で動かない。
  s.rect(l-.060,r+.060,1.101,3.101,'#afb7b7',.43,.6,.155);
  s.rect(l-.047,r+.047,1.117,3.089,'#e0e4df',.37,.65,.14);
  s.rect(l-.032,r+.032,1.126,3.073,'#8a9496',.46,.49,.126);
  s.rect(l-.014,r+.014,1.135,3.06,'#4a5251',.58,.17,.115);
  if (open) vestibule(s,z);
  else {
    s.rect(l,r,sill,top,steel(s,sill,top,['#e7e9e5','#c0cac7','#b7c0bd','#aab3af','#c1c6c3','#bab8b0','#908c86','#b6b9b4']),.41,.59);
    s.rect(z-.026,z+.026,sill,top,'#797f7c',.5,.47);
    s.rect(z-.015,z+.015,sill,top,'#2c3334',.6,.11);
    for (const leaf of [-1,1]) {
      const center = z+leaf*.335, a = center-.20, b = center+.20;
      s.glass(a,b,1.942,2.917,'',.086);
      finishLeafGlazing(s,a,b,1.942,2.917,'9000',leaf);
      s.emit(a-.01,b+.01,1.932,2.93,'#000');
      lightPane(s,a+.025,b-.025,1.975,2.889,.07,s.emitGrad(1.975,2.889,'#a6afa5','#737e75'));
      s.emit(center-.057,center+.057,2.209,2.245,'#362a28');
      s.rect(center-.057,center+.057,2.209,2.245,'rgba(222,224,209,.72)',undefined,undefined,.009);
      s.rect(center-.045,center+.045,2.214,2.24,'rgba(165,54,52,.70)',undefined,undefined,.005);
    }
  }
  s.rect(l-.028,r+.028,1.124,1.145,'#858e8b',.42,.51);
  s.rect(l-.022,r+.022,1.145,sill,'#e1e3da',.37,.55);
}

export function paint9000Side(length: number, head: boolean, open = false): SheetMaps {
  const s = sideSheet(length, 3.84, 2048, 320);
  const layout = layout9000(length, head), { doors, windows } = layout;
  outerPanel(s, length, head, layout);
  windows.forEach(z => passengerWindow(s, z));
  for (const z of doors) doorway(s, z, open);
  return s.textures();
}

// 客室側の妻窓。開口寸法は木目の妻扉の左右が写った車内写真からの推定。
// 平らな妻面だけに取り付け、正面ガラスや、幌が覆う中央の扉には重ねない。
function endPane9000() {
  const path = new Shape();
  path.moveTo(-.45,-.5);
  path.lineTo(.45,-.5); path.quadraticCurveTo(.5,-.5,.5,-.46);
  path.lineTo(.5,.46); path.quadraticCurveTo(.5,.5,.45,.5);
  path.lineTo(-.45,.5); path.quadraticCurveTo(-.5,.5,-.5,.46);
  path.lineTo(-.5,-.46); path.quadraticCurveTo(-.5,-.5,-.45,-.5);
  const part = basePart(new ShapeGeometry(path,3));
  for (let i=0; i<part.uv.length; i++) part.uv[i]+=.5;
  return part;
}
const endPane = endPane9000();

// 隣の車両から見える座席端と窓。左右で反転し、着色と発光に同じ小画像を使う。
export function endLight9000() {
  const [canvas,g] = cv(96,128);
  const shade = g.createLinearGradient(0,0,0,128);
  shade.addColorStop(0,'#344747'); shade.addColorStop(.42,'#637876');
  shade.addColorStop(.75,'#4a6262'); shade.addColorStop(1,'#273b3e');
  g.fillStyle=shade; g.fillRect(0,0,96,128);
  g.fillStyle='#839897'; g.fillRect(1,13,22,73);
  g.fillStyle='#a5b5ab'; g.fillRect(23,13,3,82);
  g.fillStyle='#364749'; g.fillRect(28,10,3,90);
  g.fillStyle='#536a76'; g.fillRect(5,40,16,8);
  g.fillStyle='#394851'; g.beginPath();
  g.moveTo(0,82); g.lineTo(55,108); g.lineTo(96,112); g.lineTo(96,128); g.lineTo(0,128); g.fill();
  g.fillStyle='rgba(205,229,223,.13)'; g.beginPath();
  g.moveTo(0,31); g.lineTo(96,18); g.lineTo(96,58); g.lineTo(0,70); g.fill();
  return canvasTexture(canvas,true);
}

function endWindows(batch: GeoBatch, z: number, end: number) {
  const add = adder(batch);
  for (const side of [-1,1]) {
    const x = side*.927;
    const plane = (offset: number, w: number, h: number) =>
      M(x,2.431,z+end*offset,end===1?0:Math.PI,w,h,1);
    batch.add('paint',endPane,plane(.003,.714,.906),0x848d8f);
    batch.add('paint',endPane,plane(.006,.690,.882),0xccd1ce);
    batch.add('paint',endPane,plane(.009,.665,.858),0x323b3b);
    batch.add('glass',endPane,plane(.012,.627,.820),0xffffff,side===end?[1,0,0,1]:undefined);
    add(x,1.977,z+end*.009,.707,.021,.021,0x8b9696);
  }
}

/** 立体の水切り・扉枠・乗務員室取手は既存の塗装バッチにまとめる。 */
export function add9000SideTrim(batch: GeoBatch, length: number, head: boolean) {
  const add = adder(batch), {doors, windows, crew} = layout9000(length, head);
  if (!head) windowLabels(batch, windows, [7,8], 6);
  for (const end of head ? [1] : [-1,1]) {
    const z = end*length/2;
    endWindows(batch,z,end);
    // 側面から見て連結器の根元が宙に浮かないよう、既存の機械連結部を妻面床下で受ける。
    add(0,.915,z-end*.16,.46,.28,.275,0x3c4243);
    add(0,.771,z-end*.084,.36,.19,.206,0x333638);
    for (const side of [-1,1]) {
      add(side*1.435,2.32,z-end*.019,.043,2.49,.04,0xaeb7b8);
      add(side*1.388,2.235,z+end*.003,.053,2.182,.012,0x8c9494);
    }
    if (!head) endPlates(batch,z,end,end === 1);
  }
  for (const d of [-1,1]) {
    for (const z of windows) {
      add(d*1.453,WINDOW_9000.bottom+.009,z,.019,.021,WINDOW_9000.width-.023,0xb2bab9);
    }
    for (const z of doors) {
      add(d*1.454,sill-.025,z,.036,.026,width+.040,0xb2b9b9);
      for (const side of [-1,1]) add(d*1.452,2.04,z+side*(width/2+.032),.016,1.78,.012,0xb8bdb9);
    }
    // 乗降口の上の小灯と丸い確認器。海側・山側とも車外から見て右へ角形を置く。
    const left = head ? windows[2]+.185 : windows[3]-.185;
    const right = head ? windows[4]+.185 : windows[5]-.185;
    const [round, square] = d < 0 ? [left, right] : [right, left];
    batch.add('paint',P.cyl,M(d*1.455,3.043,round,0,.135,.025,.135,0,Math.PI/2),0x646e71);
    batch.add('paint',P.cyl,M(d*1.471,3.043,round,0,.073,.013,.073,0,Math.PI/2),0xc4ccc6);
    add(d*1.46,3.061,square,.025,.158,.102,0x646a6b);
    add(d*1.476,3.061,square,.012,.117,.058,0xb9c3c1);
    // 客用扉脇の社章は文字面と同様、左右で読む向きを揃える。
    const logo = head ? windows[6]+.762 : d<0 ? doors[0]+1.003 : doors[3]-.992;
    const triangle = (p: V2, q: V2, r: V2, color: number) => batch.addTris('paint',
      [p,q,r].flatMap(([u,v]) => [d*1.455,2.692+v,logo-d*u]),color);
    triangle([-.103,-.018],[-.016,-.018],[.013,.105],0xe66529);
    triangle([-.015,-.018],[.102,-.018],[.021,.083],0xeb9831);
    triangle([-.072,-.028],[.030,-.054],[-.006,-.028],0xb43836);
    add(d*1.453,2.606,logo,.01,.017,.156,0x263d69);
    if (head) {
      add(d*1.458,1.81,crew+.191,.023,.188,.033,0x545d60);
      add(d*1.475,1.81,crew+.191,.021,.143,.024,0xb9c1bf);
      add(d*1.456,1.152,crew,.037,.026,.548,0x999f9e);
    }
  }
}

// 妻側の転落防止板。9501→9001では先の車の板が半段上、9002→9502でも同じ。
// 連結幌とは別に車端へ固定し、曲線で相手の板とすれ違えるよう高さを交互にずらす。
function endPlates(batch: GeoBatch, z: number, end: number, high: boolean) {
  const add = adder(batch);
  for (const side of [-1,1]) for (const y of high ? [1.68,2.31] : [1.365,1.995]) {
    add(side*1.327,y,z+end*.033,.096,.248,.071,0x576062);
    add(side*1.341,y,z+end*.126,.049,.198,.199,0xadb6b9);
    add(side*1.366,y+.086,z+end*.126,.011,.017,.195,0xd3d7d3);
  }
}

// 窓上部の青い標示は各車の和歌山市方。両端のクハで違うため共通の側面画像には焼かない。
// 夜間の発光を遮り、貼り位置が変わってもドアの開閉を妨げない薄い面を塗装バッチに足す。
function windowLabels(batch: GeoBatch, windows: number[], large: number[], small: number) {
  for (const d of [-1,1]) {
    const mark = (z: number, y: number, w: number, h: number, color: number, offset = 0) =>
      batch.add('paint', P.plane, M(d*(1.454+offset),y,z,d*Math.PI/2,w,h,1),color);
    for (const i of [...large, small]) {
      const z = windows[i], scale = i === small ? .67 : 1;
      mark(z,2.662,.33*scale,.16*scale,0x296999);
      mark(z,2.726-(1-scale)*.064,.327*scale,.026*scale,0x51afcd,.001);
      for (let j=-2;j<=2;j++) mark(z+.053*j*scale,2.663,.025*scale,.047*scale,0xc0d6dd,.001);
      mark(z,2.662-.116*scale,.33*scale,.072*scale,0x747b7c);
    }
  }
}

// 先頭車の妻は両端ともローカル+Z。防止板の高さと標示の向き・種類だけを3通りで共用。
const cabTrim = new Map<string,BufferGeometry>();
export function cabTrim9000(length: number, nambaCab: boolean, number: string) {
  const notices = number === '9502' || number === '9510';
  const key = [length, nambaCab, notices].join('/');
  let geo = cabTrim.get(key);
  if (!geo) {
    const batch = new GeoBatch(), { doors, windows } = layout9000(length,true);
    endPlates(batch,length/2,1,nambaCab);
    windowLabels(batch, windows, nambaCab ? [7] : [0], nambaCab ? 6 : 1);
    // 4両の和歌山市方にある客扉脇の掲示。第4扉手前は社章。9512の側面にはない。
    if (notices) for (const d of [-1,1]) for (const z of doors) for (const side of [-1,1]) {
      if (z === doors[3] && side === -1) continue;
      const x = z + side*.827;
      batch.add('paint', P.plane, M(d*1.454,2.718,x,d*Math.PI/2,.292,.35,1),0xd2d2ce);
      batch.add('paint', P.plane, M(d*1.455,2.826,x,d*Math.PI/2,.292,.117,1),0xd36e91);
      batch.add('paint', P.plane, M(d*1.456,2.826,x,d*Math.PI/2,.239,.031,1),0xf2dcde);
      batch.add('paint', P.plane, M(d*1.455,2.692,x,d*Math.PI/2,.238,.033,1),0x8b8b8c);
    }
    geo = batch.geometry('paint')!;
    cabTrim.set(key,geo);
  }
  return geo;
}
