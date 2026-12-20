import { Y0, sideSheet, sweepBand, type V2 } from './common';
import { classicDoorStations, classicSideWindows, paintClassicSideWindows } from './classic-windows';

// Painted light gray for the in-game standard Nankai livery. It is not
// a paint manufacturer's color code; individual materials keep their finish.
export const NANKAI_PAINTED_GREY = {
  shoulder: '#d1d4d8', waist: '#c4c7ce', lower: '#b7bcc2', door: '#c2c5ca',
} as const;
export const BLUE_7100 = '#303f99', ORANGE_7100 = '#ee791e';
export const RESTORED_UPPER = '#839a80', RESTORED_LOWER = '#174833', RESTORED_SPLIT = 1.96;
export const FRONT_BLUE_7100: V2 = [1.53, 1.96], FRONT_ORANGE_7100: V2 = [1.38, 1.47];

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

  const highBlue: V2 = [3.29, 3.50], highOrange: V2 = [3.16, 3.23];
  if (head && !restored) {
    const start = crew - .13;
    sweepBand(s, length, FRONT_BLUE_7100, highBlue, start, .54, BLUE_7100, .38, .12, -.11);
    sweepBand(s, length, FRONT_ORANGE_7100, highOrange, start + .13, .54, ORANGE_7100, .38, .12);
  } else if (!restored) {
    s.rect(-end, end, ...highBlue, BLUE_7100);
    s.rect(-end, end, ...highOrange, ORANGE_7100);
  }
  if (restored) {
    s.rect(-end, end, Y0, RESTORED_SPLIT, RESTORED_LOWER, .45, .12);
  } else {
    const lowStart = head ? -.245 * length + .53 : -end;
    s.rect(lowStart, end, 1.55, 1.615, BLUE_7100);
    s.rect(lowStart, end, 1.455, 1.525, ORANGE_7100);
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
