// 音量設定（localStorage に保存）とタイトル画面の音量 UI
export type TractionSound = 'soft' | 'legacy';
export interface AudioSettings { master: number; sfx: number; voice: number; platform: number; echo: number; muted: boolean; traction: TractionSound }

const KEY = 'densha-one-station.audio';
const DEFAULTS: AudioSettings = { master: .8, sfx: 1, voice: .9, platform: .6, echo: .35, muted: false, traction: 'soft' };

export interface SettingsStore {
  readonly value: AudioSettings;
  set(patch: Partial<AudioSettings>): void;
  onChange(fn: (s: AudioSettings) => void): void;
}

export function createSettings(): SettingsStore {
  let value: AudioSettings = { ...DEFAULTS };
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const o = JSON.parse(raw) as Partial<AudioSettings>;
      const num = (x: unknown, d: number) => (typeof x === 'number' && isFinite(x) ? Math.max(0, Math.min(1, x)) : d);
      const voice = num(o.voice, DEFAULTS.voice);
      value = {
        master: num(o.master, DEFAULTS.master), sfx: num(o.sfx, DEFAULTS.sfx), voice,
        platform: num(o.platform, Math.round(voice * 2 / 3 * 20) / 20), echo: num(o.echo, DEFAULTS.echo),
        muted: o.muted === true, traction: o.traction === 'legacy' ? 'legacy' : 'soft',
      };
    }
  } catch { /* 保存領域が使えない環境 */ }
  const fns: ((s: AudioSettings) => void)[] = [];
  return {
    get value() { return value; },
    set(patch) {
      value = { ...value, ...patch };
      try { localStorage.setItem(KEY, JSON.stringify(value)); } catch { /* 無視 */ }
      for (const f of fns) f(value);
    },
    onChange(fn) { fns.push(fn); },
  };
}

/** タイトルカード（サウンドタブ）へ追加する音量パネル。見た目は環境パネル（env-row）に合わせる */
export function renderSettingsUi(container: HTMLElement, store: SettingsStore, preview: (mode: 'cab' | 'platform' | 'stop') => void): void {
  container.querySelector('.audio-settings')?.remove();
  const box = document.createElement('div');
  box.className = 'audio-settings env-panel-like';
  const row = (label: string, key: 'master' | 'sfx' | 'voice' | 'platform' | 'echo') => {
    const l = document.createElement('label'); l.className = 'env-row';
    const name = document.createElement('span'); name.className = 'env-lbl'; name.textContent = label;
    const r = document.createElement('input');
    r.type = 'range'; r.min = '0'; r.max = '1'; r.step = '0.05'; r.value = String(store.value[key]);
    r.setAttribute('aria-label', key === 'echo' ? label : label + '音量');
    const amount = document.createElement('span');
    amount.style.cssText = 'width:3.3em;text-align:right;font:12px monospace';
    const update = () => { amount.textContent = Math.round(Number(r.value) * 100) + '%'; };
    update();
    r.addEventListener('input', update);
    r.addEventListener('input', () => store.set({ [key]: Number(r.value) }));
    // スライダー操作中のキー入力をゲームへ渡さない（Enter/Space 以外）
    r.addEventListener('keydown', e => { if (e.code !== 'Enter' && e.code !== 'Space') e.stopPropagation(); });
    r.addEventListener('change', () => r.blur());
    name.style.width = '6em';
    l.append(name, r, amount);
    return l;
  };
  const mute = document.createElement('label'); mute.className = 'env-row';
  const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = store.value.muted;
  cb.addEventListener('change', () => { store.set({ muted: cb.checked }); cb.blur(); });
  store.onChange(s => { if (cb.isConnected) cb.checked = s.muted; });
  const ml = document.createElement('span'); ml.className = 'env-lbl'; ml.textContent = '消音';
  mute.append(ml, cb, '（M キーでも切替）');
  const traction = document.createElement('label'); traction.className = 'env-row';
  const tl = document.createElement('span'); tl.className = 'env-lbl'; tl.textContent = '走行音';
  const select = document.createElement('select'); select.setAttribute('aria-label', 'VVVF走行音');
  for (const [value, label] of [['soft', '車両の標準音'], ['legacy', '従来（比較用）']]) {
    const option = document.createElement('option'); option.value = value; option.textContent = label; select.append(option);
  }
  select.value = store.value.traction;
  select.addEventListener('change', () => { store.set({ traction: select.value as TractionSound }); select.blur(); });
  select.addEventListener('keydown', e => e.stopPropagation());
  traction.append(tl, select);
  const hint = document.createElement('div'); hint.className = 'env-hint';
  hint.textContent = '日本語は車内も駅も同じ声です。駅の音量と残響は車内とは別に設定できます。英語と、音源を読み込めなかったときの日本語には端末の声を使います。';
  box.append(row('全体', 'master'), row('効果音', 'sfx'), row('車内放送', 'voice'), row('駅放送', 'platform'), row('駅の残響', 'echo'));
  const samples = document.createElement('div');
  samples.className = 'sel';
  for (const [mode, label] of [['cab', '車内を試聴'], ['platform', '駅を試聴'], ['stop', '停止']] as const) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', () => preview(mode));
    button.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') e.stopPropagation(); });
    samples.append(button);
  }
  box.append(samples, hint, mute, traction);
  const lab = document.createElement('a'); lab.href = './sound-lab.html'; lab.target = '_blank'; lab.rel = 'noopener'; lab.textContent = '音声調整ラボを開く';
  lab.className = 'env-hint'; box.append(lab);
  container.append(box);
}
