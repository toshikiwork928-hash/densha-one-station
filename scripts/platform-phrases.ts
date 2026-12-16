import { LINES, ROUTES } from '../src/route';
import { realDayOf } from '../src/route/real-diagram';
import { applyService } from '../src/route/service';
import { arrivedCall, connectingCall, connectionService, departureAt, departureCall, platformCall } from '../src/audio/platform-text';
import { platformPhrases } from '../src/audio/platform-phrases';

const phrases = new Set<string>();
const add = (call: { text: string }) =>
  platformPhrases(call.text).forEach(text => phrases.add(text));
add({ text: departureCall });
for (const line of LINES) for (const dir of line.dirs) {
  const route = structuredClone(ROUTES[dir.id]);
  for (const sta of route.stations) {
    add({ text: departureAt(sta) });
    for (const stops of [false, true]) {
      for (const track of [undefined, sta.mainTrack, sta.loopTrack]) add(platformCall(stops, '電車', track));
    }
  }
  for (const time of ['morning', 'noon', 'evening', 'night'] as const) {
    route.timeOfDay = time;
    const local = applyService(route, 'local');
    for (const wait of local?.waits ?? []) {
      const svc = route.services?.find(v => v.id === wait.passedBy);
      if (!svc || !route.stations[wait.station]) continue;
      const addService = (passer: typeof svc) => {
        add(connectingCall(route, wait.station, passer));
        if (passer.stops.includes(wait.station)) add(arrivedCall(route, passer));
      };
      addService(svc);
      const seq = local!.waits!.filter(w => w.station === wait.station).indexOf(wait);
      for (const train of realDayOf(route)?.trains ?? []) {
        if (train.svc !== 'local') continue;
        const from = route.stations.findIndex(s => s.name === train.from);
        const to = route.stations.findIndex(s => s.name === train.end);
        if (from >= 0 && from <= wait.station && to >= wait.station)
          addService(connectionService(route, wait.station, svc, seq, from, to));
      }
    }
  }
}
for (const stops of [false, true]) {
  for (let i = 1; i <= 9; i++) {
    add(platformCall(stops, '電車', i + '番線'));
    add({ text: departureAt({ ...ROUTES.shiokaze.stations[0], mainTrack: i + '番線', enterLoop: false }) });
  }
  for (const label of ['電車','普通車','各停','急行','区間急行','空港急行','特急サザン','特急ラピートα','特急ラピートβ']) {
    add(platformCall(stops, (stops ? '反対側のホームに、' : '反対側のホームを、') + label));
  }
}
console.log(JSON.stringify([...phrases].map(key => ({
  key, english: false,
  text: key.replace(/α/g, 'アルファ').replace(/β/g, 'ベータ'),
}))));
