import { ROUTES, type LineEntry } from '../route';
import { dispatchMenu } from '../route/dispatch';
import type { TimeOfDay } from '../route/types';
import { createState, type Selection } from './state';

/** 旧コースの駅番号は保存元で解決し、駅名で移行する。「全区間」も元の両端を保つ。 */
export function dispatchSelection(line: LineEntry, time: TimeOfDay, saved: Selection): Selection {
  const old = line.dirs.find(d => d.id === saved.routeId) ?? line.dirs[0];
  const menu = dispatchMenu(line, time, old.id);
  const dir = menu.preferred(saved.service);
  if (dir.id === saved.routeId && old.id === saved.routeId) return saved;
  const next = { ...saved, routeId: dir.id, stageId: '' };
  if (!saved.stageId || old.id !== saved.routeId) return next;
  const source = structuredClone(ROUTES[old.id]);
  source.timeOfDay = time;
  const state = createState(source, structuredClone(saved));
  if (state.sel.service !== saved.service) return next;
  const index = (i: number) => ROUTES[dir.id].stations.findIndex(s => s.name === source.stations[i].name);
  const a = index(state.fromIndex), b = index(state.endIndex);
  if (a >= 0 && a < b) next.stageId = `${a}-${b}`;
  return next;
}
