// node_modules/.bin/esbuild scripts/verify-announcements.ts --bundle --platform=node --format=esm --outfile=/tmp/announcements.mjs && node /tmp/announcements.mjs
import assert from 'node:assert/strict';
import { EventBus } from '../src/core/events';
import type { GameContext } from '../src/core/context';
import { createOvertake, overtakeZone, waitsAt } from '../src/game/overtake';
import { ROUTES } from '../src/route';
import { applyService, selectableServices } from '../src/route/service';
import { createState, stagesOf } from '../src/game/state';
import { createAnnouncer } from '../src/audio/announce';
import { attachSfx } from '../src/audio/sfx';
import { approachMessages, departureMessages, doorWarning, isTerminus, spoken, spokenDest, spokenService, destinationEnglish, serviceEnglish } from '../src/audio/announce-text';
import { arrivedCall, connectingCall, connectionService, departureAt, departureCall, shouldCallDeparture } from '../src/audio/platform-text';
import { realTrainFor } from '../src/route/real-diagram';

const introStations = new Set(['なんば', '難波', '堺', '岸和田', '泉佐野', '関西空港', '和歌山市']);
// 実在駅は両場面で駅番号が必要。練習用の架空駅には番号を付けない。
const fictionalStations = new Set(['桜ヶ丘', 'みなと川']);
const stationNumber = /, station number (NK\d{2}(?:-\d+)?)(?=\.)/;
const expectedNumbers: Record<string, string> = {
  なんば: 'NK01', 難波: 'NK01', 新今宮: 'NK03', 堺: 'NK11', 湊: 'NK12',
  北助松: 'NK18', 関西空港: 'NK32', 和歌山市: 'NK45', 和歌山港: 'NK45-1',
  橋本: 'NK77', 九度山: 'NK80', 極楽橋: 'NK86',
};
const observedStations = new Set<string>();
for (const route of Object.values(ROUTES)) for (const [index, station] of route.stations.entries()) {
  const text = approachMessages(route, index)[1].text;
  const code = stationNumber.exec(text)?.[1];
  assert.equal(!!code, !fictionalStations.has(station.name), route.id + '/' + station.name);
  if (expectedNumbers[station.name]) assert.equal(code, expectedNumbers[station.name]);
  observedStations.add(station.name);
}
const platformStations = new Set(['なんば', '難波', '和歌山市', '和歌山港', '関西空港']);
const limitedDepartures = new Map<string, number>();
let stages = 0, intros = 0, platformDepartures = 0, localCalls = 0, matched = 0, overrides = 0;
const seenOrigins = new Set<string>();
let example: ReturnType<typeof departureMessages> = [];
const limitedExamples = new Map<string, { route: GameContext['route']; service: NonNullable<GameContext['service']>; state: GameContext['state']; index: number }>();
for (const source of Object.values(ROUTES)) for (const time of ['morning','noon','evening','night'] as const) {
  const base = structuredClone(source); base.timeOfDay = time;
  for (const service of selectableServices(base)) {
    applyService(base, service.id);
    for (const stage of stagesOf(base)) {
      const r = structuredClone(source); r.timeOfDay = time;
      const st = createState(r, { stageId: stage.id, service: service.id, mode: 'normal', vehicles: {} });
      const svc = r.services!.find(s => s.id === st.sel.service)!;
      const stops = r.stations.map((s,i) => ({ s,i })).filter(({s,i}) => i >= st.fromIndex && i <= st.endIndex && !s.pass);
      stages++;
      for (const [j, {s,i}] of stops.entries()) {
        const tag = [r.id,time,svc.id,stage.id,s.name].join('/');
        const lines = departureMessages(r,i,false,svc,i===st.fromIndex,st.endIndex);
        const next = stops[j + 1];
        if (next && !isTerminus(r,i,svc)) {
          const intro = introStations.has(s.name) && svc.id !== 'local';
          const priority = intro && (svc.id === 'express' || svc.id === 'airport');
          assert.deepEqual(lines.map(x => x.lang), priority ? ['ja-JP','en-US','ja-JP','en-US'] : ['ja-JP','en-US'], tag);
          assert(lines[0].text.includes(spoken(next.s)), tag + lines[0].text);
          assert(lines[0].text.includes(`${spokenService(svc)}、${spokenDest(r,svc)}行きです。`), tag);
          assert(lines[1].text.includes(`This is the ${serviceEnglish(svc)} bound for ${destinationEnglish(r,svc)}.`), tag);
          assert.match(lines[1].text, /The next stop is/);
          const nextNumber = stationNumber.exec(lines[1].text)?.[1];
          assert.equal(nextNumber, stationNumber.exec(approachMessages(r,next.i)[1].text)?.[1], tag);
          assert.doesNotMatch(lines[1].text, /[\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}]/u, tag);
          if (intro) {
            intros++;
            assert(lines[0].text.startsWith('お待たせいたしました。') && lines[0].text.includes(spokenDest(r,svc)), tag);
          }
          if (priority) {
            example = lines;
            assert.match(lines[2].text,/優先座席/); assert.match(lines[3].text,/priority seats/);
          } else {
            for (const line of lines) assert.doesNotMatch(line.text, /優先座席|priority seats/i, tag);
          }
          if (intro && (svc.id === 'limited' || svc.id === 'southern')) {
            limitedDepartures.set(svc.id, (limitedDepartures.get(svc.id) ?? 0) + 1);
            limitedExamples.set(svc.id, { route: r, service: svc, state: st, index: i });
          }
          const atTerminal = platformStations.has(s.name);
          assert.equal(shouldCallDeparture(s, svc, false), atTerminal, tag);
          if (atTerminal) {
            const track = s.enterLoop ? s.loopTrack : s.mainTrack;
            if (track) assert.equal(departureAt(s), track.replace(/番線$/, '番乗り場から、電車が発車いたします。扉にご注意ください。'), tag);
            seenOrigins.add(s.name); platformDepartures++;
          }
        } else assert.deepEqual(lines, [], tag);
        const approach = approachMessages(r,i);
        assert.deepEqual(approach.map(x=>x.lang), ['ja-JP','en-US'], tag);
        assert.equal(approach[0].text, spoken(s) + '。', tag);
        const code = stationNumber.exec(approach[1].text)?.[1];
        assert.equal(!!code, !fictionalStations.has(s.name), tag);
        if (expectedNumbers[s.name]) assert.equal(code, expectedNumbers[s.name], tag);
        assert.match(approach[1].text, /^[\p{Script=Latin} -]+(?:, station number NK\d{2}(?:-\d+)?)?\.$/u, tag);
        assert.doesNotMatch(approach[1].text, /platform|doors open|final stop/i, tag);
        if (svc.id === 'local') {
          localCalls++;
          const waits = svc.waits?.filter(w => w.station === i) ?? [];
          for (const [seq, wait] of waits.entries()) {
            const passer = r.services!.find(v => v.id === wait.passedBy)!;
            const actual = connectionService(r, i, passer, seq, st.fromIndex, st.endIndex);
            const call = connectingCall(r,i,actual);
            assert.equal(call.chime, passer.stops.includes(i)); assert(!('english' in call));
            assert.match(call.text, /点字タイル/);
            const encounter = realTrainFor(r, 'local', st.fromIndex, st.endIndex)?.encounters
              ?.filter(e => e.role === 'waiting' && e.station === s.name && e.svc === passer.id);
            if (encounter?.length === 1) {
              matched++; if (passer.destination !== encounter[0].dest) overrides++;
              assert.equal(actual.destination,encounter[0].dest,tag);
              assert(arrivedCall(r,actual).text.includes(spokenDest(r,actual)),tag);

            }
          }
        }
      }
    }
  }
}
assert.equal(seenOrigins.size,4); assert(intros && matched && localCalls);
assert((limitedDepartures.get('limited') ?? 0) > 0 && (limitedDepartures.get('southern') ?? 0) > 0);
assert.equal(departureAt({ ...ROUTES.shiokaze.stations[0], enterLoop:true, loopTrack:undefined, mainTrack:'3番線' }), departureCall);
assert.equal(doorWarning,'扉が閉まります。ご注意ください。');
// Web Speechの待ち行列に渡す順序を検査。実機の声質・読み上げ成功までは検査しない。
const timers: (() => void)[] = [], spokenLines: {text: string;lang: string}[] = [];
Object.assign(globalThis, {
  window: { speechSynthesis: { getVoices:()=>[], speak:(u: {text:string; lang:string})=>spokenLines.push(u), cancel(){} },
    addEventListener() {}, setTimeout: (f:()=>void) => timers.push(f) },
  SpeechSynthesisUtterance: class { constructor(public text: string) {} },
});
const voice = createAnnouncer();
voice.saySequence(example); assert.equal(timers.length,1);
timers.shift()!(); assert.deepEqual(spokenLines.map(u=>u.lang), ['ja-JP','en-US','ja-JP','en-US']);
voice.sayPlatform('駅放送'); timers.shift()!(); assert.equal(spokenLines.length,5); assert.equal(spokenLines[4].lang,'ja-JP');
// 発車・接近イベントから音声 API までの順序。普通の途中駅でも英語を省略しない。
{
  const route = structuredClone(ROUTES.shiokaze);
  const service = applyService(route, 'local')!;
  const state = createState(route, { stageId: 'all', service: 'local', mode: 'normal', vehicles: {} });
  const events = new EventBus();
  attachSfx(events, { route, service, state, events } as GameContext);
  const from = route.stations.findIndex(s => s.name === '松ノ浜');
  const to = route.stations.findIndex(s => s.name === '北助松');
  spokenLines.length = 0;
  events.emit('depart', { index: from, station: route.stations[from] });
  events.emit('stationApproach', { index: to, station: route.stations[to], remain: 400, stage: 'announce' });
  events.emit('stationApproach', { index: to, station: route.stations[to], remain: 200, stage: 'near' });
  assert.equal(timers.length, 2);
  timers.shift()!(); timers.shift()!();
  assert.deepEqual(spokenLines.map(x => x.lang), ['ja-JP', 'en-US', 'ja-JP', 'en-US']);
  assert.match(spokenLines[0].text, /普通車、ナンバ行きです。次は、キタスケマツです。/);
  assert.match(spokenLines[1].text, /^This is the Local bound for Namba\. The next stop is Kitasukematsu/);
  assert.equal(spokenLines[2].text, 'キタスケマツ。');
  assert.equal(spokenLines[3].text, 'Kitasukematsu, station number N K eighteen.');
}
// 実際の発車イベントでも特急から優先座席案内が音声キューに入らない。
for (const [id, { route, service, state, index }] of limitedExamples) {
  const events = new EventBus();
  attachSfx(events, { route, service, state, events } as GameContext);
  spokenLines.length = 0;
  events.emit('depart', { index, station: route.stations[index] });
  assert.equal(timers.length, 1, id);
  timers.shift()!();
  assert.deepEqual(spokenLines.map(x => x.lang), ['ja-JP', 'en-US'], id);
  for (const line of spokenLines) assert.doesNotMatch(line.text, /優先座席|priority seats/i, id);
}
console.log({ stages, intros, limitedDepartures, localCalls, platformDepartures, matched, overrides, seenOrigins, stations: observedStations.size });

// 同じ駅で2本以上待つ場合を含め、到着前の案内と実停車後の案内が1本ずつ対になること。
let visits = 0, connections = 0, passing = 0, startsInside = 0;
for (const source of Object.values(ROUTES)) for (const time of ['morning','noon','evening','night'] as const) {
  const route = structuredClone(source); route.timeOfDay = time;
  if (!selectableServices(route).some(s => s.id === 'local')) continue;
  const state = createState(route, { stageId: 'all', service: 'local', mode: 'normal', vehicles: {} });
  const svc = route.services!.find(s => s.id === 'local')!;
  for (const i of new Set(svc.waits?.map(w => w.station))) {
    const list = waitsAt(route, svc, i);
    if (i < state.fromIndex || i >= state.endIndex || !overtakeZone(route, i) || !list.length) continue;
    visits++;
    const events = new EventBus(), station = route.stations[i];
    Object.assign(state, { state: 'dwell', doors: 'open', target: i, flags: {}, overtake: null });
    state.train.s = station.stopS; state.train.v = 0;
    const sim = createOvertake({ state, route, service: svc, events } as GameContext);
    const observed: string[] = [];
    events.on('platformAnnouncement', e => {
      const train = state.overtake!;
      if (e.arrived) {
        assert.equal(train.v, 0); assert.equal(train.stage, 'stopped');
        assert.match(e.text, /^ただいま到着/); observed.push('到着'); return;
      }
      assert(train.v > 0); assert.match(e.text, /点字タイル/);
      if (train.head >= station.platform.from) {
        assert(train.seq > 0 && train.stage === 'brake' && train.stopAt! - train.head > 150);
        startsInside++;
      }
      if (e.chime) { connections++; observed.push('接近'); }
      else { passing++; observed.push('通過'); }
    });
    sim.onArrive(i, true);
    for (let tick = 0; tick < 6000 && !state.overtake?.cleared; tick++) sim.update(.1);
    assert.deepEqual(observed, list.flatMap(s => s.stops.includes(i) ? ['接近', '到着'] : ['通過']),
      [route.id, time, station.name].join('/'));
  }
}
assert(startsInside && connections && passing);
console.log({ visits, connections, passing, startsInside });
