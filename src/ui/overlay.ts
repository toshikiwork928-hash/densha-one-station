// タイトル（ステージ・モード選択）・結果画面
import { notchName } from '../core/config';
import type { GameContext } from '../core/context';
import { $, displayedClockDifference, fmtClock, fmtClockTenths } from '../core/dom';
import { saveSelection, selectionForLine } from '../game/selection';
import { LINES, ROUTES } from '../route';
import { dispatchMenu } from '../route/dispatch';
import { realTrainFor } from '../route/real-diagram';
import { lineFromHash, lineOfRoute } from './lines';
import type { GameResult } from '../game/scoring';
import { safetyDeductions } from '../game/scoring';
import { MODE_LABEL, departureTime, findStage, lateStartFor, stagesOf, type GameMode } from '../game/state';
import { RECOVERY_DELAYS, customRecovery, delayText, departureConflict, recoveryTarget, regainedSeconds } from '../game/recovery';
import { carsOf, destOf, serviceOf, unitsLabel } from '../route/service';
import { playerVehicleOptions, selectedFormation, selectedVehicleKind } from '../route/player-vehicles';
import { formationVariants } from '../route/formation-kinds';
import type { ServiceSpec, TrainKind } from '../route/types';
import { createVehiclePreview } from './vehicle-preview';
import { TIME_LABEL, WEATHER_LABEL } from '../env/settings';
import { createTitleReel } from './title-reel';
import './dispatch.css';

/** 種別の説明（停車駅・編成） */
const svcDesc = (route: GameContext['route'], v: ServiceSpec) => {
  if (v.id === 'semiExpress') return `${v.cars}両・春木から堺まで各駅に停車。堺からは天下茶屋・新今宮・なんばに停車。`;
  if (route.fullCourseOnly && v.stops.length < route.stations.length / 2) {
    const stops = v.stops.slice(1, -1).map(i => route.stations[i].name);
    return `${v.cars}両・途中停車駅　${stops.join('・')}`;
  }
  return `${v.cars}両・${v.stops.length === route.stations.length ? '各駅に停車' : v.stops.length === 2 ? '途中駅すべて通過' : `${route.stations.filter((_, i) => !v.stops.includes(i)).map(x => x.name).join('・')} 通過`}`;

};

/** 車種の説明（選択画面用） */
const KIND_INFO: Record<TrainKind, { name: string; desc: string }> = {
  'commuter-new': { name: '8300系（新型通勤車）', desc: 'ステンレス・すそ絞り車体・VVVF。加速 3.0km/h/s' },
  'commuter-old': { name: '7100系（新塗装）', desc: '青帯と橙帯の鋼製車。抵抗制御、加速 2.5km/h/s' },
  'commuter-7100-restored': { name: '7100系7169編成（旧塗装）', desc: '淡緑と濃緑の4両は1本だけ。自車で使うと他の列車には登場しません。' },
  'commuter-2300': { name: '2300系（山岳線用）', desc: '18m 車体・2両ユニット・VVVF。急勾配・急曲線向け' },
  'southern-10000': { name: '10000系（サザン座席指定車）', desc: '鋼製・1扉・リクライニング席。7100系と併結の抵抗制御' },
  'southern-12000': { name: '12000系（サザンプレミアム座席指定車）', desc: '指定席4両＋自由席4両。VVVF・営業最高110km/h' },
  'commuter-9000': { name: '9000系（更新VVVF車）', desc: '単独6両、同形式の4＋4両、8300系を連結した8両を選べます。' },
  limited: { name: '50000系（特急車）', desc: '流線形の先頭・定出力域が広く高速が得意' },
  // 以下は運転できない車種（対向列車などのモブ）。表を埋めるための項目
  'commuter-8000': { name: '8000系', desc: '軽量ステンレス車。対向列車・追い越し列車用の4両編成' },
  'commuter-1000': { name: '1000系', desc: '本線の通勤車。単独6両、まれに1000系・8300系の2両を連結' },
  'commuter-2000': { name: '2000系', desc: '17m・2扉の通勤車' },
  'commuter-6300': { name: '6300系', desc: '高野線のステンレス通勤車' },
  'limited-30000': { name: '30000系（こうや）', desc: '高野線の特急車' },
};

function unitLabel(kind: TrainKind, cars: number) {
  const name = kind === 'commuter-7100-restored' ? '7100系旧塗装' : kind === 'commuter-old' ? '7100系新塗装' : KIND_INFO[kind].name.split('（')[0];
  return `${name} ${cars}両`;
}

const MODE_DESC: Record<GameMode, string> = {
  normal: '目安速度を参考に手動で運転。停止位置・定時・安全で採点',
  recovery: '最大10分の遅れ',
  timeOnly: '定時と安全のみ採点',
};

export function attachOverlay(ctx: GameContext) {
  const { route, events } = ctx, st = ctx.state;
  const line = lineOfRoute(route.id);
  const reel = createTitleReel(ctx, line.id);
  const overlay = $('overlay'), card = $('card');
  let lastResult: GameResult | null = null;

  // ポインターで設定を変えた直後の Enter は、従来通り出発に使えるようにする。
  card.addEventListener('click', e => {
    if (e.detail && !overlay.classList.contains('landing') && e.target instanceof Element)
      e.target.closest('button')?.blur();
  }, true);

  function bindGo() { $('go').onclick = () => ctx.actions.startOrRetry(); }

  // タイトルのタブ（再描画しても選択を保持）
  type Tab = 'stage' | 'car' | 'env' | 'sound' | 'keys';
  const TABS: [Tab, string][] = [['stage', '運転'], ['car', '車両'], ['env', '環境'], ['sound', '音'], ['keys', '操作']];
  let tab: Tab = 'stage';
  let gallery: ReturnType<typeof createVehiclePreview> | undefined;
  function showTab(t: Tab) {
    tab = t;
    card.querySelectorAll<HTMLElement>('[data-tab]').forEach(b => { b.classList.toggle('on', b.dataset.tab === t); b.setAttribute('aria-selected', String(b.dataset.tab === t)); b.tabIndex = b.dataset.tab === t ? 0 : -1; });
    card.querySelectorAll<HTMLElement>('[data-pane]').forEach(p => { p.hidden = p.dataset.pane !== t; });
    if (t === 'car') {
      const svc = serviceOf(route, st.sel.service);
      const host = card.querySelector<HTMLElement>('.vehicle-preview');
      if (svc && host) {
        gallery ??= createVehiclePreview(ctx);
        card.querySelectorAll<HTMLImageElement>('[data-face-kind]').forEach(img => { img.src = gallery!.faceIcon(img.dataset.faceKind as TrainKind); });
        gallery.mount(host, svc);
      }
    }
  }

  function renderLineCards(): void {
    card.querySelectorAll<HTMLButtonElement>('[data-line]').forEach(b => b.onclick = () => {
      const to = LINES.find(l => l.id === b.dataset.line);
      if (!to) return;
      saveSelection({ ...st.sel, routeId: route.id });
      const prevSel = selectionForLine(to.id);
      const routeId = prevSel?.routeId && to.dirs.some(d => d.id === prevSel.routeId) ? prevSel.routeId : to.dirs[0].id;
      const r = ROUTES[routeId];
      saveSelection(prevSel ? { ...prevSel, routeId } : {
        stageId: '', mode: st.sel.mode, vehicles: {}, routeId,
        service: r?.services?.find(v => v.id === 'express')?.id ?? r?.services?.[0]?.id ?? 'local',
      });
      location.hash = `line=${encodeURIComponent(to.id)}`;
    });
  }

  function showLanding(): void {
    overlay.classList.remove('hidden');
    overlay.classList.add('landing');
    card.innerHTML = `
      <header class="titleHead">
        <h1>南海電車<small>運転シミュレーター</small></h1>
      </header>
      <nav class="lineNav landingNav" aria-label="路線を選ぶ">
        <div class="linePrompt">路線選択<span>↑ ↓　選択　　Enter　決定</span></div>
        <div class="lineCards">
          ${LINES.map(l => `<button type="button" data-line="${l.id}" class="lineCard line-${l.theme}">
            <span class="lineCardTop"><b>${l.name}</b><span class="lineCardArrow" aria-hidden="true">→</span></span>
            <small>${l.desc}</small>
            <span class="lineCardMeta">${l.sections ? '停車駅から選択' : `${l.dirs.length}方向から選択`}</span>
          </button>`).join('')}
        </div>
      </nav>
      <div id="titleShots" role="group" aria-label="背景の走行シーン"></div>`;
    reel.mount($('titleShots'));
    renderLineCards();
    const choices = Array.from(card.querySelectorAll<HTMLButtonElement>('[data-line]'));
    choices.find(b => b.dataset.line === line.id)?.focus({ preventScroll: true });
    for (const [i, button] of choices.entries()) {
      button.onkeydown = e => {
        if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
        const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
        if (!step) return;
        e.preventDefault();
        choices[(i + step + choices.length) % choices.length].focus();
      };
    }
  }

  function renderTitle(): void {
    const selected = lineFromHash();
    document.title = `${selected?.name ?? '南海電車'} 運転シミュレーター`;
    if (!selected) showLanding();
    else if (selected.id === line.id) showTitle();
    else location.reload();
  }

  function showTitle() {
    const ready = ctx.assetsReady;
    // 設定変更による再描画の際に、スクロール位置とキーボード操作の起点を失わない。
    const oldPane = card.querySelector<HTMLElement>('.tabPane:not([hidden])');
    const scrollTop = oldPane?.scrollTop ?? 0;
    const focus = card.querySelector<HTMLElement>(':focus');
    const attrs = focus?.getAttributeNames().filter(k => k.startsWith('data-')) ?? [];
    const selector = attrs.map(k => `[${k}="${CSS.escape(focus!.getAttribute(k)!)}"]`).join('');
    const stages = stagesOf(route);
    const stage = findStage(route, st.sel.stageId, stages);
    const first = route.stations[stage.from], last = route.stations[stage.to];
    const passes = route.stations.filter((x, i) => x.pass && i > stage.from && i < stage.to).map(x => x.name);
    const stops = route.stations.filter((x, i) => !x.pass && i > stage.from && i < stage.to).map(x => x.name);
    const lims = route.limits.filter(L => L.from > first.stopS && L.from < last.stopS);
    const notes = [
      lims.length ? `制限 ${[...new Set(lims.map(L => L.kmh))].join('・')}km/h` : '',
      stops.length ? `途中停車 ${stops.join('・')}` : '',
      passes.length ? `<b>${passes.join('・')} は通過</b>` : '',
    ].filter(Boolean).join('、');
    const service = st.sel.service, svc = serviceOf(route, service);
    const time = route.timeOfDay ?? ctx.envState.timeOfDay;
    const menu = dispatchMenu(line, time, route.id);
    const { sections, section, directions, current, locals } = menu;
    const train = realTrainFor(route, service, stage.from, stage.to);
    const availability = section?.id === 'north'
      ? '準急は朝の上り（春木発）のみ。急行は昼を除きます。'
      : line.id === 'airport' ? '普通は岸和田または泉佐野と関西空港の間のみ。'
      : section ? '和歌山港は夕方の下りサザン、夜の上り急行・サザンのみ。' : '';
    const svcs = menu.services.map(v => `<button data-service="${v.id}" aria-pressed="${v.id === service}" class="svc-${v.id} ${v.id === service ? 'on' : ''}">${v.name}</button>`).join('');
    const dynamicWait = svc?.waits?.filter(w => w.station >= stage.from && w.station < stage.to)
      .map(w => { const p = serviceOf(route, w.passedBy); return `<b>${route.stations[w.station].name}で${p?.name ?? ''}の${p?.stops.includes(w.station) ? '待ち合わせ' : '通過待ち'}</b>（出発信号が進行になってから発車）`; }).join('、') ?? '';
    const custom = customRecovery(st);
    const wait = custom ? '' : [dynamicWait, ...st.timedWaits.map(w => w.text)].filter(Boolean).join('、');
    const departure = route.startClock + departureTime(route, stage.from);
    const conflict = departureConflict(st, stage.from, st.t);
    const estimate = conflict ? route.startClock + conflict.clear : departure + st.lateStart;
    const delayPicker = st.sel.mode === 'recovery' ? `
      <div class="stationPick recoveryPick">
        <label>発車の遅れ<select data-recovery-delay>
          <option value="">標準（${delayText(lateStartFor(stage, 'recovery'))}）</option>
          ${RECOVERY_DELAYS.map(sec => `<option value="${sec}" ${sec === st.lateStart ? 'selected' : ''}>${delayText(sec)}</option>`).join('')}
        </select></label>
        <div>発車の目安${conflict ? '（信号待ち）' : ''}<b>${fmtClock(estimate)}</b></div>
      </div>` : '';
    const start = conflict ? `${first.name}で先行列車の合流を待ちます。${custom ? '回復の基準に信号待ち' + st.originSignalWait.toFixed(1) + '秒を含めます。' : ''}`
      : custom ? '' : `${first.name}を${st.lateStart ? delayText(st.lateStart) + '遅れで' : '定刻に'}発車。`;
    const target = delayText(recoveryTarget(st.lateStart, stops.length + 1));
    const goal = custom
      ? `信号と速度制限を守り、できる範囲で遅れを縮めよう。発車の目安と同じ遅れなら回復点は20点。${stops.length ? '停車駅ごとに20秒ずつ、計' + target + 'まで' : target}の短縮で最大40点。安全減点があった駅以降は加算なし。`
      : `${last.name}${st.sel.mode === 'timeOnly' ? 'に' : 'の<b>停止位置ピッタリ</b>に'}<b>定刻どおり</b>止めよう。`;
    const origins = [...new Set(stages.map(s => s.from))].sort((a, b) => a - b);
    const goals = stages.filter(s => s.from === stage.from);
    const whole = stages[stages.length - 1], next = goals[0], through = goals[goals.length - 1];
    const options = (indices: number[], selected: number) => indices.map(i =>
      `<option value="${i}" ${selected === i ? 'selected' : ''}>${route.stations[i].name}</option>`).join('');
    const shortcuts = { all: whole, next, last: through };
    const shortcut = (key: keyof typeof shortcuts, label: string) => {
      const target = shortcuts[key];
      const on = target === stage && (key === 'all' || stage !== whole && (key === 'next' || stage !== next));
      return `<button type="button" data-shortcut="${key}" aria-pressed="${on}" class="${on ? 'on' : ''}">${label}</button>`;
    };
    const modes = (Object.keys(MODE_LABEL) as GameMode[]).map(m => `<button data-mode="${m}" aria-pressed="${m === st.sel.mode}" class="${m === st.sel.mode ? 'on' : ''}">${MODE_LABEL[m]}<small>${MODE_DESC[m]}</small></button>`).join('');
    const km = ((last.stopS - first.stopS) / 1000).toFixed(1);
    const via = route.stations.slice(stage.from + 1, stage.to);
    const itineraryOpen = card.querySelector<HTMLDetailsElement>('.dispatchItinerary')?.open ?? false;
    const itinerary = route.stations.slice(stage.from, stage.to + 1).map((station, i) => {
      const label = i === 0 ? '出発' : i === stage.to - stage.from ? '到着' : station.pass ? '通過' : '停車';
      return `<li data-call="${label}"><b>${station.name}</b><span>${label}</span></li>`;
    }).join('');
    const panel = (k: Tab) => `class="tabPane" data-pane="${k}" role="tabpanel" id="panel-${k}" aria-labelledby="tab-${k}" ${k === tab ? '' : 'hidden'}`;
    overlay.classList.remove('hidden', 'landing');
    card.innerHTML = `
    <header class="dispatchHead line-${line.id}">
      <div class="dispatchLine">
        <button type="button" class="backToLines" id="backToLines">‹　路線一覧</button>
        <h1>${line.name}</h1>
        ${svc ? `<span class="svcBadge svc-${svc.id}">${svc.name}</span>` : ''}
      </div>
      <div class="dispatchPath">
        <div><b>${first.name}</b><small>${st.lateStart ? '定刻 ' : ''}${fmtClock(departure)} 発</small></div>
        <div class="dispatchDistance">${km} km
          <div class="dispatchRail" aria-hidden="true">${via.map(x => `<i class="${x.pass ? 'pass' : ''}"></i>`).join('')}</div>
          <small>途中停車 ${stops.length}駅</small>
        </div>
        <div><b>${last.name}</b><small>${st.lateStart ? '定刻 ' : ''}${fmtClock(route.startClock + last.scheduledArrival)} 着</small></div>
      </div>
      <div class="dispatchSpec">
        ${svc ? `<button data-jump="car">車両<b>${unitLabel(selectedVehicleKind(svc), svc.cars)}</b></button>` : ''}
        <button data-jump="env">${section ? '時間・天候' : '環境'}<b id="dispatchWeather">${TIME_LABEL[ctx.envState.timeOfDay]}・${WEATHER_LABEL[ctx.envState.weather]}</b></button>
      </div>
    </header>
    <div class="tabs" role="tablist" aria-label="運転設定">${TABS.map(([k, n]) => `<button type="button" role="tab" data-tab="${k}" id="tab-${k}" aria-controls="panel-${k}">${n}</button>`).join('')}</div>
    <div ${panel('stage')}>
      <div class="dispatchGrid">
        <div>
          ${sections && sections.length > 1 ? `<div class="dispatchArea"><div class="selLbl">運転エリア</div><div class="sel" id="selSection">${sections.map(x => `<button data-section="${x.id}" aria-pressed="${x === section}" class="${x === section ? 'on' : ''}">${x.id === 'izumisano-wakayamako' ? '泉佐野〜<wbr>和歌山市・和歌山港' : x.name}</button>`).join('')}</div></div>` : ''}
          <div class="selLbl">方向</div><div class="sel" id="selDir">${directions.map(d => `<button data-dir="${d.id}" aria-pressed="${d === current}" class="${d === current ? 'on' : ''}">${d.label}<small>${d.desc}</small></button>`).join('')}</div>
          ${svcs ? `<div class="dispatchService"><div class="selLbl">種別 <kbd>K</kbd></div><div class="sel" id="selService">${svcs}</div></div>` : ''}
          ${locals.length && service === 'local' ? `<div class="selLbl">普通のダイヤ</div><div class="sel" id="selLocal">${locals.map(d => `<button data-local="${d.id}" aria-pressed="${d.id === route.id}" class="${d.id === route.id ? 'on' : ''}">${d.desc}</button>`).join('')}</div>` : ''}
          ${section ? `<p class="dispatchHint">${TIME_LABEL[time]}・${train ? `${train.no}列車　${train.origin} → ${train.to}` : '区間運転'}<br>${availability}</p>` : ''}
        </div>
        <div>
          <div class="dispatchRange">
            <div class="selLbl">運転区間 <kbd>← →</kbd></div>
            <div class="stationPick">
              <label>出発駅<select data-range="from" ${origins.length === 1 ? 'disabled' : ''}>${options(origins, stage.from)}</select></label>
              <span aria-hidden="true">→</span>
              <label>${section ? '到着駅' : '終了駅'}<select data-range="to" ${goals.length === 1 ? 'disabled' : ''}>${options(goals.map(g => g.to), stage.to)}</select></label>
            </div>
            ${section ? `<p class="dispatchHint">この便の停車駅のみ選べます。${train?.name?.includes('α') ? '堺・岸和田は通過します。' : ''}</p>` : ''}
            ${stages.length > 1 ? `<div class="sel" id="selStage">
              ${shortcut('all', '全区間')}
              ${shortcut('next', '次の停車駅まで')}
              ${shortcut('last', '最後まで')}
            </div>` : ''}
          </div>
          ${svc ? `<p class="dispatchHint">${svc.name}　${svcDesc(route, svc)}</p>` : ''}
          <div class="selLbl">モード <kbd>↑ ↓</kbd></div><div class="sel" id="selMode">${modes}</div>
          ${delayPicker}
          <details class="dispatchItinerary" ${itineraryOpen ? 'open' : ''}>
            <summary>停車駅と通過駅を確認</summary>
            <ol aria-label="選択中の運転区間">${itinerary}</ol>
          </details>
          <p class="brief">${start}${goal}${notes ? notes + '。' : ''}${wait ? wait + '。' : ''}信号（YG 65 / Y 45 / R 停止）に従うこと。</p>
        </div>
      </div>
    </div>
    <div ${panel('car')}>${vehiclePane(svc)}</div>
    <div ${panel('env')}></div>
    <div ${panel('sound')}></div>
    <div ${panel('keys')}>
      <table class="keys">
        <tr><td><kbd>↑</kbd> <kbd>W</kbd> / <kbd>↓</kbd> <kbd>S</kbd></td><td>力行側 / ブレーキ側へ1段</td></tr>
        <tr><td><kbd>K</kbd> / <kbd>← →</kbd> / <kbd>↑ ↓</kbd></td><td>タイトルで 種別 / ステージ / モード</td></tr>
        <tr><td>マウスのホイール / 中ボタン</td><td>奥へ回すと力行側、手前へ回すとブレーキ側へ1段 / ノッチオフ（運転中）</td></tr>
        <tr><td><kbd>N</kbd> / <kbd>Space</kbd></td><td>ノッチオフ / 非常ブレーキ（減点）</td></tr>
        <tr><td><kbd>A</kbd></td><td>ATS 確認（B4 以上で）</td></tr>
        <tr><td><kbd>H</kbd> / <kbd>V</kbd></td><td>警笛（長押し） / 視点切替</td></tr>
        <tr><td><kbd>X</kbd> / <kbd>M</kbd></td><td>ワイパー / 消音</td></tr>
        <tr><td><kbd>Shift</kbd>+<kbd>T</kbd> <kbd>Y</kbd> <kbd>Q</kbd></td><td>時間帯 / 天候 / 画質</td></tr>
        <tr><td><kbd>Esc</kbd> / <kbd>P</kbd></td><td>運転・停車中に一時停止 / 再開（画面右上のボタン、ゲームパッド Start でも可）</td></tr>
        <tr><td><kbd>R</kbd> / <kbd>Esc</kbd></td><td>結果画面でリプレイ / タイトルへ</td></tr>
      </table>
      <p class="sub">途中駅はドアが閉まったら力行で発車。ゲームパッド対応（L3 でレバーモード）。タッチ端末は画面右下のボタン。</p>
    </div>
    <div id="titleExtra" hidden></div>
    <footer class="dispatchStart">
      <div><b>${MODE_LABEL[st.sel.mode]}${st.lateStart ? ' ' + delayText(st.lateStart) : ''}</b><span class="dispatchDestination">列車の行先　${destOf(route, svc)}</span></div>
      <button class="btn" id="go" ${ready ? '' : 'disabled'}>${ready ? '出発（Enter）' : '3D素材を読み込み中…'}</button>
    </footer>
    <p class="sub credit">3D素材: Kenney / Quaternius（CC0）。店名・塗装は架空。実在の路線・駅を参考にした概形</p>`;
    bindGo();
    $('backToLines').onclick = () => { location.hash = ''; };
    const tabs = Array.from(card.querySelectorAll<HTMLButtonElement>('[data-tab]'));
    tabs.forEach((b, i) => {
      b.onclick = () => showTab(b.dataset.tab as Tab);
      b.onkeydown = e => {
        const delta = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!delta) return;
        e.preventDefault(); e.stopPropagation();
        const next = tabs[(i + delta + tabs.length) % tabs.length];
        next.focus(); next.click();
      };
    });
    card.querySelectorAll<HTMLButtonElement>('[data-jump]').forEach(b => b.onclick = e => {
      showTab(b.dataset.jump as Tab);
      if (!e.detail) card.querySelector<HTMLButtonElement>('.tabs .on')?.focus();
    });
    const choose = (target?: typeof stage) => {
      if (target && target !== stage) ctx.actions.selectStage(stages.indexOf(target) - stages.indexOf(stage));
    };
    card.querySelector<HTMLSelectElement>('[data-range="from"]')!.onchange = e => {
      const from = Number((e.currentTarget as HTMLSelectElement).value);
      const choices = stages.filter(s => s.from === from);
      // 出発駅を後ろへ動かして終了駅を追い越したときだけ、次の停車駅へ繰り下げる。
      choose(choices.find(s => s.to === stage.to) ?? choices[0]);
    };
    card.querySelector<HTMLSelectElement>('[data-range="to"]')!.onchange = e =>
      choose(goals.find(s => s.to === Number((e.currentTarget as HTMLSelectElement).value)));
    card.querySelectorAll<HTMLButtonElement>('[data-shortcut]').forEach(b => b.onclick = () =>
      choose(shortcuts[b.dataset.shortcut as keyof typeof shortcuts]));
    card.querySelectorAll<HTMLButtonElement>('[data-service]').forEach(b => b.onclick = () => {
      const cur = menu.services.findIndex(v => v.id === service), to = menu.services.findIndex(v => v.id === b.dataset.service);
      if (to !== cur) ctx.actions.selectService(to - cur);
    });
    // エリア・方向を先に決め、その方向で収録のある便だけを使う。
    function switchDirection(id: string) {
      const target = dispatchMenu(line, time, id);
      const next = target.services.find(v => v.id === service) ?? target.services[0];
      if (!next) return;
      const localIndex = locals.findIndex(d => d.id === route.id);
      const counterpart = next.id === 'local' && target.current !== current ? target.locals[localIndex] : undefined;
      const routeId = (counterpart ?? target.preferred(next.id)).id;
      if (routeId === route.id) return;
      saveSelection({ ...st.sel, service: next.id, stageId: '', routeId });
      card.innerHTML = '<p class="brief" style="text-align:center">路線を読み込み中…</p>';
      location.reload();
    }
    card.querySelectorAll<HTMLButtonElement>('[data-section]').forEach(b => b.onclick = () => {
      const to = sections?.find(x => x.id === b.dataset.section);
      if (to && to !== section) switchDirection(to.dirs.find(d => d.label === current.label)!.id);
    });
    card.querySelectorAll<HTMLButtonElement>('[data-dir]').forEach(b => b.onclick = () => {
      if (b.dataset.dir !== current.id) switchDirection(b.dataset.dir!);
    });
    card.querySelectorAll<HTMLButtonElement>('[data-local]').forEach(b => b.onclick = () => switchDirection(b.dataset.local!));
    card.querySelectorAll<HTMLButtonElement>('[data-kind]').forEach(b => b.onclick = () => ctx.actions.selectVehicle({ kind: b.dataset.kind as TrainKind }));
    card.querySelectorAll<HTMLButtonElement>('[data-free-kind]').forEach(b => b.onclick = () => ctx.actions.selectVehicle({ freeKind: b.dataset.freeKind as TrainKind }));
    card.querySelectorAll<HTMLButtonElement>('[data-units]').forEach(b => b.onclick = () => ctx.actions.selectVehicle({ units: b.dataset.units!.split('+').map(Number), unitKinds: b.dataset.unitKinds?.split('+') as TrainKind[] | undefined }));
    card.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(b => b.onclick = () => {
      const list = Object.keys(MODE_LABEL), cur = list.indexOf(st.sel.mode), to = list.indexOf(b.dataset.mode!);
      ctx.actions.selectMode(to - cur);
    });
    const delay = card.querySelector<HTMLSelectElement>('[data-recovery-delay]');
    if (delay) delay.onchange = () => ctx.actions.selectRecoveryDelay(delay.value ? Number(delay.value) : undefined);
    // 他モジュールの設定 UI を受け取り、各タブへ振り分ける
    const extra = $('titleExtra');
    events.emit('titleRender', { container: extra });
    const pane = (k: Tab) => card.querySelector<HTMLElement>(`[data-pane="${k}"]`)!;
    extra.querySelectorAll('.env-panel').forEach(e => pane('env').appendChild(e));
    extra.querySelectorAll('.audio-settings').forEach(e => pane('sound').appendChild(e));
    while (extra.firstChild) pane('stage').appendChild(extra.firstChild);
    showTab(tab);
    pane(tab).scrollTop = scrollTop;
    if (selector) card.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
  }

  /** 車両タブ: 選択中の種別の車種・両数 */
  function vehiclePane(svc: ServiceSpec | undefined): string {
    if (!svc) return '<p class="sub">この路線は車両を選べません。</p>';
    const kind = selectedVehicleKind(svc), opt = playerVehicleOptions(svc, kind, route), selected = selectedFormation(svc);
    const free = svc.id === 'southern' ? (svc.unitKinds?.find(k => k !== 'southern-10000' && k !== 'southern-12000') ?? 'commuter-old') : undefined;
    const kinds = opt.kinds, forms = opt.formations;
    const kb = kinds.map(k => `<button data-kind="${k}" class="vehicle-choice ${k === kind ? 'on' : ''}" aria-pressed="${k === kind}"><img class="vehicle-face" data-face-kind="${k}" alt="" width="64" height="64"><span>${KIND_INFO[k].name}<small>${KIND_INFO[k].desc}</small></span></button>`).join('');
    const fb = svc.id === 'southern' ? `<div class="selLbl">自由席車（難波方）</div><div class="sel col">${opt.freeKinds!.map(k => `<button data-free-kind="${k}" class="vehicle-choice ${k === free ? 'on' : ''}" aria-pressed="${k === free}"><img class="vehicle-face" data-face-kind="${k}" alt="${KIND_INFO[k].name}の正面" width="64" height="64"><span>${KIND_INFO[k].name}</span></button>`).join('')}</div>` : '';
    const cb = forms.flatMap(u => {
      const variants = formationVariants(kind, u);
      return variants.map(ks => {
        const active = unitsLabel(u) === unitsLabel(selected) && (variants.length === 1 || ks.includes('commuter-new') === !!svc.unitKinds?.includes('commuter-new'));
        const detail = u.length === 1 ? '' : variants.length > 1 || kind === 'commuter-7100-restored'
          ? ks.map((k, i) => unitLabel(k, u[i])).join(' ＋ ') : unitsLabel(u);
        return `<button data-units="${u.join('+')}" data-unit-kinds="${ks.join('+')}" class="${active ? 'on' : ''}" aria-pressed="${active}" ${forms.length < 2 ? 'disabled' : ''}>${carsOf(u)}両${detail ? `<small>${detail}</small>` : ''}</button>`;
      });
    }).join('');
    const order = svc.units.length > 1 ? svc.units.map((n, i) => unitLabel(svc.unitKinds?.[i] ?? svc.kind, n)).join(' ＋ ') : '';
    const formationHint = forms.some(u => u.length > 1 && u[0] >= 4) && svc.id !== 'southern' ? '（なんば側から）' : '';
    return `<div class="dispatchGrid"><div><div class="selLbl"><span class="svcBadge svc-${svc.id}">${svc.id === 'southern' && kind === 'southern-12000' ? 'サザンプレミアム' : svc.name}</span> の${svc.id === 'southern' ? '座席指定車（和歌山方）' : '車両'}</div>
      <div class="sel col" id="selKind">${kb}</div>
      ${fb}
      <div class="selLbl">編成${forms.length < 2 ? '（固定）' : ''}${formationHint}</div><div class="sel" id="selCars">${cb}</div>
      ${svc.id === 'semiExpress' ? '<p class="sub">春木駅3番線から発車するため、6両まで選べます。</p>' : opt.platformLimit ? '<p class="sub">停車駅近くの踏切を塞がないよう、この区間では6両まで選べます。</p>' : ''}
      ${order ? `<p class="sub">進行方向の先頭から　${order}</p>` : ''}
      <p class="sub">駅では停止位置ガイドの 0 m に先頭を合わせます。</p>
      </div><div class="vehicle-preview"></div></div>`;
  }

  function showResult(r: GameResult) {
    lastResult = r;
    const j = r.last, err = j.err, delay = j.delay;
    let note = '';
    if (r.kind === 'overrun') note = '<div class="pitari" style="color:#ff7a6a">オーバーラン！</div>';
    else if (Math.abs(err) <= .3) note = '<div class="pitari">停止位置ピッタリ！</div>';
    else if (err < -15) note = '<div class="pitari" style="color:#ffb02e">停止位置まで届かず…</div>';
    const stage = findStage(route, r.stageId);
    const sta = route.stations[j.index];
    const sgn = (x: number, d = 1) => `${x >= 0 ? '+' : ''}${x.toFixed(d)}`;
    const signedDelay = (stop: Pick<typeof j, 'index' | 't' | 'delay'>) => sgn(r.recoveryStart
      ? displayedClockDifference(route.startClock + stop.t, route.startClock + route.stations[stop.index].scheduledArrival)
      : stop.delay);
    let recoveryRow = '';
    if (r.recoveryStart && r.kind === 'stop') {
      const hold = r.originSignalWait ?? 0;
      const gain = Number(regainedSeconds(r.recoveryStart, delay, hold).toFixed(1));
      const setting = '初期遅延 ' + delayText(r.recoveryStart);
      if (hold) recoveryRow = `<tr><td>${setting}</td><td>信号待ち +${hold.toFixed(1)} 秒</td></tr>`;
      const reference = hold ? '発車の基準 ' + (r.recoveryStart + hold).toFixed(1) + '秒' : setting;
      recoveryRow += `<tr><td>${reference}</td><td>${gain < 0 ? '遅れ拡大' : '回復'} ${Math.abs(gain).toFixed(1)} 秒</td></tr>`;
    }
    const arrival = route.startClock + j.t;
    const arrivalText = r.recoveryStart ? fmtClockTenths(arrival) : fmtClock(arrival);
    // 内訳を先に整数へ丸めると、合計と1点違って見えることがある。
    const points = r.recoveryStart
      ? `<td colspan="2"><div class="recoveryPoints"><span>停止 <b>${r.stopPts.toFixed(1)}/${r.max.stop}</b></span>
          <span>回復 <b>${r.timePts.toFixed(1)}/${r.max.time}</b></span>
          <span>安全 <b>${r.safePts.toFixed(1)}/${r.max.safe}</b></span></div></td>`
      : `<td>停止 / 定時 / 安全</td><td>${Math.round(r.stopPts)}/${r.max.stop} · ${Math.round(r.timePts)}/${r.max.time} · ${Math.round(r.safePts)}/${r.max.safe}</td>`;
    const errTxt = `${sgn(err, 2)} m（${err >= 0 ? '行き過ぎ' : '手前'}）`;
    // 駅ごとの表（停車・通過を駅順に）
    const rows = [
      ...r.stops.map(s => ({ i: s.index, html: `<tr><td>${route.stations[s.index].name}</td><td>${s.kind === 'overrun' ? 'オーバーラン' : `${sgn(s.err, 2)}m`}</td><td>${signedDelay(s)}秒</td><td>${Math.round(s.stopPts + s.timePts)}</td></tr>` })),
      ...r.passes.map(p => ({ i: p.index, html: `<tr><td>${route.stations[p.index].name}</td><td>${p.wrongStop ? '<span style="color:#ff7a6a">誤停車</span>' : '通過'}</td><td>${signedDelay(p)}秒</td><td>-</td></tr>` })),
    ].sort((a, b) => a.i - b.i).map(x => x.html).join('');
    const ded = safetyDeductions(st).map(d => `${d.label} -${Math.round(d.pts)}`).join(' / ') || 'なし';
    const svcName = route.services ? `${serviceOf(route, r.service)?.name ?? ''}・` : '';
    overlay.classList.remove('hidden');
    card.innerHTML = `
    <h1>${r.kind === 'overrun' ? '失格' : `${sta.name} 到着`}<small>${svcName}${route.stations[stage.from].name} → ${route.stations[stage.to].name}・${MODE_LABEL[r.mode]}モード</small></h1>
    <div class="rank ${r.rank}">${r.rank}</div>${note}
    <table class="res${r.recoveryStart ? ' recoveryResult' : ''}">
      <tr><td>停止位置誤差</td><td>${errTxt}</td></tr>
      <tr><td>${r.recoveryStart ? '到着' : '到着時刻'}（定刻比）</td><td>${arrivalText}（${signedDelay(j)} 秒）</td></tr>
      ${recoveryRow}
      <tr><td>速度超過時間</td><td>${r.overspeed.toFixed(1)} 秒</td></tr>
      <tr><td>非常ブレーキ使用</td><td>${r.eb ? 'あり' : 'なし'}</td></tr>
      <tr><td>停車時の衝動</td><td>${j.jolt ? `あり（${notchName(j.notchAtStop)}で停車）` : 'なし'}</td></tr>
      <tr>${points}</tr>
    </table>
    ${r.stops.length + r.passes.length > 1 ? `<table class="res st"><tr><td>駅</td><td>停止位置</td><td>定刻比</td><td>点</td></tr>${rows}</table>` : ''}
    <p class="sub">安全減点: ${ded}${recoveryRow && ded !== 'なし' ? '（減点以降の短縮に加点なし）' : ''}${recoveryRow ? '　秒数・得点は計算後に丸めます' : ''}</p>
    <div class="total">${r.total} 点</div>
    <button class="btn" id="go">もう一度（Enter）</button>
    <div class="btnRow"><button class="btn sub2" id="replayBtn">リプレイ（R）</button><button class="btn sub2" id="titleBtn">タイトルへ（Esc）</button></div>`;
    bindGo();
    $('replayBtn').onclick = () => ctx.actions.toggleReplay();
    $('titleBtn').onclick = () => ctx.actions.toTitle();
  }

  renderTitle();
  window.addEventListener('hashchange', () => {
    if (st.state !== 'title') ctx.actions.toTitle();
    renderTitle();
  });
  events.on('envChange', ({ timeOfDay, weather }) => {
    const badge = card.querySelector('#dispatchWeather');
    if (badge) badge.textContent = `${TIME_LABEL[timeOfDay]}・${WEATHER_LABEL[weather]}`;
  });
  events.on('assetsProgress', ({ done, total }) => {
    const b = document.getElementById('go');
    if (b && !ctx.assetsReady) b.textContent = `3D素材を読み込み中… ${done}/${total}`;
  });
  events.on('assetsReady', () => { if (st.state === 'title' && !overlay.classList.contains('landing')) renderTitle(); });
  events.on('reset', () => { lastResult = null; if (st.state === 'title') renderTitle(); });
  events.on('stateChange', ({ to }) => { if (to === 'run' || to === 'dwell') overlay.classList.add('hidden'); });
  events.on('result', showResult);
  // リプレイ中は結果カードを隠し、終わったら戻す
  events.on('cameraMode', ({ mode }) => {
    if (st.state !== 'result' || !lastResult) return;
    if (mode === 'replay') overlay.classList.add('hidden');
    else showResult(lastResult);
  });
  return reel.frame;
}
