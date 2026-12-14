import { ROUTES } from '../route';

// 公開コースにはすべて改良景観を使用する。旧版のURL指定や保存設定は参照しない。
export function supportsSceneryPilot(routeId: string): boolean {
  return Object.hasOwn(ROUTES, routeId);
}

export interface SceneryPilotLayer {
  setEnabled(enabled: boolean): void;
}

export function enableImprovedScenery(routeId: string, layers: readonly SceneryPilotLayer[]): void {
  if (!supportsSceneryPilot(routeId)) return;
  for (const layer of layers) {
    try {
      layer.setEnabled(true);
    } catch (error) {
      console.error('沿線景観の一部を初期化できませんでした', error);
    }
  }
}
