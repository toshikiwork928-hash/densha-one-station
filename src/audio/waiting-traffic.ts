import type { GameContext } from '../core/context';
import { encounterMotion } from '../game/timed-waits';
import { playerPathLat, stationPassingPaths } from '../route/service';
import type { AudioCore } from './engine';

interface TrafficSample { gain: number; speed: number; pan: number; doppler: number }

/** 音源の位置は待避中に実際に描画される編成。自車の先頭寄りを聴取位置とする。 */
export function waitingTrafficSample({ state: st, route }: Pick<GameContext, 'state' | 'route'>): TrafficSample | undefined {
  if (st.state !== 'dwell' || st.paused || st.target >= st.endIndex) return;
  const clock = route.startClock + st.t, ear = st.train.s - 7;
  const path = stationPassingPaths(route, st.target)?.passing;
  let loudest: TrafficSample | undefined;
  const mix = (head: number, length: number, speed: number) => {
    if (speed < .3) return;
    const p = Math.min(head, Math.max(ear, head - length));
    const lateral = path ? path(p) - playerPathLat(route, ear) : 6;
    const distance = Math.hypot(p - ear, lateral);
    if (distance >= 390) return;
    const gain = (1 - distance / 390) ** 1.8 / (1 + (distance / 48) ** 1.35);
    const sample = { gain, speed, pan: Math.max(-.75, Math.min(.75, lateral / 12)),
      doppler: 343 / (343 - speed * (ear - p) / Math.max(8, distance)) };
    if (!loudest || gain * speed > loudest.gain * loudest.speed) loudest = sample;
  };
  // 普通の動的待避は信号と車体描画に使うステートから。同じ相手を時刻指定側から重ねない。
  const o = st.overtake;
  if (o?.localStopped && o.phase === 'run' && o.station === st.target) mix(o.head, o.len, o.v);
  for (const wait of st.timedWaits) {
    if (wait.index !== st.target) continue;
    const pose = encounterMotion(wait, clock), next = encounterMotion(wait, clock + .05);
    if (pose && next) mix(pose.head, wait.length, Math.max(0, (next.head - pose.head) / .05));
  }
  return loudest;
}

/** 構内放送とは独立した効果音。接近・離脱の転動とモーター、通過時の風切り。停車中は転動を止める。 */
export function createWaitingTrafficSound(core: AudioCore) {
  const { ac } = core;
  const rolling = ac.createBiquadFilter(), wind = ac.createBiquadFilter();
  rolling.type = 'bandpass'; rolling.Q.value = .8; rolling.frequency.value = 160;
  wind.type = 'bandpass'; wind.Q.value = .6; wind.frequency.value = 520;
  const rollLevel = ac.createGain(), windLevel = ac.createGain(), motorLevel = ac.createGain();
  rollLevel.gain.value = windLevel.gain.value = motorLevel.gain.value = 0;
  const pan = typeof ac.createStereoPanner === 'function' ? ac.createStereoPanner() : undefined;
  const out = pan ?? core.run;
  pan?.connect(core.run);
  core.noiseSrc('brown').connect(rolling).connect(rollLevel).connect(out);
  core.noiseSrc('pink').connect(wind).connect(windLevel).connect(out);
  const motor = ac.createOscillator(); motor.type = 'triangle'; motor.frequency.value = 75;
  motor.connect(motorLevel).connect(out); motor.start();
  return (sample?: TrafficSample) => {
    const at = ac.currentTime, v = sample?.speed ?? 0, k = sample?.gain ?? 0, freq = sample?.doppler ?? 1;
    rollLevel.gain.setTargetAtTime(.33 * k * Math.min(1, v / 12), at, .09);
    windLevel.gain.setTargetAtTime(.35 * k * Math.min(1, (v / 24) ** 1.8), at, .09);
    motorLevel.gain.setTargetAtTime(.035 * k * Math.min(1, v / 9), at, .09);
    rolling.frequency.setTargetAtTime((140 + 5 * v) * freq, at, .12);
    wind.frequency.setTargetAtTime((540 + 9 * v) * freq, at, .1);
    motor.frequency.setTargetAtTime((65 + 9.5 * v) * freq, at, .1);
    if (sample) pan?.pan.setTargetAtTime(sample.pan, at, .12);
  };
}
