import { DOOR_SOUND_AIR_OPEN, DOOR_SOUND_AIR_CLOSE, DOOR_SOUND_SLIDE, DOOR_SOUND_CONTACT } from '../core/door-motion';
// 駅の音: ドアチャイム・ドア開閉・発車ブザー・ホームのざわめき
import { harmonicWave, type AudioCore } from './engine';
import type { Brakes } from './brakes';

export interface StationSfx {
  doorChime(when?: number): void;
  door(open: boolean): void;
  departureBuzzer(seconds: number): void;
  /** ホームのざわめき量 0..1 */
  setMurmur(x: number): void;
  update(): void;
  silence(): void;
}

export function createStation(core: AudioCore, brakes: Brakes): StationSfx {
  const { ac } = core;
  let buzzer: GainNode | undefined;
  function stopBuzzer() {
    if (!buzzer) return;
    buzzer.gain.cancelScheduledValues(ac.currentTime);
    buzzer.gain.setTargetAtTime(0, ac.currentTime, .01);
    buzzer = undefined;
  }

  // ホームのスピーカー経由の響き（帯域制限＋短いディレイ）
  const speaker = ac.createGain(); speaker.gain.value = .9;
  const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 350;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5500;
  const delay = ac.createDelay(1); delay.delayTime.value = .19;
  const fb = ac.createGain(); fb.gain.value = .28;
  speaker.connect(hp).connect(lp).connect(core.sfx);
  lp.connect(delay).connect(fb).connect(delay); fb.connect(core.sfx);

  // ざわめき: 声の帯域の狭帯域ノイズ数本をゆっくり揺らす
  const murmurOut = ac.createGain(); murmurOut.gain.value = 0; murmurOut.connect(core.sfx);
  const voices = [380, 620, 950, 1500].map((f, i) => {
    const src = core.noiseSrc(i % 2 ? 'pink' : 'white');
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 5;
    const g = ac.createGain(); g.gain.value = .3;
    src.connect(bp).connect(g).connect(murmurOut);
    return { g, bp, f, phase: Math.random() * 10 };
  });

  function doorChime(when = ac.currentTime) {
      // 2音の下降チャイム ×3（オリジナル）
      for (let i = 0; i < 3; i++) {
        const t = when + i * .62;
        core.tone(core.sfx, 1175, .55, .07, t, 'sine', .004);
        core.tone(core.sfx, 2350, .25, .012, t, 'sine', .004);
        core.tone(core.sfx, 880, .7, .07, t + .3, 'sine', .004);
        core.tone(core.sfx, 1760, .3, .012, t + .3, 'sine', .004);
      }
  }

  return {
    doorChime,
    door(open) {
      const t = ac.currentTime + (open ? DOOR_SOUND_AIR_OPEN : DOOR_SOUND_AIR_CLOSE);
      if (!open) doorChime();
      // エア（プシュー）→ 戸袋への摺動（ゴロゴロ）→ 当たり（ドン）
      brakes.hiss(t, open ? .9 : .7, .07, 2600);
      const slide = core.noiseSrc('brown', t + DOOR_SOUND_SLIDE, 1.4);
      const slp = ac.createBiquadFilter(); slp.type = 'bandpass'; slp.frequency.value = 260; slp.Q.value = 1.2;
      const sg = ac.createGain();
      sg.gain.setValueAtTime(0, t + DOOR_SOUND_SLIDE); sg.gain.linearRampToValueAtTime(.22, t + .3);
      sg.gain.linearRampToValueAtTime(.18, t + 1.1); sg.gain.exponentialRampToValueAtTime(.0001, t + 1.35);
      slide.connect(slp).connect(sg).connect(core.sfx);
      core.burst(core.sfx, { when: t + DOOR_SOUND_CONTACT, dur: .2, vol: open ? .14 : .26, f: 110, q: .8, kind: 'brown' });
      core.burst(core.sfx, { when: t + DOOR_SOUND_CONTACT, dur: .05, vol: .05, f: 1800, q: 2 });
    },
    departureBuzzer(seconds) {
      stopBuzzer();
      if (seconds < .2) return;
      // 泉大津駅のブザーの主要な周波数帯を、単一の周期波形で近似する。
      const osc = ac.createOscillator(), env = ac.createGain(), t = ac.currentTime;
      osc.frequency.value = 184;
      osc.setPeriodicWave(harmonicWave(ac, { 2: 1, 3: .14, 4: .12, 5: .46, 10: .55 }));
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(.095, t + .045);
      env.gain.setValueAtTime(.095, t + seconds - .07);
      env.gain.linearRampToValueAtTime(0, t + seconds);
      osc.connect(env).connect(speaker);
      osc.start(t);
      osc.stop(t + seconds);
      buzzer = env;
      osc.onended = () => { if (buzzer === env) buzzer = undefined; };
    },
    setMurmur(x) { murmurOut.gain.setTargetAtTime(.05 * x, ac.currentTime, .8); },
    update() {
      const now = ac.currentTime;
      for (const v of voices) {
        v.phase += .016;
        const a = .15 + .35 * Math.max(0, Math.sin(v.phase * 1.3 + Math.sin(v.phase * .37) * 3));
        v.g.gain.setTargetAtTime(a, now, .12);
        v.bp.frequency.setTargetAtTime(v.f * (1 + .15 * Math.sin(v.phase * 2.1)), now, .2);
      }
    },
    silence() { stopBuzzer(); murmurOut.gain.setTargetAtTime(0, ac.currentTime, .3); },
  };
}
