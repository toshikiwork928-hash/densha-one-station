import './wait-skip.css';
import { $ } from '../core/dom';
import type { GameContext } from '../core/context';
import { WAIT_SPEED, type WaitSkip } from '../game/wait-skip';

const labels = { approach: '次の列車の接近前まで', connection: '接続列車の発車前まで', departure: '発車案内の前まで' };

export function attachWaitSkip(ctx: GameContext, wait: WaitSkip) {
  const button = document.createElement('button');
  button.id = 'waitSkipBtn';
  button.type = 'button';
  button.hidden = true;
  button.setAttribute('aria-keyshortcuts', 'F');
  button.innerHTML = '<span></span><kbd>F</kbd><small></small>';
  $('topRight').append(button);
  const action = button.querySelector('span')!, detail = button.querySelector('small')!;

  function render() {
    const target = wait.target;
    if (!target) {
      if (!button.hidden) {
        button.hidden = true;
        button.classList.remove('active');
        button.removeAttribute('aria-label');
        action.textContent = detail.textContent = '';
      }
      return;
    }
    if (button.hidden) button.hidden = false;
    const text = wait.active ? '等速に戻す' : '早送り';
    const hint = wait.active ? `早送り中 ×${WAIT_SPEED}` : labels[target];
    if (action.textContent !== text || detail.textContent !== hint) {
      action.textContent = text;
      detail.textContent = hint;
      button.classList.toggle('active', wait.active);
      button.setAttribute('aria-label', `${text}（${hint}）`);
    }
  }

  const toggle = () => { wait.toggle(); render(); };
  button.onclick = () => { button.blur(); toggle(); };
  button.onkeydown = e => {
    // フォーカス中の Space はボタンの操作。非常ブレーキへ渡さない。
    if (e.code === 'Space' || e.code === 'Enter') e.stopPropagation();
  };
  window.addEventListener('keydown', e => {
    if (e.code !== 'KeyF' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || button.hidden) return;
    if (e.target instanceof HTMLElement && e.target.closest('input,select,textarea,[contenteditable]')) return;
    toggle();
  });
  ctx.events.on('pause', render);
  ctx.events.on('stateChange', render);
  ctx.events.on('frame', render);
}
