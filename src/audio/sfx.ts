// サウンド統括: イベントを購読して各音源モジュールを鳴らす。AudioContext は最初のユーザー操作で生成
// 構成: engine（バス・残響）/ vvvf・resistance（主回路。種別で切替）/ running（走行音）/ brakes（空気）/ station（駅）/ alarms（警報・警笛・踏切）
//       ambience（天候・すれ違い）/ announce（車内放送 = Web Speech）/ settings（音量保存・UI）
import { DOOR_WARNING_LEAD, JOINT_INTERVAL } from '../core/config';
import type { GameContext } from '../core/context';
import type { EventBus } from '../core/events';
import { createCore, type AudioCore } from './engine';
import { createVvvf, type Vvvf } from './vvvf';
import { createResistance } from './resistance';
import { defaultStartHz, defaultTuning, isResistance, savedTuning, tuningStorageKey } from './vehicle-tuning';
import { createRunning, type Running } from './running';
import { createBrakes, type Brakes } from './brakes';
import { createStation, type StationSfx } from './station';
import { createAlarms, type Alarms } from './alarms';
import { createAmbience, type Ambience } from './ambience';
import { departureAt, departureCall, isDepartureWaitStation, shouldCallDeparture } from './platform-text';
import { createPlatformVoice } from './platform-voice';
import { createCabVoice } from './cab-voice';
import { createAnnouncer, type SpeechLine } from './announce';
import { approachMessages, departureMessages, doorWarning, isTerminus, previewSpeech, terminusText } from './announce-text';
import { DEPARTURE_CALL_LEAD, waitingCallEligible, type WaitingCall } from './waiting-platform';
import { createWaitingTrafficSound, waitingTrafficSample } from './waiting-traffic';
import { createSettings, renderSettingsUi, type SettingsStore } from './settings';

interface Parts {
  waitingTraffic: ReturnType<typeof createWaitingTrafficSound>;
  core: AudioCore; vvvf: Vvvf; resistance: Vvvf; running: Running; brakes: Brakes; station: StationSfx; alarms: Alarms; ambience: Ambience;
}

export interface Sfx {
  readonly settings: SettingsStore;
  /** 他モジュールが追加音を鳴らすための AudioContext（初期化前は null） */
  readonly context: AudioContext | null;
  /** 効果音バス（初期化前は null） */
  readonly bus: GainNode | null;
}

export function attachSfx(events: EventBus, ctx: GameContext): Sfx {
  const settings = createSettings();
  let cabVoice: ReturnType<typeof createCabVoice> | undefined;
  const announcer = createAnnouncer((text, complete) => cabVoice?.(text, complete));
  let platform: ReturnType<typeof createPlatformVoice> | undefined;
  let waitingCalls: WaitingCall[] = [];
  function stopPlatform() {
    waitingCalls = [];
    platform?.cancel();
    announcer.cancel('platform'); // 録音が読めず音声合成に切り替わった場合も対象
  }
  function stopAnnouncements() {
    announcer.cancel();
    stopPlatform();
  }
  function playPlatform(ja: string, chime = false) {
    if (settings.value.muted || !settings.value.platform || !settings.value.master) return;
    const fallback = (delay = 0) => announcer.sayPlatform(ja, delay);
    if (platform) void platform.play(ja, chime, fallback);
    else fallback();
  }
  let ac: AudioContext | null = null, p: Parts | null = null;
  let doorsOpen = false, departureSoundPlayed = false, hornStop: (() => void) | null = null;
  let departureChimeAt = -Infinity;
  let lastIdle: Vvvf | null = null;
  let vehicle = ctx.service?.kind ?? 'commuter-new';
  let saved = savedTuning(vehicle);
  let tuning = saved ?? defaultTuning(vehicle);
  let legacyTuning = { ...tuning.vvvf, startHz: defaultStartHz('legacy') };
  function applyVehicle() {
    vehicle = ctx.service?.kind ?? 'commuter-new';
    saved = savedTuning(vehicle);
    tuning = saved ?? defaultTuning(vehicle);
    legacyTuning = { ...tuning.vvvf, startHz: defaultStartHz('legacy') };
    if (!p) return;
    for (const key of Object.keys(tuning.track) as Array<keyof typeof tuning.track>) {
      p.core.layers[key].gain.setTargetAtTime(tuning.track[key], p.core.now(), .02);
    }
  }
  window.addEventListener('storage', e => {
    if (e.key === null || e.key === tuningStorageKey(vehicle)) applyVehicle();
  });

  function applySettings() {
    const s = settings.value;
    const master = s.muted ? 0 : s.master;
    announcer.setVolume(master * s.voice, master * s.platform);
    platform?.setMix(s.platform, s.echo);
    if (!master || !s.platform) stopPlatform();
    if (!p) return;
    const now = p.core.now();
    p.core.master.gain.setTargetAtTime(s.muted ? 0 : s.master, now, .03);
    p.core.sfx.gain.setTargetAtTime(s.sfx, now, .03);
    p.core.voice.gain.setTargetAtTime(s.voice, now, .03);
  }
  settings.onChange(applySettings);
  applySettings();

  /** ユーザー操作の中で呼ぶ */
  function ensure(): Parts | null {
    if (p) { if (ac?.state === 'suspended') void ac.resume(); return p; }
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      ac = new Ctor({ latencyHint: 'interactive' });
      const core = createCore(ac);
      cabVoice = createCabVoice(ac, core.voice);
      platform = createPlatformVoice(ac, core.master);
      const brakes = createBrakes(core);
      p = {
        core, brakes, waitingTraffic: createWaitingTrafficSound(core),
        vvvf: createVvvf(core, core.layers.traction,
          () => saved?.sound ?? (settings.value.traction === 'legacy' ? 'legacy' : tuning.sound),
          () => !saved && settings.value.traction === 'legacy' ? legacyTuning : tuning.vvvf, () => vehicle),
        resistance: createResistance(core, core.layers.traction, () => tuning),
        running: createRunning(core, () => ctx.route),
        station: createStation(core, brakes),
        alarms: createAlarms(core),
        ambience: createAmbience(core, () => ctx.route.oncoming[0]),
      };
      p.ambience.setEnv(ctx.envState);
      p.running.setTunnel(false);
      applyVehicle();
      applySettings();
      if (ac.state === 'suspended') void ac.resume();
    } catch (e) { console.warn('[audio] 初期化失敗', e); p = null; }
    return p;
  }

  function silenceAll() {
    departureChimeAt = -Infinity;
    stopAnnouncements();
    hornStop?.(); hornStop = null;
    if (!p) return;
    p.waitingTraffic();
    p.vvvf.silence(); p.resistance.silence(); p.running.silence(); p.brakes.silence(); p.station.silence(); p.alarms.silence(); p.ambience.silence();
  }

  /** 車内放送: チャイム → 音声 */
  function announce(cue: 'departure' | 'approach', lines: SpeechLine[], delay: number) {
    if (p) {
      const t = p.core.now() + delay;
      p.core.tone(p.core.voice, 784, 1.1, .05, t, 'sine', .01);
      p.core.tone(p.core.voice, 1047, 1.4, .05, t + .32, 'sine', .01);
    }
    announcer.saySequence(lines, delay + 1.1, cue);
  }

  events.on('start', () => { stopAnnouncements(); ensure(); doorsOpen = false; });
  // 一時停止: AudioContext ごと止める（走行音・VVVF・ブレーキ・警報・踏切・予約済みの音の時刻も止まる）。放送は残り時間を保持
  events.on('pause', e => {
    hornStop?.(); hornStop = null;
    // suspend/resume は非同期。連打で順序が入れ替わらないよう、状態を見ずに毎回最後の指示を出す
    if (e.paused) { announcer.pause(); if (ac && ac.state !== 'closed') void ac.suspend(); }
    else { if (ac && ac.state !== 'closed') void ac.resume(); announcer.resume(); }
  });
  events.on('reset', () => { silenceAll(); doorsOpen = false; });
  // ポーズ自体では予約を保つ。場面を選んだときだけ、録音・合成・読込中の案内を取り消す。
  // 計算中も paused のため、通り過ぎた案内は waitingCallEligible がキューに入れない。
  events.on('waitSkip', stopAnnouncements);
  events.on('notch', e => { if (!p) return; p.alarms.click(e.notch); p.brakes.notch(e.notch, e.prev); });
  events.on('stop', () => p?.brakes.stopped());
  events.on('jointPass', e => p?.running.joint(e.v, e.s, Math.floor(e.s / JOINT_INTERVAL) * JOINT_INTERVAL));
  events.on('alarm', () => p?.alarms.beep());

  events.on('arrive', e => {
    announcer.cancel('departure');
    if (e.final) stopPlatform();
  });
  events.on('depart', e => {
    stopPlatform();
    announcer.leaveStation();
    const delay = 2;
    // 待避から発車するときは「お待たせしました」から（優等列車の通過・待ち合わせを待った駅）
    const ot = ctx.state.overtake;
    const afterWait = !!ot && ot.station === e.index && ot.localStopped;
    const first = e.index === ctx.state.fromIndex;
    const lines = departureMessages(ctx.route, e.index, afterWait, ctx.service, first, ctx.state.endIndex);
    if (lines.length) {
      departureChimeAt = ctx.state.t + delay;
      announce('departure', lines, delay);
    }
  });
  events.on('stationApproach', e => {
    if (e.stage !== 'announce') return;
    // 駅間が800 m未満でも、接近放送が発車放送を追い越さないようにする。
    const delay = Math.max(0, departureChimeAt + 1.5 - ctx.state.t);
    const lines = approachMessages(ctx.route, e.index);
    // 停止確定と同時に結果画面へ移るので、終着案内は接近時の駅名（日→英）に続ける。
    if (e.index === ctx.state.endIndex && isTerminus(ctx.route, e.index, ctx.service)) {
      lines.push({
        lang: 'ja-JP', text: terminusText(ctx.route, e.index),
        canStart: () => ctx.state.state === 'run' && ctx.state.target === e.index,
      });
    }
    announce('approach', lines, delay);
  });
  events.on('platformAnnouncement', e => {
    if (waitingCallEligible(ctx, e)) waitingCalls.push(e);
  });
  events.on('stateChange', e => {
    if (e.to === 'dwell') departureSoundPlayed = false;
    if (e.to === 'title') silenceAll();
  });
  events.on('doorOpen', () => { doorsOpen = true; p?.station.door(true); });
  events.on('doorWarning', () => {
    stopPlatform();
    // 車内の日英案内の間に割り込まない。戸閉めチャイム自体は音声合成とは独立。
    if (!announcer.busy) announcer.sayDoorWarning(doorWarning);
  });
  events.on('doorClose', () => { stopPlatform(); doorsOpen = false; p?.station.door(false); });
  events.on('result', () => {
    if (!p) return;
    p.vvvf.silence(); p.resistance.silence(); p.alarms.atsBell(false); p.alarms.atsBuzzer(false);
    p.core.tone(p.core.voice, 988, .6, .06); p.core.tone(p.core.voice, 784, .9, .06, p.core.now() + .35);
  });

  events.on('ats', e => {
    if (!p) return;
    if (e.kind === 'warn') p.alarms.atsBell(true);
    else if (e.kind === 'brake') { p.alarms.atsBell(false); p.alarms.atsBuzzer(true); }
    else { p.alarms.atsBell(false); p.alarms.atsBuzzer(false); }
  });
  events.on('overtakingHorn', e => {
    if (!ctx.state.paused) p?.alarms.horn(1.3, { far: Math.max(0, Math.min(1, e.distance / 700)), pitch: 1.03 });
  });
  events.on('oncomingPass', e => p?.ambience.pass(e.proximity));
  events.on('envChange', e => p?.ambience.setEnv(e));
  events.on('crossing', e => p?.alarms.crossing(e.id, e.active, e.distance, ctx.state.train.v));
  events.on('tunnel', e => p?.running.setTunnel(e.inside));
  events.on('cameraMode', e => {
    if (e.mode === 'replay') stopAnnouncements();
    if (!p) return;
    // 車外視点: 車体越しのこもりを外す
    p.core.runTone.frequency.setTargetAtTime(e.mode === 'cab' ? 9000 : 18000, p.core.now(), .1);
  });
  events.on('titleRender', e => renderSettingsUi(e.container, settings, mode => {
    stopAnnouncements();
    if (mode === 'stop') return;
    ensure();
    if (mode === 'platform') playPlatform(departureCall);
    else announcer.sayBilingual(previewSpeech.ja, previewSpeech.en);
  }));

  // カメラの位置ではなく、自車の停車・待避・戸閉めにだけ連動する。
  events.on('frame', () => {
    const st = ctx.state;
    if (st.state !== 'dwell' || st.paused || st.doors !== 'open' || st.train.v !== 0 || departureSoundPlayed) return;
    const { target, dwellT, overtake: o, flags } = st;
    const sta = ctx.route.stations[target];
    const dynamic = !!o?.localStopped && o.station === target;
    const timed = st.timedWaits.filter(w => w.index === target);
    // 先行の車内放送が長くても日英を分断しない。終わった列車の案内を後から流さない。
    waitingCalls = waitingCalls.filter(call => waitingCallEligible(ctx, call));
    if (waitingCalls.length && !announcer.busy && !platform?.busy) {
      const call = waitingCalls.shift()!;
      playPlatform(call.text, call.chime);
    }
    // 自車の案内を相手の接近・停車中に出さない。本線の出発信号や運転時分は変更しない。
    if (dynamic && !o.cleared && o.head - o.len < sta.platform.to) return;
    if (timed.some(w => st.t < (w.encounter.arrival < w.encounter.departure
      ? w.encounter.departure - ctx.route.startClock : w.platformClear))) return;
    const callOwn = shouldCallDeparture(sta, ctx.service, dynamic || timed.length > 0, target === st.fromIndex);
    const buzzer = shouldCallDeparture(sta, ctx.service, dynamic && isDepartureWaitStation(ctx.route, target));
    const key = 'departCall:' + target;
    if (callOwn && !flags[key] && dwellT <= DEPARTURE_CALL_LEAD && dwellT > 5.6 && !announcer.busy && !platform?.busy) {
      flags[key] = true;
      playPlatform(departureAt(sta));
    }
    if (dwellT <= 5.6) {
      if (buzzer) p?.station.departureBuzzer(dwellT - DOOR_WARNING_LEAD - .3);
      departureSoundPlayed = true;
    }
  });

  events.on('frame', e => {
    if (!p) return;
    const tr = ctx.state.train, st = e.state;
    if (st === 'title') return;
    const live = st === 'run' || st === 'dwell';
    // 主回路音: 旧型通勤車・10000系は抵抗制御。更新9000系・12000系は明示的にVVVF。
    if (vehicle !== (ctx.service?.kind ?? 'commuter-new')) applyVehicle();
    const [drive, idle] = isResistance(vehicle) ? [p.resistance, p.vvvf] : [p.vvvf, p.resistance];
    if (idle !== lastIdle) { idle.silence(); lastIdle = idle; }
    drive.update(live ? tr.v : 0, live ? tr.notch : 0);
    p.running.update(tr.v, tr.s);
    p.brakes.update(e.dt, tr.v, tr.notch, live);
    p.alarms.update(e.dt);
    p.ambience.update(e.dt, tr.v);
    p.waitingTraffic(waitingTrafficSample(ctx));
    p.station.update();

    // ホームに停車中はざわめき（ドア開で大きく）
    const atPlatform = tr.v < .5 && ctx.route.stations.some(s => tr.s >= s.platform.from && tr.s <= s.platform.to + 30);
    p.station.setMurmur(atPlatform ? (doorsOpen ? 1.6 : 1) : 0);
  });

  // 警笛（H 長押し）・消音（M）。入力モジュールとは独立にここで購読
  const isTyping = (t: EventTarget | null) => t instanceof HTMLInputElement && t.type !== 'range' && t.type !== 'checkbox';
  window.addEventListener('keydown', ev => {
    if (ev.repeat || isTyping(ev.target)) return;
    if (ev.code === 'KeyH') {
      if (ctx.state.paused) return;
      const parts = ensure();
      if (parts && !hornStop) hornStop = parts.alarms.hornStart();
    } else if (ev.code === 'KeyM') {
      settings.set({ muted: !settings.value.muted });
      events.emit('banner', { text: settings.value.muted ? '消音' : '消音解除', sec: 1.2 });
    }
  });
  const hornOff = () => { hornStop?.(); hornStop = null; };
  window.addEventListener('keyup', ev => { if (ev.code === 'KeyH') hornOff(); });
  window.addEventListener('blur', hornOff);

  return {
    settings,
    get context() { return ac; },
    get bus() { return p ? p.core.sfx : null; },
  };
}
