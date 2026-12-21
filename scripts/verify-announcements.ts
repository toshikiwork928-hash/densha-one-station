// npm run verify:announcements
import assert from 'node:assert/strict';
import { EventBus } from '../src/core/events';
import type { GameContext } from '../src/core/context';
import { createOvertake, overtakeZone, waitsAt } from '../src/game/overtake';
import { ROUTES } from '../src/route';
import { applyService, selectableServices } from '../src/route/service';
import { createState, stagesOf } from '../src/game/state';
import { createGame } from '../src/game/loop';
import { attachAutodrive } from '../src/debug/autodrive';
import { buildTrack } from '../src/route/track';
import { createTrainEnv } from '../src/sim/train';
import { createAnnouncer, spokenEnglish } from '../src/audio/announce';
import { attachSfx } from '../src/audio/sfx';
import { approachMessages, departureMessages, doorWarning, isTerminus, spoken, spokenDest, spokenService, destinationEnglish, serviceEnglish, terminusText } from '../src/audio/announce-text';
import { arrivedCall, connectingCall, connectionService, departureAt, departureCall, shouldCallDeparture } from '../src/audio/platform-text';
import { realTrainFor } from '../src/route/real-diagram';
import { localConnectionEncounter, timedConnectionService } from '../src/audio/connection-info';
import { waitingTrafficSample } from '../src/audio/waiting-traffic';
import extraCab from '../assets/voice/mei-cab-extra.json';
import extraPlatform from '../assets/voice/mei-platform-extra.json';
import cabRecordings from '../assets/voice/mei-cab.json';
import platformRecordings from '../assets/voice/mei-platform.json';
import { cabPhrases, japaneseReading } from '../src/audio/japanese-reading';
import { platformPhrases, soonTrainParts } from '../src/audio/platform-phrases';
import numberedDepartures from '../assets/platform/numbered-departures.json';

const kanaOnly = /^[ぁ-ゖー、。 ]+$/u;
function checkCab(text: string, tag: string) {
  assert.match(japaneseReading(text), kanaOnly, tag);
  assert(cabPhrases(text).every(x => (Object.hasOwn(cabRecordings, x) || Object.hasOwn(extraCab, x))), tag + ' 未収録の車内放送: ' + text);
}
function checkPlatform(text: string, tag: string) {
  assert.match(japaneseReading(text), kanaOnly, tag);
  assert(Object.hasOwn(numberedDepartures, text) || platformPhrases(text).every(x => (Object.hasOwn(platformRecordings, x) || Object.hasOwn(extraPlatform, x))),
    tag + ' 未収録の構内放送: ' + text);
}
const introStations = new Set(['なんば', '難波', '堺', '岸和田', '泉佐野', '関西空港', '和歌山市']);
// 実在駅は両場面で駅番号が必要。練習用の架空駅には番号を付けない。
const fictionalStations = new Set(['桜ヶ丘', 'みなと川']);
const stationNumber = /, station number (NK\d{2}(?:-\d+)?)(?=\.)/;
const expectedNumbers: Record<string, string> = {
  なんば: 'NK01', 難波: 'NK01', 新今宮: 'NK03', 堺: 'NK11', 湊: 'NK12', 高石: 'NK17',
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
    // 同一列車で出発駅・終了駅を選び直すときと同じ初期化を全組み合わせで検証。
    const r = structuredClone(source); r.timeOfDay = time;
    for (const stage of stagesOf(base)) {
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
          for (const afterWait of [false, true]) for (const l of departureMessages(r,i,afterWait,svc,i===st.fromIndex,st.endIndex))
            if (l.lang === 'ja-JP') checkCab(l.text, tag);
          if (priority) {
            assert.match(japaneseReading(lines[2].text), /からだの ふじゆうな かた、にんぷの かた/);
            assert.match(lines[2].text, /体の不自由な方/);
          }
          if (intro) {
            intros++;
            assert(lines[0].text.startsWith('お待たせいたしました。') && lines[0].text.includes(spokenDest(r,svc)), tag);
          }
          if (priority) {
            example = lines;
            assert.match(lines[2].text,/優先座席/); assert.match(lines[3].text,/priority seats/);
          } else {
            for (const line of lines) assert.doesNotMatch(line.text, /優先座席|ゆうせんざせき|priority seats/i, tag);
          }
          if (intro && (svc.id === 'limited' || svc.id === 'southern')) {
            limitedDepartures.set(svc.id, (limitedDepartures.get(svc.id) ?? 0) + 1);
            limitedExamples.set(svc.id, { route: r, service: svc, state: st, index: i });
          }
          const atTerminal = platformStations.has(s.name) || (s.name === '春木' && svc?.id === 'semiExpress');
          assert.equal(shouldCallDeparture(s, svc, false), atTerminal, tag);
          if (atTerminal) {
            const track = s.enterLoop ? s.loopTrack : s.mainTrack;
            if (track) {
              const text = departureAt(s);
              assert.equal(text, track.replace(/番線$/, '番乗り場から、電車が発車いたします。扉にご注意ください。'), tag);
              assert(Object.hasOwn(numberedDepartures, text), tag + ' 番号付き発車案内は駅の録音を使う');
            }
            checkPlatform(departureAt(s), tag);
            seenOrigins.add(s.name); platformDepartures++;
          }
        } else assert.deepEqual(lines, [], tag);
        if (i === st.endIndex && isTerminus(r, i, svc)) checkCab(terminusText(r, i), tag + '/終着');
        if (i === st.fromIndex) assert(shouldCallDeparture(s, svc, false, true), tag + '/出発駅');
        for (const w of st.timedWaits.filter(w => w.index === i)) {
          const e = w.encounter;
          if (e.svc === 'local') continue;
          const actual = timedConnectionService(r, e);
          checkPlatform(connectingCall(r, i, actual, e).text, tag);
          if (e.arrival < e.departure) {
            const phrase = arrivedCall(r, i, actual, e).text;
            assert(e.next, tag + ' 時刻指定の接続は次駅を既知');
            assert(phrase.includes('次は、') && phrase.includes('に停まります。'), tag);
            checkPlatform(phrase, tag);
          }
        }
        const approach = approachMessages(r,i);
        checkCab(approach[0].text, tag);
        assert.deepEqual(approach.map(x=>x.lang), ['ja-JP','en-US'], tag);
        assert.equal(approach[0].text, spoken(s) + '、' + spoken(s) + 'です。', tag);
        const code = stationNumber.exec(approach[1].text)?.[1];
        assert.equal(!!code, !fictionalStations.has(s.name), tag);
        if (expectedNumbers[s.name]) assert.equal(code, expectedNumbers[s.name], tag);
        assert.match(approach[1].text, /^[\p{Script=Latin} -]+(?:, station number NK\d{2}(?:-\d+)?)?\.$/u, tag);
        assert.doesNotMatch(approach[1].text, /platform|doors open|final stop/i, tag);
        if (svc.id === 'local' && i > 0 && i < st.endIndex) {
          localCalls++;
          const waits = svc.waits?.filter(w => w.station === i) ?? [];
          for (const [seq, wait] of waits.entries()) {
            const passer = r.services!.find(v => v.id === wait.passedBy)!;
            const actual = connectionService(r, i, passer, seq, st.fromIndex, st.endIndex);
            const call = connectingCall(r,i,actual);
            checkPlatform(call.text, tag);
            const adjacent = localConnectionEncounter(r, i, passer, seq, st.fromIndex, st.endIndex);
            if (actual.stops.includes(i)) checkPlatform(arrivedCall(r,i,actual,adjacent).text, tag);
            assert.equal(call.chime, passer.stops.includes(i)); assert(!('english' in call));
            assert.match(call.text, /点字タイル/);
            const encounter = realTrainFor(r, 'local', st.fromIndex, st.endIndex)?.encounters
              ?.filter(e => e.role === 'waiting' && e.station === s.name && e.svc === passer.id);
            if (encounter?.length === 1) {
              matched++; if (passer.destination !== encounter[0].dest) overrides++;
              assert.equal(actual.destination,encounter[0].dest,tag);
              assert(arrivedCall(r,i,actual,adjacent).text.includes(spokenDest(r,actual)),tag);

            }
          }
        }
      }
    }
  }
}
assert.equal(seenOrigins.size,5); assert(intros && matched && localCalls);
assert((limitedDepartures.get('limited') ?? 0) > 0 && (limitedDepartures.get('southern') ?? 0) > 0);
assert.equal(departureAt({ ...ROUTES.shiokaze.stations[0], enterLoop:true, loopTrack:undefined, mainTrack:'3番線' }), departureCall);
assert.equal(doorWarning,'扉が閉まります。ご注意ください。');
assert.equal(japaneseReading(doorWarning),'とびらがしまります。ごちゅういください。');
assert.equal(japaneseReading('特急、ラピートβ、８番線に、'), 'とっきゅう、らぴーとべーた、はちばんせんに、');
checkCab(doorWarning, '戸閉め');
checkPlatform(departureCall, '番線の案内なし');
// 合成エンジンの終了・失敗と実時間を再現。speak の呼び出し順だけでは途中取消を検出できない。
type Utterance = { text: string; lang: string; onend(): void; onerror(e: { error: string }): void };
let now = 0, timerId = 0;
const timers = new Map<number, { at: number; fn(): void }>();
const later = (fn: () => void, delay: number) => {
  timers.set(++timerId, { at: now + delay, fn });
  return timerId;
};
function advance(ms: number) {
  const until = now + ms;
  for (;;) {
    let id = 0, first = Infinity;
    for (const [key, item] of timers) if (item.at <= until && item.at < first) {
      id = key; first = item.at;
    }
    if (!id) break;
    const timer = timers.get(id)!;
    timers.delete(id); now = first; timer.fn();
  }
  now = until;
}
let active: Utterance | undefined, autoEnd = true;
const spokenLines: Utterance[] = [], cancelled: string[] = [];
const spokenAt = new WeakMap<Utterance, number>();
function complete(error?: string) {
  const line = active!;
  active = undefined;
  if (error) line.onerror({ error });
  else line.onend();
}
const synth = {
  getVoices: () => [],
  get speaking() { return !!active; },
  speak(u: Utterance) {
    assert(!active, '読み上げ中に次の文を投入しない');
    active = u;
    spokenLines.push(u);
    spokenAt.set(u, now);
    if (autoEnd) later(() => { if (active === u) complete(); }, u.text === japaneseReading(doorWarning) ? 2300 : u.lang === 'ja-JP' ? 4000 : 5500);
  },
  cancel() {
    if (active) cancelled.push(active.text);
    active = undefined;
  },
};
Object.assign(globalThis, {
  window: { speechSynthesis: synth, addEventListener() {}, setTimeout: later, clearTimeout: (id: number) => timers.delete(id) },
  SpeechSynthesisUtterance: class { constructor(public text: string) {} },
});
const voice = createAnnouncer();
voice.saySequence(example);
advance(0); assert.equal(spokenLines.length, 1);
advance(22000); assert.deepEqual(spokenLines.map(u=>u.lang), ['ja-JP','en-US','ja-JP','en-US']);
voice.sayPlatform('駅放送'); advance(5000); assert.equal(spokenLines.length,5); assert.equal(spokenLines[4].lang,'ja-JP');
assert(!voice.busy);

// 一時停止→再開時の古い通知、英語音声の失敗、end の欠落。明示的な消音・取消では再試行しない。
{
  autoEnd = false;
  voice.sayBilingual('日本語', 'English');
  advance(0);
  const old = active!;
  voice.pause(); voice.resume(); old.onerror({ error: 'interrupted' });
  assert.equal(active?.text, '日本語');
  const japaneseEnded = now;
  complete(); advance(999); assert(!active && voice.busy);
  advance(1); const failed = active!;
  assert.equal(spokenAt.get(failed)! - japaneseEnded, 1000);
  complete('voice-unavailable');
  assert.notEqual(active, failed);
  assert.equal(active?.text, 'English');
  failed.onend();
  assert.equal(active?.text, 'English');
  complete();
  voice.sayBilingual('日本語', 'English');
  advance(0); active = undefined; // 読み上げ終了、end 通知なし
  advance(5999); assert(!active && voice.busy);
  advance(1); assert.equal(active?.text, 'English');
  const oldEn = active!;
  voice.setVolume(0, 1); oldEn.onerror({ error: 'canceled' });
  assert(!voice.busy && !active);
  voice.setVolume(1, 1);
  voice.sayPlatform('駅放送');
  advance(0);
  const platform = active!;
  voice.saySequence([{ lang: 'ja-JP', text: '前駅の予約' }], 1, 'approach');
  voice.leaveStation();
  platform.onerror({ error: 'interrupted' });
  advance(2000);
  assert(!voice.busy && !active, 'ホーム音声や前駅の再生待ちを発車後に持ち越さない');
  autoEnd = true;
}
// A language gap belongs to the matching pair only. Cancellation and failed playback
// do not delay another announcement. Advancing just 999 ms must never start English.
{
  autoEnd = false;
  voice.sayBilingual('日本語', 'Expired English');
  advance(0); complete(); advance(400);
  voice.cancel('departure');
  voice.sayDoorWarning(doorWarning);
  advance(0); assert.equal(active?.text, japaneseReading(doorWarning));
  complete(); advance(2000);
  assert(!active && !voice.busy);

  voice.saySequence([{ text: '日本語', lang: 'ja-JP' }], 0, 'terminus');
  voice.saySequence([{ text: 'Independent English', lang: 'en-US' }], 0, 'approach');
  advance(0); complete();
  assert.equal(active?.text, 'Independent English');
  complete();

  voice.sayBilingual('日本語', 'English when Japanese unavailable');
  advance(0); complete('not-allowed');
  assert.equal(active?.text, 'English when Japanese unavailable');
  complete();

  voice.saySequence([{ text: '日本語', lang: 'ja-JP' }, { text: 'English after a longer gap', lang: 'en-US', pauseBefore: 1.25 }], 0, 'approach');
  advance(0); complete(); advance(200); voice.leaveStation();
  advance(1049); assert(!active && voice.busy);
  advance(1); assert.equal(active?.text, 'English after a longer gap');
  complete();

  voice.sayBilingual('日本語', 'English after resume');
  advance(0); complete(); advance(300); voice.pause();
  advance(2000); assert(!active && voice.busy);
  voice.resume(); advance(999); assert(!active && voice.busy);
  advance(1); assert.equal(active?.text, 'English after resume');
  complete();
  assert(!voice.busy);
  autoEnd = true;
}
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
  advance(25000);
  assert.deepEqual(spokenLines.map(x => x.lang), ['ja-JP', 'en-US', 'ja-JP', 'en-US']);
  assert.match(spokenLines[0].text, /ふつうしゃ、なんばゆきです。つぎは、きたすけまつです。/);
  assert.match(spokenLines[1].text, /^This is the Local bound for Namba\. The next stop is Kitasukematsu/);
  assert.equal(spokenLines[2].text, 'きたすけまつ、きたすけまつです。');
  assert.equal(spokenLines[3].text, 'Kitasukematsu, station number N K eighteen.');
}
// 実際の発車イベントでも特急から優先座席案内が音声キューに入らない。
for (const [id, { route, service, state, index }] of limitedExamples) {
  const events = new EventBus();
  attachSfx(events, { route, service, state, events } as GameContext);
  spokenLines.length = 0;
  events.emit('depart', { index, station: route.stations[index] });
  advance(15000);
  assert.deepEqual(spokenLines.map(x => x.lang), ['ja-JP', 'en-US'], id);
  for (const line of spokenLines) assert.doesNotMatch(line.text, /優先座席|ゆうせんざせき|priority seats/i, id);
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

// 実際のゲームループ・フレーム・音声合成を同じ時計で進め、戸閉めや待避で取り消されないことを検査。
// 録音を再生できない場合の代替音声まで通す。音声エンジン自体の発音は検査対象外。
for (const [id, time, service] of [
  ['nankai-through', 'noon', 'local'], ['nankai-through-up', 'noon', 'local'],
  ['nankai-through', 'morning', 'local'], ['nankai-through', 'evening', 'local'],
  ['namba-up', 'noon', 'limited'], ['namba-up', 'noon', 'southern'],
  ['kishiwada-namba', 'morning', 'semiExpress'], ['airport-namba', 'evening', 'airport'],
  ['airport', 'morning', 'local'],
] as const) {
  const route = structuredClone(ROUTES[id]); route.timeOfDay = time;
  const state = createState(route, { stageId: 'all', service, mode: 'normal', vehicles: {} });
  const events = new EventBus();
  const ctx = { route, state, events, track: buildTrack(route), trainEnv: createTrainEnv(), assetsReady: true,
    envState: { timeOfDay: time, weather: 'clear', intensity: 0 }, cameraMode: 'outside' } as GameContext;
  const game = createGame(ctx);
  attachSfx(events, ctx);
  const stops: number[] = [], waiting: string[] = [];
  let stoppedAt = Infinity;
  events.on('stop', () => { if (state.target === state.endIndex) stoppedAt = now; });
  const byStation: Record<string, string[]> = {};
  const loudness: Record<string, number> = {};
  let warnings = 0;
  const summarize = (u: string) => /はっしゃいたします/.test(u) ? '発車' : /ただいまとうちゃく/.test(u) ? '到着'
    : /でんしゃがまいります/.test(u) ? '接近' : /でんしゃがつうか/.test(u) ? '通過' : '';
  let lastVoice = 0;
  events.on('frame', () => {
    if (state.state !== 'dwell') { lastVoice = spokenLines.length; return; }
    const station = route.stations[state.target].name;
    const sound = waitingTrafficSample(ctx);
    if (sound) loudness[station] = Math.max(loudness[station] ?? 0, sound.gain * sound.speed);
    for (const u of spokenLines.slice(lastVoice)) {
      const short = summarize(u.text);
      if (short) (byStation[station] ??= []).push(short);
    }
    lastVoice = spokenLines.length;
  });
  events.on('arrive', e => stops.push(e.index));
  events.on('doorWarning', () => warnings++);
  events.on('platformAnnouncement', e => {
    assert.equal(state.state, 'dwell'); assert.equal(state.doors, 'open');
    assert.equal(state.train.v, 0); assert.equal(state.target, e.station);
    if (e.timedNo) assert.equal(state.timedWaits[e.seq].no, e.timedNo);
    else {
      assert.equal(service, 'local');
      assert.equal(state.overtake?.seq, e.seq);
      assert.ok(state.overtake?.localStopped && !state.overtake.cleared);
    }
    waiting.push(...(soonTrainParts(e.text) ?? [e.text]).map(japaneseReading).filter(t => /てんじたいる|ただいまとうちゃく/.test(t)));
  });
  spokenLines.length = cancelled.length = 0;
  attachAutodrive(ctx, (sec, dt = 1 / 30, hook) => {
    for (let i = 0; i < sec / dt; i++) {
      if (hook?.()) break;
      game.update(dt);
      events.emit('frame', { dt, time: state.t, state: state.state });
      advance(dt * 1000);
    }
  });
  (window as any).__qa.run(service, 'all', 3600);
  advance(30000);
  const lines = spokenLines.map(u => u.text);
  assert.equal(state.state, 'result', id);
  assert.deepEqual(cancelled, [], id);
  assert.equal(warnings, stops.length);
  assert.equal(lines.filter(t => t === japaneseReading(doorWarning)).length, warnings);
  assert.deepEqual(lines.filter(t => /てんじたいる|ただいまとうちゃく/.test(t)), waiting);
  assert.ok(!lines.some(t => /はんたいがわのほーむ/.test(t)));
  if (id === 'airport') {
    assert.equal(waiting.length, 0, '待避のない空港線普通で他列車の放送を足さない');
    assert.deepEqual(loudness, {});
  } else if (service === 'semiExpress' || service === 'local') {
    assert(waiting.length > 0 && Object.keys(loudness).length > 0, id + '待避音');
  }
  if (service === 'limited' || service === 'southern') {
    assert.ok(lines.every(t => !/優先座席|ゆうせんざせき|priority seats/.test(t)));
    assert.equal(lines.filter(t => t.includes('はっしゃいたします')).length, 1);
  }
  if (service === 'semiExpress') {
    assert.deepEqual(byStation['泉大津'], ['接近', '到着', '発車']);
    assert.deepEqual(byStation['高石'], ['通過', '通過', '発車']);
    assert.deepEqual(byStation['浜寺公園'], ['通過', '発車']);
    assert.match(lines.find(t => /ただいまとうちゃく/.test(t))!, /きゅうこう、なんばゆきです。つぎは、はごろもにとまります/);
    for (const station of ['泉大津', '高石', '浜寺公園']) assert(loudness[station] > 5, station);
  }
  const at = stops.at(-1)!;
  const expectedTerminal = isTerminus(route, at, ctx.service);
  assert.equal(lines.filter(t => t.includes('ありがとうございました。しゅうてん、')).length, Number(expectedTerminal), id);
  if (expectedTerminal) {
    const k = lines.indexOf(japaneseReading(terminusText(route, at)));
    const english = lines.indexOf(spokenEnglish(approachMessages(route, at)[1].text));
    assert(english >= 0 && k === english + 1, id + '/終着の順序');
    assert(Number.isFinite(stoppedAt) && spokenAt.get(spokenLines[k])! + 11000 < stoppedAt,
      id + '/約10秒の終着音声を停止前に流し切れること');
  }
  for (const index of stops) {
    const [ja, en] = approachMessages(route, index);
    const reading = japaneseReading(ja.text), k = lines.indexOf(reading);
    assert.ok(k >= 0 && k === lines.lastIndexOf(reading), id + '/' + ja.text);
    assert.equal(lines[k + 1], spokenEnglish(en.text));
  }
  console.log(id, time, service, { stops: stops.length, warnings, waiting: waiting.length, byStation, loudness });
}

// 運転終了駅を途中駅にした場合と、端末の英語が停止確定まで長引いた場合。
for (const stageId of ['0-1', '1-2']) {
  const route = structuredClone(ROUTES.airport);
  const state = createState(route, { stageId, service: 'local', mode: 'normal', vehicles: {} });
  const service = route.services!.find(s => s.id === 'local')!;
  const events = new EventBus(), index = state.endIndex, station = route.stations[index];
  assert.equal(index, stageId === '0-1' ? 1 : 2);
  assert.equal(service.destination, '関西空港');
  attachSfx(events, { route, service, state, events } as GameContext);
  Object.assign(state, { state: 'run', target: index });
  spokenLines.length = cancelled.length = 0;
  events.emit('stationApproach', { index, station, remain: 799, stage: 'announce' });
  advance(stageId === '0-1' ? 30000 : 8000);
  events.emit('arrive', { index, station, final: true, judgement: { kind: 'stop' } } as any);
  state.state = 'result';
  advance(20000);
  assert.deepEqual(spokenLines.map(u => u.lang), ['ja-JP', 'en-US'], stageId);
  assert.deepEqual(cancelled, [], stageId);
}

// 運転区間の終了やオーバーランを、列車そのものの終着とは放送しない。
{
  const route = structuredClone(ROUTES['kishiwada-namba']);
  route.timeOfDay = 'morning';
  const state = createState(route, { stageId: 'all', service: 'semiExpress', mode: 'normal', vehicles: {} });
  const service = route.services!.find(s => s.id === 'semiExpress')!;
  const events = new EventBus();
  attachSfx(events, { route, service, state, events } as GameContext);
  for (const [index, kind] of [[4, 'stop'], [state.endIndex, 'overrun']] as const) {
    spokenLines.length = 0;
    events.emit('arrive', { index, station: route.stations[index], final: true, judgement: { kind } } as any);
    advance(10000);
    assert.deepEqual(spokenLines, [], route.stations[index].name + '/' + kind);
  }
}

// 高石の発話が異常に長引く場合。構内放送・戸閉め・次の発車のいずれも、始まった日英の組を分断しない。
{
  const route = structuredClone(ROUTES.shiokaze);
  const state = createState(route, { stageId: 'all', service: 'local', mode: 'normal', vehicles: {} });
  const events = new EventBus(), service = route.services!.find(s => s.id === 'local')!;
  const ctx = { route, service, state, events, cameraMode: 'outside' } as GameContext;
  attachSfx(events, ctx);
  const index = route.stations.findIndex(s => s.name === '高石'), station = route.stations[index];
  const frame = () => events.emit('frame', { dt: .05, time: state.t, state: state.state });
  const stationEvent = { index, station };
  spokenLines.length = cancelled.length = 0; autoEnd = false;
  Object.assign(state, { target: index, state: 'run', doors: 'closed' });
  state.train.s = station.platform.from - 100; state.train.v = 12;
  events.emit('stationApproach', { ...stationEvent, remain: 500, stage: 'announce' });
  frame(); advance(1200);
  assert.equal(active?.text, 'たかいし、たかいしです。');
  const call = { station: index, seq: 0, text: '待機中のみ' };
  events.emit('platformAnnouncement', call);
  state.state = 'dwell'; state.doors = 'open'; state.dwellT = 12;
  state.train.v = 0; state.train.s = station.stopS;
  events.emit('doorOpen', stationEvent);
  createOvertake(ctx).onArrive(index, true);
  assert.ok(state.overtake?.localStopped);
  events.emit('platformAnnouncement', call); frame(); advance(5000);
  state.dwellT = 3.2; events.emit('doorWarning', stationEvent); frame(); advance(3200);
  state.doors = 'closing'; events.emit('doorClose', stationEvent); advance(3500);
  state.doors = 'closed'; events.emit('doorsClosed', stationEvent);
  state.state = 'run'; events.emit('depart', stationEvent); frame(); advance(3300);
  assert.deepEqual(cancelled, []); assert.equal(spokenLines.length, 1);
  complete(); advance(1000); assert.equal(active?.text, 'Takaishi, station number N K seventeen.');
  complete(); assert.match(active!.text, /ふつうしゃ、なんばゆきです。/);
  complete(); advance(1000); assert.match(active!.text, /Local bound for Namba/);
  complete(); assert(!active); autoEnd = true;
  assert(!spokenLines.some(l => l.text === japaneseReading(call.text) || l.text === japaneseReading(doorWarning)));
}


// 固定日本語音源と端末英語を一つのキューで再生。中断や音源取得失敗は次の文を追い越さない。
{
  const playing: { text: string; finish: (ok: boolean) => void; stopped: boolean }[] = [];
  const recorded = createAnnouncer((text, finish) => {
    const x = { text, finish, stopped: false };
    playing.push(x);
    return () => { x.stopped = true; };
  });
  autoEnd = false;
  spokenLines.length = 0;
  recorded.saySequence(example);
  advance(0);
  assert.equal(playing[0].text, example[0].text);
  assert.equal(spokenLines.length, 0);
  recorded.pause();
  assert(playing[0].stopped);
  recorded.resume();
  assert.equal(playing[1].text, example[0].text);
  playing[0].finish(true);
  assert.equal(spokenLines.length, 0);
  const recordedEnded = now;
  playing[1].finish(true); advance(999); assert(!active && recorded.busy);
  advance(1); assert.equal(active?.text, spokenEnglish(example[1].text));
  assert.equal(spokenAt.get(active!)! - recordedEnded, 1000);
  complete();
  assert.equal(playing[2].text, example[2].text);
  playing[2].finish(false);
  assert.match(active!.text, /からだの ふじゆうな かた/);
  assert.doesNotMatch(active!.text, /体|方/);
  complete(); advance(999); assert(!active && recorded.busy);
  advance(1); assert.equal(active?.text, spokenEnglish(example[3].text));
  complete();
  assert(!recorded.busy);
  recorded.sayDoorWarning(doorWarning); advance(0);
  recorded.setVolume(0, 1);
  assert(playing[3].stopped);
  playing[3].finish(true); assert(!recorded.busy);
  autoEnd = true;
}

// 「電車が」に直接つながるときだけ、既存の「まもなく」の導入音と後半を分ける。
{
  assert.deepEqual(platformPhrases(departureCall), ['皆さま、まもなく、', '電車が発車いたします。扉にご注意ください。']);
  assert.deepEqual(soonTrainParts('皆さま、まもなく、電車が到着いたします。'), ['皆さま、まもなく、', '電車が到着いたします。']);
  assert.equal(soonTrainParts('皆さま、まもなく、4番線に、電車が到着いたします。'), undefined);
  assert.equal(soonTrainParts('皆さま、まもなく、急行が通過します。'), undefined);
  autoEnd = false; spokenLines.length = 0;
  voice.sayPlatform(departureCall); advance(0);
  assert.equal(active?.text, 'みなさま、まもなく、');
  complete();
  advance(299); assert(!active && voice.busy);
  advance(1); assert.equal(spokenLines[1].text, 'でんしゃがはっしゃいたします。とびらにごちゅういください。');
  complete(); assert(!voice.busy);
  voice.sayPlatform(departureCall); advance(0); complete();
  voice.cancel('platform'); advance(400);
  assert(!active && !voice.busy, '戸閉めや消音のあとに後半だけを流さない');
  autoEnd = true;
}
