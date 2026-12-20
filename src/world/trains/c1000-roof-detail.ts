import type { GeoBatch } from '../batch';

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
