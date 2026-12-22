import * as THREE from 'three';
import { basePart, GeoBatch, M, P } from '../batch';
import { CLASSIC_WINDSCREENS } from './classic-windows';
import { faceSheet, Y0, type V2 } from './common';
import { BLUE_7100, FRONT_BLUE_7100, FRONT_ORANGE_7100, ORANGE_7100, RESTORED_LOWER, RESTORED_UPPER, RESTORED_SPLIT, NANKAI_PAINTED_GREY } from './c7100-side';

/** 側板から肩へ小さな曲率で立ち上がり、屋根の中央でなだらかにつなぐ。 */
export const SECTION_7100: V2[] = [
  [1.43, Y0], [1.45, 1.13], [1.45, 3.26], [1.44, 3.39], [1.40, 3.51],
  [1.32, 3.62], [1.18, 3.70], [.94, 3.76], [.53, 3.82], [0, 3.84],
];

// A matched side-photo overlay (door and saloon window registered first)
// leaves about 0.20 m too much headroom above the upper blue stripe.
// Shorten ONLY the painted crown. The UV datum remains 3.84 so all existing
// windows, doors, numbers and traced bands retain their absolute dimensions.
// These are profile-fitting dimensions rather than an official section drawing.
// Nankai 2022 handbook specifies maximum width 2740 mm, vs. the previous
// visual shell 2900 mm. Use this as the nominal visual width; do not touch
// track gauge, axle/rolling gear, collision envelope, or physics.
export const BODY_HALF_7100=1.37, BODY_WIDTH_FACTOR_7100=BODY_HALF_7100/1.45;
export const CROWN_DATUM_7100=3.84, CROWN_TOP_7100=3.64, CROWN_START_7100=3.41;
export const CROWN_DROP_7100=CROWN_DATUM_7100-CROWN_TOP_7100;
export const HEADLAMP_Y_7100=3.50;
export const lower7100CrownY=(y:number)=>y<=CROWN_START_7100?y:CROWN_START_7100+
  (y-CROWN_START_7100)*(CROWN_TOP_7100-CROWN_START_7100)/(CROWN_DATUM_7100-CROWN_START_7100);
export const SECTION_7100_LOW:V2[]=SECTION_7100.map(([x,y])=>[x,lower7100CrownY(y)]);

// 2026-12-22 side photo and plan sketch: the two front panes must remain
// visible exactly side-on. Use a pronounced planar fold with tangent rolled
// corners, not a uniformly rounded face. Sketch setback is ~0.47 of half
// width, with a flat centre ~0.31 of full width. These are shape estimates;
// the photo is not an orthographic factory drawing.
export const FOLD_7100 = .365;
export const yaw7100 = (x: number) => -Math.sign(x) * Math.atan(FOLD_7100);
export function fold7100Z(x: number, _y: number, zf: number) {
  return zf + FOLD_7100 * Math.max(0, Math.abs(x) - .46);
}

export const CORNER_7100_R = .355;
export function fold7100Corner(width:number, radius:number) {
  // The crown narrows back to the centre plane; only the full-height wing
  // reaches the constant fold angle. Keep the transition tangent on both ends.
  const alpha = Math.min(Math.atan(FOLD_7100), Math.atan(FOLD_7100) * THREE.MathUtils.smoothstep(width,.46,.80));
  const startX=width-radius+radius*Math.sin(alpha);
  const startZ=fold7100Z(startX,0,0);
  return {alpha,startX,startZ, endZ:startZ+radius*Math.cos(alpha), radius, centerX:width-radius};
}
export function fold7100SurfaceAt(x:number, y:number,zf:number,width=1.45, radius=CORNER_7100_R) {
  const c=fold7100Corner(width,radius), u=Math.abs(x);
  if (u<=c.startX || radius<1e-6) return {z:fold7100Z(x,y,zf),angle:u>.46?Math.atan(FOLD_7100):0};
  const angle=Math.asin(THREE.MathUtils.clamp((u-c.centerX)/radius,0,1));
  return {z:zf+c.endZ-radius*Math.cos(angle),angle};
}

/** Stainless cheek shares the folded window plane of the steel family. */
export const curve6300Z=fold7100Z;

/**
 * The pressed/stamped waist is slightly convex across the whole face even
 * though the three window apertures line up in front elevation. Fade it out
 * before the windows, marker-lights and skirt so their mounts do not travel.
 * Quantities are model precedents inferred from oblique views, not dimensions.
 */
export function classicWaistSetback(x:number,y:number,steel:boolean):number{
  const s=THREE.MathUtils.smoothstep;
  return (steel?.046:.073)*s(Math.abs(x),.22,1.27)*s(y,1.30,1.67)*(1-s(y,1.96,2.10));
}

/** シェル最前リングにも同じ曲率を与え、前面外周との白い隙間を防ぐ。 */
export function curve7100Shell(g: THREE.BufferGeometry, zf: number, ss: boolean): THREE.BufferGeometry {
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i), fade = Math.max(0, Math.min(1, 1 - (z - zf) / .24));
    if (fade > 0) p.setZ(i, z + ((ss ? curve6300Z : fold7100Z)(p.getX(i), p.getY(i), zf) - zf) * fade);
  }
  p.needsUpdate = true; g.computeVertexNormals();
  return g;
}

export function paint7100Cab(hw: number, top: number, restored = false, number = '7157', stainless = false) {
  const s = faceSheet(hw, top);
  const enamel = s.c.createLinearGradient(0, 0, 0, s.H);
  enamel.addColorStop(0, NANKAI_PAINTED_GREY.shoulder);
  enamel.addColorStop(1, NANKAI_PAINTED_GREY.lower);
  if (restored) {
    s.base(RESTORED_UPPER, .45, .12);
    s.rect(-hw, hw, Y0, RESTORED_SPLIT, RESTORED_LOWER, .45, .12);
  } else {
    s.base(enamel, stainless ? .32 : .43, stainless ? .65 : .14);
    const frontBlue:V2=stainless?[1.53,1.96]:FRONT_BLUE_7100;
    s.rect(-hw, hw, ...frontBlue, BLUE_7100, .38, .12);
    s.rect(-hw, hw, ...FRONT_ORANGE_7100, ORANGE_7100, .38, .12);
    if (stainless) {
      for (let y = frontBlue[0]; y < frontBlue[1] - .03; y += .067) {
        for (const [l, r] of [[-hw, -.47], [.47, hw]]) s.rect(l, r, y, y + .022, 'rgba(20,22,40,.25)');
      }
    }
  }

  for(const {kind,centre,half,bottom,top:high,radius} of CLASSIC_WINDSCREENS){
    const l=centre-half,r=centre+half, frame=kind==='windscreen';
    if(frame){
      s.rect(l-.037,r+.037,bottom-.037,high+.037,'#929699',.32,.52,radius+.021);
      s.rect(l-.016,r+.016,bottom-.016,high+.016,'#2b3135',.62,.06,radius+.009);
    }else{
      // Both original doors have glazing set into the panel, not an external
      // bright metal surround like the two independently framed outer panes.
      s.rect(l-.012,r+.012,bottom-.012,high+.012,'#444b4a',.60,.10,radius+.008);
    }
    s.cabGlass(l,r,bottom,high,'',radius);
  }
  if(number)s.text(number, 0, 1.83, .17, '#f4f5f4', 600);
  if (stainless) {
    s.rect(.50, 1.20, 3.025, 3.275, '#939899', .29, .46, .10);
    s.rect(.52, 1.18, 3.045, 3.255, '#24282c', .34, .1, .08);
  }
  s.emit(-hw, hw, Y0, top, '#000');
  return s.textures();
}

/** 実物の幌受けは角が丸い。細い金属縁とその背後のゴムを別の奥行きで描く。 */
function roundedLoop(path: THREE.Path, w: number, h: number, r: number) {
  const x = w / 2, y = h / 2;
  path.moveTo(-x + r, -y);
  path.lineTo(x - r, -y); path.quadraticCurveTo(x, -y, x, -y + r);
  path.lineTo(x, y - r); path.quadraticCurveTo(x, y, x - r, y);
  path.lineTo(-x + r, y); path.quadraticCurveTo(-x, y, -x, y - r);
  path.lineTo(-x, -y + r); path.quadraticCurveTo(-x, -y, -x + r, -y);
}
// The shoulder arch is round above; the tread end is noticeably squarer.
// 7100 and 6300 share this opening. No bulk rubber box in front of the door.
const ARCH_X=.457, ARCH_Y=2.207, ARCH_H=1.023, ARCH_TOP=.186, ARCH_LOW=.063;
export function classicGangwayInset(x:number,y:number){
  const h=y-ARCH_Y, radius=(h>0?ARCH_TOP:ARCH_LOW)-.032;
  const u=Math.abs(x)-(ARCH_X-.032-radius),v=Math.abs(h)-(ARCH_H-.027-radius);
  const d=Math.hypot(Math.max(0,u),Math.max(0,v))+Math.min(0,Math.max(u,v))-radius;
  return .035*(1-THREE.MathUtils.smoothstep(d,-.017,.012));
}
function archPts(expand:number,z:number,steel:boolean){
  const out:THREE.Vector3[]=[];
  for(const [j,[sx,sy]] of ([[1,1],[-1,1],[-1,-1],[1,-1]] as const).entries()){
    const r=sy>0?ARCH_TOP:ARCH_LOW;
    for(let i=0;i<=9;i++){
      const t=(j+i/9)*Math.PI/2;
      const x=sx*(ARCH_X-r)+Math.cos(t)*(r+expand),y=ARCH_Y+sy*(ARCH_H-r)+Math.sin(t)*(r+expand);
      out.push(new THREE.Vector3(x,y,z+classicWaistSetback(x,y,steel)));
    }
  }
  return out;
}
const headlightShape = new THREE.Shape();
roundedLoop(headlightShape, .89, .30, .13);
const headlightShell = basePart(new THREE.ExtrudeGeometry(headlightShape, {
  depth: .32, bevelEnabled: true, bevelSegments: 2, bevelSize: .012, bevelThickness: .012, curveSegments: 6,
}));

export function add7100HeadlightShell(b: GeoBatch, z: number, centreY=3.62) {
  b.add('paint', headlightShell, M(0, centreY, z - .075), 0xb8b9b6);
}

// 7170号の正面向かって右に並ぶ金具。薄い踏み板を下から三角のリブで支える。
const braceProfile = new THREE.Shape();
braceProfile.moveTo(0, -.115);
braceProfile.lineTo(.086, 0);
braceProfile.lineTo(0, 0);
braceProfile.closePath();
const stepBrace = basePart(new THREE.ExtrudeGeometry(braceProfile, { depth: .016, bevelEnabled: false })
  .translate(0, 0, -.008).rotateY(Math.PI / 2));

export function add7100CornerSteps(b: GeoBatch, zf: number, restored: boolean, _ss: boolean) {
  const x = -1.33, corner=fold7100SurfaceAt(x,2,zf);
  const yaw = corner.angle;
  const z = corner.z + .008;
  for (const y of [1.32, 1.81, 2.30, 2.79, 3.28]) {
    const color = restored ? (y < RESTORED_SPLIT ? RESTORED_LOWER : RESTORED_UPPER) : '#a1a6a5';
    b.add('paint', P.box, M(x, y - .066, z, yaw, .066, .14, .030), color);
    b.add('paint', stepBrace, M(x, y - .010, z, yaw), color);
    b.add('paint', P.box, M(x - .047 * Math.sin(yaw), y, z - .047 * Math.cos(yaw),
      yaw, .115, .018, .11), color);
  }
}

// Retain the historic shared frame for 8000 and the two Southern series.
function gangwayFrame(width: number, height: number, radius: number, rim: number, depth: number, curveSegments = 4) {
  const frame = new THREE.Shape(), opening = new THREE.Path();
  roundedLoop(frame, width, height, radius);
  roundedLoop(opening, width - 2 * rim, height - 2 * rim, radius - rim);
  frame.holes.push(opening);
  return basePart(new THREE.ExtrudeGeometry(frame, {depth, bevelEnabled: false, curveSegments}));
}
const rubber = gangwayFrame(.94, 2.14, .16, .048, .06);
const metal = gangwayFrame(.89, 2.09, .14, .034, .035);
// 7130正面写真: 貫通戸上端は方向幕上辺とほぼ同じ。屋根を下げた
// 7100専用輪郭。共用元の8000/サザンの戸枠寸法は一切変えない。
const rubber7100 = gangwayFrame(.94, 2.01, .16, .048, .06);
const metal7100 = gangwayFrame(.89, 1.96, .14, .034, .035);
export function add7100Gangway(b: GeoBatch, z: number, frameColor = 0xbabcb9, short7100 = false) {
  const y=short7100?2.205:2.27;
  b.add('paint', short7100?rubber7100:rubber, M(0, y, z - .066), 0x333638);
  b.add('paint', short7100?metal7100:metal, M(0, y, z - .085), frameColor);
}

export function addClassicGangway(b:GeoBatch,z:number,frameColor=0xbabcb9,steel=false){
  const profiles=[[.013,.003],[-.001,-.014],[-.017,-.037],[-.041,-.027],[-.054,.029]] as const;
  const colors=[frameColor,0x292e2a,0x363b35,0x242a26];
  const rings=profiles.map(([ext,depth])=>archPts(ext,z+depth,steel));
  for(let layer=1;layer<rings.length;layer++){
    const a=rings[layer-1],d=rings[layer],xyz:number[]=[];
    for(let j=0;j<a.length;j++){
      const k=(j+1)%a.length;
      for(const v of [a[j],d[j],a[k],d[j],d[k],a[k]])xyz.push(v.x,v.y,v.z);
    }
    b.addTris('paint',xyz,colors[layer-1]);
  }
}

// All dimensions below are local to a wing. The lenses stay in the two
// separately switched batches used for front, coupled and rear cars.
const markerRim = gangwayFrame(.174, .134, .021, .012, .036, 2);
const markerSeal = gangwayFrame(.153, .113, .012, .009, .025, 2);
const signSeal = gangwayFrame(.674, .224, .050, .018, .028, 2);
const signReturn = gangwayFrame(.640, .190, .033, .008, .016, 2);
const lensShape = new THREE.Shape();
roundedLoop(lensShape, .137, .097, .009);
const lens = basePart(new THREE.ShapeGeometry(lensShape, 2).rotateY(Math.PI));

export function add7100Marker(b: GeoBatch, switched: GeoBatch, side: number, zf: number, green: boolean, stainless=false) {
  const x = side * (stainless?1.07:1.105), y = 1.292, z = fold7100Z(x, y, zf), yaw = yaw7100(x);
  const rimScale=stainless?.92:1;
  b.add('paint', markerRim, M(x, y, z - .034, yaw,rimScale,rimScale,1), 0xb0b2aa);
  b.add('paint', markerSeal, M(x, y, z - .025, yaw,rimScale,rimScale,1), 0x383939);
  switched.add('l', lens, M(x, y, z - .017, yaw), 0xffffff);
  b.add('paint', P.box, M(x, 1.47, z - .041, yaw, .204, .017, .095), green ? 0x174833 : 0x959a95);
}

export function add7100RollFrame(b: GeoBatch, zf: number, stainless=false) {
  const x = .85, y = stainless?3.112:3.10, z = fold7100Z(x, y, zf), yaw = yaw7100(x);
  b.add('paint', signSeal, M(x, y, z - .026, yaw), 0x151719);
  b.add('paint', signReturn, M(x, y, z - .015, yaw), 0x282b30);
  const roll = new THREE.Shape();
  roundedLoop(roll, .63, .18, .028);
  const panel = new THREE.ShapeGeometry(roll, 3);
  const uv = panel.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, .5 + uv.getX(i) / .63, .5 + uv.getY(i) / .18);
  return panel.rotateY(Math.PI + yaw).translate(x, y, z - .006);
}
