// 短い区間、通し区間、逆方向で同じ営業キロの地物だけを扱う。
import * as THREE from 'three';
import type { Route } from '../../route/types';
import { namba } from '../../route/routes/namba';
import { readFieldGlb } from '../field/hamadera';
import { sectionFrame } from '../section-frame';

export function terminalSection(route:Route) {
  if (!route.stations.some(s=>s.name==='なんば') || !route.stations.some(s=>s.name==='新今宮')) return null;
  if (route.lineId!=='shiokaze' && route.lineId!=='airport') return null;
  return sectionFrame(namba,route);
}

export type TerminalPart = 'NM_Nose'|'NM_West'|'NM_East'|'NM_Capital'|'NM_Apron'|'NM_Portal'|'NM_Relay'|'NM_Peg'|'NM_Ridge';

export function loadTerminal(low:boolean) {
  const source=low?new URL('../field/namba-city-lite.glb.gz',import.meta.url)
                  :new URL('../field/namba-city.glb.gz',import.meta.url);
  return readFieldGlb(source).catch(error=>{
    console.warn('なんば構内の近景を読めないため旧形状を使用',error);
    return null;
  });
}

// 同一の浜寺アトラスとUVを用いるため、通常版の法線画像も含め北部と共用する。
export function bindTerminal(root:THREE.Group|null,meshes:Map<string,THREE.Mesh>) {
  const atlas=meshes.get('Shell_Office')?.material;
  if(!atlas || !root)return;
  root.traverse(o=>{
    if(o instanceof THREE.Mesh){
      o.material=atlas;
      meshes.set(o.name,o);
    }
  });
}
