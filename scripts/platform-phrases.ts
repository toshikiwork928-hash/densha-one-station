import { LINES, ROUTES } from '../src/route';
import { applyService } from '../src/route/service';
import { spokenEnglish } from '../src/audio/announce';
import { stationEnglish } from '../src/audio/announce-text';
import { connectingCall, departureCall, platformCall } from '../src/audio/platform-text';
import { platformPhrases } from '../src/audio/platform-phrases';

const phrases = new Set<string>([departureCall, 'The train is departing.']);
const add = (call: { text: string; english: string }) =>
  platformPhrases(call.text, call.english).forEach(text => phrases.add(text));
for (const line of LINES) for (const dir of line.dirs) {
  const route = structuredClone(ROUTES[dir.id]);
  for (const sta of route.stations) {
    phrases.add(stationEnglish(sta) + '.');
    for (const stops of [false, true]) {
      for (const track of [undefined, sta.mainTrack, sta.loopTrack]) add(platformCall(sta, stops, '電車', 'The train', track));
    }
  }
  for (const time of ['morning', 'noon', 'evening', 'night'] as const) {
    route.timeOfDay = time;
    const local = applyService(route, 'local');
    for (const wait of local?.waits ?? []) {
      const svc = route.services?.find(v => v.id === wait.passedBy);
      if (svc && route.stations[wait.station]) add(connectingCall(route, wait.station, svc));
    }
  }
}
const example = ROUTES.shiokaze.stations[0];
for (const stops of [false, true]) {
  for (let i = 1; i <= 9; i++) add(platformCall(example, stops, '電車', 'The train', i + '番線'));
  for (const label of ['電車','普通車','各停','急行','区間急行','空港急行','特急サザン','特急ラピートα','特急ラピートβ']) {
    add(platformCall(example, stops, (stops ? '反対側のホームに、' : '反対側のホームを、') + label, 'The train on the opposite platform'));
  }
}
console.log(JSON.stringify([...phrases].map(key => ({
  key, english: /^[a-z]/i.test(key),
  text: spokenEnglish(key).replace(/α/g, 'アルファ').replace(/β/g, 'ベータ').replace(/Rapi:t/g, 'Rapid'),
}))));
