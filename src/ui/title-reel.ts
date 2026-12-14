// タイトルのデモは見た目だけを切り替える。選択中の列車、ダイヤ、運転位置は一切変更しない。
import type { GameContext } from '../core/context';
import { CAR_LEN } from '../route/service';
import { front7169ForRoute } from '../route/vehicle-direction';

const names = { arrival: '入線', rapit: 'ラピート', southern: 'サザン' };
const caption = { arrival: 'ホームから入線を見守る', rapit: 'ラピートの先頭を追走', southern: 'サザンの指定席車を並走' };
const durations = { arrival: 11, rapit: 12, southern: 12 };
type Shot = keyof typeof names;

export function createTitleReel(ctx: GameContext, line: string) {
  const { route, state, track, camera } = ctx;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const nambaFirst = front7169ForRoute(route.id);
  const shots: Shot[] = ['arrival'];
  if (route.services?.some(s => s.id === 'limited')) shots.push('rapit');
  if (line === 'shiokaze') shots.push('southern');
  let shot: Shot = 'arrival', elapsed = 0;
  let panel: HTMLElement | undefined;
  let auto = !motion.matches;

  function syncButtons() {
    panel?.querySelectorAll<HTMLButtonElement>('[data-shot]').forEach(b => {
      b.setAttribute('aria-pressed', String(b.dataset.shot === shot));
    });
    const description = panel?.querySelector<HTMLElement>('[data-shot-caption]');
    if (description) description.textContent = caption[shot];
    const toggle = panel?.querySelector<HTMLButtonElement>('[data-auto]');
    if (toggle) {
      toggle.hidden = motion.matches;
      toggle.textContent = auto ? '自動切替：オン' : '自動切替：オフ';
      toggle.setAttribute('aria-pressed', String(auto));
    }
  }
  motion.addEventListener('change', () => { auto = !motion.matches; elapsed = 0; syncButtons(); });

  function mount(container: HTMLElement) {
    panel = container;
    elapsed = 0; shot = 'arrival'; auto = !motion.matches;
    if (shots.length === 1) { panel.hidden = true; return; }
    panel.innerHTML = `<span data-shot-caption></span>${shots.map(k => `<button type="button" data-shot="${k}">${names[k]}</button>`).join('')}<button type="button" data-auto></button>`;
    panel.querySelectorAll<HTMLButtonElement>('[data-shot]').forEach(b => b.onclick = () => {
      auto = false; elapsed = 0; shot = b.dataset.shot as Shot; syncButtons();
    });
    panel.querySelector<HTMLButtonElement>('[data-auto]')!.onclick = () => { auto = !auto; syncButtons(); };
    syncButtons();
  }

  function frame(dt: number) {
    if (!motion.matches) elapsed += dt;
    if (elapsed >= durations[shot] && shots.length > 1) {
      if (auto) shot = shots[(shots.indexOf(shot) + 1) % shots.length];
      elapsed = 0; syncButtons();
    }
    const start = state.train.s;
    const side = route.stations[state.fromIndex]?.platform.side === 'R' ? 1 : -1;
    let head: number;
    if (shot === 'arrival') {
      const approach = Math.max(0, Math.min(30, start - route.trainLength - route.extent.from));
      head = start - (motion.matches ? 0 : approach * (1 - Math.min(1, elapsed / 9)) ** 2);
      camera.position.copy(track.pathAt(head + 6, side * 3.2, 2.45));
      camera.lookAt(track.pathAt(head - 2, 0, 2.2));
    } else {
      // 選んだ区間の駅を出てから、既存の線形に沿って追走。上りのサザンは指定席車のある最後尾を追う。
      const trailing = shot === 'southern' && nambaFirst;
      const progress = motion.matches ? .5 : Math.min(1, elapsed / 10);
      const end = Math.min(route.extent.to - 12, (route.stations[state.fromIndex + 1]?.platform.from ?? route.extent.to) - 12);
      const safeStart = route.extent.from + (shot === 'southern' ? 8 : 6) * CAR_LEN + 4;
      const safeEnd = Math.max(safeStart, end);
      const origin = Math.max(safeStart, Math.min(start + (trailing ? 220 : 75), safeEnd - 90));
      head = origin + Math.min(230, safeEnd - origin) * progress;
      const focus = trailing ? head - 8 * CAR_LEN : head;
      const dir = trailing ? -1 : 1;
      // ラピートは正面寄り、サザンは側面から指定席車を見せる。カメラは編成と同じ実線形をたどる。
      camera.position.copy(shot === 'rapit'
        ? track.pathAt(focus + 8 + 2 * progress, -3.25 - .95 * progress, 2.45)
        : track.pathAt(focus + dir * (6 - 3 * progress), -5.2 - progress, 3.0));
      camera.lookAt(track.pathAt(focus - dir * 2, 0, 2.15));
    }
    camera.setViewOffset(innerWidth, innerHeight, innerWidth >= 800 ? -innerWidth * .205 : 0, 0, innerWidth, innerHeight);
    return { titleHead: head, titleModel: shot === 'arrival' ? undefined : shot };
  }
  return { mount, frame };
}
