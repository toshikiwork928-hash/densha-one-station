// 補正前の namba.json には、阪神高速6号大和川線のトンネルと鉄砲の取付部が、
// 高架道路として収録されている。現地では南海本線の下を通るため地上には描かない。
// OSM（元の注釈を持つ way 779031904 / 786043691 と鉄砲の連絡路）と阪神高速の施工記録:
// https://www.hanshin-exp.co.jp/company/torikumi/useful/yamatogawa/album_yamato_06.html
// 元データ座標で端点・幅・頂点数を照合する。更新データや、並走する15号堺線には波及させない。
type HighwayRow = (number | number[])[];
const legacyUnderground = new Set([
  '7|48|2105.3,-325.7,0|2122.8,187.8,12',
  '7|42|2103.9,65.5,12|2097.2,-325.7,0',
  '10|24|2096.7,-460.8,12|2128.1,344.6,12',
  '10|24|2122.8,347.8,12|2090.1,-383.2,12',
]);
export function nambaSurfaceHighways(rows: HighwayRow[]): HighwayRow[] {
  return rows.filter(([width, points]) => {
    const pts = points as number[];
    const forward = `${width}|${pts.length}|${pts.slice(0,3)}|${pts.slice(-3)}`;
    const reverse = `${width}|${pts.length}|${pts.slice(-3)}|${pts.slice(0,3)}`;
    return !legacyUnderground.has(forward) && !legacyUnderground.has(reverse);
  });
}
