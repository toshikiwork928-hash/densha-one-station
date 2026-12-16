// 記憶するのは運転設定だけ。スコアや履歴の保存先にはアクセスしない。
import type { Selection } from './state';
import { DEFAULT_ROUTE, lineOf } from '../route';

const KEY_SEL = 'densha.selection.v1';
/** 路線（線区）ごとの最後の選択（路線を切り替えて戻ったときに復元） */
const KEY_SEL_LINES = 'densha.selection.lines.v1';

function read<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback; } catch { return fallback; }
}
function write(key: string, v: unknown): void {
  try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* 保存不可 */ }
}

export const loadSelection = (): Selection | undefined => {
  const s = read<Selection | null>(KEY_SEL, null);
  return s && typeof s.service === 'string' ? { ...s, vehicles: s.vehicles ?? {} } : undefined;
};
/** 選択を保存（現在の選択と、その路線の最後の選択） */
export function saveSelection(sel: Selection): void {
  write(KEY_SEL, sel);
  const line = lineOf(sel.routeId ?? DEFAULT_ROUTE.id);
  if (!line) return;
  const all = read<Record<string, Selection>>(KEY_SEL_LINES, {});
  all[line.id] = sel;
  write(KEY_SEL_LINES, all);
}

/** 路線（線区）の最後の選択。無ければ undefined */
export function selectionForLine(lineId: string): Selection | undefined {
  const s = read<Record<string, Selection>>(KEY_SEL_LINES, {})[lineId];
  return s && typeof s.service === 'string' ? { ...s, vehicles: s.vehicles ?? {} } : undefined;
}
