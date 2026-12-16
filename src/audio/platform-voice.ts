import offsets from '../../assets/platform/offsets.json';
import meiOffsets from '../../assets/voice/mei-platform.json';
import extraOffsets from '../../assets/voice/mei-platform-extra.json';
import numberedOffsets from '../../assets/platform/numbered-departures.json';
import { platformPhrases, soonTrainParts, SOON_TRAIN_PAUSE } from './platform-phrases';
import { announcementRate as rate, loadAnnouncementBank, waitForAnnouncement, type AnnouncementOffsets } from './announcement-bank';

const legacyClips: AnnouncementOffsets = offsets;
const numberedClips: AnnouncementOffsets = numberedOffsets;
const meiClips: AnnouncementOffsets = meiOffsets;
const extraClips: AnnouncementOffsets = extraOffsets;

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
  const ready = loadAnnouncementBank(new URL('../../assets/voice/mei-platform.mp3', import.meta.url));
  const extraReady = loadAnnouncementBank(new URL('../../assets/voice/mei-platform-extra.mp3', import.meta.url));
  const numberedReady = loadAnnouncementBank(new URL('../../assets/platform/numbered-departures.mp3', import.meta.url));
  // 旧バンクの英語録音には手を加えない。現行の構内放送は日本語のみ。
  let legacyReady: Promise<AudioBuffer | null> | undefined;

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
      const parts = platformPhrases(ja), shortPause = !!soonTrainParts(ja);
      const numbered = Object.hasOwn(numberedClips, ja);
      const legacyEnglish = parts.every(key => /^[A-Za-z]/.test(key) && Object.hasOwn(legacyClips, key));
      const clips = parts.map(key => {
        if (numbered) return { offset: numberedClips[key], bank: numberedReady };
        if (legacyEnglish) return { offset: legacyClips[key],
          bank: legacyReady ??= loadAnnouncementBank(new URL('../../assets/platform/announcements.mp3', import.meta.url)) };
        return Object.hasOwn(meiClips, key) ? { offset: meiClips[key], bank: ready }
          : { offset: extraClips[key], bank: extraReady };
      });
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
      const buffers = await Promise.all(clips.map(clip => waitForAnnouncement(clip.bank)));
      if (token !== generation) return;
      pending = false;
      if (buffers.some(buffer => !buffer) || clips.some(clip => !clip.offset)) {
        fallback(Math.max(0, speechAt - ac.currentTime));
        return;
      }
      let at = Math.max(ac.currentTime + .025, speechAt);
      for (const [i, key] of parts.entries()) {
        const [start, length] = clips[i].offset;
        const source = ac.createBufferSource();
        source.buffer = buffers[i];
        source.connect(hp);
        source.onended = () => { active.delete(source); source.disconnect(); };
        active.add(source);
        source.start(at, start / rate, length / rate);
        at += length / rate + (shortPause && i === 0 ? SOON_TRAIN_PAUSE : key.endsWith('。') ? .2 : .045);
      }
    },
  };
}
