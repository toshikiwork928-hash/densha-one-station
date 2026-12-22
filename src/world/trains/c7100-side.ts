import { Y0, sideSheet, type V2 } from './common';
import { classicDoorStations, classicSideWindows, paintClassicSideWindows } from './classic-windows';

// Painted light gray for the in-game standard Nankai livery. It is not
// a paint manufacturer's color code; individual materials keep their finish.
export const NANKAI_PAINTED_GREY = {
  shoulder: '#d1d4d8', waist: '#c4c7ce', lower: '#b7bcc2', door: '#c2c5ca',
} as const;
export const BLUE_7100 = '#303f99', ORANGE_7100 = '#ee791e';
export const RESTORED_UPPER = '#839a80', RESTORED_LOWER = '#174833', RESTORED_SPLIT = 1.96;
export const FRONT_BLUE_7100: V2 = [1.53, 1.92], FRONT_ORANGE_7100: V2 = [1.38, 1.47];
export const UPPER_BLUE_7100: V2 = [3.22, 3.41], UPPER_ORANGE_7100: V2 = [3.07, 3.16];
export const LOWER_BLUE_7100: V2 = [1.525, 1.595], LOWER_ORANGE_7100: V2 = [1.455, 1.525];

// 実車真横の写真を測定した輪郭。客用両開き扉270pxを1.30m、
// 乗務員扉中央713.5pxを車体座標の原点、車体下端966pxをY0とした。
// 各色の上辺・下辺を別々にトレース。特に青は斜め部分が太く、
// 上端だけ早く水平になる。オレンジは上・斜め・下の幅を保つ。
const PX_PER_M_7100 = 270/1.30, CREW_PX_7100=713.5;
const TRACE_7100: Record<'orange'|'blue', {upper:V2[];lower:V2[]}> = {
  blue: {
    upper:[[630,786],[640,785],[646,781],[650,776],[657,765],[670,744],[700,693],[750,609],
      [790,540],[810,508],[820,492],[830,482],[840,477],[850,476],[940,476]],
    lower:[[650,867],[675,867],[684,866],[691,862],[700,852],[720,819],[750,768],[780,716],
      [800,682],[820,649],[870,564],[890,531],[898,521],[903,518],[910,516],[940,516]],
  },
  orange:{
    upper:[[650,878],[680,878],[689,877],[695,874],[700,870],[710,856],[730,823],[750,788],
      [770,752],[790,720],[810,686],[850,620],[890,551],[900,537],[906,532],[912,528],[920,527],[940,527]],
    lower:[[650,896],[680,896],[690,897],[700,895],[710,888],[720,876],[740,842],[760,808],
      [780,771],[800,739],[820,705],[860,637],[900,570],[910,554],[917,549],[925,546],[940,546]],
  }
};
export function bandOutline7100(length:number,crew:number,color:'orange'|'blue'): V2[] {
  const front=color==='blue'?FRONT_BLUE_7100:FRONT_ORANGE_7100, high=color==='blue'?UPPER_BLUE_7100:UPPER_ORANGE_7100;
  const tr=TRACE_7100[color];
  const edge=(points:V2[],i:0|1):V2[]=>{
    const p0=points[0][1],p1=points.at(-1)![1];
    const height=(y:number)=>front[i]+(high[i]-front[i])*(p0-y)/(p0-p1);
    return [[-length/2-.1,front[i]],...points.map(([x,y])=>[crew+(x-CREW_PX_7100)/PX_PER_M_7100,height(y)] as V2),[length/2+.1,high[i]]];
  };
  return [...edge(tr.lower,0),...edge(tr.upper,1).reverse()];
}

/** モハ7189・サハ7847の側面写真を基に、戸袋と車端の窓を配置する。 */
export function paint7100Side(length: number, top: number, head: boolean, open: boolean, restored = false) {
  const s = sideSheet(length, top), end = length / 2;
  const silver = s.c.createLinearGradient(0, s.Y(3.65), 0, s.Y(Y0));
  silver.addColorStop(0, NANKAI_PAINTED_GREY.shoulder);
  silver.addColorStop(.46, NANKAI_PAINTED_GREY.waist);
  silver.addColorStop(1, NANKAI_PAINTED_GREY.lower);
  if (restored) {
    s.base(RESTORED_UPPER, .45, .12);
  } else s.base(silver, .43, .14);
  s.rect(-end, end, 3.66, top, '#9da3aa', .7, .12);
  s.rect(-end, end, Y0, Y0 + .045, '#787e82');

  const doors = classicDoorStations(length,head,false);
  const crew = -end + .046 * length;
  function doorPanel(z: number, width: number) {
    s.rect(z - width / 2, z + width / 2, 1.16, 3.08, restored ? '#486549' : '#898d94', .48, .15, .055);
    s.rect(z - width / 2 + .018, z + width / 2 - .018, 1.19, 3.05, restored ? RESTORED_UPPER : NANKAI_PAINTED_GREY.door, .42, .16, .045);
    s.line(z - width / 2, 1.17, z + width / 2, 1.17, '#e5e4e2', 1.5);
  }
  for (const z of doors) doorPanel(z, 1.3);
  if (head) doorPanel(crew, .56);

  const highBlue = UPPER_BLUE_7100, highOrange = UPPER_ORANGE_7100;
  if (head && !restored) {
    s.poly(bandOutline7100(length, crew, 'blue'), BLUE_7100, .38, .12);
    s.poly(bandOutline7100(length, crew, 'orange'), ORANGE_7100, .38, .12);
  } else if (!restored) {
    s.rect(-end, end, ...highBlue, BLUE_7100);
    s.rect(-end, end, ...highOrange, ORANGE_7100);
  }
  if (restored) {
    s.rect(-end, end, Y0, RESTORED_SPLIT, RESTORED_LOWER, .45, .12);
  } else {
    const lowStart = head ? -.245 * length + .53 : -end;
    s.rect(lowStart, end, ...LOWER_BLUE_7100, BLUE_7100);
    s.rect(lowStart, end, ...LOWER_ORANGE_7100, ORANGE_7100);
  }

  if (head) {
    s.rect(crew + .185, crew + .22, 1.89, 2.02, '#777f84', .3, .4);
  }
  for (const z of doors) {
    if (open) {
      s.passengerDoor(z, 1.19,1.24,3.04);
      s.glass(z - .62, z + .62, 1.19, 3.04, '', .03, ['#4e524c', '#252b30']);
      s.rect(z - .61, z + .61, 1.19, 1.30, '#626664');
      s.rect(z - .61, z + .61, 2.96, 3.02, '#bbb9a8');
      s.emit(z - .62, z + .62, 1.19, 3.04, s.emitGrad(1.19, 3.04, '#f4ecdc', '#343433'));
    } else {
      s.rect(z - .015, z + .015, 1.19, 3.05, '#5e6367');
    }
  }
  paintClassicSideWindows(s,classicSideWindows(length,head,open,false),false);

  return s.textures();
}
