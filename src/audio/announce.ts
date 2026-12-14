// 車内放送: Web Speech API。非対応・音声なしの環境では何もしない
// 女性音声を優先し、一覧が未取得でも言語を指定してブラウザーに読み上げを依頼する。
export interface Announcer {
  readonly busy: boolean;
  say(text: string, delaySec?: number, lang?: 'ja-JP' | 'en-US'): void;
  sayBilingual(ja: string, en: string, delaySec?: number): void;
  saySequence(items: SpeechLine[], delaySec?: number): void;
  sayPlatform(ja: string, delaySec?: number): void;
  cancel(): void;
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
export interface SpeechLine { text: string; lang: SpeechLanguage }
interface SpeechItem extends SpeechLine { platform?: boolean }
interface Pending { id: number; at: number; items: SpeechItem[]; left: number }

export function createAnnouncer(): Announcer {
  const synth: SpeechSynthesis | null = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
  let volume = 1, platformVolume = .6, paused = false;
  const timers: Pending[] = [];
  /** 読み上げ中・読み上げ待ちの文（終わったら外す） */
  const speaking: SpeechItem[] = [];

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
  function speak(item: SpeechItem) {
    const gain = item.platform ? platformVolume : volume;
    if (!synth || gain <= 0) return;
    try {
      const text = item.lang === 'ja-JP'
        ? item.text.replace(/α/g, 'アルファ').replace(/β/g, 'ベータ')
        : spokenEnglish(item.text);
      const u = new SpeechSynthesisUtterance(text);
      u.lang = item.lang;
      const voice = pickVoice(item.lang);
      if (voice) u.voice = voice;
      u.rate = 1.0; u.pitch = 1.0; u.volume = Math.max(0, Math.min(1, gain));
      const done = () => { if (paused) return; const i = speaking.indexOf(item); if (i >= 0) speaking.splice(i, 1); };
      u.onend = done; u.onerror = done;
      synth.speak(u);
      speaking.push(item);
    } catch { /* 無視 */ }
  }
  function schedule(items: SpeechItem[], delaySec: number) {
    if (!synth || !items.length || (items[0].platform ? platformVolume : volume) <= 0) return;
    const p: Pending = { id: 0, at: performance.now() + delaySec * 1000, items, left: delaySec * 1000 };
    timers.push(p);
    if (paused) return;
    p.id = window.setTimeout(() => {
      timers.splice(timers.indexOf(p), 1);
      for (const item of items) speak(item);
    }, p.left);
  }

  return {
    get busy() { return speaking.length > 0 || timers.length > 0; },
    say(text, delaySec = 0, lang: SpeechLanguage = 'ja-JP') {
      schedule([{ text, lang }], delaySec);
    },
    sayBilingual(ja, en, delaySec = 0) {
      schedule([{ text: ja, lang: 'ja-JP' }, { text: en, lang: 'en-US' }], delaySec);
    },
    saySequence(items, delaySec = 0) {
      schedule(items, delaySec);
    },
    sayPlatform(ja, delaySec = 0) {
      schedule([{ text: ja, lang: 'ja-JP', platform: true }], delaySec);
    },
    cancel() {
      while (timers.length) clearTimeout(timers.pop()!.id);
      speaking.length = 0;
      try { synth?.cancel(); } catch { /* 無視 */ }
    },
    setVolume(v, platform) {
      volume = v;
      platformVolume = platform;
      if (speaking.some(item => (item.platform ? platform : v) <= 0) || (v <= 0 && platform <= 0)) this.cancel();
    },
    pause() {
      if (paused) return;
      paused = true;
      const now = performance.now();
      for (const p of timers) { clearTimeout(p.id); p.left = Math.max(0, p.at - now); }
      try { if (speaking.length) synth?.cancel(); } catch { /* 無視 */ }
    },
    resume() {
      if (!paused) return;
      paused = false;
      const again = speaking.splice(0), list = timers.splice(0);
      // 古い発話のキャンセル通知が遅れて届いても、再開後の発話を取り除かない。
      for (const t of again) speak({ ...t });
      for (const p of list) schedule(p.items, p.left / 1000);
    },
  };
}
