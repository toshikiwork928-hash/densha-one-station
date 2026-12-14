// 単独コースに限定する。同じ街を通る通し運転や空港線には適用しない。
export function isUrbanPilot(routeId: string): boolean {
  return routeId === 'namba' || routeId === 'namba-up';
}

export function supportsSceneryPilot(routeId: string): boolean {
  return routeId === 'shiokaze' || routeId === 'shiokaze-up' || isUrbanPilot(routeId);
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
  button.title = (isUrbanPilot(routeId) ? '堺〜なんば' : '泉大津〜堺') + 'の景観を比較。運転・カメラ・時間帯はそのまま';
  let enabled = false;
  let failed = false;

  const refresh = () => {
    button.textContent = failed ? '沿線景観：旧版（試験版を開けません）' : enabled ? '沿線景観：試験版' : '沿線景観：旧版';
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
