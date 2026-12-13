import type { GameContext } from '../core/context';
import type { Route, ServiceSpec, Station } from '../route/types';
import { destinationEnglish, serviceEnglish, spokenDest, spokenService, stationEnglish } from './announce-text';

const origins = new Set(['なんば', '難波', '和歌山市', '和歌山港', '関西空港']);

export function usesDepartureBuzzer(station: Station, first: boolean, localWait: boolean): boolean {
  return (first && origins.has(station.name)) || localWait;
}

export function departureCall(sta: Station, svc?: ServiceSpec): string {
  const track = sta.enterLoop ? sta.loopTrack : sta.mainTrack;
  const train = svc && svc.id !== 'local' ? spokenService(svc) : '電車';
  return '皆さま、まもなく、' + (track ? track + 'から、' : '') + train + 'が発車いたします。扉にご注意ください。';
}

/** 反対側の番線が不明な場合は番号を推測しない。 */
export function platformCall(sta: Station, stops: boolean, label: string, english: string, track?: string, connects = false) {
  const where = track ? track + (stops ? 'に、' : 'を、') : '';
  const warning = '危険ですから、足元の黄色い点字タイルまでお下がりください。';
  const text = '皆さま、まもなく、' + where + label + (stops ? 'が到着いたします。' : 'が通過します。')
    + (connects ? 'この電車が普通車より先に発車します。' : warning);
  return { text, english: stationEnglish(sta) + '. ' + english + (stops ? ' is arriving.' : ' is passing through. Please stand back.') };
}

export function connectingCall(route: Route, index: number, svc: ServiceSpec) {
  const sta = route.stations[index], stops = svc.stops.includes(index);
  return platformCall(sta, stops, spokenService(svc) + '、' + spokenDest(route, svc) + '行き',
    'The ' + serviceEnglish(svc) + ' bound for ' + destinationEnglish(route, svc), svc.trackNames?.[index] ?? sta.mainTrack, stops);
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
    ...platformCall(sta, stops, (stops ? '反対側のホームに、' : '反対側のホームを、') + train, 'The train on the opposite platform'), opposite: true,
  });
}
