// Rough visual limits, not actual riders per train. See docs/platform-boarding.md
// for the station groupings, source year and assumptions. A short or obstructed
// platform and a short dwell can only reduce these numbers.
const ordinary = { waiting: 6, board: 4, alight: 1 };
const limits = new Map<string, typeof ordinary>();
function group(names: string, waiting: number, board: number, alight: number) {
  for (const name of names.split(' ')) limits.set(name, { waiting, board, alight });
}

group('紀伊神谷 極楽橋 高野下 孝子 九度山 和歌山港', 2, 1, 1);
group('粉浜 浜寺公園 松ノ浜 和泉大宮 蛸地蔵 二色浜 鶴原 井原里 吉見ノ里 岡田浦 鳥取ノ荘 箱作 淡輪 みさき公園 紀ノ川', 5, 3, 1);
group('住ノ江 七道 石津川 北助松 春木 岸和田 貝塚 和歌山市 りんくうタウン', 8, 5, 1);
group('堺 羽衣 泉大津 泉佐野 関西空港', 10, 7, 2);
group('なんば 新今宮 天下茶屋', 12, 8, 2);

export function platformDemand(station: string) {
  return limits.get(station) ?? ordinary;
}
