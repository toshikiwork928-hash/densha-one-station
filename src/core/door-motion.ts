// 戸閉めイベントからの秒。ゲームの戸閉灯・出発条件とは独立。
export const DOOR_SOUND_AIR_OPEN = .10;
export const DOOR_SOUND_AIR_CLOSE = 1.90;
export const DOOR_SOUND_SLIDE = .10;
export const DOOR_SOUND_CONTACT = 1.20;
export const DOOR_TRAVEL = DOOR_SOUND_CONTACT - DOOR_SOUND_SLIDE;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
function travel(t: number) {
  const p = clamp(t);
  // 慣性の短い立ち上がりと、戸当たり直前の緩やかな減速。
  return p * p * (3 - 2 * p);
}
export const openingDoors = (elapsed: number) => travel((elapsed - DOOR_SOUND_AIR_OPEN - DOOR_SOUND_SLIDE) / DOOR_TRAVEL);
export const playerClosingDoors = (elapsed: number) => 1 - travel((elapsed - DOOR_SOUND_AIR_CLOSE - DOOR_SOUND_SLIDE) / DOOR_TRAVEL);
export const aiClosingDoors = (secondsBeforeDeparture: number) => travel(secondsBeforeDeparture / DOOR_TRAVEL);
export const aiFinishingDoors = (elapsed: number) => aiClosingDoors(DOOR_TRAVEL - elapsed);
export const dwellingDoors = (elapsed: number, remaining: number) => Math.min(openingDoors(elapsed), aiClosingDoors(remaining));
