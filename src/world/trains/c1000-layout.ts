// 南海1000系狭幅車。写真の測点は docs/fleet/1000/observed.csv と panorama.csv。
// 営業列車と車種を決めるのは既存の路線データ。ここでは向きの決まったユニットにだけ番号を付ける。
export const HALF_1000 = 1.372;
// 1002号は裾から雨樋まで約138px、冷房装置下まで約146px。屋根頂部のゲーム座標。
export const ROOF_1000 = 3.61;
export const numberHeight1000 = 1.285;
// 1502・1032の斜め写真で読める数字の幅は前面の幅の約11%。透明な余白は別。
export const frontNumber1000 = { x: -.979, y: 1.813, width: .342, height: .087 } as const;

const units = {
  '1002F': ['1002','1802','1302','1602','1102','1502'],
  '1032F': ['1032','1702'],
  '1001F': ['1001','1801','1301','1601','1101','1501'],
  '1031F': ['1031','1701'],
} as const;
type Unit = keyof typeof units;
export type Stock1000 = { unit: Unit; number: string };

export function stock1000(count: number, index: number, nambaFirst: boolean, player: boolean): Stock1000 | undefined {
  const unit = count === 6 ? player ? '1002F' : '1001F'
    : count === 2 ? player ? '1032F' : '1031F' : undefined;
  if (!unit || index < 0 || index >= count) return;
  return { unit, number: units[unit][nambaFirst ? index : count-1-index] };
}

/** 両先頭は運転台を左、中間車は難波を左にそろえ、外板の両端を40と1160に正規化。 */
export function layout1000(length: number, cab: boolean) {
  const z = (x: number) => (x-600)*length/1120;
  const span = (w: number) => w*length/1120;
  return {
    doors: (cab ? [198,467.25,737,1006.5] : [195,465,735.5,1006]).map(z),
    doorWidth: span(73),
    pairs: (cab ? [332.75,602,872] : [330,600.5,871]).map(z),
    ends: (cab ? [1113] : [88,1113]).map(z),
    paneWidth: span(53.5), mullion: span(3),
    crew: z(92), crewWidth: span(32), brand: z(282),
    number: z(cab ? 602.5 : 600), numberWidth: span(29.6),
    waistStart: cab ? z(310) : -length / 2,
  };
}
