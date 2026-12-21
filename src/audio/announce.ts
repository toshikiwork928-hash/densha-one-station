// 日本語は合成済み音源を優先。英語と音源が使えない場合の日本語は端末音声。
import { japaneseReading } from './japanese-reading';
import { soonTrainParts, SOON_TRAIN_PAUSE } from './platform-phrases';
type Cue = 'departure' | 'approach' | 'door' | 'platform' | 'terminus';
export interface Announcer {
  readonly busy: boolean;
  sayDoorWarning(text: string): void;
  sayBilingual(ja: string, en: string, delaySec?: number): void;
  saySequence(items: SpeechLine[], delaySec?: number, cue?: 'departure' | 'approach' | 'terminus'): void;
  sayPlatform(ja: string, delaySec?: number): void;
  cancel(cue?: Cue): void;
  leaveStation(): void;
  setVolume(v: number, platform: number): void;
  /** 一時停止: 予約中の放送の残り時間を保持し、読み上げ中の放送は止める（再開時にその文を最初から読み直す） */
  pause(): void;
  resume(): void;
}

const small = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

/** NK01 は zero one、NK12 は twelve、NK45-1 は forty-five dash one と読む。 */
export function spokenEnglish(text: string): string {
  return text.replace(/NK(\d{2})(?:-(\d))?/g, (_, code: string, branch?: string) => {
    const n = Number(code);
    const number = n < 10 ? 'zero ' + small[n] : n < 20 ? small[n]
      : tens[Math.floor(n / 10)] + (n % 10 ? '-' + small[n % 10] : '');
    return 'N K ' + number + (branch ? ' dash ' + small[Number(branch)] : '');
  });
}
type SpeechLanguage = 'ja-JP' | 'en-US';
export interface SpeechLine { text: string; lang: SpeechLanguage; pauseBefore?: number; canStart?: () => boolean }
interface SpeechItem extends SpeechLine { cue: Cue; sequence: object; retry?: boolean; noRecording?: boolean }
const CAB_LANGUAGE_GAP_SEC = 1;
type RecordedCab = (text: string, complete: (played: boolean) => void) => (() => void) | undefined;
interface Pending { id: number; at: number; items: SpeechItem[]; left: number }

export function createAnnouncer(recordedCab?: RecordedCab): Announcer {
  const synth: SpeechSynthesis | null = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
  let volume = 1, platformVolume = .6, paused = false;
  const timers: Pending[] = [];
  // 音声合成に渡すのは先頭の1文だけ。言語の切替と場面ごとの取消をこちらで管理する。
  const queue: SpeechItem[] = [];
  let current: { stop: () => void } | undefined;
  let watchdog = 0;
  const gain = (item: SpeechItem) => item.cue === 'platform' ? platformVolume : volume;

  const pickVoice = (lang: SpeechLanguage): SpeechSynthesisVoice | null => {
    if (!synth) return null;
    const prefix = lang.slice(0, 2);
    const list = synth.getVoices().filter(v => v.lang.toLowerCase().startsWith(prefix));
    const female = lang === 'ja-JP'
      ? /nanami|kyoko|haruka|ayumi|sayaka|o-ren|mizuki|mayu|女性|female|google 日本語/i
      : /\b(aria|jenny|zira|samantha|susan|hazel|ava|victoria|serena|karen|moira|natasha|michelle|emma|female)\b|google us english|女性/i;
    const matches = list.filter(v => female.test(v.name));
    const exact = (v: SpeechSynthesisVoice) => v.lang.replace('_', '-').toLowerCase() === lang.toLowerCase();
    return matches.find(exact) ?? matches[0] ?? list.find(v => v.default) ?? list.find(exact) ?? list[0] ?? null;
  };
  // 初回の放送までに音声一覧の取得を始める。
  synth?.getVoices();
  function pump() {
    if (paused || current || !queue.length) return;
    // 先行する音声が長引いたら、期限を過ぎた未再生の文だけを外す。再生中の文は切らない。
    while (queue[0]?.canStart && !queue[0].canStart()) queue.shift();
    if (!queue.length) return;
    const item = queue[0];
    const job = { stop: () => {} };
    current = job;
    const done = (result: 'complete' | 'retry' | 'skip' = 'skip') => {
      // cancel / pause の後で古い end や error が届いても、次の文に触れない。
      if (current !== job) return;
      window.clearTimeout(watchdog);
      current = undefined;
      if (result === 'retry' && !item.retry) item.retry = true; // 指定音声を外し、同じ言語で一度だけ再試行
      else {
        const next = queue[1];
        // 同じ車内案内の日本語が終わった時点から英語まで。別の案内には持ち越さない。
        if (result === 'complete' && item.cue !== 'platform' && item.lang === 'ja-JP'
          && next?.sequence === item.sequence && next.lang === 'en-US') {
          next.pauseBefore = Math.max(next.pauseBefore ?? 0, CAB_LANGUAGE_GAP_SEC);
        }
        queue.shift();
      }
      pump();
    };
    if (item.pauseBefore) {
      // 句読点だけでは間を置かない端末がある。前半の終了から後半までを実時間で空ける。
      const timer = window.setTimeout(() => {
        if (current !== job) return;
        current = undefined;
        item.pauseBefore = 0;
        pump();
      }, item.pauseBefore * 1000);
      job.stop = () => window.clearTimeout(timer);
      return;
    }
    if (item.lang === 'ja-JP' && item.cue !== 'platform' && !item.noRecording && recordedCab) {
      const stop = recordedCab(item.text, played => {
        if (current !== job) return;
        if (played) { done('complete'); return; }
        current = undefined;
        item.noRecording = true;
        pump();
      });
      if (stop) { job.stop = stop; return; }
    }
    if (!synth) { done(); return; }
    const text = item.lang === 'ja-JP' ? japaneseReading(item.text) : spokenEnglish(item.text);
    try {
      const u = new SpeechSynthesisUtterance(text);
      job.stop = () => synth.cancel();
      u.lang = item.lang;
      const voice = !item.retry && pickVoice(item.lang);
      if (voice) u.voice = voice;
      u.volume = Math.max(0, Math.min(1, gain(item)));
      u.onend = () => done('complete');
      u.onerror = e => done(e.error === 'not-allowed' ? 'skip' : 'retry');
      // 一部端末で終了通知が消えても、読み上げが止まったら次の言語へ進む。
      const check = () => {
        if (current !== job) return;
        if (!synth.speaking && !synth.pending) done('complete');
        else watchdog = window.setTimeout(check, 1000);
      };
      watchdog = window.setTimeout(check, 5000);
      synth.speak(u);
    } catch {
      done();
    }
  }

  function schedule(lines: SpeechLine[], delaySec: number, cue: Cue) {
    const sequence = {};
    const items = lines.map(line => ({ ...line, cue, sequence }));
    if ((!synth && !recordedCab) || !items.length || gain(items[0]) <= 0) return;
    const p: Pending = { id: 0, at: performance.now() + delaySec * 1000, items, left: delaySec * 1000 };
    timers.push(p);
    if (paused) return;
    p.id = window.setTimeout(() => {
      const i = timers.indexOf(p);
      if (i < 0 || paused) return;
      timers.splice(i, 1);
      queue.push(...items);
      pump();
    }, p.left);
  }

  function stopCurrent() {
    if (!current) return;
    const job = current;
    current = undefined;
    window.clearTimeout(watchdog);
    try { job.stop(); } catch { /* 非対応端末 */ }
  }
  function discard(matches: (item: SpeechItem) => boolean) {
    for (let i = timers.length - 1; i >= 0; i--) {
      if (matches(timers[i].items[0])) window.clearTimeout(timers.splice(i, 1)[0].id);
    }
    if (current && matches(queue[0])) stopCurrent();
    for (let i = queue.length - 1; i >= 0; i--) if (matches(queue[i])) queue.splice(i, 1);
    pump();
  }

  return {
    get busy() { return queue.length > 0 || timers.length > 0; },
    sayDoorWarning(text) {
      schedule([{ text, lang: 'ja-JP' }], 0, 'door');
    },
    sayBilingual(ja, en, delaySec = 0) {
      schedule([{ text: ja, lang: 'ja-JP' }, { text: en, lang: 'en-US' }], delaySec, 'departure');
    },
    saySequence(items, delaySec = 0, cue = 'departure') {
      schedule(items, delaySec, cue);
    },
    sayPlatform(ja, delaySec = 0) {
      const parts = soonTrainParts(ja);
      schedule(parts
        ? [{ text: parts[0], lang: 'ja-JP' }, { text: parts[1], lang: 'ja-JP', pauseBefore: SOON_TRAIN_PAUSE }]
        : [{ text: ja, lang: 'ja-JP' }], delaySec, 'platform');
    },
    cancel(cue) {
      discard(item => !cue || item.cue === cue);
    },
    leaveStation() {
      // すでに読み上げを始めた到着案内だけは英語まで続け、前駅の未再生の予約は残さない。
      const finishing = current && queue[0].cue === 'approach';
      discard(item => !finishing || item.cue !== 'approach');
    },
    setVolume(v, platform) {
      volume = v;
      platformVolume = platform;
      discard(item => gain(item) <= 0);
    },
    pause() {
      if (paused) return;
      paused = true;
      const now = performance.now();
      for (const p of timers) { window.clearTimeout(p.id); p.left = Math.max(0, p.at - now); }
      stopCurrent();
    },
    resume() {
      if (!paused) return;
      paused = false;
      pump();
      for (const p of timers.splice(0)) schedule(p.items, p.left / 1000, p.items[0].cue);
    },
  };
}
