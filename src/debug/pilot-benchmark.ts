import type { GameContext } from '../core/context';

/** 固定視点で旧版・試験版を同じ秒数だけ測る。開発時の景観確認画面にのみ表示。 */
export function attachPilotBenchmark(ctx: GameContext, panel: HTMLElement): void {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'フレーム計測';
  const output = document.createElement('output');
  output.setAttribute('aria-live', 'polite');
  button.onclick = () => {
    const pilot = document.querySelector('.scenery-pilot-switch')?.getAttribute('aria-pressed') === 'true';
    const label = pilot ? '試験版' : '旧版';
    const s = Math.round(ctx.state.train.s);
    const view = ctx.cameraMode;
    const mode = new URL(location.href).searchParams.get('look') ?? 'illustrated';
    output.textContent = label + ' 計測中…';
    button.disabled = true;
    const frames: number[] = [];
    let prev = 0, begin = 0, calls = 0, triangles = 0;
    const run = (now: number) => {
      if (!begin) begin = now;
      // シャドウ・テクスチャの更新が落ち着くまで最初の1秒を除く。
      if (now - begin > 1000 && prev) {
        frames.push(now - prev);
        calls += ctx.renderer.info.render.calls;
        triangles += ctx.renderer.info.render.triangles;
      }
      prev = now;
      if (now - begin < 5000) { requestAnimationFrame(run); return; }
      frames.sort((a, b) => a - b);
      const mean = frames.reduce((total, n) => total + n, 0) / frames.length;
      const p95 = frames[Math.max(0, Math.ceil(.95 * frames.length) - 1)];
      const valid = frames.length && !document.hidden;
      output.textContent = valid
        ? `${label} ${s}m ${view}/${mode} ${ctx.envState.timeOfDay}/${ctx.envState.weather}｜${frames.length}フレーム｜平均 ${mean.toFixed(1)} ms（${(1000 / mean).toFixed(1)} fps）／P95 ${p95.toFixed(1)} ms｜描画 ${Math.round(calls / frames.length)} 回／${Math.round(triangles / frames.length)} 三角形`
        : '計測不可。タブを表示した状態でやり直してください。';
      button.disabled = false;
    };
    requestAnimationFrame(run);
  };
  panel.append(button, output);
}
