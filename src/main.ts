// エントリポイント: 各モジュールを組み立てて描画ループを回すだけ
import './ui/styles.css';
import * as THREE from 'three';
import { MAX_DT } from './core/config';
import { loadSettings } from './env/settings';
import { dispatchSelection } from './game/dispatch-selection';
import type { GameContext } from './core/context';
import { $ } from './core/dom';
import { EventBus } from './core/events';
import { createRng } from './core/rng';
import { buildTrack } from './route/track';
import { createTrainEnv } from './sim/train';
import { createState } from './game/state';
import { loadSelection, saveSelection, selectionForLine } from './game/selection';
import { createGame } from './game/loop';
import { createWaitSkip } from './game/wait-skip';
import { attachWaitSkip } from './ui/wait-skip';
import { createRenderCore } from './render/renderer';
import { attachSuwaMaterials } from './render/suwa-materials';
import { installRenderRecovery } from './render/recovery';
import { attachLookSwitch, preloadLook } from './render/look-switch';
import { createCabCamera } from './render/camera';
import { createEnvironment } from './env/environment';
import { attachEnvSystem } from './env';
import { loadKoya } from './world/field/koya';
import { loadSouth } from './world/field/south';
import { loadNorth, finishNorth } from './world/north/field';
import { loadSeating, installSeating } from './world/field/seating';
import { loadEntries } from './world/field/station-entries';
import { loadGardenTrees } from './world/field/garden-trees';
import { loadIshizuShore, installIshizuShore } from './world/field/ishizu-shore';
import { loadIshizuBridge } from './world/field/ishizugawa';
import { loadHamadera } from './world/field/hamadera';
import { buildWorld } from './world';
import { setHeadSignViewTime } from './world/trains/front-headsign';
import { enableImprovedScenery, supportsSceneryPilot } from './render/scenery-pilot-switch';
import { attachPilotStatic } from './world/scenery-pilot-static';
import { attachPilotMotion } from './world/scenery-pilot-motion';
import { attachPilotCabStation } from './world/scenery-pilot-cab-station';
import { releaseOsmData } from './world/osm-town';
import { loadCourseData } from './ui/course-loading';
import { attachSfx } from './audio/sfx';
import { attachHud } from './ui/hud';
import { attachOverlay } from './ui/overlay';
import { lineFromHash, resolveRoute } from './ui/lines';
import { lineOf } from './route';
import { attachKeyboard } from './input/keyboard';
import { attachTouch } from './input/touch';
import { attachMouse } from './input/mouse';
import { attachGamepad } from './input/gamepad';

const renderCanvas = $<HTMLCanvasElement>('c');
const recovery = installRenderRecovery(renderCanvas);
const line = lineFromHash();
const previous = loadSelection();
const previousLine = lineOf(resolveRoute(previous?.routeId).id);
const previousSelection = line ? selectionForLine(line.id) ?? (line.id === previousLine?.id ? previous : undefined) : previous;
const settings = loadSettings();
const inspectionRoute = import.meta.env.DEV && new URLSearchParams(location.search).has('inspect')
  ? new URLSearchParams(location.search).get('route') : null;
const savedLine = line ?? previousLine;
const saved = previousSelection && savedLine ? dispatchSelection(savedLine, settings.timeOfDay, previousSelection) : previousSelection;
const route = resolveRoute(inspectionRoute ?? saved?.routeId ?? savedLine?.dirs[0].id);
route.timeOfDay = settings.timeOfDay;
preloadLook(); // 最初がイラストなら加工コードの取得だけ先に始める（待たない）
await loadCourseData(route); // 選んだコースの沿線データ（区間ごとの別ファイル）。準備できてから世界を作る
const { renderer, scene, camera } = createRenderCore(renderCanvas);
renderer.debug.onShaderError = () => recovery.fail('描画プログラムをGPUで実行できなかった。');
const env = createEnvironment(scene);

const ctx: GameContext = {
  route,
  track: buildTrack(route),
  events: new EventBus(),
  state: createState(route, saved),
  trainEnv: createTrainEnv(),
  scene, camera, renderer, env,
  rng: createRng(12345),
  assetsReady: false,
  envState: { timeOfDay: settings.timeOfDay, weather: settings.weather, intensity: settings.intensity },
  light: { night: 0, tunnel: 0 },
  cameraMode: 'cab',
  actions: undefined as unknown as GameContext['actions'], // createGame で設定
};
ctx.state.sel.routeId = route.id; // 選択の保存（路線ごと）に使う

const lowDetail=settings.quality==='low';
const [shore]=await Promise.all([loadIshizuShore(ctx,lowDetail),loadGardenTrees(ctx,lowDetail),loadEntries(ctx,lowDetail),loadHamadera(ctx,lowDetail),loadSeating(ctx,lowDetail),loadIshizuBridge(ctx,lowDetail),loadNorth(ctx,lowDetail),loadSouth(ctx,lowDetail),loadKoya(ctx,lowDetail)]);
const world = buildWorld(ctx);
installIshizuShore(ctx,lowDetail,shore);
finishNorth(ctx);
installSeating(ctx);
const game = createGame(ctx, selection => {
  if (lineFromHash()?.id !== lineOf(route.id)?.id) return false;
  saveSelection(selection);
  location.reload();
  return true;
});
const cab = createCabCamera(ctx);
const envSystem = attachEnvSystem(ctx); // [B] 空・時間帯・天候・影・夜間照明
if (supportsSceneryPilot(route.id)) {
  enableImprovedScenery(route.id, [{ setEnabled: envSystem.setPilotLighting }, attachPilotStatic(ctx), attachPilotMotion(ctx), attachPilotCabStation(ctx)]);
}
attachSuwaMaterials(ctx);
releaseOsmData(); // 生成済みの景観は残る。読込済みの元データだけ手放す
attachLookSwitch(ctx); // 標準 / イラストの切替。イラスト専用の処理は選んだ時だけ有効にする
const sound = attachSfx(ctx.events, ctx);
const waitSkip = createWaitSkip(ctx, sound);
attachHud(ctx);
attachWaitSkip(ctx, waitSkip);
const titleFrame = attachOverlay(ctx);
attachKeyboard(ctx.actions);
attachTouch(ctx.actions);
attachMouse(ctx.actions);
attachGamepad(ctx); // [A]

world.loadAssets()
  .catch((e: unknown) => { console.error(e); return -1; })
  .then(failed => { ctx.assetsReady = true; ctx.events.emit('assetsReady', { failed: Math.max(0, failed) }); });

const clock = new THREE.Clock();
/** 描画系の時刻 [s]。一時停止中は進めない（踏切の点滅・揺れ・雲なども止める） */
let viewTime = 0;
let inspectScene: (() => void) | undefined;
const overlay = $('overlay');
function step(dt: number, waitStep = false) {
  viewTime += dt;
  game.update(dt);
  const landing = !inspectScene && ctx.state.state === 'title' && overlay.classList.contains('landing');
  const demo = landing ? titleFrame(dt) : undefined;
  ctx.events.emit(waitStep ? 'waitStep' : 'frame', { dt, time: viewTime, state: ctx.state.state, ...demo });
  if (waitStep) return;
  env.update(dt, viewTime);
  if (!landing) {
    if (camera.view?.enabled) camera.clearViewOffset();
    cab.update(viewTime);
  }
  inspectScene?.();
  setHeadSignViewTime(viewTime);
  renderer.render(scene, camera);
}
function loop() {
  if (recovery.failed) return;
  const real = Math.min(MAX_DT, clock.getDelta());
  const dt = ctx.state.paused ? 0 : real;
  try {
    if (waitSkip.active) waitSkip.extraSteps(dt, () => step(dt, true));
    step(dt);
    if (!renderer.getContext().isContextLost()) recovery.healthyFrame();
  } catch (error) { console.error(error); recovery.fail('描画処理でエラーが発生した。'); return; }
  requestAnimationFrame(loop);
}
loop();

// デバッグ用（開発時のみ）
if (import.meta.env.DEV) {
  if (new URLSearchParams(location.search).has('render-test')) {
    const button = document.createElement('button'); button.textContent = 'GPU接続消失を模擬';
    button.style.cssText = 'position:fixed;top:0;right:0;z-index:9999';
    button.onclick = () => renderer.forceContextLoss(); document.body.append(button);
  }
  (window as any).__densha = ctx;
  // 描画せずにゲーム時間を進める（QA 用）
  let simT = 0;
  (window as any).__advance = (sec: number, dt = 1 / 30, hook?: () => boolean | void) => {
    for (let k = 0; k < sec / dt; k++) {
      if (hook?.()) return;
      simT += dt; game.update(dt); ctx.events.emit('frame', { dt, time: simT, state: ctx.state.state });
    }
  };
  void import('./debug/autodrive').then(m => m.attachAutodrive(ctx, (window as any).__advance));
  if (new URLSearchParams(location.search).has('inspect')) {
    void import('./debug/scene-inspector').then(m => { inspectScene = m.attachSceneInspector(ctx); });
  }
}
