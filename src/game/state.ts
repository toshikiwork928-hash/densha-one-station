// ゲーム状態（1プレイ分）
import { NOTCH_INITIAL } from '../core/config';
import type { SignalAspect } from '../core/events';
import { applyService, selectableServices, WAKAYAMA_DEST } from '../route/service';
import { applyRealDiagram, departureTime, realDayOf, realTrainFor } from '../route/real-diagram';
import { applyPlayerVehicles } from '../route/player-vehicles';
import type { Route, ServiceId, TrainKind } from '../route/types';
import type { TrainState } from '../sim/train';
import type { PassJudgement, StopJudgement } from './scoring';
import type { MeetState } from './meet';
import { timedWaits, type TimedWait } from './timed-waits';
import { customRecovery, departureConflict, recoveryDelay } from './recovery';
import { recoveryTraffic } from './scheduled-overtakes';

export type GameStateName = 'title' | 'run' | 'dwell' | 'result';

/** 運転モード: 通常 / 遅延回復（遅れて発車、定時採点が厳しい）/ 定時運転（時間のみ採点） */
export type GameMode = 'normal' | 'recovery' | 'timeOnly';
export const MODE_LABEL: Record<GameMode, string> = { normal: '通常', recovery: '遅延回復', timeOnly: '定時運転' };

/** ステージ = 停車駅間（全線通しは from = 始発, to = 終着） */
export interface Stage { id: string; from: number; to: number; label: string; /** 全線通しと同じく長い区間（遅延回復の開始遅れを大きくする） */ long?: boolean }

/** 種別ごとに選んだ車種・両数 */
/** units = 連結するユニット（両数）。cars は旧形式の保存データ（両数のみ）の読み込み用 */
export type VehicleSel = Partial<Record<ServiceId, { kind: TrainKind; freeKind?: TrainKind; units?: number[]; unitKinds?: TrainKind[]; cars?: number }>>;
export interface Selection {
  stageId: string; mode: GameMode; /** 運行種別（route.services が無い路線では無視） */ service: ServiceId;
  vehicles: VehicleSel;
  /** 遅延回復で選んだ発車遅れ [s]。省略時は区間別の20秒または45秒。 */
  recoveryDelay?: number;
  /** 路線（方向）。切替はページの再読込で反映（main.ts が起動時に読む） */
  routeId?: string;
}

/** 待避中に通過していく後続列車（game/overtake.ts が動かし、world/overtaking.ts が描画） */
export interface OvertakeState {
  /** 待避する駅 index */
  station: number;
  /** 通過列車の種別 */
  passedBy: ServiceId;
  /** この駅で待つ何本目か（0 から。同じ駅で特急の通過 → 急行の接続など、続けて待つ） */
  seq: number;
  /** 出発信号（route.signals の index）。通過列車が抜けるまで停止現示 */
  depSignal: number;
  /** run = 走行中, done = 通過済み（見えなくなった） */
  phase: 'run' | 'done';
  /** 通過列車がこの駅に停車する場合の停止位置 [m]（本線ホーム）。停車しないなら null */
  stopAt: number | null;
  /** 停車中の残り時間 [s]（停車前は未使用） */
  dwellLeft: number;
  /** 停車列車の走行段階 */
  stage: 'cruise' | 'brake' | 'stopped' | 'accel';
  /** 先頭位置 [m]・速度 [m/s]・編成長 [m] */
  head: number;
  v: number;
  len: number;
  /** 出口分岐器を後部が抜けて見えなくなった（出発信号を開けてよい） */
  cleared: boolean;
  /** 普通がこの駅に停車した（出発信号の停止現示はそれから） */
  localStopped: boolean;
}

export interface AtsState {
  /** normal = 正常, warn = 警報中（確認待ち）, brake = 非常制動中 */
  state: 'normal' | 'warn' | 'brake';
  /** warn の残り時間 [s] */
  timer: number;
  reason: string;
}

export interface Penalties { atsWarn: number; atsBrake: number; redPass: number; wrongStop: number }

export interface GameState {
  state: GameStateName;
  train: TrainState;
  /** 始発駅出発からの経過時間 [s]（ステージ途中開始でも時刻表基準） */
  t: number;
  /** 次に停車する駅の index（route.stations） */
  target: number;
  /** 速度超過の累積時間 [s] */
  overspeed: number;
  /** 非常ブレーキ使用（ATS による作動は除く） */
  eb: boolean;
  /** 停止継続時間（停止判定用） */
  stopTimer: number;
  /** 停止した瞬間のノッチ（衝動判定用） */
  notchAtStop: number;
  lastJoint: number;
  /** 速度超過中 */
  overspeedActive: boolean;
  /** 警報音の間隔タイマ */
  beepT: number;
  /** 停車中の戸閉めまでの残り時間（dwell） */
  dwellT: number;
  /** 一度だけ出す案内のフラグ */
  flags: Record<string, boolean>;
  /** 停車駅ごとの判定 */
  stops: StopJudgement[];
  /** 通過駅ごとの判定 */
  passes: PassJudgement[];

  // ---- 拡張 ----
  /** 選択中のステージ・モード（リセットしても保持） */
  sel: Selection;
  /** 今回プレイの開始駅 / 終着駅 index */
  fromIndex: number;
  endIndex: number;
  /** 開始時の遅れ [s]（遅延回復モード） */
  lateStart: number;
  /** 分指定の開始駅で、最短発車でも避けられない合流待ち [s]。 */
  originSignalWait: number;
  /** ドア状態（closing = 戸閉め中。閉まり切るまで発車できない） */
  doors: 'open' | 'closing' | 'closed';
  /** 戸閉め中の残り時間 [s] */
  doorCloseT: number;
  /** 各信号の表示現示（route.signals と同順。自列車・先行列車の在線を反映） */
  signals: SignalAspect[];
  /** 次に通過する信号の index（無ければ -1） */
  nextSignal: number;
  /** 直前に通過した信号による制限 [km/h]（Infinity = 制限なし） */
  sigLimit: number;
  /** 先行列車の先頭位置 [m] */
  precedingS: number;
  precedingDoors?: { station: number; elapsed: number; remaining: number };
  ats: AtsState;
  penalties: Penalties;
  /** 待避（普通のみ）。無ければ null */
  overtake: OvertakeState | null;
  /** 実時刻で動く後続列車と待ち合わせる駅。 */
  timedWaits: TimedWait[];
  /** 遅延回復で出口の合流、分指定時は過ぎた接続も判定する時計。 */
  recoveryTraffic?: ReturnType<typeof recoveryTraffic>;
  /** 単線の交換駅で行き違う対向列車（game/meet.ts）。無ければ null */
  meet: MeetState | null;
  /** 一時停止中（run / dwell のときのみ true になり得る。シミュレーション時刻・信号・ATS・対向列車・音を止める） */
  paused: boolean;
}

/** 停車駅（通過駅を除く）の index 列 */
export const stopIndices = (route: Route): number[] => route.stations.map((s, i) => (s.pass ? -1 : i)).filter(i => i >= 0);

/** コースが推奨する初期区間。旧版の選択 ID と遅延回復の設定を引き継ぐ。 */
export function presetStagesOf(route: Route): Stage[] {
  const idx = stopIndices(route), st = route.stations;
  const list: Stage[] = [];
  for (let k = 0; !route.fullCourseOnly && k < idx.length - 1; k++) {
    const a = idx[k], b = idx[k + 1];
    list.push({ id: `${a}-${b}`, from: a, to: b, label: `${st[a].name} → ${st[b].name}` });
  }
  if (route.fullCourseOnly || list.length > 1) {
    let a = idx[0], b = idx[idx.length - 1];
    const goals = (route.partialGoals ?? []).filter(g => g.services.includes(route.activeServiceId as ServiceId) && idx.includes(g.from) && idx.includes(g.to) && g.from < g.to);
    const whole = goals.find(g => g.asAll);
    if (whole) { a = whole.from; b = whole.to; }
    for (const g of goals) {
      if (!g.asAll && !(g.from === a && g.to === b))
        list.push({ id: `${g.from}-${g.to}`, from: g.from, to: g.to, label: `${st[g.from].name} → ${st[g.to].name}`, long: true });
    }
    const label = route.fullCourseOnly && goals.length ? `${st[a].name} → ${st[b].name}` : '全線通し';
    list.push({ id: 'all', from: a, to: b, label });
  }
  // 実ダイヤのあるコースは、その時間帯に実際の列車が走る区間だけ（例: 日中の和歌山港行の急行は無いので、急行は和歌山市までの区間だけ）
  if (realDayOf(route)) {
    const real = list.filter(s => realTrainFor(route, route.activeServiceId as ServiceId, s.from, s.to));
    if (real.length) return real;
  }
  return list;
}

/** 同一列車で乗り通せる停車駅の組。通過駅・運転区間外・同一駅・逆順は候補にしない。
 * 隣の停車駅同士から順に並べ、キーボード／ゲームパッドでも１駅から通しまで選べる。 */
export function stagesOf(route: Route): Stage[] {
  const stops = stopIndices(route);
  const presets = new Map(presetStagesOf(route).map(s => [`${s.from}-${s.to}`, s]));
  const service = route.activeServiceId as ServiceId;
  const useReal = realDayOf(route) && !(route.lineId === 'airport' && service === 'local');
  const stages: Stage[] = [];
  for (let span = 1; span < stops.length; span++) {
    for (let k = 0; k + span < stops.length; k++) {
      const from = stops[k], to = stops[k + span];
      if (useReal && !realTrainFor(route, service, from, to)) continue;
      const id = `${from}-${to}`;
      stages.push(presets.get(id) ?? {
        from, to, id, long: span > 1,
        label: `${route.stations[from].name} → ${route.stations[to].name}`,
      });
    }
  }
  return stages;
}

/** 保存時と種別・時間帯が異なる場合も、現在選べる駅だけを使う。 */
export function findStage(route: Route, id: string, stages = stagesOf(route)): Stage {
  if (!stages.length) throw Error(`運転できる停車駅間がありません: ${route.id}/${route.activeServiceId}`);
  const match = stages.find(s => s.id === id || `${s.from}-${s.to}` === id);
  if (match) return match;
  return id === 'all' || route.fullCourseOnly ? stages[stages.length - 1] : stages[0];
}

export { departureTime };

/** 遅延回復モードの開始遅れ [s] */
export const lateStartFor = (stage: Stage, mode: GameMode, seconds?: number): number =>
  mode !== 'recovery' ? 0 : recoveryDelay(seconds) ?? (stage.id === 'all' || stage.long ? 45 : 20);

export function createState(route: Route, sel?: Selection): GameState {
  const st = {} as GameState;
  if (sel) st.sel = sel;
  resetState(st, route);
  return st;
}

/** 実列車があるときは、その運転区間にかかわらず列車本来の行先を案内する。 */
const baseDest = new WeakMap<object, [string | undefined, string | undefined]>();
const readings = new Map<string, string>([['なんば', 'なんば'], ...Object.values(WAKAYAMA_DEST)]);
function applyDestination(service: NonNullable<Route['services']>[number], end: string, trainDestination?: string): void {
  let base = baseDest.get(service);
  if (!base) {
    base = [service.destination, service.destinationKana];
    baseDest.set(service, base);
  }
  const [name, kana] = service.destinationByEnd?.[end] ?? base;
  service.destination = trainDestination ?? name;
  service.destinationKana = trainDestination ? readings.get(trainDestination) ?? (trainDestination === name ? kana : trainDestination) : kana;
}

export function resetState(st: GameState, route: Route): void {
  const services = selectableServices(route);
  const fallback = services.find(x => x.id === 'express')?.id ?? services[0]?.id ?? 'express';
  const sel: Selection = st.sel ?? { stageId: '', mode: 'normal', service: fallback, vehicles: {} };
  // 保存済み種別がこのコースで選べない場合、急行または先頭の種別へ戻す。
  if (services.length && !services.some(x => x.id === sel.service)) sel.service = fallback;
  applyPlayerVehicles(route, sel.vehicles);
  const service = applyService(route, sel.service); // 停車駅・時刻・編成長を種別に合わせてから区間を決める
  const stage = findStage(route, sel.stageId);
  sel.stageId = stage.id;
  const from = stage.from, end = stage.to;
  const train = applyRealDiagram(route, sel.service, from, end);
  if (service) applyDestination(service, route.stations[end].name, train?.to);
  const s0 = from === 0 ? route.startS : route.stations[from].stopS;
  if (recoveryDelay(sel.recoveryDelay) == null) delete sel.recoveryDelay;
  const late = lateStartFor(stage, sel.mode, sel.recoveryDelay);
  Object.assign(st, {
    state: 'title',
    train: { s: s0, v: 0, acc: 0, notch: NOTCH_INITIAL },
    t: departureTime(route, from) + late, target: nextStopIndex(route, from), overspeed: 0, eb: false,
    stopTimer: 0, notchAtStop: 0, lastJoint: Math.floor(s0 / 25),
    overspeedActive: false, beepT: 0, dwellT: 0, flags: {}, stops: [], passes: [],
    sel, fromIndex: from, endIndex: end, lateStart: late, originSignalWait: 0, doors: 'closed', doorCloseT: 0,
    signals: (route.signals ?? []).map(() => 'G'), nextSignal: -1, sigLimit: Infinity, precedingS: 0,
    ats: { state: 'normal', timer: 0, reason: '' },
    penalties: { atsWarn: 0, atsBrake: 0, redPass: 0, wrongStop: 0 },
    recoveryTraffic: sel.mode === 'recovery'
      ? recoveryTraffic(route, train, service, from, end) : undefined,
    overtake: null, timedWaits: timedWaits(route, train, service, from, end), meet: null, paused: false,
  } satisfies GameState);
  // 発車目安と同じ条件で固定する。進行現示の後で意図的に待っても回復点は増えない。
  const conflict = customRecovery(st) && departureConflict(st, from, st.t);
  if (conflict) st.originSignalWait = conflict.clear - st.t;
}

/** index より後の最初の停車駅（通過駅を除く）。無ければ -1 */
export function nextStopIndex(route: Route, index: number): number {
  for (let i = index + 1; i < route.stations.length; i++) if (!route.stations[i].pass) return i;
  return -1;
}

/** 今回プレイの終着か */
export const isFinalStop = (route: Route, index: number, st?: GameState): boolean =>
  st ? index === st.endIndex || nextStopIndex(route, index) < 0 : nextStopIndex(route, index) < 0;
