import offsets from '../../assets/platform/offsets.json';
import numberedOffsets from '../../assets/platform/numbered-departures.json';
import { platformPhrases } from './platform-phrases';

const clips: Record<string, number[]> = offsets;
const numberedClips: Record<string, number[]> = numberedOffsets;
const rate = 22050;

/** ホームの屋根や向かいの壁から返る初期反射と、短く減衰する残響。 */
function platformImpulse(ac: BaseAudioContext) {
  const buffer = ac.createBuffer(2, Math.ceil(ac.sampleRate * .86), ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let lp = 0;
    for (let i = Math.floor(.04 * ac.sampleRate); i < data.length; i++) {
      lp += .32 * (Math.random() * 2 - 1 - lp);
      data[i] = lp * Math.exp(-7 * (i / ac.sampleRate - .04)) * .075;
    }
    for (const [t, gain] of [[.049, .58], [.092, .4], [.151, .26], [.236, .13]]) {
      data[Math.round((t + ch * .007) * ac.sampleRate)] += gain;
    }
  }
  return buffer;
}

/** 車内チャイム・ブザーと独立した駅スピーカー。音量と残響は再生中でも変えられる。 */
export function createPlatformVoice(ac: BaseAudioContext, destination: AudioNode) {
  const hp = ac.createBiquadFilter(), lp = ac.createBiquadFilter();
  hp.type = 'highpass'; hp.frequency.value = 270;
  lp.type = 'lowpass'; lp.frequency.value = 4700;
  const room = ac.createConvolver(), wet = ac.createGain(), level = ac.createGain();
  room.normalize = false;
  room.buffer = platformImpulse(ac);
  hp.connect(lp).connect(level).connect(destination);
  lp.connect(room).connect(wet).connect(level);
  const active = new Set<AudioScheduledSourceNode>();
  let generation = 0, pending = false;
  // 元のサンプリング周波数で保持し、再生時に出力機器の周波数へ変換する。
  const load = (url: URL) => fetch(url).then(async response => {
    if (!response.ok) throw new Error('駅放送を取得できません。');
    const decoder = new OfflineAudioContext(1, 1, rate);
    return decoder.decodeAudioData(await response.arrayBuffer());
  }).catch(() => null);
  const ready = load(new URL('../../assets/platform/announcements.mp3', import.meta.url));
  // 番号付きの発車案内も、無加工の端末音声ではなくこの駅スピーカーから流す。
  // 既存の音声バンクは変更せず、この文だけ別のバンクを使う。
  const numberedReady = load(new URL('../../assets/platform/numbered-departures.mp3', import.meta.url));

  function cancel() {
    generation++;
    pending = false;
    for (const source of active) source.stop();
    active.clear();
  }

  return {
    get busy() { return pending || active.size > 0; },
    cancel,
    setMix(volume: number, echo: number) {
      level.gain.setTargetAtTime(volume, ac.currentTime, .025);
      wet.gain.setTargetAtTime(echo * .72, ac.currentTime, .025);
    },
    async play(ja: string, chime: boolean, fallback: (delay: number) => void) {
      cancel();
      const token = generation;
      pending = true;
      const parts = platformPhrases(ja);
      const numbered = Object.hasOwn(numberedClips, ja);
      const index = numbered ? numberedClips : clips;
      const start = ac.currentTime;
      // 接続時だけ、同じホーム放送バスで三音チャイム。ポーズ・消音・取消も音声と共通。
      if (chime) [784, 659, 1047].forEach((freq, i) => {
        const t = start + i * .29, osc = ac.createOscillator(), gain = ac.createGain();
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(.12, t + .015);
        gain.gain.exponentialRampToValueAtTime(.0001, t + .62);
        osc.connect(gain).connect(hp);
        osc.onended = () => { active.delete(osc); osc.disconnect(); gain.disconnect(); };
        active.add(osc); osc.start(t); osc.stop(t + .65);
      });
      const speechAt = start + (chime ? 1.15 : 0);
      const buffer = await Promise.race([numbered ? numberedReady : ready, new Promise<null>(resolve => setTimeout(() => resolve(null), 1200))]);
      if (token !== generation) return;
      pending = false;
      if (!buffer || parts.some(key => !Object.hasOwn(index, key))) {
        fallback(Math.max(0, speechAt - ac.currentTime));
        return;
      }
      let at = Math.max(ac.currentTime + .025, speechAt);
      for (const key of parts) {
        const [start, length] = index[key];
        const source = ac.createBufferSource();
        source.buffer = buffer;
        source.connect(hp);
        source.onended = () => { active.delete(source); source.disconnect(); };
        active.add(source);
        source.start(at, start / rate, length / rate);
        at += length / rate + (key.endsWith('。') ? .2 : .045);
      }
    },
  };
}
