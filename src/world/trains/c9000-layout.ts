// 更新車。RailFile 9501・9509・9511編成の両側面を車体端間1120pxで照合。
// 比較値と写真は docs/9000/README.md。長さは模型の座標で、実車の公称寸法ではない。
// 先頭車は運転台側、中間車は難波方がローカル -Z。両側で同じ座標を使う。
export const DOOR_9000 = {width: 1.26, sill: 1.16, top: 3.04};
export const WINDOW_9000 = {width: .86, bottom: 1.97, top: 2.89, rim: .034};

export function layout9000(length: number, head: boolean) {
  const z = (px: number) => length * (px / 1120 - .5);
  const doors = (head ? [210, 468, 726, 984] : [146, 405, 664.5, 924]).map(z);
  // クハは運転台直後と妻寄りに1枚ずつ。モハ・サハは和歌山市方のみ2枚。
  // 各戸袋の奥に独立したサッシを置き、2枚の間にも外板を残す。
  const windows = (head
    ? [108, 312, 366, 570, 624, 828, 882, 1086]
    : [44, 248.5, 302.5, 507.5, 562, 767, 821.5, 1026.5, 1080.5]).map(z);
  return {
    doors, windows, crew: z(48.5),
    display: windows[head ? 3 : 4],
    plate: (windows[3] + windows[4]) / 2,
    brand: z(305),
  };
}

// 運行日ごとの車両指定は持たないため、側面を照合した3編成を代表にする。
// 同形式の4+4では和歌山市方、サザン自由席では12000系の隣を9509編成とする。
const six = ['9511', '9011', '9812', '9013', '9014', '9512'];
const four = ['9501', '9001', '9002', '9502'];
const secondFour = ['9509', '9009', '9010', '9510'];
export function number9000(cars: number, index: number, nambaFirst: boolean, second: boolean) {
  const stock = cars === 6 ? six : second ? secondFour : four;
  // 一両のアイコンや検査用の短いユニットも、外向きの運転台で番号を選ぶ。
  const i = nambaFirst ? index : cars - 1 - index;
  if (cars === 1) return stock[nambaFirst ? 0 : stock.length-1];
  return stock[i === cars-1 ? stock.length-1 : i];
}
