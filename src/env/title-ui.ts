// タイトル画面の環境設定パネル（時間帯 / 天候 / 強さ / 画質 / ランダム）
import './env.css';
import {
  QUALITIES, QUALITY_LABEL, TIMES, TIME_LABEL, WEATHERS, WEATHER_LABEL,
  type EnvSettings,
} from './settings';
import { mobileDisplay } from './settings';

export interface EnvPanelApi {
  get(): EnvSettings;
  set(p: Partial<EnvSettings>): void;
  random(): void;
}

export function buildEnvPanel(api: EnvPanelApi): HTMLElement {
  const root = document.createElement('div');
  root.className = 'env-panel';

  function seg<T extends string>(label: string, keys: T[], names: Record<T, string>, cur: () => T, apply: (k: T) => void): HTMLElement {
    const row = document.createElement('div'); row.className = 'env-row';
    row.innerHTML = `<span class="env-lbl">${label}</span>`;
    const box = document.createElement('div'); box.className = 'env-seg';
    box.setAttribute('role', 'group'); box.setAttribute('aria-label', label);
    for (const k of keys) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = names[k]; b.dataset.k = k;
      b.onclick = () => { apply(k); refresh(); };
      box.appendChild(b);
    }
    row.appendChild(box);
    (row as any).__sync = () => box.querySelectorAll('button').forEach(b => {
      const active = b.dataset.k === cur();
      b.classList.toggle('on', active); b.setAttribute('aria-pressed', String(active));
    });
    return row;
  }

  const rTime = seg('時間帯', TIMES, TIME_LABEL, () => api.get().timeOfDay, k => api.set({ timeOfDay: k }));
  const rWeather = seg('天候', WEATHERS, WEATHER_LABEL, () => api.get().weather, k => api.set({ weather: k }));
  const rQual = seg('画質', QUALITIES, QUALITY_LABEL, () => api.get().quality, k => api.set({ quality: k }));

  // 強さスライダー
  const rInt = document.createElement('div'); rInt.className = 'env-row';
  rInt.innerHTML = '<span class="env-lbl">強さ</span>';
  const slider = document.createElement('input');
  slider.setAttribute('aria-label', '天候の強さ'); slider.type = 'range'; slider.min = '0'; slider.max = '1'; slider.step = '0.05';
  slider.oninput = () => api.set({ intensity: Number(slider.value) });
  slider.onchange = () => slider.blur();
  rInt.appendChild(slider);

  const rand = document.createElement('button'); rand.type = 'button'; rand.className = 'env-rand'; rand.textContent = 'ランダム';
  rand.onclick = () => { api.random(); refresh(); };
  rQual.appendChild(rand);

  const hint = document.createElement('div'); hint.className = 'env-hint';
  hint.textContent = 'Shift+T 時間帯 / Shift+Y 天候 / X ワイパー（走行中も可）';
  if (mobileDisplay()) hint.textContent += '。スマホでは全画質で動的影なし・描画解像度を制限';

  const forecast = document.createElement('div');
  forecast.className = 'forecast';
  forecast.innerHTML = '<span>運転条件</span><b></b><small></small>';
  root.append(forecast, rTime, rWeather, rInt, rQual, hint);

  function refresh() {
    for (const r of [rTime, rWeather, rQual]) (r as any).__sync();
    const s = api.get();
    forecast.dataset.sky = s.timeOfDay;
    forecast.dataset.weather = s.weather;
    forecast.querySelector('b')!.textContent = `${TIME_LABEL[s.timeOfDay]}・${WEATHER_LABEL[s.weather]}`;
    forecast.querySelector('small')!.textContent = {
      clear: '晴れの日はブレーキの利きを確かめるのに最適です。',
      rain: '雨で車輪が滑りやすくなります。手前からブレーキをかけましょう。',
      snow: '雪では雨よりも車輪が滑りやすくなります。早めに減速しましょう。',
      fog: '霧で見通しが悪くなります。信号や速度制限に注意しましょう。',
    }[s.weather];
    slider.value = String(s.intensity);
    slider.disabled = s.weather === 'clear';
  }
  (root as any).__refresh = refresh;
  refresh();
  return root;
}

/** 既存パネルの表示を最新設定へ更新 */
export function refreshEnvPanels(): void {
  document.querySelectorAll('.env-panel').forEach(p => (p as any).__refresh?.());
}
