// 車内放送: Web Speech API。非対応・音声なしの環境では何もしない
// 端末にある女性音声を選び、言語が一致する候補がない場合は読み上げを省く。
export interface Announcer {
  readonly busy: boolean;
  say(text: string, delaySec?: number, lang?: 'ja-JP' | 'en-US'): void;
  sayBilingual(ja: string, en: string, delaySec?: number): void;
  cancel(): void;
  setVolume(v: number): void;
  /** 一時停止: 予約中の放送の残り時間を保持し、読み上げ中の放送は止める（再開時にその文を最初から読み直す） */
  pause(): void;
  resume(): void;
}

const digits = 'zero one two three four five six seven eight nine'.split(' ');
type SpeechLanguage = 'ja-JP' | 'en-US';
interface SpeechItem { text: string; lang: SpeechLanguage }
interface Pending { id: number; at: number; items: SpeechItem[]; left: number }

export function createAnnouncer(): Announcer {
  const synth: SpeechSynthesis | null = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
  let volume = 1, paused = false;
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
    return matches.find(v => v.lang.replace('_', '-').toLowerCase() === lang.toLowerCase()) ?? matches[0] ?? null;
  };
  // 初期化直後は音声一覧が空の端末がある。古くなった案内は後から再生しない。
  const loading = new Map<SpeechItem, number>();
  function flushVoices() {
    if (!synth?.getVoices().length || paused) return;
    for (const [item, deadline] of [...loading]) {
      loading.delete(item);
      if (performance.now() <= deadline) speak(item);
    }
  }
  synth?.addEventListener('voiceschanged', flushVoices);
  synth?.getVoices();
  function speak(item: SpeechItem) {
    if (!synth || volume <= 0) return;
    try {
      const text = item.lang === 'ja-JP'
        ? item.text.replace(/α/g, 'アルファ').replace(/β/g, 'ベータ')
        : item.text.replace(/NK(\d{2}(?:-\d)?)/g, (_, code: string) =>
          'N K ' + code.split('').map(c => c === '-' ? 'dash' : digits[Number(c)]).join(' '));
      const u = new SpeechSynthesisUtterance(text);
      u.lang = item.lang;
      const voice = pickVoice(item.lang);
      if (!voice) {
        if (!synth.getVoices().length) {
          for (const [old, until] of loading) if (until < performance.now()) loading.delete(old);
          loading.set(item, performance.now() + 1800);
        }
        return;
      }
      u.voice = voice;
      u.rate = 1.0; u.pitch = 1.0; u.volume = Math.max(0, Math.min(1, volume));
      const done = () => { if (paused) return; const i = speaking.indexOf(item); if (i >= 0) speaking.splice(i, 1); };
      u.onend = done; u.onerror = done;
      synth.speak(u);
      speaking.push(item);
    } catch { /* 無視 */ }
  }
  function schedule(items: SpeechItem[], delaySec: number) {
    if (!synth || volume <= 0) return;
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
    cancel() {
      while (timers.length) clearTimeout(timers.pop()!.id);
      loading.clear();
      speaking.length = 0;
      try { synth?.cancel(); } catch { /* 無視 */ }
    },
    setVolume(v) { volume = v; if (v <= 0) this.cancel(); },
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
      flushVoices();
      const again = speaking.splice(0), list = timers.splice(0);
      // 古い発話のキャンセル通知が遅れて届いても、再開後の発話を取り除かない。
      for (const t of again) speak({ ...t });
      for (const p of list) schedule(p.items, p.left / 1000);
    },
  };
}
