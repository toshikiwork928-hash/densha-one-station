// 車掌放送の文面。DOM・音声に依存しない純関数（読み上げは audio/announce.ts）。
// 駅名は読み間違いを避けるため、かな（カタカナに直して）で渡す
import type { SpeechLine } from './announce';
import type { Route, ServiceSpec, Station } from '../route/types';
import { destOf } from '../route/service';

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
const englishName = (s: Station): string => STATION_EN[s.name] ?? s.name;
function stationEnglish(s: Station): string {
  const name = englishName(s);
  return codes[s.name] ? name + ', station number NK' + codes[s.name] : name;
}
const SERVICE_EN = { semiExpress: 'Semi Express', express: 'Express', airport: 'Airport Express', limited: 'Limited Express Rapi:t', southern: 'Limited Express Southern', local: 'Local' };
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
  if (!svc || svc.name === '普通') return '普通車';
  return svc.name.replace(/^特急(?=.)/, '特急、');
};

const introStops = new Set(['なんば', '難波', '堺', '岸和田', '泉佐野', '関西空港', '和歌山市']);
const superior = (svc?: ServiceSpec) => !!svc && svc.id !== 'local';
const introAt = (r: Route, i: number, svc?: ServiceSpec) => superior(svc) && introStops.has(r.stations[i].name);
export const doorWarning = '扉が閉まります。ご注意ください。';
export const previewSpeech = { ja: '次は、みなと、みなとです。', en: 'The next stop is Minato, station number NK12.' };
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

/** 発車後は毎回、種別 → 行先 → 次の停車駅の順。通過駅や区間外の駅は読まない。 */
export function departText(route: Route, index: number, afterWait: boolean, svc?: ServiceSpec, stageStart = index === 0, end?: number): string {
  const next = nextStop(route, index, svc, end);
  if (!next || route.stations[index].pass) return '';
  const nextName = (isTerminus(route, next.index, svc) ? '終点、' : '') + spoken(next.sta);
  const greeting = afterWait || introAt(route, index, svc) ? 'お待たせいたしました。'
    : stageStart && !superior(svc) ? '南海電鉄をご利用くださいましてありがとうございます。' : '';
  return `${greeting}${spokenService(svc)}、${spokenDest(route, svc)}行きです。次は、${nextName}です。`;
}

export function departEnglish(route: Route, index: number, svc?: ServiceSpec, end?: number): string {
  const next = nextStop(route, index, svc, end);
  if (!next || route.stations[index].pass) return '';
  const greeting = introAt(route, index, svc) ? 'Thank you for waiting. ' : '';
  return `${greeting}This is the ${serviceEnglish(svc)} bound for ${destinationEnglish(route, svc)}. The next stop is ${stationEnglish(next.sta)}.`;
}

/** 日本語の直後に英語を予約する。優先席案内は急行・空港急行が指定駅を発車したときだけ。 */
export function departureMessages(route: Route, index: number, afterWait: boolean, svc?: ServiceSpec, stageStart = index === 0, end?: number): SpeechLine[] {
  const ja = departText(route, index, afterWait, svc, stageStart, end);
  if (!ja) return [];
  const lines: SpeechLine[] = [
    { lang: 'ja-JP', text: ja },
    { lang: 'en-US', text: departEnglish(route, index, svc, end) },
  ];
  if ((svc?.id === 'express' || svc?.id === 'airport') && introAt(route, index, svc)) lines.push(...priority);
  return lines;
}

/** 到着前は日本語では駅名のみ、英語では駅名と公式の駅番号。終点でも番線や乗換案内は付けない。 */
export function approachText(route: Route, index: number): string {
  const name = spoken(route.stations[index]);
  return `${name}、${name}です。`;
}
export const approachEnglish = (route: Route, index: number): string => `${stationEnglish(route.stations[index])}.`;

export function approachMessages(route: Route, index: number): SpeechLine[] {
  return [
    { lang: 'ja-JP', text: approachText(route, index) },
    { lang: 'en-US', text: approachEnglish(route, index) },
  ];
}

/** 停止確定後の車内放送。区間ゴールや失格を列車の終点とは案内しない。 */
export function terminusText(route: Route, index: number): string {
  return `みなさま、本日も南海電鉄をご利用くださいましてありがとうございました。終点、${spoken(route.stations[index])}です。お忘れ物をなさいませんよう、ご注意ください。`;
}
