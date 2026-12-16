import type { Route, ServiceSpec, Station } from '../route/types';
import type { StationEncounter } from '../route/real-diagram';
import { classOf } from '../route/service';
export { connectionService } from './connection-info';
import { spoken, spokenDest, spokenService, toKatakana } from './announce-text';

const origins = new Set(['なんば', '難波', '和歌山市', '和歌山港', '関西空港']);

/** 発車前の放送はこの運転の開始、元から案内している主要駅、実際の待避後だけ。 */
export function shouldCallDeparture(station: Station, svc: ServiceSpec | undefined, waited: boolean, stageStart = false): boolean {
  return !station.pass && (stageStart || origins.has(station.name) || (station.name === '春木' && svc?.id === 'semiExpress') || waited);
}

/** 以前の発車合図の適用駅。追加の駅放送だけでブザーを増やさない。 */
export function isDepartureWaitStation(route: Route, index: number): boolean {
  return !!route.services?.some(s => {
    const kind = classOf(s.id);
    return (kind === 'kyuko' && s.stops.includes(index)) || (kind === 'tokkyu' && !s.stops.includes(index));
  });
}

const platformNumber = (track?: string) => track?.match(/^([0-9０-９]+)番(?:線|乗り場|のりば)$/)?.[1]?.normalize('NFKC');
export const departureCall = 'みなさま、まもなく、電車が発車いたします。扉にご注意ください。';
export function departureAt(station: Station): string {
  const number = platformNumber(station.enterLoop ? station.loopTrack : station.mainTrack);
  return number ? `${number}番乗り場から、電車が発車いたします。扉にご注意ください。` : departureCall;
}

export function platformCall(stops: boolean, track?: string) {
  const number = platformNumber(track);
  const where = number ? number + '番のりば' + (stops ? 'に、' : 'を、') : '';
  const warning = '危険ですから、黄色の点字タイルの内側まで、お下がりください。';
  return { text: 'みなさま、まもなく、' + where + '電車が' + (stops ? 'まいります。' : '通過します。') + warning, chime: stops };
}

/** 番線が確定しているものだけ読む。ホームのない本線や自列車と同じ番線は呼ばない。 */
export function connectingCall(route: Route, index: number, svc: ServiceSpec, encounter?: StationEncounter) {
  const sta = route.stations[index], stops = encounter ? encounter.arrival < encounter.departure : svc.stops.includes(index);
  const own = sta.enterLoop ? sta.loopTrack : sta.mainTrack;
  const other = sta.layout === 'custom' ? svc.trackNames?.[index] : sta.enterLoop && !sta.loop?.outside ? sta.mainTrack : undefined;
  return platformCall(stops, other !== own ? other : undefined);
}

export function arrivedCall(route: Route, index: number, svc: ServiceSpec, encounter?: StationEncounter) {
  const next = encounter ? route.stations.find(s => s.name === encounter.next)
    : route.stations[svc.stops.find(i => i > index) ?? -1];
  const outside = encounter?.next ? NEXT_KANA[encounter.next] : undefined;
  const following = next ? spoken(next) : outside ? toKatakana(outside) : '';
  return {
    text: `ただいま到着の電車は、${spokenService(svc)}、${spokenDest(route, svc)}行きです。` +
      (following ? `次は、${following}に停まります。` : ''),
    arrived: true,
  };
}

// 区間境界の先にある優等の停車駅を読むための辞書。未確認の駅は案内文に足さない。
const NEXT_KANA: Record<string, string> = {
  なんば:'なんば', 新今宮:'しんいまみや', 天下茶屋:'てんがちゃや', 堺:'さかい', 羽衣:'はごろも', 泉大津:'いずみおおつ',
  春木:'はるき', 岸和田:'きしわだ', 貝塚:'かいづか', 泉佐野:'いずみさの', りんくうタウン:'りんくうたうん',
  関西空港:'かんさいくうこう', 羽倉崎:'はぐらざき', 吉見ノ里:'よしみのさと', 岡田浦:'おかだうら', 樽井:'たるい',
  尾崎:'おざき', 鳥取ノ荘:'とっとりのしょう', 箱作:'はこつくり', 淡輪:'たんのわ', みさき公園:'みさきこうえん',
  和歌山大学前:'わかやまだいがくまえ', 和歌山市:'わかやまし', 和歌山港:'わかやまこう',
};
