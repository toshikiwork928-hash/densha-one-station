import { ORIGIN_DWELL } from '../core/config';
import type { GameContext } from '../core/context';
import { fmtClock } from '../core/dom';
import type { WaitTarget } from '../game/wait-skip';
import './wait-skip.css';

function label(target: WaitTarget) {
  if (target.kind === 'departure') return ['自分の列車の発車前', `戸閉めまで約${ORIGIN_DWELL}秒`];
  const train = [target.name, target.no].filter(Boolean).join(' ');
  if (target.scene === 'arrival') return [train, '接続列車の到着直前'];
  if (target.scene === 'entry') return [train, '通過直前'];
  return [train, target.kind === 'connection' ? '接続列車の接近案内前' : '通過列車の接近案内前'];
}

/** 運行側がこの一時停止に対して返した選択肢だけを「再開」の次に並べる。 */
export function attachWaitMenu(ctx: GameContext, resume: HTMLButtonElement, info: HTMLElement) {
  const group = document.createElement('div');
  group.className = 'wait-menu';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-labelledby', 'waitTitle');
  const card = resume.parentElement!;
  info.setAttribute('role', 'status');
  ctx.events.on('waitSkip', ({ to }) => {
    resume.disabled = true;
    group.querySelectorAll('button').forEach(b => { b.disabled = true; });
    info.textContent = `${fmtClock(ctx.route.startClock + to)} へスキップ中…`;
  });
  ctx.events.on('pause', ({ paused }) => {
    resume.disabled = false;
    group.remove();
    group.replaceChildren();
    const targets = ctx.actions.waitTargets();
    if (!paused || !targets.length) return;
    const title = document.createElement('div');
    title.id = 'waitTitle';
    title.textContent = `${ctx.route.stations[ctx.state.target].name}でスキップして再開`;
    group.append(title);
    for (const target of targets) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.skip = target.kind;
      const clock = document.createElement('span');
      clock.textContent = fmtClock(ctx.route.startClock + target.at);
      const name = document.createElement('b'), detail = document.createElement('small');
      [name.textContent, detail.textContent] = label(target);
      button.append(clock, name, detail);
      button.onclick = () => ctx.actions.skipWait(target);
      group.append(button);
    }
    resume.after(group);
    card.scrollTop = 0;
  });
}
