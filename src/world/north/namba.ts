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

export type TerminalPart = 'NM_Nose'|'NM_West'|'NM_East'|'NM_Capital'|'NM_Apron'|'NM_Brace'|'NM_Portal'|'NM_Relay'|'NM_Peg'
  |'NM_Soffit'|'NM_Vault'|'NM_RoofLot'|'NM_Cooler'|'NM_Pipeway'|'NM_Hood'|'NM_PlantEnd'|'NM_Motor'|'NM_MotorB'
  |'NM_Mast'|'NM_Drive'|'NM_Duct'|'NM_Witness'
  |'NM_Cover'|'NM_Glazing'|'NM_Post'|'NM_Knee'|'NM_Fascia'|'NM_Arm'
  |'NM_EbisuGate'|'NM_BlueSpan'|'NM_Gable'|'NM_Arch'|'NM_Web'|'NM_Rivet'|'NM_Bent'|'NM_Headstock'|'NM_Stringer'
  |'NM_WestGate'|'NM_Russet'|'NM_Pearl'|'NM_Concourse'
  |'NM_Hiroba'|'NM_Approach'|'NM_Arena'|'NM_SkyO'|'NM_Swiss'|'NM_Nankai'
  |'NM_Toho'|'NM_Seika'|'NM_Kabuki'
  |'NM_Nansan'|'NM_WestWing'|'NM_NansanShops'|'NM_NankaiArcade'|'NM_Rakuza'
  |'NM_CityPassage'|'NM_CityFront'|'NM_NambanakaEast'
  |'NM_Lantern'|'NM_Lawn'|'NM_Hanazono'|'NM_Median'|'NM_Inns'|'NM_Airin'
  |'NM_SouthCourt'|'NM_WestSquare'|'NM_Sankaku'|'NM_ColourWall'|'NM_HanazonoWest'
  |'NM_TileSite'|'NM_Round'|'NM_Elbow'|'NM_Alley'|'NM_Diagonal'|'NM_Honmachi'|'NM_RedRoof'
  |'NM_AvenueSpan'|'NM_CrossFrame'|'NM_JRBank'|'NM_Nipponbashi'
  |'NM_Display'|'NM_Cafe'|'NM_Outlet'|'NM_Lintel'|'NM_Arcade'|'NM_Brick'
  |'NM_Shikitsu'|'NM_Junction'|'NM_Row'|'NM_Gallery'|'NM_BrickFlats'|'NM_Rental'|'NM_EastRow'
  |'NM_Centara'|'NM_Square'|'NM_Grounds'|'NM_Promenade'|'NM_Arrival'|'NM_Crown'|'NM_Parks'|'NM_ParkTower'|'NM_Residence';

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
