import { ROUTES } from '../route';

// メニューから選べる全コースで改良景観と旧版を比較できる。
export function supportsSceneryPilot(routeId: string): boolean {
  return Object.hasOwn(ROUTES, routeId);
}

const SCENERY_PREF = 'densha.scenery.v1';

export function preferredScenery(query: string | null, stored: string | null): boolean {
  if (query === 'pilot' || query === 'legacy') return query === 'pilot';
  return stored !== 'legacy';
}

export interface SceneryPilotLayer {
  setEnabled(enabled: boolean): void;
}

/** URLを記録して比較を再現できるようにしつつ、切替時に走行をリセットしない。 */
export function attachSceneryPilotSwitch(routeId: string, layers: readonly SceneryPilotLayer[]): void {
  if (!supportsSceneryPilot(routeId) || layers.length === 0) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'scenery-pilot-switch view-option';
  button.title = 'このコースの景観を比較。運転・カメラ・時間帯はそのまま';
  let enabled = false;
  let failed = false;

  const refresh = () => {
    button.textContent = failed ? '沿線景観：旧版（改良版を開けません）' : enabled ? '沿線景観：改良版' : '沿線景観：旧版';
    button.setAttribute('aria-pressed', String(enabled));
  };
  const select = (value: boolean) => {
    try {
      for (const layer of layers) layer.setEnabled(value);
      enabled = value;
      failed = false;
    } catch (error) {
      console.error('沿線景観の切替に失敗しました', error);
      for (const layer of layers) {
        try { layer.setEnabled(false); } catch (restoreError) { console.error(restoreError); }
      }
      enabled = false;
      failed = true;
    }
    refresh();
  };
  button.onclick = () => {
    select(!enabled);
    const url = new URL(location.href);
    const next = enabled ? 'pilot' : 'legacy';
    url.searchParams.set('scenery', next);
    try { localStorage.setItem(SCENERY_PREF, next); } catch { /* URLだけで復元 */ }
    history.replaceState(null, '', url);
  };
  let saved: string | null = null;
  try { saved = localStorage.getItem(SCENERY_PREF); } catch { /* 無視 */ }
  select(preferredScenery(new URL(location.href).searchParams.get('scenery'), saved));
  document.body.append(button);
}
