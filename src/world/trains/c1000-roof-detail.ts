import { M, P, type GeoBatch } from '../batch';
import { adder } from './common';

// 1002F 全6両の海・山側実写、および1010F先頭の実写に基づく。
// パンタ付きも同じ長さの一体カバー。3つの通風区画と間の2区画は細い継ぎ目で描く。
// https://railfile.jp/nankai/formation/2024/07/1002f.html
// https://railfile.jp/nankai/formation/2024/07/1502f.html
// https://2nd-train.net/formations/data/id/6426/
export function add1000Cooler(b: GeoBatch, length: number, roof: number) {
  type P = [number, number, number];
  const half = length * .279;
  // 屋根からの高さ、半幅、両端の後退量。
  const rings = [
    [-.034, .90, 0], [.016, .90, 0], [.074, .884, .022],
    [.321, .760, .262], [.374, .699, .344],
  ];
  const quad = (a: P, d: P, e: P, f: P, color: number) =>
    b.addTris('paint', [...a, ...d, ...e, ...a, ...e, ...f], color);
  const shape = rings.map(([y, w, end]) => {
    const l = half - end;
    return [[w, roof+y, l], [w, roof+y, -l], [-w, roof+y, -l], [-w, roof+y, l]] as P[];
  });
  const colors = [0x636968, 0xb9bdb9, 0xc9cbc5, 0xdcddd6];
  for (let j=1; j<shape.length; j++) for (let i=0; i<4; i++) {
    const n = (i+1)%4;
    quad(shape[j-1][i], shape[j-1][n], shape[j][n], shape[j][i], colors[j-1]);
  }
  // 屋根は側面へ向けて下がる。外装下端を車体へ重ね、斜め下や
  // 隣の運転台の高さから見ても、カバー下を光が通らないようにする。
  const lower: P[] = shape[0].map(([x, , z]) => [x, roof - .108, z]);
  for (let i = 0; i < 4; i++) {
    const n = (i + 1) % 4;
    quad(lower[i], lower[n], shape[0][n], shape[0][i], 0x757b7a);
  }
  quad(lower[3], lower[2], lower[1], lower[0], 0x757b7a);

  const top = shape[4];
  quad(top[0], top[1], top[2], top[3], 0xd3d4cd);

  // 一枚の面の上の継ぎ目。カバーそのものを分割せず、屋根の線を途切れさせない。
  const seamAt = [.229, .429, .642, .778];
  const zAt = (part: number) => (part*2-1)*half;
  for (const part of seamAt) {
    const z = zAt(part), t = .010;
    for (const side of [-1, 1]) {
      for (let j=1; j<rings.length; j++) {
        const [y0,w0] = rings[j-1], [y1,w1] = rings[j];
        const x0 = side*(w0+.002), x1 = side*(w1+.002);
        quad([x0,roof+y0,z+side*t], [x0,roof+y0,z-side*t],
          [x1,roof+y1,z-side*t], [x1,roof+y1,z+side*t], 0x737976);
      }
    }
    const w = rings[4][1] + .002, y = roof+rings[4][0]+.002;
    quad([w,y,z+t], [w,y,z-t], [-w,y,z-t], [-w,y,z+t], 0x838884);
  }

  const pane = (side: number, z: number, w: number, a: number, d: number, c: number, lift=0) => {
    const pos = (h: number, v: number): P =>
      [side*(.884+(.760-.884)*(h-.074)/(.321-.074)+.003+lift), roof+h, v];
    const lead=z+side*w/2, tail=z-side*w/2;
    quad(pos(a,lead),pos(a,tail),pos(d,tail),pos(d,lead),c);
  };
  const grilleAt = [.038,.084,.199,.449,.498,.619,.806,.913,.961];
  for (const side of [-1, 1]) {
    // 写真の各通風区画：大窓×2、小窓×1。左右は同じ車体座標に固定。
    for (const [i, f] of grilleAt.entries()) {
      const z = zAt(f), w = i === 2 || i === 5 || i === 6 ? .37 : .46;
      pane(side,z,w,.129,.292,0x92958e);
      pane(side,z,w-.052,.152,.271,0x414746,.0015);
      for (const h of [.17,.197,.224,.251]) pane(side,z,w-.061,h,h+.006,0x666b64,.003);
    }
    for (const f of [.301,.709]) {
      const z = zAt(f);
      pane(side,z,.37,.091,.249,0x93958e);
      pane(side,z,.32,.103,.224,0x494d47,.0015);
      pane(side,z,.115,.113,.208,0x7e8279,.003);
      pane(side,z,.055,.127,.184,0x494d48,.004);
    }
  }
}

// 狭幅車1002・1302・1032・1031の屋上。架線の高さはゲームの5.226mを保つ。
// 網状の印刷ではなく、関節と舟を2本の上枠で結ぶ。xは車体幅方向、zは長手方向。
export function add1000Collectors(b: GeoBatch, roof: number, centers: readonly number[]) {
  const box=adder(b);
  const rail=(x:number,y:number,z:number,y2:number,z2:number,w:number,c:number)=>
    box(x,(y+y2)*.5,(z+z2)*.5,w,Math.hypot(y2-y,z2-z),w,c,Math.atan2(z2-z,y2-y));
  const steel=0x505456, dark=0x383c42, light=0x979795;
  const base=roof+.244, knee=roof+.88, crown=5.12;
  for(const z of centers){
    // 屋根板を貫く台座、碍子とその上の台枠。太いばねは左右の端に置く。
    for(const side of [-1,1]){
      const x=side*.464;
      box(x,roof+.015,z,.133,.079,1.43,0x717474);
      box(x,base-.079,z,.107,.081,1.36,0x66686b);
      b.add('paint',P.cyl,M(side*.526,base-.030,z,0,.103,.77,.103,Math.PI/2),0x606467);
      for(const f of [-.21,0,.21])box(side*.572,base-.03,z+f,.019,.073,.022,0x797d82);
      for(const sign of [-1,1]){
        const pad=z+sign*.548, mount=z-sign*.323, elbow=z+sign*.759, armX=x+sign*.023;
        b.add('paint',P.cyl6,M(x,roof+.087,pad,0,.124,.137,.124),0xa89d90);
        for(const h of [.067,.117])box(x,roof+h,pad,.157,.018,.157,0xb4aa9f);
        box(x,base-.022,pad,.123,.086,.126,steel);
        box(side*.534,base-.027,z+sign*.364,.122,.116,.037,0x77797a);
        // 下枠は互いにずらして交差。肘の軸から舟支えの下までを平行な線で結ぶ。
        rail(armX,base,mount,knee,elbow,.044,steel);
        rail(armX,knee+.026,elbow,crown,z,.027,dark);
        rail(armX,knee-.033,elbow,crown-.059,z,.019,steel);
        b.add('paint',P.cyl,M(armX,knee,elbow,0,.094,.111,.094,0,Math.PI/2),steel);
        box(armX,crown-.013,z+sign*.125,.037,.219,.029,dark);
      }
      box(x,crown+.026,z,.077,.095,.30,0x515659);
      box(x,crown-.044,z,.085,.064,.231,0x74787b);
    }
    for(const sign of [-1,1]){
      box(0,base,z+sign*.323,1.08,.067,.071,steel);
      const shoe=z+sign*.095;
      box(0,crown+.085,shoe,1.77,.042,.055,0x3a3d40);
      for(const s of [-1,1])box(s*.98,crown+.045,shoe,.23,.032,.045,0x595d60,0,0,-s*.38);
    }
  }
  if(centers.length!==2)return;
  // 両端の機器は形も大きさも違う。難波寄りは縦長、和歌山市寄りは横長。
  const [a,d]=centers, small=a-1.745, large=d+2.007;
  box(0,roof+.044,small,.175,.127,.151,steel);
  box(0,roof+.225,small,.252,.274,.218,0xb4b1aa);
  box(0,roof+.37,small,.267,.036,.241,0x7e7f7e);
  box(0,roof+.129,large,.484,.059,.704,0x636362);
  box(0,roof+.209,large,.436,.115,.603,0xbdb7ae);
  box(0,roof+.296,large-.274,.348,.121,.126,0x988577);
  box(0,roof+.349,large-.274,.374,.035,.145,0xb2aca5);
  for(const dir of [-1,1])box(0,roof+.051,large+dir*.196,.41,.131,.14,0x706d69);
  for(const s of [-1,1]){
    for(const f of [-.037,.046])box(s*.127,roof+.287,small+f,.009,.085,.031,0x545659);
    box(s*.129,roof+.207,small,.014,.194,.012,0x836250);
    box(s*.128,roof+.145,small,.011,.027,.193,0x847d73);
    for(const dir of [-1,1])box(s*.233,roof+.198,large+dir*.259,.04,.224,.049,0x6b6864);
    box(s*.233,roof+.192,large,.034,.056,.463,light);
    box(s*.235,roof+.249,large,.041,.041,.462,0xd0cbc0);
    rail(s*.205,roof+.178,large+.331,roof+.134,large+.396,.031,steel);
    rail(s*.205,roof+.134,large+.396,roof-.016,large+.446,.031,steel);
    // 側面に見える短い導線。屋根上の裏側の配線までは推定しない。
    const x=s*.307;
    for(const [start,end] of [[small+.089,a-.59],[d+.59,large-.31]]){
      rail(x,roof-.013,start,roof+.077,start+.216,.024,dark);
      rail(x,roof+.077,start+.216,roof+.051,end-.152,.024,dark);
      rail(x,roof+.051,end-.152,roof-.013,end,.024,dark);
    }
  }
}
