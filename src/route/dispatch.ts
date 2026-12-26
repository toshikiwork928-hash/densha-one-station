import { ROUTES, type LineEntry } from './index';
import { selectableServices } from './service';
import type { ServiceId, TimeOfDay } from './types';

/** 保存済みの短区間も、所属する運転範囲と上下方向に解決する。 */
export function dispatchMenu(line: LineEntry, time: TimeOfDay, currentId: string) {
  const direction = line.dirs.find(d => d.id === currentId) ?? line.dirs[0];
  const sections = line.sections?.filter(s => ['north', 'izumisano-wakayamako', 'airport-namba-up'].includes(s.id));
  const south = ROUTES[direction.id].stations.some(s => s.name === 'みさき公園');
  const section = sections?.find(s => (s.id === 'izumisano-wakayamako') === south);
  const directions = section?.dirs ?? line.dirs;
  const current = directions.find(d => d.label === direction.label)!;
  const up = current.label === '上り';
  const locals = line.id === 'airport' ? line.sections!.filter(s => s !== section).map(s => s.dirs.find(d => d.label === current.label)!) : [];
  const semi = section?.id === 'north' && up ? line.dirs.find(d => d.id === 'kishiwada-namba') : undefined;
  const services = selectableServices(ROUTES[current.id], time);
  const sources = new Map<ServiceId, typeof current>(services.map(s => [s.id, current]));
  function include(dir: typeof current, id: ServiceId) {
    const svc = selectableServices(ROUTES[dir.id], time).find(s => s.id === id);
    if (svc) { services.push(svc); sources.set(id, dir); }
  }
  if (semi) include(semi, 'semiExpress');
  if (locals.length) include(locals.find(d => d.id === currentId) ?? locals[0], 'local');
  return { sections, section, directions, current, services, locals,
    preferred: (id: ServiceId) => sources.get(id) ?? current };
}
