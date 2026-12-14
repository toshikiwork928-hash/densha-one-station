import type { GameContext } from '../core/context';
import type { Route, ServiceSpec, Station } from '../route/types';
import { classOf } from '../route/service';
export { connectionService } from './connection-info';
import { spokenDest, spokenService } from './announce-text';

const origins = new Set(['なんば', '難波', '和歌山市', '和歌山港', '関西空港']);

/** 指定された4駅は途中駅として発車するときも対象。それ以外は実際に待避・接続した普通だけ。 */
export function shouldCallDeparture(station: Station, svc: ServiceSpec | undefined, localWait: boolean): boolean {
  return !station.pass && (origins.has(station.name) || (svc?.id === 'local' && localWait));
}

// 待避の実績だけでなく、指定された駅種別も満たす場合だけ。
export function isDepartureWaitStation(route: Route, index: number): boolean {
  return !!route.services?.some(s => {
    const kind = classOf(s.id);
    return (kind === 'kyuko' && s.stops.includes(index)) || (kind === 'tokkyu' && !s.stops.includes(index));
  });
}

// 番線が資料に無い場合（高石・浜寺公園など）と音量確認用。推測した番号は読まない。
export const departureCall = 'みなさま、まもなく電車が発車いたします。扉にご注意ください。';
export function departureAt(station: Station): string {
  const track = station.enterLoop ? station.loopTrack : station.mainTrack;
  const number = track?.match(/^([0-9０-９]+)番(?:線|乗り場|のりば)$/)?.[1];
  return number ? `${number}番乗り場から、電車が発車いたします。扉にご注意ください。` : departureCall;
}

/** ホーム放送は日本語のみ。既存収録の文節に合わせ、接続時にも必ず退避の注意を付ける。 */
export function platformCall(stops: boolean, label: string, track?: string) {
  const where = track ? track + (stops ? 'に、' : 'を、') : '';
  const warning = '危険ですから、足元の黄色い点字タイルまでお下がりください。';
  const text = '皆さま、まもなく、' + where + label + (stops ? 'が到着いたします。' : 'が通過します。') + warning;
  return { text };
}

export function connectingCall(route: Route, index: number, svc: ServiceSpec) {
  const sta = route.stations[index], stops = svc.stops.includes(index);
  // custom駅のmainTrackは自列車の番線なので、相手の指定がないときは転用しない。
  const track = svc.trackNames?.[index] ?? (sta.enterLoop ? sta.mainTrack : undefined);
  const label = stops ? '電車' : spokenService(svc) + '、' + spokenDest(route, svc) + '行き';
  return { ...platformCall(stops, label, track), chime: stops };
}

export function arrivedCall(route: Route, svc: ServiceSpec) {
  return { text: `ただいま到着の電車は、${spokenService(svc)}、${spokenDest(route, svc)}行きです。`, arrived: true };
}

// 反対ホームの案内は停車中だけ聞こえる。接近中の列車がない場合は流さない。
export function oppositeCall(ctx: GameContext, id: string, head: number, speed: number, stops: boolean, label?: string) {
  const st = ctx.state;
  if (st.state !== 'dwell' || st.paused || st.doors !== 'open' || speed < 1) return;
  const sta = ctx.route.stations[st.target];
  const distance = head - sta.platform.to - (sta.platformOpp ?? 0);
  const key = 'opposite:' + st.target + ':' + id;
  if (distance <= 0 || distance > speed * 11 || st.flags[key]) return;
  st.flags[key] = true;
  const train = label === '普通' ? '普通車' : label || '電車';
  ctx.events.emit('platformAnnouncement', {
    ...platformCall(stops, (stops ? '反対側のホームに、' : '反対側のホームを、') + train), opposite: true,
  });
}
