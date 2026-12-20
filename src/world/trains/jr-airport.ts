// 車種の外観だけを選ぶ。離合の時刻・進路・台車位置・開扉・音量は共通入口側で処理する。
import type * as THREE from 'three';
import type { JrType } from '../airport-jr-plan';
import { createJr225 } from './jr-225-5000';
import { createHaruka281 } from './jr281-haruka';

export function createJrTrain(type: JrType, toKix: boolean, destination: string, renderer: THREE.WebGLRenderer) {
  return type === 'rapid'
    ? createJr225(toKix, destination, renderer)
    : createHaruka281(toKix, renderer);
}
