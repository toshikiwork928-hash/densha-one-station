// 路線レジストリ
import type { Route } from './types';
import { sakuragaoka } from './routes/sakuragaoka';
import { shiokaze, shiokazeUp } from './routes/shiokaze';
import { mountain, mountainUp } from './routes/mountain';
import { kishiwada, kishiwadaUp } from './routes/kishiwada';
import { izumisano, izumisanoUp } from './routes/izumisano';
import { izumisanoMisaki, izumisanoMisakiUp } from './routes/izumisano-misaki';
import { through, throughUp } from './routes/through';
import { namba, nambaUp } from './routes/namba';
import { misakiWakayamako, misakiWakayamakoUp } from './routes/misaki-wakayamako';
import { airport, airportThrough } from './routes/airport';
import { nambaIzumisano, izumisanoNamba, izumisanoWakayamako, izumisanoWakayamakoUp, nambaKishiwada, kishiwadaNamba, sakaiIzumisano, izumisanoSakai } from './routes/mainline-long';
import { airportInbound, airportUp, airportThroughUp, airportOutbound } from './routes/airport-inbound';

export const ROUTES: Record<string, Route> = { [nambaIzumisano.id]: nambaIzumisano, [izumisanoNamba.id]: izumisanoNamba, [sakuragaoka.id]: sakuragaoka, [shiokaze.id]: shiokaze, [shiokazeUp.id]: shiokazeUp, [mountain.id]: mountain, [mountainUp.id]: mountainUp,
  [kishiwada.id]: kishiwada, [kishiwadaUp.id]: kishiwadaUp, [izumisano.id]: izumisano, [izumisanoUp.id]: izumisanoUp, [through.id]: through, [throughUp.id]: throughUp, [namba.id]: namba, [nambaUp.id]: nambaUp,
  [izumisanoMisaki.id]: izumisanoMisaki, [izumisanoMisakiUp.id]: izumisanoMisakiUp,
  [misakiWakayamako.id]: misakiWakayamako, [misakiWakayamakoUp.id]: misakiWakayamakoUp,
  [izumisanoWakayamako.id]: izumisanoWakayamako, [izumisanoWakayamakoUp.id]: izumisanoWakayamakoUp,
  [nambaKishiwada.id]: nambaKishiwada, [kishiwadaNamba.id]: kishiwadaNamba, [sakaiIzumisano.id]: sakaiIzumisano, [izumisanoSakai.id]: izumisanoSakai,
  [airportUp.id]: airportUp, [airportThroughUp.id]: airportThroughUp, [airportOutbound.id]: airportOutbound,
  [airport.id]: airport, [airportThrough.id]: airportThrough, [airportInbound.id]: airportInbound };
/** 方向の切替（下り ↔ 上り）。タイトルの方向ボタン用 */
export const ROUTE_DIRS: { id: string; label: string; desc: string }[] = [
  { id: shiokaze.id, label: '上り', desc: '泉大津 → 堺' },
  { id: shiokazeUp.id, label: '下り', desc: '堺 → 泉大津' },
];
/** 路線（線区）の一覧。メインメニューの路線選択用。dirs[0] が既定の方向。山岳線は route/routes/ に追加して登録する */
export interface DirEntry { id: string; label: string; desc: string }
/** 区間（同じ線区を複数の路線データに分けたもの）。dirs[0] が既定の方向 */
export interface SectionEntry { id: string; name: string; desc: string; dirs: DirEntry[] }
/** dirs = 線区の全方向（区間があれば全区間の方向を連結）。sections があればメニューで区間 → 方向の順に選ぶ */
export interface LineEntry { id: string; name: string; desc: string; theme: 'coast' | 'mountain'; dirs: DirEntry[]; sections?: SectionEntry[] }
/** 南海本線の区間（難波側から） */
const NANKAI_SECTIONS: SectionEntry[] = [
  { id: 'north', name: 'なんば〜泉佐野', desc: '堺・泉大津・岸和田経由',
    dirs: [{ id: nambaIzumisano.id, label: '下り', desc: 'なんば → 泉佐野' }, { id: izumisanoNamba.id, label: '上り', desc: '泉佐野 → なんば' }] },
  // 以下は既存コース。旧設定の読み込みと専用便のために残す。
  {
    id: 'sakai-namba', name: '堺〜難波', desc: '9駅・9.8km。大和川橋梁、住ノ江からの複々線と車庫、高野線と並ぶ4線、終点は頭端式の難波（種別ごとに番線が違う）',
    dirs: [{ id: namba.id, label: '上り', desc: '堺 → なんば' }, { id: nambaUp.id, label: '下り', desc: 'なんば → 堺' }],
  },
  { id: 'namba-kishiwada', name: 'なんば〜岸和田', desc: '堺・泉大津経由の通し運転・26.0 km',
    dirs: [{ id: nambaKishiwada.id, label: '下り', desc: 'なんば → 岸和田' }, { id: kishiwadaNamba.id, label: '上り', desc: '岸和田 → なんば' }] },
  { id: 'sakai-izumisano', name: '堺〜泉佐野', desc: '泉大津・岸和田経由の通し運転・24.2 km',
    dirs: [{ id: sakaiIzumisano.id, label: '下り', desc: '堺 → 泉佐野' }, { id: izumisanoSakai.id, label: '上り', desc: '泉佐野 → 堺' }] },
  { id: 'izumiotsu-sakai', name: '堺〜泉大津', desc: '10駅・10.6km。高架駅、路面電車跨線橋、鉄橋と支線', dirs: ROUTE_DIRS },
  {
    id: 'izumiotsu-kishiwada', name: '泉大津〜岸和田', desc: '5駅・5.6km。大津川を渡って地上へ、高架の屋内駅・岸和田。空港急行・特急ラピートβ・特急サザン',
    dirs: [
      { id: kishiwada.id, label: '下り', desc: '泉大津 → 岸和田' },
      { id: kishiwadaUp.id, label: '上り', desc: '岸和田 → 泉大津' },
    ],
  },
  {
    id: 'sakai-kishiwada', name: '堺〜岸和田（通し）', desc: '14駅・16.2km。2区間の通し。特急ラピートβ・特急サザンは堺〜岸和田ノンストップ',
    dirs: [
      { id: throughUp.id, label: '下り', desc: '堺 → 岸和田' },
      { id: through.id, label: '上り', desc: '岸和田 → 堺' },
    ],
  },
  {
    id: 'kishiwada-izumisano', name: '岸和田〜泉佐野', desc: '7駅・8.0km。貝塚の待避線と泉佐野の3面4線。普通・急行・空港急行・サザン・ラピートβ',
    dirs: [{ id: izumisano.id, label: '下り', desc: '岸和田 → 泉佐野' }, { id: izumisanoUp.id, label: '上り', desc: '泉佐野 → 岸和田' }],
  },
  {
    id: 'izumisano-wakayamako', name: '泉佐野〜和歌山市・和歌山港', desc: 'みさき公園経由。和歌山市まで30.2 km、和歌山港まで33.0 km。和歌山港行きは夕方の特急サザン、和歌山港発は夜の急行・特急サザンで選べます。',
    dirs: [{ id: izumisanoWakayamako.id, label: '下り', desc: '泉佐野 → 和歌山市・和歌山港' }, { id: izumisanoWakayamakoUp.id, label: '上り', desc: '和歌山市・和歌山港 → 泉佐野' }],
  },
  {
    id: 'izumisano-misaki', name: '泉佐野〜みさき公園', desc: '10駅・17.9km。泉佐野の3面4線から、海沿いと山あいを南へ。普通・急行・特急サザン。時間帯別の平日ダイヤと尾崎での待避を収録',
    dirs: [{ id: izumisanoMisaki.id, label: '下り', desc: '泉佐野 → みさき公園' }, { id: izumisanoMisakiUp.id, label: '上り', desc: 'みさき公園 → 泉佐野' }],
  },
  {
    id: 'misaki-wakayamako', name: 'みさき公園〜和歌山港', desc: '6駅・15.1km。孝子越えの山あいのトンネル、紀ノ川橋梁、和歌山市、終点の和歌山港（築堤上の島式ホーム）。普通・急行・特急サザン',
    dirs: [{ id: misakiWakayamako.id, label: '下り', desc: 'みさき公園 → 和歌山港' }, { id: misakiWakayamakoUp.id, label: '上り', desc: '和歌山港 → みさき公園' }],
  },
];
/** 北側の上下と旧コースの内部順序 */
const LEGACY_ORDER = ['north', 'izumiotsu-sakai', 'izumiotsu-kishiwada', 'sakai-kishiwada', 'kishiwada-izumisano', 'sakai-namba', 'izumisano-misaki', 'misaki-wakayamako', 'namba-kishiwada', 'sakai-izumisano', 'izumisano-wakayamako'];
const AIRPORT_SECTIONS: SectionEntry[] = [
  { id: airportInbound.id, name: 'なんば〜関西空港', desc: '本線・空港線の通し運転・42.8 km',
    dirs: [{ id: airportInbound.id, label: '上り', desc: '関西空港 → なんば' }, { id: airportOutbound.id, label: '下り', desc: 'なんば → 関西空港' }] },
  { id: airportThrough.id, name: '岸和田〜関西空港', desc: '泉佐野経由の通し運転・16.8 km',
    dirs: [{ id: airportThrough.id, label: '下り', desc: '岸和田 → 関西空港' }, { id: airportThroughUp.id, label: '上り', desc: '関西空港 → 岸和田' }] },
  { id: airport.id, name: '泉佐野〜関西空港', desc: 'りんくうタウン経由・8.8 km',
    dirs: [{ id: airport.id, label: '下り', desc: '泉佐野 → 関西空港' }, { id: airportUp.id, label: '上り', desc: '関西空港 → 泉佐野' }] },
];
export const LINES: LineEntry[] = [
  {
    id: 'shiokaze', name: '南海本線', desc: 'なんば〜泉佐野、泉佐野〜和歌山市・和歌山港。', theme: 'coast',
    // 初回は北側の下り。旧コース同士の順序は維持。
    dirs: [...NANKAI_SECTIONS].sort((p, q) => LEGACY_ORDER.indexOf(p.id) - LEGACY_ORDER.indexOf(q.id)).flatMap(x => x.dirs), sections: NANKAI_SECTIONS,
  },
  {
    id: 'airport', name: '南海空港線', desc: 'なんば〜関西空港。泉佐野から空港連絡橋を渡って空港島へ。', theme: 'coast',
    dirs: AIRPORT_SECTIONS.flatMap(s => s.dirs), sections: AIRPORT_SECTIONS,
  },
  {
    id: 'mountain', name: '高野線', desc: '高野線（橋本〜極楽橋、一部の駅を省略）。谷を上る単線の山岳線。50‰ の急勾配と急曲線、交換駅で行き違い。各停（2300系 2両/4両）', theme: 'mountain',
    dirs: [
      { id: mountain.id, label: '下り', desc: '橋本 → 極楽橋' },
      { id: mountainUp.id, label: '上り', desc: '極楽橋 → 橋本' },
    ],
  },
];
/** route id → 区間（区間の無い線区は undefined） */
export const sectionOf = (routeId: string): SectionEntry | undefined => lineOf(routeId)?.sections?.find(x => x.dirs.some(d => d.id === routeId));
/** route id → 線区 */
export const lineOf = (routeId: string): LineEntry | undefined => LINES.find(l => l.dirs.some(d => d.id === routeId));
/** 既定は南海本線の全線 */
export const DEFAULT_ROUTE = shiokaze;
export type { Route } from './types';
