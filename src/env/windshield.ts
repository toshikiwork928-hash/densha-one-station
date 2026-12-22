// 前面ガラスの雨粒・雪片とワイパー。実車の窓穴メッシュ上に貼る動的テクスチャ。
import * as THREE from 'three';
import type { Weather } from '../core/events';
import './env.css';

export interface WindshieldLayout {
  width: number; height: number;
  // 画面ではなく前面ガラス平面上の運転席窓。原点は左上、単位は m。
  driverX: number; driverY: number; driverW: number; driverH: number;
  wiperArms?: 1 | 2;
}

export interface Windshield {
  /** wet: 雨 0..1, flakes: 雪 0..1, speed: 列車速度 [m/s], visible: 運転台視点か */
  update(dt: number, wet: number, flakes: number, speed: number, visible: boolean, light?: number): boolean;
  setMaxDrops(n: number): void;
  setScale(s: number): void;
  toggleWiper(): boolean;
  setWeather(weather: Weather): void;
  /** New journey: discard manual override, accumulated precipitation and motion. */
  reset(weather: Weather): void;
  readonly wiperOn: boolean;
  /** Actual blade and linkage coordinates on the glass plane (metres). */
  readonly pose: WiperPose;
  readonly texture: THREE.CanvasTexture;
  bind(mesh: THREE.Mesh<THREE.ShapeGeometry, THREE.MeshBasicMaterial>, layout: WindshieldLayout): void;
}

interface Drop { x: number; y: number; r: number; life: number; snow: boolean; vy: number }

// ワイパーは運転席窓の下部で支持。短い放射状の線ではなく、
// 先端でブレードを支えるアームと、ガラスの縦方向を拭く長いブレードを分ける。
// 窓下端で消えていた旧描画と違い、縦持ちでも中央の視界を横切る。
export const WIPER_PERIOD = 1.5;
type Point = { x: number; y: number };
export interface WiperPose {
  phase: number; angle: number;
  pivot: Point; joint: Point; upper: Point; lower: Point;
  armGap: number; bladeWidth: number;
}

/** phase 0 = 休止位置。寸法は画面やテクスチャ解像度ではなく窓の幅・高さから決定する。 */
export function windshieldWiperPose(layout: WindshieldLayout, phase: number): WiperPose {
  const w = layout.driverW, h = layout.driverH;
  const pivot = { x: layout.driverX + w * .5, y: layout.driverY + h * .94 };
  const armLength = h * .58;
  const travel = Math.min(w * .32, .36, armLength * .57);
  const dx = travel * Math.cos(phase * Math.PI * 2);
  const angle = Math.asin(dx / armLength);
  const joint = { x: pivot.x + dx, y: pivot.y - armLength * Math.cos(angle) };
  const armGap = layout.wiperArms === 2 ? .062 : 0;
  // 旧型の平行リンクはほぼ立ったまま。単アームも長いゴムを別に描き、
  // アームを支点から先端まで単に太くする描画にしない。
  const bladeAngle = angle * (armGap ? .13 : .48);
  const half = h * .34;
  const tipX = Math.sin(bladeAngle) * half, tipY = Math.cos(bladeAngle) * half;
  return { phase, angle, pivot, joint, armGap, bladeWidth: .021,
    upper: { x: joint.x + tipX, y: joint.y - tipY },
    lower: { x: joint.x - tipX, y: joint.y + tipY } };
}

const distanceToBlade = (x: number, y: number, a: Point, b: Point): number => {
  const dx = b.x - a.x, dy = b.y - a.y;
  const f = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - a.x - f * dx, y - a.y - f * dy);
};

function dropSprite(snow: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!;
  if (snow) {
    const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.5, 'rgba(240,244,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return c;
  }
  // 水滴: 縁は暗く、中は明るく、左上にハイライト
  let gr = g.createRadialGradient(32, 36, 6, 32, 32, 30);
  gr.addColorStop(0, 'rgba(220,230,240,.10)'); gr.addColorStop(.75, 'rgba(160,175,190,.22)'); gr.addColorStop(.92, 'rgba(20,28,36,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(32, 32, 30, 0, Math.PI * 2); g.fill();
  gr = g.createRadialGradient(24, 22, 0, 24, 22, 9);
  gr.addColorStop(0, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(10, 8, 30, 30);
  return c;
}

export function createWindshield(): Windshield {
  const cv = document.createElement('canvas');
  const g = cv.getContext('2d')!;
  const texture = new THREE.CanvasTexture(cv);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  let mesh: THREE.Mesh<THREE.ShapeGeometry, THREE.MeshBasicMaterial> | undefined;
  let layout: WindshieldLayout = {width: 2.85, height: 1.7, driverX: .01, driverY: 0, driverW: 1.12, driverH: 1.45};
  const rainImg = dropSprite(false), snowImg = dropSprite(true);
  let drops: Drop[] = [], maxDrops = 140, scale = 1, W = 0, H = 0;
  let weather: Weather = 'clear', manualOverride: boolean | undefined;
  let phase = 0, spawnAcc = 0, dirty = true;
  const motorOn = () => manualOverride ?? (weather === 'rain' || weather === 'snow');

  const resize = () => {
    H = Math.max(1, Math.round(512 * scale)); W = Math.max(1, Math.round(H * layout.width / layout.height));
    if (cv.width !== W || cv.height !== H) {
      // CanvasTexture uses immutable WebGL2 storage once uploaded. Resize
      // invalidates that storage; retaining the GPU allocation would make
      // texSubImage2D overrun the old dimensions after changing cab or quality.
      // The texture object stays the same so every existing mesh/material
      // keeps binding it; Three.js lazily allocates fresh storage next upload.
      texture.dispose();
      cv.width = W; cv.height = H; drops = [];
      texture.needsUpdate = true;
    }
    dirty = true;
  };
  resize();

  function draw(showWiper: boolean, light: number, pose: WiperPose) {
    g.clearRect(0, 0, W, H);
    for (const d of drops) {
      const a = Math.min(1, d.life * 2) * (.4 + .6 * light);
      g.globalAlpha = a;
      const r = d.r * H;
      g.drawImage(d.snow ? snowImg : rainImg, d.x * W - r, d.y * H - r, r * 2, r * 2 * (d.snow ? 1 : 1.08));
    }
    g.globalAlpha = 1;
    if (showWiper) {
      const scaleX = W / layout.width, scaleY = H / layout.height;
      const trace = (a: Point, b: Point) => {
        g.beginPath(); g.moveTo(a.x * scaleX, a.y * scaleY); g.lineTo(b.x * scaleX, b.y * scaleY); g.stroke();
      };
      // 他の窓や戸にワイパーがはみ出さない。最終的な丸い窓枠も3D形状でクリップされる。
      g.save();
      g.beginPath();
      g.rect(layout.driverX * scaleX, layout.driverY * scaleY, layout.driverW * scaleX, layout.driverH * scaleY);
      g.clip();
      g.lineCap = 'round';
      const { pivot, joint, upper, lower, armGap, bladeWidth } = pose;
      g.strokeStyle = '#282b2d'; g.lineWidth = Math.max(1.5, scaleY * .014);
      for (const offset of armGap ? [-armGap / 2, armGap / 2] : [0]) {
        trace({ x: pivot.x + offset, y: pivot.y }, { x: joint.x + offset, y: joint.y });
      }
      if (armGap) {
        g.lineWidth = Math.max(1.2, scaleY * .013);
        trace({ x: joint.x - armGap / 2, y: joint.y }, { x: joint.x + armGap / 2, y: joint.y });
      }
      // 雨粒は夜間の明るさを反映するが、ワイパーのゴム自体は透けない。
      g.strokeStyle = '#111317'; g.lineWidth = Math.max(2, scaleY * bladeWidth);
      trace(lower, upper);
      g.strokeStyle = '#676e74'; g.lineWidth = Math.max(1, scaleY * .004);
      trace({ x: lower.x + .004, y: lower.y }, { x: upper.x + .004, y: upper.y });
      g.restore();
    }
    texture.needsUpdate = true;
  }

  return {
    get wiperOn() { return motorOn(); },
    get pose() { return windshieldWiperPose(layout, phase); },
    texture,
    bind(next, nextLayout) {
      mesh = next;
      mesh.visible = false;
      layout = nextLayout;
      drops = [];
      phase = 0;
      dirty = true;
      resize();
    },
    setMaxDrops(n) { maxDrops = n; if (drops.length > n) drops.length = n; },
    setScale(s) { if (s !== scale) { scale = s; resize(); } },
    toggleWiper() { manualOverride = !motorOn(); return manualOverride; },
    setWeather(next) {
      if (next !== weather) { weather = next; manualOverride = undefined; }
    },
    reset(next) {
      weather = next; manualOverride = undefined;
      phase = 0; drops = []; spawnAcc = 0; dirty = true;
    },
    update(dt, wet, flakes, speed, visible, light = 1) {
      if (mesh) {
        mesh.visible = visible;
        mesh.material.opacity = 1;
      }
      // 停止指示後は一周期の終点で確実に停止。フレーム間で
      // 狭い角度の判定帯を飛び越えても回り続けない。
      const prev = phase;
      const next = prev + Math.max(0, dt) / WIPER_PERIOD;
      const sweepEnd = motorOn() ? next : prev > 0 ? Math.min(next, 1) : prev;
      phase = sweepEnd % 1;
      const pose = windshieldWiperPose(layout, phase);
      const amt = Math.max(wet, flakes);
      // 新しい粒
      spawnAcc += dt * (wet * 45 + flakes * 25) * (1 + Math.min(speed, 30) / 30);
      while (spawnAcc >= 1) {
        spawnAcc -= 1;
        if (drops.length >= maxDrops) drops.shift();
        const snow = flakes > wet ? true : Math.random() < flakes / Math.max(.01, wet + flakes);
        drops.push({ x: Math.random(), y: Math.random(), r: (snow ? .003 : .002) + Math.random() * (snow ? .004 : .004), life: 1, snow, vy: 0 });
      }
      // 走行風で上・外側へ流れる。雪は徐々に融ける
      const wind = Math.max(0, speed - 8) * .012;
      for (const d of drops) {
        if (d.snow) d.life -= dt * .12;
        else if (wind > 0) { d.vy = -wind * (d.r * 120); d.y += d.vy * dt; d.x += (d.x - .5) * wind * dt * 2; }
        else if (d.r > .011) d.y += dt * .01; // 大粒は垂れる
        if (amt < .01) d.life -= dt * .15; // 天候回復後は乾く
      }
      // 実際に動いたゴムの線分だけを拭き取る。解像度ではなく物理座標で、
      // 画角・画質に依存しない。大きいフレームでも折り返しを含む線分を追う。
      if (sweepEnd > prev) {
        const n = Math.max(1, Math.ceil((sweepEnd - prev) * 160));
        const swept = Array.from({ length: n + 1 }, (_, i) =>
          windshieldWiperPose(layout, prev + (sweepEnd - prev) * i / n));
        drops = drops.filter(d => {
          const x = d.x * layout.width, y = d.y * layout.height;
          if (x < layout.driverX || x > layout.driverX + layout.driverW ||
              y < layout.driverY || y > layout.driverY + layout.driverH) return true;
          return !swept.some(p => distanceToBlade(x, y, p.upper, p.lower) <= p.bladeWidth * .5 + d.r * layout.height);
        });
      }
      drops = drops.filter(d => d.life > 0 && d.y > -.05 && d.x > -.05 && d.x < 1.05 && d.y < 1.05);
      // The blade is always drawn, including its parked position. Its motion is
      // independent of residual drops and camera visibility. An off-camera change
      // updates phase but defers texture painting until the cab is visible again.
      const moving = sweepEnd > prev;
      if (!visible) { dirty = true; return false; }
      if (drops.length || moving || dirty) {
        draw(true, light, pose);
        dirty = drops.length > 0;
      }
      return true;
    },
  };
}
