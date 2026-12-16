import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ROUTES } from '../src/route';
import { applyService, selectableServices } from '../src/route/service';
import { createState, stagesOf } from '../src/game/state';
import { approachMessages, departureMessages, doorWarning, isTerminus, previewSpeech, terminusText } from '../src/audio/announce-text';
import { cabPhrases, japaneseReading } from '../src/audio/japanese-reading';
import { departureAt, arrivedCall, connectingCall } from '../src/audio/platform-text';
import { localConnectionEncounter, namedConnection, timedConnectionService } from '../src/audio/connection-info';
import { platformPhrases } from '../src/audio/platform-phrases';

const cabin = new Set<string>();
const platform = new Set<string>();
const captureCab = (s: string) => cabPhrases(s).forEach(p => cabin.add(p));
const capturePlatform = (call: string) => platformPhrases(call).forEach(p => platform.add(p));
captureCab(doorWarning); captureCab(previewSpeech.ja);
const numbered = JSON.parse(readFileSync('assets/platform/numbered-departures.json', 'utf8')) as Record<string, number[]>;
for (const p of JSON.parse(readFileSync(process.argv[2], 'utf8')) as { key: string; english: boolean }[])
  if (!p.english && !Object.hasOwn(numbered, p.key)) platform.add(p.key);

for (const source of Object.values(ROUTES)) for (const time of ['morning', 'noon', 'evening', 'night'] as const) {
  const original = structuredClone(source);
  original.timeOfDay = time;
  for (const option of selectableServices(original)) {
    const route = structuredClone(original);
    applyService(route, option.id);
    const work = structuredClone(original);
    for (const stage of stagesOf(route)) {
      const { fromIndex, endIndex, timedWaits } = createState(work, { stageId: stage.id, service: option.id, mode: 'normal', vehicles: {} });
      const svc = work.services!.find(x => x.id === option.id)!;
      for (let index = fromIndex; index <= endIndex; index++) {
        const here = work.stations[index];
        if (here.pass) continue;
        if (index === endIndex && isTerminus(work, index, svc)) captureCab(terminusText(work, index));
        const call = departureAt(here);
        if (!Object.hasOwn(numbered, call)) capturePlatform(call);
        for (const line of approachMessages(work, index))
          if (line.lang === 'ja-JP') captureCab(line.text);
        for (const wait of [false, true]) for (const line of departureMessages(work, index, wait, svc, index === fromIndex, endIndex))
          if (line.lang === 'ja-JP') captureCab(line.text);
        for (const wait of timedWaits.filter(w => w.index === index)) {
          const e = wait.encounter;
          if (e.svc === 'local') continue;
          const named = timedConnectionService(work, e);
          capturePlatform(connectingCall(work, index, named, e).text);
          if (e.arrival < e.departure) capturePlatform(arrivedCall(work, index, named, e).text);
        }
        if (svc.id !== 'local' || index >= endIndex) continue;
        for (const [seq, wait] of (svc.waits?.filter(w => w.station === index) ?? []).entries()) {
          const fallback = work.services?.find(x => x.id === wait.passedBy);
          if (!fallback) continue;
          const e = localConnectionEncounter(work, index, fallback, seq, fromIndex, endIndex);
          const actual = e ? namedConnection(work, fallback, e) : fallback;
          capturePlatform(connectingCall(work, index, actual).text);
          if (actual.stops.includes(index)) capturePlatform(arrivedCall(work, index, actual, e).text);
        }
      }
    }
  }
}
const kana = /^[ぁ-ゖー、。 \t]+$/u;
const list = (set: Set<string>) => [...set].sort().map(key => ({ key, text: japaneseReading(key) }));
const result = { cab: list(cabin), platform: list(platform) };
const mistakes = [...result.cab, ...result.platform].filter(x => !kana.test(x.text));
assert(!mistakes.length, JSON.stringify(mistakes, null, 2));
console.log(JSON.stringify(result));
