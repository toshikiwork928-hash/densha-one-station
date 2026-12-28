import './cab-8300-layout.css';
import './stop-guide.css';
import { STOP_FULL_CREDIT_M } from '../game/scoring';
import { stopGuideNear, stopGuideView, stopHudVisibility, type BrakeGuideKind } from './stop-guide';
// HUD（時計・制限速度・距離・ノッチ表示・バナー・信号/ATS・戸閉・時刻表）
import { NOTCH_EB, NOTCH_MAX, NOTCH_MIN, OVERSPEED_MARGIN, notchName } from '../core/config';
import type { GameContext } from '../core/context';
import { $, fmtClock, fmtClockTenths } from '../core/dom';
import { ASPECT_LABEL, ASPECT_LIMIT } from '../game/preceding';
import { departureTime } from '../game/state';
import { customRecovery, delayText } from '../game/recovery';
import { destOf, serviceOf, unitsLabel } from '../route/service';
import { drawMeter } from './meter';
import { terminalDistance as distanceToTerminal, terminalSpeedLimit } from '../game/terminal-ats';
import { timetablePace } from '../game/timetable-pace';
import { limitChanges } from '../route/speed-limits';

const fmtHM = (sec: number) => fmtClock(sec);

export function attachHud(ctx: GameContext): void {
  const { route, events, track } = ctx, st = ctx.state;
  const mctx = $<HTMLCanvasElement>('meter').getContext('2d')!;
  const el = {
    clock: $('clock'), sched: $('sched'), delay: $('delay'), limit: $('limit'), limitPanel: $('limitPanel'),
    nextLimit: $('nextLimit'), dist: $('dist'), distPanel: $('distPanel'), nextSta: $('nextSta'), banner: $('banner'), notches: $('notches'),
  };
  const brakeGuide = {
    root: $('brakeGuide'), mode: $('brakeGuideMode'), speed: $('brakeGuideSpeed'), distance: $('brakeGuideDistance'),
  };
  const stop = {
    label: $('stopLabel'), tolerance: $('stopTolerance'), scale: $('stopScale'), cursor: $('stopCursor'),
    range: $('stopWindow'), far: $('stopTickFar'), mid: $('stopTickMid'), zero: $('stopTickZero'), over: $('stopTickOver'),
  };
  const journey = {
    panel: $('routePanel'), distance: $('routeDistance'), station: $('routeStation'), pass: $('passDistance'),
  };
  // 「定刻 … 着」の「着」を停車中は「発」に切り替える
  const schedTail = el.sched.nextSibling;
  /** 停車中（始発・途中駅）は発車時刻が基準 */
  const dwelling = () => st.state === 'dwell' && st.target >= 0 && st.target !== st.endIndex;

  // 追加パネル（信号・ATS・戸閉・時刻表）。index.html は触らずここで生成
  const side = document.createElement('div');
  side.id = 'sidePanel';
  side.innerHTML = `
    <div class="panel sp-svc" id="svcPanel"></div>
    <div class="panel sp-sig"><div class="lbl">次の信号</div>
      <div class="sigRow"><div class="sigLamps"><i class="l-g"></i><i class="l-y1"></i><i class="l-r"></i><i class="l-y2"></i></div>
      <div><div id="sigTxt">-</div><div class="sub" id="sigDist">&nbsp;</div></div></div>
      <div id="atsLine" class="ats-ok">ATS 正常</div>
    </div>
    <div class="panel sp-door"><span id="doorLamp" class="doorLamp on">戸閉</span><span id="doorTxt" class="sub"></span></div>
    <div class="panel sp-pass" id="passInfo" hidden></div>
    <div class="panel sp-tt"><div class="lbl">時刻表</div><table id="ttTable"></table></div>
    <div id="replayTag">REPLAY</div>`;
  $('hudInfo').append(side, el.banner);
  // PC 幅（styles.css と同じ条件）では制限速度パネルを左の信号パネルの直下へ移す。それ以外は右上のまま
  const limitBox = el.limitPanel, topRight = $('topRight'), sigBox = side.querySelector('.sp-sig')!;
  const pcMq = window.matchMedia('(min-width: 900px) and (min-height: 600px) and (any-pointer: fine)');
  const placeLimit = () => {
    if (pcMq.matches) sigBox.after(limitBox); else topRight.prepend(limitBox);
  };
  placeLimit();
  pcMq.addEventListener('change', placeLimit);
  const sx = {
    lamps: side.querySelector<HTMLElement>('.sigLamps')!, sigTxt: $('sigTxt'), sigDist: $('sigDist'), ats: $('atsLine'),
    door: $('doorLamp'), doorTxt: $('doorTxt'), tt: $<HTMLTableElement>('ttTable'), replay: $('replayTag'), svc: $('svcPanel'), pass: $('passInfo'),
  };
  // リプレイ中の操作ボタン（結果画面へ戻る・タイトルへ）。サイドパネルの外（body 直下）に置いて画面の手前に出す
  const replayBar = document.createElement('div'); replayBar.id = 'replayBar';
  replayBar.innerHTML = '<button id="replayStopBtn">結果へ戻る（R）</button><button id="replayTitleBtn">タイトルへ（Esc）</button>';
  document.body.append(replayBar);
  $('replayStopBtn').onclick = () => ctx.actions.toggleReplay();
  $('replayTitleBtn').onclick = () => ctx.actions.toTitle();
  ctx.events.on('cameraMode', ({ mode }) => replayBar.classList.toggle('show', mode === 'replay'));
  /** 種別表示（普通・急行・特急、両数） */
  function renderService() {
    const v = route.services ? serviceOf(route, st.sel.service) : undefined;
    sx.svc.hidden = !v;
    if (v) sx.svc.innerHTML = `<span class="svcBadge svc-${v.id}">${v.name}</span> ${destOf(route, v)}行 <span class="sub">${v.cars}両${v.units.length > 1 ? `（${unitsLabel(v.units)}）` : ''}</span>`;
  }

  // 表示対象の駅（次の停車駅。終了後は最後に判定した駅）
  const targetIndex = () => st.target >= 0 ? st.target : route.stations.length - 1;
  /** 次の停車駅より手前の通過駅（未通過） */
  const nextPass = () => route.stations.findIndex((x, i) => x.pass && i > st.fromIndex && i < targetIndex() && !st.flags['passed' + i]);

  /** 次の通過駅を、PCの先読み表示とスマホの一行表示に共通化する。 */
  function renderPassInfo(p: number) {
    const visible = p >= 0 && st.state !== 'title' && st.state !== 'result';
    sx.pass.hidden = !visible;
    if (!visible) { sx.pass.textContent = ''; return; }
    const pass = route.stations[p];
    sx.pass.innerHTML = `<span class="lbl">次の通過</span> <b>${pass.name}</b> <span class="sub">${customRecovery(st) ? '定刻 ' : ''}${fmtClock(route.startClock + pass.scheduledArrival)}</span>`;
  }

  let passIndex = -1;
  function renderTarget() {
    const sta = route.stations[targetIndex()];
    const dep = dwelling();
    el.sched.textContent = fmtClock(route.startClock + (dep ? departureTime(route, targetIndex()) : sta.scheduledArrival));
    if (schedTail && schedTail.nodeType === Node.TEXT_NODE) schedTail.textContent = dep ? ' 発 ' : ' 着 ';
    passIndex = nextPass();
    el.nextSta.textContent = sta.name;
    const service = route.services && serviceOf(route, st.sel.service);
    journey.station.textContent = (service ? `${service.name} ` : '') + `次は ${sta.name}`;
    journey.pass.textContent = '';
    renderService();
    renderPassInfo(passIndex);
    renderTimetable();
  }

  /** 時刻表には、次に通過または停車する駅を含む最大10行を表示する。 */
  const TT_ROWS = 10;
  function renderTimetable() {
    const rows: string[] = [];
    const pass = nextPass();
    // 長い区間では次の通過駅を先読みできる範囲を優先する。
    const focus = pass >= 0 ? pass : targetIndex();
    const first = Math.max(st.fromIndex, Math.min(focus - 2, st.endIndex - TT_ROWS + 1)), last = Math.min(st.endIndex, first + TT_ROWS - 1);
    for (let i = first; i <= last; i++) {
      const x = route.stations[i], c = route.startClock;
      const arrival = fmtClock(c + x.scheduledArrival);
      const arr = i === st.fromIndex ? '' : i === pass ? arrival : arrival.slice(0, -3) + `<small>${arrival.slice(-2)}</small>`;
      const dep = x.pass ? 'レ' : i === st.endIndex ? '' : fmtHM(c + departureTime(route, i)).slice(0, -3) + `<small>${fmtHM(c + departureTime(route, i)).slice(-2)}</small>`;
      const done = st.stops.some(j => j.index === i) || st.passes.some(j => j.index === i) || i === st.fromIndex && st.state !== 'title';
      const cls = i === focus ? 'next' : done ? 'done' : '';
      rows.push(`<tr class="${cls}${x.pass ? ' pass' : ''}"><td>${x.name}</td><td>${arr}</td><td>${dep}</td></tr>`);
    }
    sx.tt.innerHTML = rows.join('');
    // 低い画面でも、次に時刻を確認する駅が見える位置までスクロールする。
    const box = sx.tt.parentElement!, nr = sx.tt.querySelector<HTMLElement>('tr.next');
    box.scrollTop = nr ? Math.max(0, nr.offsetTop - 48) : 0;
  }

  // ノッチ列
  const notchEls: [number, HTMLDivElement][] = [];
  for (let n = NOTCH_MAX; n >= NOTCH_MIN; n--) {
    const d = document.createElement('div'); d.textContent = notchName(n);
    d.className = n > 0 ? 'p' : n === 0 ? 'n' : n === NOTCH_EB ? 'e' : 'b';
    el.notches.appendChild(d); notchEls.push([n, d]);
  }
  const renderNotches = () => { for (const [n, d] of notchEls) d.classList.toggle('on', n === st.train.notch); };

  let bannerTimer = 0;
  const showBanner = (text: string, sec: number) => {
    el.banner.textContent = text;
    el.banner.classList.toggle('recovery', st.sel.mode === 'recovery');
    el.banner.classList.add('show');
    bannerTimer = sec;
  };

  // 発車した瞬間に「次駅の到着定刻」との差へ切り替わる。直前の実際の発車遅れも残す。
  let departed = '';
  function updateSide() {
    const sigs = route.signals ?? [], n = st.nextSignal;
    if (n >= 0 && sigs[n]) {
      const a = st.signals[n], lim = ASPECT_LIMIT[a];
      sx.lamps.dataset.a = a;
      sx.sigTxt.textContent = `${a === 'YG' ? 'YG' : a} ${ASPECT_LABEL[a]}${a === 'R' ? '' : lim < Infinity ? ` ${lim}` : ''}`;
      sx.sigTxt.className = 'asp-' + a;
      sx.sigDist.textContent = `${Math.round(sigs[n].s - st.train.s)} m`;
    } else { sx.lamps.dataset.a = ''; sx.sigTxt.textContent = '-'; sx.sigDist.innerHTML = '&nbsp;'; }
    const ats = st.ats;
    sx.ats.className = 'ats-' + (ats.state === 'normal' ? 'ok' : ats.state);
    const terminalLimit = terminalSpeedLimit(route, st.target, st.train.s);
    const terminalDistance = distanceToTerminal(route, st.target, st.train.s);
    sx.ats.textContent = ats.state === 'normal' ? (terminalLimit < Infinity ? `ATS 終着照査 ${Math.floor(terminalLimit)}km/h` : terminalDistance <= 1500 ? `ATS 終着予告 65km/hまで ${Math.ceil(terminalDistance - 1000)}m` : st.sigLimit < Infinity ? `ATS 正常（信号制限 ${Math.floor(st.sigLimit + 1e-6)}）` : 'ATS 正常')
      : ats.state === 'warn' ? `ATS 警報 ${Math.max(0, ats.timer).toFixed(1)}s — B4以上＋確認(A)`
        : `ATS 非常制動 — 停止後 確認(A)で復帰`;
    const open = st.doors === 'open', closing = st.doors === 'closing';
    sx.door.classList.toggle('on', st.doors === 'closed');
    sx.door.textContent = open ? 'ドア開' : closing ? '戸閉め中' : '戸閉';
    const ot = st.overtake, waiting = st.state === 'dwell' && !!ot && !ot.cleared && ot.station === st.target;
    sx.doorTxt.textContent = st.state === 'dwell'
      ? (open ? ` 戸閉めまで ${Math.ceil(st.dwellT)}秒` : closing ? ' 発車できません' : waiting ? ' 通過待ち' : ' 力行で発車')
      : st.state === 'run' ? departed : '';
    if (st.state === 'dwell' && st.doors === 'closed' && st.signals[n] === 'R') sx.doorTxt.textContent = ' 出発信号待ち';
    // 単線の交換駅: 対向列車が着くまで行き違い待ち
    const mt = st.meet;
    if (st.state === 'dwell' && !open && !closing && mt && mt.station === st.target && !mt.arrived) sx.doorTxt.textContent = ' 対向列車の行き違い待ち';
    if (waiting && !open) { const p = serviceOf(route, ot.passedBy); sx.doorTxt.textContent = ` ${p?.name ?? ''}の${p?.stops.includes(ot.station) ? '待ち合わせ' : '通過待ち'}`; }
    sx.replay.classList.toggle('show', ctx.cameraMode === 'replay');
  }

  function update() {
    const { s, v } = st.train, vk = v * 3.6, now = route.startClock + st.t;
    const lim = Math.min(track.limitAt(s), st.state === 'run' ? st.sigLimit : Infinity);
    const sta = route.stations[targetIndex()];
    el.clock.textContent = st.state === 'result' && customRecovery(st) ? fmtClockTenths(now) : fmtClock(now);
    const running = st.state === 'run' || st.state === 'dwell';
    const remain = (dwelling() ? departureTime(route, targetIndex()) : sta.scheduledArrival) - st.t;
    if (running && remain <= -1) {
      const diff = delayText(-remain);
      el.delay.textContent = st.state === 'run' && customRecovery(st) ? `(${diff}経過)` : `(遅れ ${diff})`;
      el.delay.className = 'late';
    } else if (running && remain <= 0) { el.delay.textContent = '(定刻)'; el.delay.className = 'early'; }
    else { el.delay.textContent = running ? `(あと ${Math.ceil(remain)}秒)` : ''; el.delay.className = 'early'; }
    el.limit.textContent = lim < Infinity ? String(Math.floor(lim + 1e-6)) : '-';
    // 信号による制限が線路の制限より低いときは標識を黄色で強調（判定は loop.ts と同じ min(線路, 信号)）
    el.limitPanel.classList.toggle('sigcut', st.state === 'run' && st.sigLimit < track.limitAt(s));
    el.limitPanel.classList.toggle('over', vk > lim + OVERSPEED_MARGIN);
    // 制限の補助表示: 制限中は解除（後部通過）までの距離、制限外は次の制限までの距離
    let nxt = '&nbsp;';
    const changes = limitChanges(route);
    const next = changes.find(c => c.s > s);
    const ahead = changes.find(c => c.s > s && c.notice != null && s >= c.notice);
    if (ahead) {
      nxt = `<b>この先 ${ahead.kmh}</b> あと ${Math.ceil(ahead.s - s)}m`;
      const lower = changes.find(c => c.s > ahead.s && c.kmh < ahead.kmh && c.notice != null && s >= c.notice);
      if (lower) nxt += `<br><b>続いて ${lower.kmh}</b> あと ${Math.ceil(lower.s - s)}m`;
    } else if (next && next.previous < route.lineLimit) {
      const label = next.kmh === route.lineLimit ? '線路の制限終了' : `${next.kmh} km/h に変更`;
      nxt = `<b>${label}</b>まで ${Math.ceil(next.s - s)}m`;
    }
    const pace = timetablePace(ctx);
    if (pace != null) nxt = (nxt === '&nbsp;' ? '' : nxt + '<br>') + `停車駅の目安 ${Math.round(pace)} km/h`;
    el.nextLimit.innerHTML = nxt;
    const braking = renderBrakeGuide(vk, s, sta.stopS - s, lim);
    renderDistance(sta.stopS - s, v, braking);
    drawMeter(mctx, vk, lim, route.lineLimit > 100 ? 140 : 120, route.lineLimit);
    updateSide();
  }

  function renderDistance(distance: number, speed: number, braking: BrakeGuideKind) {
    // Preserve journey/pass distance outside a scheduled-stop guide. The
    // precision/error display belongs to the same card as the stop reminder.
    const active = st.target > st.fromIndex && ctx.cameraMode !== 'replay' && (st.state === 'run' || st.state === 'dwell');
    const display = stopHudVisibility(active, distance, st.state, passIndex >= 0, braking);
    el.distPanel.hidden = !display.precise;
    journey.panel.hidden = !display.journey;
    brakeGuide.root.classList.toggle('stop-guide', display.central);
    delete brakeGuide.root.dataset.over;
    delete brakeGuide.root.dataset.inRange;
    delete brakeGuide.root.dataset.judgement;
    delete el.distPanel.dataset.judgement;
    brakeGuide.mode.hidden = braking !== 'stop';
    brakeGuide.speed.hidden = false;
    brakeGuide.distance.hidden = false;
    if (display.precise) {
      if (braking !== 'warning') {
        brakeGuide.mode.hidden = st.state === 'dwell';
        brakeGuide.speed.hidden = st.state === 'dwell';
        brakeGuide.speed.textContent = '0 km/h';
        brakeGuide.distance.hidden = true;
      }
      brakeGuide.root.classList.add('show');
      brakeGuide.root.setAttribute('aria-hidden', 'false');
    } else if (display.central) {
      brakeGuide.distance.textContent = `${route.stations[targetIndex()].name}　あと ${Math.round(distance)} m`;
    }
    if (display.journey) {
      journey.distance.textContent = `${distance > 100 ? Math.round(distance) : distance.toFixed(2)} m`;
      journey.panel.classList.toggle('near', distance <= 100);
      if (passIndex >= 0) {
        // 通過判定と同じく、最後尾がホームを抜けるまでの距離。
        const pass = route.stations[passIndex];
        const remaining = pass.platform.to + route.trainLength - st.train.s;
        journey.pass.textContent = `（${pass.name}通過まで ${Math.max(0, Math.round(remaining))}m）`;
      } else journey.pass.textContent = '';
    }
    if (!display.precise) return;
    const view = stopGuideView(distance, st.state, speed, st.stopTimer, st.sel.mode);
    el.distPanel.dataset.near = String(view.near);
    el.distPanel.dataset.over = String(view.over);
    el.distPanel.dataset.inRange = String(view.inRange);
    brakeGuide.root.dataset.over = String(view.over);
    brakeGuide.root.dataset.inRange = String(view.inRange);
    if (st.state === 'dwell' && view.scored) {
      const judgement = view.inRange ? 'within' : 'outside';
      el.distPanel.dataset.judgement = judgement;
      brakeGuide.root.dataset.judgement = judgement;
    }
    stop.label.textContent = st.state === 'dwell' ? '停車確定・誤差' : view.label;
    el.dist.textContent = view.value;
    stop.scale.hidden = !view.near;
    stop.range.hidden = !view.scored;
    const tolerance = `±${STOP_FULL_CREDIT_M.toFixed(1)} m`;
    stop.tolerance.textContent = !view.scored ? '' : st.state === 'dwell'
      ? (view.inRange ? `停止位置 満点（${tolerance}）` : `満点範囲外（${tolerance}）`)
      : view.inRange ? `満点範囲内（${tolerance}）` : `満点範囲 ${tolerance}`;
    const left = (node: HTMLElement, d: number) => { node.style.left = `${view.position(d)}%`; };
    left(stop.cursor, distance);
    left(stop.range, STOP_FULL_CREDIT_M);
    stop.range.style.width = `${view.position(-STOP_FULL_CREDIT_M) - view.position(STOP_FULL_CREDIT_M)}%`;
    left(stop.far, view.from); stop.far.textContent = `${view.from} m`;
    left(stop.mid, view.from / 2); stop.mid.textContent = `${view.from / 2} m`;
    left(stop.zero, 0);
    left(stop.over, -view.past); stop.over.textContent = `+${view.past} m`;
  }

  /** 減速判断が必要な場合だけ、視線の近くに速度と残距離を表示する。 */
  function renderBrakeGuide(vk: number, s: number, stopDistance: number, currentLimit: number): BrakeGuideKind {
    if (st.state !== 'run' || st.paused || (vk <= 2 && st.ats.state === 'normal')) {
      brakeGuide.root.classList.remove('show');
      brakeGuide.root.setAttribute('aria-hidden', 'true');
      return 'none';
    }
    // 反応時間と制動の余裕を含むゲーム内の先読み距離。実車の制動性能を表す値ではない。
    const v = vk / 3.6;
    const lookAhead = Math.max(65, v * 8 + v * v / 1.3);
    const needsBrake = (target: number, distance: number) => target < vk - 2 && distance >= 0 && distance <= lookAhead;
    let distance = 0;
    let target = currentLimit, action = '';

    // ATS警報と現在の速度超過は、先の制限予告より優先する。
    if (st.ats.state !== 'normal') {
      const warn = st.ats.state === 'warn';
      brakeGuide.speed.textContent = warn ? 'ATS 警報' : '非常制動';
      brakeGuide.distance.textContent = warn ? 'B4以上＋確認　' + Math.max(0, st.ats.timer).toFixed(1) + ' 秒' : vk > 0 ? '停止後にATS確認' : 'ATS確認で復帰';
      brakeGuide.root.classList.add('show');
      brakeGuide.root.setAttribute('aria-hidden', 'false');
      return 'warning';
    } else {
      const n = st.nextSignal, sig = route.signals?.[n];
      const aspect = n >= 0 ? st.signals[n] : undefined;
      const signalTarget = aspect ? ASPECT_LIMIT[aspect] : Infinity;
      const signalDistance = sig ? sig.s - s : Infinity;
      if (vk > currentLimit + OVERSPEED_MARGIN) {
        target = currentLimit;
        action = '速度超過';
      } else if (aspect && signalTarget < Infinity && needsBrake(signalTarget, signalDistance)) {
        target = signalTarget;
        action = signalTarget === 0 ? '停止' : '信号制限';
        distance = signalDistance;
      } else {
        const change = limitChanges(route).find(c => c.s > s && c.notice != null && c.kmh < currentLimit && c.kmh < vk && s >= c.notice);
        // 速度制限の予告位置は、既存の制動距離計算（limitChanges）をそのまま使う。
        if (change) {
          target = change.kmh;
          action = '速度制限';
          distance = change.s - s;
        } else if (st.target > st.fromIndex && passIndex < 0 && ctx.cameraMode !== 'replay' && stopDistance > 25 && !stopGuideNear(stopDistance, st.state) && needsBrake(0, stopDistance)) {
          target = 0;
          action = '停車';
          distance = stopDistance;
        } else {
          brakeGuide.root.classList.remove('show');
          brakeGuide.root.setAttribute('aria-hidden', 'true');
          return 'none';
        }
      }
    }
    brakeGuide.speed.textContent = `${Math.max(0, Math.round(target))} km/h`;
    brakeGuide.distance.textContent = distance > 0 ? `${action}　あと ${Math.max(0, Math.round(distance))} m` : `${action}　ただちに減速`;
    brakeGuide.root.classList.add('show');
    brakeGuide.root.setAttribute('aria-hidden', 'false');
    return action === '停車' ? 'stop' : 'warning';
  }

  // ---- 一時停止（右上のボタン・中央の停止画面・タブ非表示で自動停止） ----
  const pause = {
    btn: $<HTMLButtonElement>('pauseBtn'), box: $('pauseOverlay'), info: $('pauseInfo'),
    resume: $<HTMLButtonElement>('resumeBtn'), quit: $<HTMLButtonElement>('quitBtn'),
  };
  let quitArmed = false;
  const armQuit = (on: boolean) => {
    quitArmed = on;
    pause.quit.textContent = on ? 'もう一度押すと運転を終了' : 'タイトルへ戻る';
    pause.quit.classList.toggle('warn', on);
  };
  // pointerdown でなく click: 押した指を離したときの誤操作（停止画面の下の操作ボタン）を避ける
  pause.btn.addEventListener('click', () => { ctx.actions.setPaused(true); pause.btn.blur(); });
  pause.resume.addEventListener('click', () => ctx.actions.setPaused(false));
  pause.quit.addEventListener('click', () => { if (!quitArmed) { armQuit(true); return; } armQuit(false); ctx.actions.quitToTitle(); });
  events.on('pause', ({ paused, reason }) => {
    pause.box.hidden = !paused;
    document.body.classList.toggle('paused', paused);
    armQuit(false);
    if (paused) {
      pause.info.textContent = `${fmtClock(route.startClock + st.t)} で停止中${reason === 'hidden' ? '（画面が非表示になったため自動で一時停止）' : ''}`;
      pause.resume.focus({ preventScroll: true });
    }
  });
  // タブ・アプリが背面へ回ったら自動で一時停止（戻っても自動再開はしない）
  document.addEventListener('visibilitychange', () => { if (document.hidden && !st.paused && ctx.actions.canPause()) ctx.actions.setPaused(true, 'hidden'); });
  const syncPauseBtn = () => {
    const show = !st.paused && ctx.actions.canPause();
    if (pause.btn.hidden === show) pause.btn.hidden = !show;
  };

  // 通常の8300運転台だけ、狭い画面でタッチ操作を計器の下に置く。
  const hud = $('hud');
  const layoutCab = () => hud.classList.toggle('cab8300', (ctx.service?.unitKinds?.[0] ?? ctx.service?.kind) === 'commuter-new');
  layoutCab();
  events.on('serviceChange', layoutCab);
  events.on('reset', layoutCab);
  let passCount = 0;
  renderTarget();
  renderNotches();
  events.on('notch', renderNotches);
  events.on('reset', () => { departed = ''; renderNotches(); renderTarget(); });
  events.on('depart', ({ index }) => {
    const late = st.t - departureTime(route, index);
    departed = customRecovery(st) ? ' 発車時 ' + (late >= 1 ? delayText(late) + '遅れ' : '定刻') : '';
    renderTarget();
  });
  events.on('arrive', renderTimetable);
  events.on('stateChange', renderTarget);
  events.on('banner', e => showBanner(e.text, e.sec));
  events.on('frame', ({ dt }) => {
    if (bannerTimer > 0 && (bannerTimer -= dt) <= 0) el.banner.classList.remove('show');
    if (st.passes.length !== passCount) { passCount = st.passes.length; renderTarget(); } // 通過駅を過ぎたら更新
    update();
    syncPauseBtn();
  });
}
