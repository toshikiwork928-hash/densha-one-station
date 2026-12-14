// 車掌放送の文面。DOM・音声に依存しない純関数（読み上げは audio/announce.ts）。
// 駅名は読み間違いを避けるため、かな（カタカナに直して）で渡す
import type { SpeechLine } from './announce';
import type { Route, ServiceSpec, Station } from '../route/types';
import { destOf, serviceOf } from '../route/service';
import { scheduledConnection } from './connection-info';

/** 駅名標に合わせた英語駅名。未収録の駅は入力名を返す。 */
const STATION_EN: Record<string, string> = {
  難波: 'Namba', なんば: 'Namba', 新今宮: 'Shin-Imamiya', 天下茶屋: 'Tengachaya', 萩ノ茶屋: 'Haginochaya', 今宮戎: 'Imamiyaebisu',
  岸里玉出: 'Kishinosato-Tamade', 粉浜: 'Kohama', 住吉大社: 'Sumiyoshitaisha', 堺: 'Sakai', 浜寺公園: 'Hamaderakoen', 羽衣: 'Hagoromo',
  高石: 'Takaishi', 北助松: 'Kitasukematsu', 松ノ浜: 'Matsunohama', 泉大津: 'Izumiotsu', 忠岡: 'Tadaoka', 春木: 'Haruki', 和泉大宮: 'Izumiōmiya',
  岸和田: 'Kishiwada', 蛸地蔵: 'Takojizō', 貝塚: 'Kaizuka', 泉佐野: 'Izumisano', りんくうタウン: 'Rinkū-town', 関西空港: 'Kansai-Airport',
  羽倉崎: 'Hagurazaki', 吉見ノ里: 'Yoshiminosato', 岡田浦: 'Okadaura', 樽井: 'Tarui', 尾崎: 'Ozaki', 鳥取ノ荘: 'Tottori no Shō', 箱作: 'Hakotsukuri',
  淡輪: 'Tannowa', みさき公園: 'Misaki-kōen', 孝子: 'Kyōshi', 和歌山市: 'Wakayama-shi', 紀ノ川: 'Kinokawa', 和歌山港: 'Wakayamako', 和歌山大学前: 'Wakayama-daigaku-mae',
  橋本: 'Hashimoto', 九度山: 'Kudoyama', 高野下: 'Kōyashita', 紀伊神谷: 'Kii-Kamiya', 極楽橋: 'Gokurakubashi',
  桜ヶ丘: 'Sakuragaoka', みなと川: 'Minatogawa', 諏訪ノ森: 'Suwanomori', 石津川: 'Ishizugawa', 湊: 'Minato',
  二色浜: 'Nishikinohama', 二色ノ浜: 'Nishikinohama', 鶴原: 'Tsuruhara', 井原里: 'Iharanosato', 七道: 'Shichido', 住ノ江: 'Suminoe',
};
// 南海電鉄の駅ナンバリング順。空港線の2駅は泉佐野と羽倉崎の間に採番されている。
const numbered = 'なんば 今宮戎 新今宮 萩ノ茶屋 天下茶屋 岸里玉出 粉浜 住吉大社 住ノ江 七道 堺 湊 石津川 諏訪ノ森 浜寺公園 羽衣 高石 北助松 松ノ浜 泉大津 忠岡 春木 和泉大宮 岸和田 蛸地蔵 貝塚 二色浜 鶴原 井原里 泉佐野 りんくうタウン 関西空港 羽倉崎 吉見ノ里 岡田浦 樽井 尾崎 鳥取ノ荘 箱作 淡輪 みさき公園 孝子 和歌山大学前 紀ノ川 和歌山市'.split(' ');
const codes: Record<string, string> = {
  ...Object.fromEntries(numbered.map((name, i) => [name, String(i + 1).padStart(2, '0')])),
  難波: '01', 二色ノ浜: '27', 和歌山港: '45-1', 橋本: '77', 九度山: '80', 高野下: '81', 紀伊神谷: '85', 極楽橋: '86',
};
export function stationEnglish(s: Station): string {
  const name = STATION_EN[s.name] ?? s.name;
  return codes[s.name] ? name + ', station number NK' + codes[s.name] : name;
}
const SERVICE_EN = { express: 'Express', airport: 'Airport Express', limited: 'Limited Express Rapi:t', southern: 'Limited Express Southern', local: 'Local' };
export const serviceEnglish = (svc?: ServiceSpec): string => svc?.id === 'limited' ? 'Rapi:t ' + (svc.name.includes('α') ? 'Alpha' : 'Beta') + ' Limited Express' : SERVICE_EN[svc?.id ?? 'local'];
export const destinationEnglish = (route: Route, svc?: ServiceSpec): string => {
  const name = destOf(route, svc);
  return STATION_EN[name] ?? name;
};

/** ひらがなをカタカナへ（音声エンジンの漢字辞書・分かち書きに頼らない） */
export const toKatakana = (s: string): string => s.replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));
/** 読み上げ用の駅名 */
export const spoken = (s: Station): string => toKatakana(s.kana ?? s.name);

/** 路線の終点か（列車の本来の行先がコースの終点と違う＝なんば・和歌山市・羽倉崎など、のときは終点ではない） */
export const isTerminus = (route: Route, index: number, svc?: ServiceSpec): boolean =>
  svc?.destination ? svc.destination.replace(/^難波$/, 'なんば') === route.stations[index]?.name.replace(/^難波$/, 'なんば')
    : index === route.stations.length - 1;

/** 読み上げ用の行先（列車の本来の行先、無ければコースの終点） */
export const spokenDest = (route: Route, svc?: ServiceSpec): string =>
  svc?.destination ? toKatakana(svc.destinationKana ?? svc.destination) : spoken(route.stations[route.stations.length - 1]);

/** 車内とホームで共通の読み方を使い、特急の種別と愛称の間に間を置く。 */
export const spokenService = (svc?: ServiceSpec): string => {
  if (!svc) return '';
  if (svc.name === '普通') return '普通車';
  return svc.name.replace(/^特急(?=.)/, '特急、');
};

const introStops = new Set(['なんば', '難波', '堺', '岸和田', '泉佐野', '関西空港', '和歌山市']);
const superior = (svc?: ServiceSpec) => !!svc && svc.id !== 'local';
const introAt = (r: Route, i: number, svc?: ServiceSpec) => superior(svc) && introStops.has(r.stations[i].name);
export const doorWarning = '扉が閉まります。ご注意ください。';
const priority = [
  { lang: 'ja-JP', text: 'みなさま、各車両に優先座席を設けています。お年寄りや、体の不自由な方、妊婦の方がご利用いただけますよう、ご協力をお願いいたします。' },
  { lang: 'en-US', text: 'There are priority seats in each car. Please offer them to elderly passengers, passengers with disabilities, and expectant mothers.' },
] as const;

/** 運転区間の境界と列車の終点は別。区間外の停車駅は作らず、通過駅を読まない。 */
function nextStop(route: Route, index: number, svc?: ServiceSpec, end = route.stations.length - 1) {
  if (isTerminus(route, index, svc)) return;
  for (let i = index + 1; i <= end && i < route.stations.length; i++) {
    if (svc ? svc.stops.includes(i) : !route.stations[i].pass) return { sta: route.stations[i], index: i };
  }
}

/** 優等の挨拶と行先は指定駅に限る。単にステージの先頭という理由では追加しない。 */
export function departText(route: Route, index: number, afterWait: boolean, svc?: ServiceSpec, stageStart = index === 0, end?: number): string {
  const next = nextStop(route, index, svc, end);
  if (!next || route.stations[index].pass) return '';
  const nextName = (isTerminus(route, next.index, svc) ? '終点、' : '') + spoken(next.sta);
  const nextCall = `次は、${nextName}です。`;
  if (introAt(route, index, svc))
    return `お待たせいたしました。${spokenService(svc)}、${spokenDest(route, svc)}行きです。${nextCall}`;
  if (superior(svc)) return nextCall;
  const greeting = afterWait ? 'お待たせいたしました。' : stageStart ? '南海電鉄をご利用くださいましてありがとうございます。' : '';
  const destination = stageStart ? spokenDest(route, svc) + '行きです。' : '';
  return greeting + destination + nextCall;
}

export function departEnglish(route: Route, index: number, svc?: ServiceSpec, end?: number): string {
  if (!introAt(route, index, svc) || route.stations[index].pass) return '';
  const next = nextStop(route, index, svc, end);
  if (!next) return '';
  return `Thank you for waiting. This is the ${serviceEnglish(svc)} bound for ${destinationEnglish(route, svc)}. The next stop is ${stationEnglish(next.sta)}.`;
}

/** 優先席の案内は挨拶の日英両方の後。4文を一つの予約にまとめ、途中に別の案内を挟まない。 */
export function departureMessages(route: Route, index: number, afterWait: boolean, svc?: ServiceSpec, stageStart = index === 0, end?: number): SpeechLine[] {
  const ja = departText(route, index, afterWait, svc, stageStart, end);
  if (!ja) return [];
  const lines: SpeechLine[] = [{ lang: 'ja-JP', text: ja }];
  const en = departEnglish(route, index, svc, end);
  if (en) lines.push({ lang: 'en-US', text: en }, ...priority);
  return lines;
}

/** 乗り換え案内（駅名 → 文。towardNamba = なんば方面へ行く列車、dest = 列車の行先） */
const TRANSFERS: Record<string, (towardNamba: boolean, dest: string) => string> = {
  なんば: () => '地下鉄線、近鉄線、阪神線はお乗り換えください。',
  新今宮: () => 'JR線はお乗り換えください。',
  岸里玉出: () => 'シオミバシ線はお乗り換えください。',
  住吉大社: () => 'ハンカイ線はお乗り換えください。',
  天下茶屋: n => n ? 'コウヤ線、地下鉄サカイスジ線、阪急キョウト・キタセンリ方面はお乗り換えください。' : '地下鉄サカイスジ線、阪急キョウト・キタセンリ方面はお乗り換えください。',
  羽衣: () => 'タカシノハマ線とJR線はお乗り換えください。',
  貝塚: () => 'ミズマ線はお乗り換えください。',
  みさき公園: () => 'タナガワ線はお乗り換えください。',
  紀ノ川: () => 'カダ線はお乗り換えください。',
  // 和歌山港へ行く列車（急行・サザン）は和歌山港線をそのまま走るので、加太線と JR 和歌山線だけを案内する
  和歌山市: (_, dest) => dest === '和歌山港' ? 'カダ線、JRワカヤマ線はお乗り換えください。' : 'カダ線、ワカヤマコウ線、JRワカヤマ線はお乗り換えください。',
  和歌山港: () => 'ナンカイフェリーはお乗り換えください。',
};
export function transferPhrase(route: Route, index: number, svc?: ServiceSpec): string {
  if (changeToAirportLine(route, index, svc)) return '空港線はお乗り換えください。';
  const name = route.stations[index].name;
  const f = TRANSFERS[name === '難波' ? 'なんば' : name];
  if (!f) return '';
  const dest = svc?.destination ?? route.stations[route.stations.length - 1].name;
  return f(dest === 'なんば' || dest === '難波', dest);
}

function changeToAirportLine(route: Route, index: number, svc?: ServiceSpec) {
  return route.stations[index].name === '泉佐野' && destOf(route, svc) !== '関西空港'
    && route.stations[index - 1]?.name !== 'りんくうタウン' && route.stations[index + 1]?.name !== 'りんくうタウン';
}

/** 到着前に駅名を復唱。扉の位置・番線は種別を適用した後のホームから取る。 */
export function approachText(route: Route, index: number, svc?: ServiceSpec, end?: number, from?: number): string {
  const sta = route.stations[index], name = spoken(sta), side = sta.platform.side === 'L' ? '左' : '右';
  const tr = sta.enterLoop ? sta.loopTrack : sta.mainTrack, track = tr ? `${tr}に到着します。` : '';
  const transfer = transferPhrase(route, index, svc);
  const exit = `出口は${side}側です。`;
  if (isTerminus(route, index, svc))
    return `みなさま、本日も南海電鉄をご利用くださいましてありがとうございました。終点、${name}、${name}です。${track}${transfer}${exit}お忘れ物をなさいませんようご注意ください。`;
  const next = superior(svc) ? nextStop(route, index, svc, end) : undefined;
  const following = next ? `${name}の次は、${spoken(next.sta)}に停まります。` : '';
  const wait = waitPhrase(route, svc, index, from, end).replace(/^当駅で/, `${name}で`);
  return `${name}、${name}です。${transfer}${track}${following}${exit}${wait}`;
}

/** 駅手前の英語放送。終点、出口側、乗換、待避を案内する。 */
export function approachEnglish(route: Route, index: number, svc?: ServiceSpec): string {
  const sta = route.stations[index], side = sta.platform.side === 'L' ? 'left' : 'right';
  const tr = sta.enterLoop ? sta.loopTrack : sta.mainTrack, track = tr ? `, platform ${tr.replace(/番線$/, '')}` : '';
  const dest = svc?.destination ?? route.stations[route.stations.length - 1].name;
  const transfer: Record<string, string> = {
    なんば: 'Please change trains here for the subway, Kintetsu and Hanshin lines.',
    新今宮: 'Please change here for the JR lines.',
    天下茶屋: dest === 'なんば' || dest === '難波' ? 'Please change here for the Koya Line, the Subway Sakaisuji Line, and the Hankyu Kyoto and Senri Lines.' : 'Please change here for the Subway Sakaisuji Line and the Hankyu Kyoto and Senri Lines.',
    岸里玉出: 'Please change here for the Shiomibashi Line.', 住吉大社: 'Please change here for the Hankai Line.',
    泉佐野: changeToAirportLine(route, index, svc) ? 'Please change here for the Airport Line.' : '',
    羽衣: 'Please change here for the Takashinohama and JR lines.', 貝塚: 'Please change here for the Mizuma Line.', みさき公園: 'Please change here for the Tanagawa Line.', 紀ノ川: 'Please change here for the Kada Line.',
    和歌山市: dest === '和歌山港' ? 'Please change here for the Kada Line and the JR Wakayama Line.' : 'Please change here for the Kada Line, the Wakayamako Line, and the JR Wakayama Line.',
    和歌山港: 'Please change here for the Nankai Ferry.',
  };
  const change = transfer[sta.name === '難波' ? 'なんば' : sta.name];
  const extra = change ? ' ' + change : '';
  const wait = waitEnglish(route, svc, index);
  const terminal = isTerminus(route, index, svc);
  const arrival = `We will soon be arriving at ${stationEnglish(sta)}${track}. ${terminal ? 'This is our final stop. ' : ''}Doors open on the ${side}.`;
  return [arrival + extra, terminal ? 'Please remember to take all your belongings with you when you get off the train.' : '', wait].filter(Boolean).join(' ');
}

export function approachMessages(route: Route, index: number, svc?: ServiceSpec, end?: number, from?: number): SpeechLine[] {
  const lines: SpeechLine[] = [{ lang: 'ja-JP', text: approachText(route, index, svc, end, from) }];
  if (superior(svc)) lines.push({ lang: 'en-US', text: approachEnglish(route, index, svc) });
  return lines;
}

// 区間の終端であっても、相手列車が停車しない駅を「接続」とは案内しない。
export function waitPhrase(route: Route, svc: ServiceSpec | undefined, index: number, from?: number, end?: number): string {
  if (svc?.id === 'local' && from !== undefined && end !== undefined) {
    const waits = svc.waits?.filter(w => w.station === index) ?? [];
    const list = waits.map((w, seq) => {
      const nominal = serviceOf(route, w.passedBy);
      return nominal && { nominal, actual: scheduledConnection(route, index, nominal, seq, from, end) };
    }).filter((x): x is NonNullable<typeof x> => !!x);
    if (list.length) {
      const pass = list.filter(x => !x.nominal.stops.includes(index)).map(x => x.actual?.name ?? x.nominal.name);
      const meet = list.filter(x => x.nominal.stops.includes(index));
      const known = meet.filter(x => x.actual?.destination).map(x => `${spokenService(x.actual)}、${spokenDest(route, x.actual)}行き`);
      const other = meet.filter(x => !x.actual?.destination).map(x => x.nominal.name);
      return [pass.length ? `当駅で${pass.join('と')}の通過待ちをします。` : '',
        known.length ? `${pass.length ? '' : '当駅で'}${known.join('と')}に接続します。` : '',
        other.length ? `${pass.length || known.length ? '' : '当駅で'}${other.join('と')}との待ち合わせをします。` : ''].join('');
    }
  }
  const list = (svc?.waits ?? []).filter(x => x.station === index).map(w => serviceOf(route, w.passedBy)).filter((x): x is ServiceSpec => !!x);
  if (!list.length) return '';
  const passes = list.filter(p => !p.stops.includes(index)).map(p => p.name), meets = list.filter(p => p.stops.includes(index)).map(p => p.name);
  const parts = [passes.length ? `${passes.join('と')}の通過待ち` : '', meets.length ? `${meets.join('と')}の待ち合わせ` : ''].filter(Boolean);
  return `当駅で${parts.join('と')}をします。`;
}

/** 普通列車の待避・待ち合わせを英語で案内する。 */
export function waitEnglish(route: Route, svc: ServiceSpec | undefined, index: number): string {
  const list = (svc?.waits ?? []).filter(x => x.station === index).map(w => serviceOf(route, w.passedBy)).filter((x): x is ServiceSpec => !!x);
  if (!list.length) return '';
  const passes = list.filter(p => !p.stops.includes(index)).map(serviceEnglish);
  const meets = list.filter(p => p.stops.includes(index)).map(serviceEnglish);
  const parts = [passes.length ? `waiting for ${passes.join(' and ')} to pass` : '', meets.length ? `waiting for a ${meets.join(' and ')} connection` : ''].filter(Boolean);
  return `At this station, we are ${parts.join(' and ')}. `;
}
