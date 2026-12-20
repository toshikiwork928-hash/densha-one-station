// 8300系の塗装。写真をテクスチャにせず、反射・車内の見え方を同じUV上に描く。
// 単位はm。左右の側面は同じシートを共有するため、表記は別メッシュに任せる。
import { Y0, cv, faceSheet, sideSheet, type Sheet, type SheetMaps, type V2 } from './common';

export const MARKER_8300 = { x: .99, y: 1.745, width: .355, height: .104 };
export const DOORS_8300 = (head: boolean) => [head ? -6.8 : -7.2, -2.4, 2.4, 7.2];
export const CREW_8300 = .768; // 車端からの中心位置
const BLUE = '#253582', ORANGE = '#ec8b18';
function gradient(s: Sheet, lo: number, hi: number, stops: [number, string][]) {
  const g = s.c.createLinearGradient(0, s.Y(hi), 0, s.Y(lo));
  for (const [t, color] of stops) g.addColorStop(t, color);
  return g;
}

// 正面から縦の隅柱を通って側板に入るところまで、同じ銀塗装を使う。
function silver(s: Sheet,top: number) {
  return gradient(s,Y0,top,[[0,'#e2e5e7'],[.185,'#ccd1d6'],[.52,'#e0e1de'],[.80,'#d9dcdb'],[.93,'#d0d2d2'],[1,'#cbcecf']]);
}

/** 先頭車。窓の奥に仕切り、遮光幕、機器を配置。枠とワイパーは別に立体化。 */
export function paint8300Face(hw: number, top: number): SheetMaps {
  const s = faceSheet(hw, top, 768, 768);
  s.base(silver(s,top),.39,.27);
  for (const sign of [-1,1]) {
    const x = (a:number) => sign*a;
    const corners = (a:number,b:number):V2[] => [[x(.476),1.475],[x(1.192+a),1.475],[x(1.23+a),1.61],
      [x(1.252+a),1.95],[x(1.252+a),3.365],[x(1.244+a),3.441+b],[x(1.212+a),3.501+b],
      [x(1.154+a),3.548+b],[x(1.07+a),3.579+b],[x(.742),3.618+b],[x(.476),3.631+b]];
    s.poly(corners(.014,.016),'#9da4aa',.40,.45);
    s.poly(corners(0,0),'#101420',.38,.15);
    s.rect(x(.49),x(1.23),2.18,3.281,'#252a31',.3,.18,.032);
    s.rect(x(.504),x(1.217),2.21,3.259,'#080f14',.39,.14,.025);
    const win = gradient(s,2.245,3.21,[[0,'#24353a'],[.22,'#34494b'],[.57,'#19282b'],[1,'#0c171e']]);
    s.rect(x(.53),x(1.195),2.245,3.21,win,.097,.145,.016);
    // 仕切り・計器箱のシルエット。窓を均一な青い板にしない。
    for(const [a,b,col] of [[.55,.594,'#415255'],[.63,.653,'#182226'],[.94,.963,'#192629'],[1.136,1.182,'#536668']] as const)
      s.rect(x(a),x(b),2.27,3.19,col);
    s.rect(x(.57),x(1.15),2.29,2.4,'#344448');
    s.rect(x(.56),x(1.17),2.26,2.31,'#101820');
    if(sign>0) {
      s.rect(.96,1.175,2.37,3.15,'#829690',undefined,undefined,.012);
      s.rect(.995,1.12,2.4,2.59,'#425951');
      s.rect(.71,.825,2.39,2.60,'#0c1518');
      s.rect(.72,.815,2.43,2.52,'#45656a');
      s.rect(.88,1.013,2.346,2.508,'#1e2d34');
      s.rect(.897,1.0,2.386,2.477,'#8da19a');
      s.rect(1.123,1.174,2.27,2.58,'#1b2c2d');
      s.rect(.785,.802,2.585,2.623,'#d7a349');
    } else {
      s.rect(-1.186,-.548,2.88,3.197,gradient(s,2.88,3.197,[[0,'#4b5858'],[1,'#82928b']]));
      s.rect(-1.186,-.548,2.87,2.893,'#303e41');
      s.rect(-.97,-.715,2.37,2.76,'#172026',undefined,undefined,.061);
      s.rect(-1.04,-.84,2.34,2.465,'#25383c');
    }
    s.poly([[x(.53),3.209],[x(1.19),3.209],[x(1.19),3.063],[x(.53),2.65]],'rgba(182,208,207,.09)');
    s.rect(x(.53),x(1.195),2.245,2.267,'#47555a');
    s.poly([[x(.48),1.565],[x(1.212),1.565],[x(1.24),1.691],[x(1.249),1.84],[x(1.25),2.005],[x(.48),2.005]],BLUE,.43,.09);
    s.poly([[x(.48),1.474],[x(1.188),1.474],[x(1.212),1.565],[x(.48),1.565]],ORANGE,.41,.04);
    const m=MARKER_8300;
    s.rect(x(m.x-.232),x(m.x+.232),m.y-.089,m.y+.089,'#343650',.32,.12,.09);
    s.rect(x(m.x-.219),x(m.x+.219),m.y-.080,m.y+.080,'#0d1018',.41,.09,.08);
    s.rect(x(.562),x(1.158),3.296,3.535,'#0a0f16',.31,.13,.026);
    // 落ち影・幌座の取り付け穴は立体の縁の内側へ
    s.rect(x(.345),x(.474),1.177,3.321,'#808789',.44,.38,.01);
    s.rect(x(.33),x(.438),1.15,3.332,'#4f5354',.53,.21,.038);
    s.rect(x(.42),x(.489),1.23,3.235,'#aeb6b9',.29,.55,.013);
    for (const y of [1.29,1.55,1.87,2.19,2.49,2.79,3.09]) s.rect(x(.443),x(.46),y,y+.019,'#3c4144');
  }
  s.rect(-.413,.413,1.168,3.32,'#25292c',.47,.21,.076);
  s.rect(-.39,.39,1.20,3.297,gradient(s,1.20,3.297,[[0,'#a3adb1'],[.035,'#ced1d0'],[.6,'#e1e1df'],[1,'#aeb4b6']]),.48,.22,.066);
  s.rect(-.282,.282,2.074,3.042,'#84898c',.39,.41,.019);
  s.rect(-.269,.269,2.09,3.03,'#101519',.34,.17,.019);
  s.rect(-.25,.25,2.108,3.012,gradient(s,2.108,3.012,[[0,'#1f3036'],[.35,'#0f2025'],[1,'#152128']]),.125,.11,.014);
  for(const a of [-.217,-.128,.107,.134]) s.rect(a,a+.024,2.115,3.004,'rgba(152,177,173,.12)');
  s.rect(-.209,.082,2.452,2.891,'#101b21');
  s.rect(-.205,.078,2.498,2.883,'#284544');
  s.rect(-.201,.077,2.758,2.88,'#4e6565');
  s.rect(-.09,-.068,2.494,2.885,'#101719');
  s.rect(-.201,.077,2.583,2.597,'#132328');
  s.poly([[-.248,3.01],[.249,3.01],[.249,2.84],[-.248,2.61]],'rgba(154,188,192,.13)');
  s.rect(-.369,.369,1.207,1.233,'#424345',.52,.14);
  s.rect(-.358,.358,3.412,3.677,'#525e62',.36,.35,.044);
  s.rect(-.349,.349,3.42,3.665,'#0b1016',.32,.11,.036);
  s.rect(-.321,.321,3.455,3.625,'#28333a',.29,.12,.022);
  s.text('8360',-.966,1.911,.135,'#f4f5eb',700);
  return s.textures();
}

/** 窓の中の吊手・奥側の窓。外側のサッシ、黒いゴム、奥のガラスを描き分ける。 */
function sideWindow(s:Sheet, a:number, b:number, low:number, high:number, wide:boolean) {
  const c=(a+b)/2, rad=wide?.085:.061;
  s.rect(a-.044,b+.044,low-.048,high+.045,'#d6d8d7',.27,.56,rad+.038);
  s.rect(a-.031,b+.031,low-.023,high+.04,'#363839',.42,.22,rad+.027);
  s.rect(a-.016,b+.016,low-.008,high+.018,'#162022',.39,.10,rad+.012);
  s.rect(a,b,low,high,gradient(s,low,high,[[0,'#22312d'],[.2,'#789484'],[.62,'#586d62'],[.9,'#2b433f'],[1,'#1f302d']]), .104,.16,rad);
  s.emit(a,b,low+.018,high-.014,s.emitGrad(low,high,'#ffe6bd','#635c50'));
  const lo=low+.097, hi=high-.133;
  s.rect(a+.037,b-.043,lo,hi,'#31423f',undefined,undefined,.035);
  s.rect(a+.06,b-.06,lo+.022,hi-.02,gradient(s,lo,hi,[[0,'#9eb5a4'],[.47,'#667c6e'],[1,'#395650']]),undefined,undefined,.024);
  for (const y of [hi-.03,hi-.12,lo+.08]) s.rect(a+.022,b-.018,y,y+.013,'#243736');
  if (wide) {
    for (let x=a+.22; x<b-.07; x+=.32) {
      s.rect(x-.009,x+.009,high-.162,high-.04,'#cad0bb');
      s.rect(x-.032,x+.032,high-.186,high-.142,'#c2ccba',undefined,undefined,.018);
      s.rect(x-.016,x+.016,high-.17,high-.151,'#567065');
    }
    for(const x of [a+.2,c+.11,b-.19]) s.rect(x-.02,x+.02,lo,hi,'#2a423f');
    s.rect(c-.03,c+.03,low,high,'#192527',.35,.15);
    s.rect(c-.015,c+.015,low+.005,high-.005,'#96a39c',.35,.55);
    s.emit(c-.02,c+.02,low,high,'#191d1e');
  } else {
    s.rect(a+.06,a+.103,lo,hi,'#2d4240');
  }
  // 位置の異なる縦の写り込みをガラスだけに重ねる。
  const offset=.17+.47*(.5+.5*Math.sin(c*29));
  const strip=a+(b-a)*offset;
  s.rect(strip,strip+(b-a)*.06,low+.022,high-.028,'rgba(194,211,207,.135)');
  s.rect(strip+(b-a)*.083,strip+(b-a)*.092,low+.026,high-.03,'rgba(205,225,218,.15)');
  s.poly([[a+.015,high-.058],[b-.017,high-.058],[b-.017,high-.18],[a+.015,high-.4]],'rgba(203,229,222,.14)');
}

/** 帯の外周と青／橙の境界。先頭の斜めから後方の水平面まで同じ境界を使う。 */
function upperBand8300(L:number,head:boolean) {
  const h=L/2, left=-h-.1, right=h+.1, slope=.57;
  const edge=(start:number,lo:number,hi:number):V2[]=>head
    ? [[left,lo],[start,lo],[start+slope*(hi-lo),hi],[right,hi]]
    : [[left,hi],[right,hi]];
  const start=-h+CREW_8300+.47;
  return {
    lower:edge(start,1.475,3.234),
    shared:edge(start,1.565,3.303),
    upper:edge(start-.175,2.006,3.47),
  };
}

function paintUpperBand8300(s:Sheet,L:number,head:boolean) {
  const {lower,shared,upper}=upperBand8300(L,head);
  // 青と橙の2領域は shared を共有。別々のパスを銀地に重ねると、
  // 斜めのアンチエイリアス部分で銀が漏れるため、外周だけを最後に1回合成する。
  const outline=[...lower,...upper.slice().reverse()];
  const [layer,ink]=cv(s.W,s.H);
  const path=(ps:readonly V2[],color:string)=>{
    ink.fillStyle=color;
    ink.beginPath();
    for(const [i,[z,y]] of ps.entries()) {
      if(i===0) ink.moveTo(s.X(z),s.Y(y));
      else ink.lineTo(s.X(z),s.Y(y));
    }
    ink.closePath(); ink.fill();
  };
  ink.fillStyle=BLUE;
  ink.fillRect(0,0,s.W,s.H);
  path([...shared,[L/2+.1,Y0-.1],[-L/2-.1,Y0-.1]],ORANGE);
  ink.globalCompositeOperation='destination-in';
  path(outline,'#fff');
  s.c.drawImage(layer,0,0);
  // 2色の粗さ・金属度は従来と同じ値なので、外周で1面としてマスクする。
  s.poly(outline,'rgba(0,0,0,0)',.42,head ? .13 : .12);
}

export function paint8300Side(L:number, top:number, head:boolean, open:boolean): SheetMaps {
  const s=sideSheet(L,top,2048,320), h=L/2, crew=-h+CREW_8300;
  // 腰板の絞りに空・沿線・道床の色を縦方向に分ける。継ぎ目は塗装よりも下に置く。
  s.base(gradient(s,Y0,top,[[0,'#8d9194'],[.095,'#e1e3e4'],[.17,'#d3d7d8'],[.23,'#b3b9bd'],
    [.40,'#b2b6b6'],[.52,'#888d8c'],[.60,'#8e908c'],[.66,'#c2c1ba'],[.75,'#c7c7c2'],
    [.813,'#a3a49d'],[.857,'#6e6762'],[.916,'#817872'],[.989,'#b0aba1'],[1,'#514c49']]),.41,.49);
  s.rect(-h,h,3.61,top,'#949897',.56,.32);
  s.rect(-h,h,3.50,3.54,'#ecedeb',.33,.33);
  s.rect(-h,h,3.47,3.495,'#6d767a',.51,.25);
  for(let z=-h+.315;z<h;z+=1.16) {
    s.rect(z,z+.009,1.08,3.48,'rgba(30,26,23,.18)');
    s.rect(z+.012,z+.024,1.08,3.48,'rgba(250,246,232,.16)');
  }
  for(let i=1;i<176;i++) {
    const y=Y0+(i*29%177)*.0136;
    s.rect(-h,h,y,y+.006,i%2?'rgba(253,250,240,.042)':'rgba(40,37,31,.043)');
  }
  paintUpperBand8300(s,L,head);
  // 先頭の丸みは前面と同色にしてUV境界を隠す
  if(head) s.rect(-h,-h+.455,Y0,top,silver(s,top),.39,.27);
  const start=head?-.278*L+.57:-h;
  s.rect(start,h,1.649,1.731,BLUE,.39,.14);
  s.rect(start,h,1.566,1.645,ORANGE,.39,.14);
  const doors=DOORS_8300(head);
  for (let i=1;i<doors.length;i++) {
    const z=(doors[i-1]+doors[i])/2;
    sideWindow(s,z-.91,z+.91,2.018,2.965,true);
  }
  for(const side of head?[1]:[-1,1]) {
    const z=side*(h-.90);
    sideWindow(s,z-.438,z+.438,2.018,2.965,false);
  }
  const skin=gradient(s,1.16,3.062,[[0,'#edeae2'],[.075,'#c9cccb'],[.31,'#9a9d9b'],[.5,'#7a807e'],
    [.56,'#999b93'],[.67,'#75756c'],[.72,'#56514a'],[.80,'#463b33'],[.89,'#645c54'],[1,'#a19c91']]);
  for(const z of [...doors,...(head?[crew]:[])]) {
    const dbl=z!==crew, w=dbl?.65:.32, a=z-w, b=z+w;
    s.rect(a-.032,b+.032,1.116,3.096,'#c6c9c9',.38,.39,.037);
    s.rect(a-.019,b+.019,1.132,3.082,'#272726',.51,.13,.024);
    if(open && dbl) {
      s.passengerDoor(z,1.16,2*w,3.05);
      s.rect(a,b,1.16,3.05,gradient(s,1.16,3.05,[[0,'#b2ad90'],[.11,'#2c2a28'],[.82,'#151b20'],[1,'#53545a']]),.72,0);
      s.rect(a+.15,b-.15,1.83,2.72,'#424846',.62,.05,.033);
      s.rect(a+.17,b-.17,1.85,2.7,'#202b2a',.39,.11,.018);
      s.rect(z-.019,z+.019,1.37,2.84,'#6d6b63');
      s.rect(a+.03,b-.03,1.225,1.28,'#b1a992');
      s.rect(a+.03,b-.03,2.97,3.03,'#d9d6c8');
      for(const d of [a,b-.075]) s.rect(d,d+.075,1.153,3.05,skin,.36,.55);
      s.emit(a+.075,b-.075,1.285,3.03,s.emitGrad(1.285,3.03,'#ffffff','#5f594e'));
    } else {
      s.rect(a+.021,b-.021,1.16,3.042,skin,.395,.48);
      if(dbl) {
        s.rect(z-.024,z+.019,1.16,3.05,'#1e2022');
        s.rect(z+.02,z+.031,1.16,3.05,'#e1e4de');
        for(const side of [-1,1]) {
          const c=z+side*.317;
          sideWindow(s,c-.17,c+.17,1.98,2.916,false);
        }
      } else {
        sideWindow(s,z-.158,z+.158,2.045,2.932,false);
        s.rect(a+.098,a+.224,1.265,1.39,'#383b3e',.54,.02);
        for(let j=0;j<3;j++) s.rect(a+.104,a+.218,1.28+j*.036,1.292+j*.036,'#a3a5a5');
        s.rect(b-.12,b-.06,1.72,1.87,'#373b3c');
      }
    }
    s.rect(a-.01,b+.01,1.133,1.159,'#ede9df',.26,.67);
    s.rect(a-.019,b+.019,3.04,3.072,'#282826');
  }
  s.rect(head?-h+.45:-h,h,Y0,1.075,'#343538',.55,.19);
  s.rect(head?-h+.45:-h,h,1.077,1.089,'#c7c4bc',.28,.38);
  return s.textures();
}
