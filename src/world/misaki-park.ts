import { plazaSeat } from './field/seating';
import { southFixtures } from './field/south';
import { PLATFORM_TOP } from './platform-level';
// みさき公園駅（南海本線・盛土上の島式2面5線）の駅舎・地下道の口・ホームの階段/エスカレーター/エレベーター。5番線に停まっている 7100系は misaki-park-train.ts。
// 線路・ホームの形は route/routes/misaki-park.ts（泉佐野〜みさき公園と みさき公園〜和歌山港で共通）。このモジュールは描画だけで、走行・当たり判定には関わらない。
// 資料は docs/south-scenery-research-1.md 4章: 改札は「みさき公園出口」側（西・遊園地跡側）と東出口の2か所、ホームと駅舎は地下道でつながり、エスカレーターと橋上のエレベーターがある。
// 建物の大きさ・形・色、地下道の位置、エレベーターの位置は資料に無く、ゲーム用の概形。橋上の通路（跨線橋）は描かない（不明）。
import * as THREE from 'three';
import { FONT } from '../core/config';
import { createRng } from '../core/rng';
import type { GameContext } from '../core/context';
import type { Station } from '../route/types';
import { profileLat, trackLines } from '../route/service';
import { GeoBatch, M, P, onLight } from './batch';
import { canvasTex } from './canvas-tex';
import { cullByDistance } from './cull';
import { person } from './stations';
import { reserveRoad } from './road-verge';
import { paveRoad } from './road-profile';
import { emitParkedCar } from './parked-car';
import { getTerrain } from './terrain';

export const isMisakiPark = (sta: Station): boolean => sta.name === 'みさき公園' && sta.layout === 'custom';

/** 駅の位置関係（このコースの座標）: 線路の左右の端、西（海・5番線の側）が右か左か */
export function layout(ctx: GameContext, sc: number) {
  const { route } = ctx;
  const lats = trackLines(route).filter(l => sc >= l.from && sc <= l.to).map(l => l.lat(sc));
  const lo = Math.min(...lats), hi = Math.max(...lats);
  const t5 = route.extraTracks?.find(x => x.id === 'misaki-t5');
  const west: 1 | -1 = t5 && profileLat(t5.lat, sc) > (lo + hi) / 2 ? 1 : -1;
  return { lo, hi, west, t5Lat: t5 ? profileLat(t5.lat, sc) : hi };
}

/** 駅舎2か所・広場・地下道の口・ホームの階段/エスカレーター/エレベーター */
export function buildMisakiParkStation(ctx: GameContext, sta: Station): void {
  const { track } = ctx, T = getTerrain(ctx);
  const sc = (sta.platform.from + sta.platform.to) / 2;
  const { lo, hi, west } = layout(ctx, sc);
  const dy = T.groundY(sc) - T.trackY(sc); // 線路面から地面までの高さ（負。盛土の高さ。みさき公園〜和歌山港は地面が線路に沿うので 0）
  const t = track.trackAt(sc);
  const grp = new THREE.Group(); grp.name = 'misaki-park-station';
  grp.position.copy(track.at(sc, 0, 0)); grp.rotation.y = -t.phi; ctx.scene.add(grp);
  const b = GeoBatch.station(), rnd = createRng(9301);
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, col: number) => b.add('body', P.box, M(x, y, z, 0, w, h, d), col);
  const boxB = (x: number, y: number, z: number, w: number, h: number, d: number, col: number) => b.add('body', P.boxB, M(x, y, z, 0, w, h, d), col);

  // --- ホームの地下道の口（階段2本とエスカレーター）とエレベーター。島式ホームごと（ホーム天端は共通高さ）
  const islands = (sta.customPlatforms ?? []).filter(p => p.kind === 'island').map(p => ({ lat: p.lat, w: p.width }));
  for (const isl of islands) {
    const x = isl.lat, top = PLATFORM_TOP;
    // 階段（幅 1.8m・長さ 6m）とエスカレーター（幅 1.4m・長さ 8m）の開口。黒い面と手すり
    for (const [dz, w, l, rail] of [[-34, 1.8, 6, 0x9aa0a6], [-24, 1.4, 8, 0x3a3f45], [26, 1.8, 6, 0x9aa0a6]] as const) {
      const opening = new THREE.Mesh(new THREE.BoxGeometry(w, 1, l));
      opening.position.set(x, top + .5, dz);
      opening.visible = false;
      opening.userData.platformObstacle = true;
      grp.add(opening);
      box(x, top + .012, dz, w, .02, l, 0x15181c);
      for (const sx of [-1, 1]) box(x + sx * (w / 2 + .12), top + .5, dz, .06, 1.0, l + .4, rail);
      for (const sz of [-1, 1]) box(x, top + .5, dz + sz * (l / 2 + .2), w + .5, 1.0, .06, rail);
    }
    // エレベーター（ガラス張りの昇降路）
    const ez = 8;
    boxB(x, top, ez, 2.4, 3.2, 2.4, 0xcfd4d6);
    box(x, top + 1.8, ez, 2.46, 2.0, 2.46, 0x3a5a6e);
    box(x, top + 3.3, ez, 2.9, .2, 2.9, 0x6b7680);
  }

  // --- 駅舎2か所（地上。盛土の外側の足元に立つ）と広場
  const slope = dy < -.5 ? 2.5 + 1.6 * -dy + .5 : 3.5;
  const gy = dy;
  const building = (s: -1 | 1, outer: number, bd: number, bw: number, h: number, wall: number, roof: number, name: string) => {
    const near = outer + s * slope, cx = near + s * bd / 2, far = near + s * bd;
    boxB(cx, gy, 0, bd, h, bw, wall);
    boxB(cx, gy + h, 0, bd + .8, .5, bw + .8, roof);
    // 出入口のガラスと庇、上階の窓（外側の面）
    box(far + s * .03, gy + 2.0, 0, .06, 3.2, 9, 0x2b343d);
    box(far + s * 1.5, gy + 4.0, 0, 3.0, .15, 12, 0x8a9096);
    for (let z = -bw / 2 + 3; z < bw / 2 - 2; z += 3.4) if (Math.abs(z) > 5.6) box(far + s * .03, gy + h * .68, z, .06, 1.5, 2.2, 0x2b343d);
    // 広場の舗装と人
    b.add('body', P.plane, M(far + s * 14, gy + .078, 0, 0, 28, bw * 1.5, 1, -Math.PI / 2), 0xaaa694);
    b.parent = new THREE.Matrix4().makeTranslation(0, gy+.22, 0);
    for (let k = 0; k < 8; k++) person(b, rnd, far + s * (1 + rnd() * 1.7), (rnd() - .5) * bw * 1.2, rnd() * 6);
    b.parent = null;
    return { far, name, s, h };
  };
  // 西側（5番線・多奈川線の側）がみさき公園出口（遊園地跡の側）、東側が東出口
  const W = building(west, west > 0 ? hi : lo, 14, 36, 8, 0xe8e4da, 0x6b7680, 'みさき公園駅');
  const E = building(-west as -1 | 1, west > 0 ? lo : hi, 10, 24, 6.5, 0xdcd8cc, 0x6b7680, 'みさき公園駅 東出口');
  plazas(ctx,grp,b,gy,west,W.far,E.far);
  const finish = new THREE.MeshLambertMaterial({ vertexColors:true });
  b.build({ body:finish, road:finish },grp);

  // 看板
  const mats: THREE.MeshLambertMaterial[] = [];
  for (const q of [W, E]) {
    const tex = canvasTex(1024, 192, (g, w, h) => {
      g.fillStyle = '#1d2a5a'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff'; g.font = `800 ${q.name.length > 6 ? 96 : 120}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(q.name, w / 2, h / 2 + 6);
    });
    const mat = new THREE.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .05 });
    mats.push(mat);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.7), mat);
    m.position.set(q.far + q.s * .08, gy + q.h - 1.4, 0); m.rotation.y = q.s * Math.PI / 2; grp.add(m);
  }
  onLight(ctx, f => { for (const m of mats) m.emissiveIntensity = .05 + f * .75; });
  cullByDistance(ctx, grp, 900);
}

// みさき公園側はコミュニティバスの広場、東側は市街地につながる送迎車の広場。
// 駅舎以外も同じ座標で上下反転する。園路、店舗、植栽、乗り場の配置はゲーム用の概形。
function plazas(ctx: GameContext, grp: THREE.Group, b: GeoBatch, gy: number,
  west: number, W: number, E: number): void {
  const X = (l: number) => 2 + west*(l-2), Z = (d: number) => -west*d;
  const w = X(W), e = X(E); // 下り基準での改札口の位置
  const box = (l:number, d:number, y:number, width:number, length:number, height:number, color:number) =>
    b.add('body',P.boxB,M(X(l),gy+y,Z(d),0,width,height,length),color);
  const disc = (l:number, d:number, y:number, r:number, height:number, color:number) =>
    b.add('body',P.cyl,M(X(l),gy+y+height/2,Z(d),0,r*2,height,r*2),color);
  const trees = createRng(3370);
  const tree = (l:number, d:number, h:number) => {

    const tone = [0x486e39,0x5a803c,0x729342,0x385e35][Math.floor(trees()*4)];
    const a=trees()*6,bearing=trees()*6;
    if(fittings.place('Tree',X(l),gy+.14,Z(d),a,h/2.147))return;
    disc(l,d,.08,.14,h*.71,0x655140);
    b.add('body',P.sphere,M(X(l),gy+h*.8,Z(d),a,h*.81,h*.78,h*.87),tone);
    b.add('body',P.sphere,M(X(l+.6),gy+h*.72,Z(d+.64),bearing,h*.62,h*.57,h*.65),0x608443);
  };
  const reserve = (points:[number,number][], width:number) => {
    const path = points.map(([l,d]) => new THREE.Vector3(X(l),gy+.14,Z(d)).applyMatrix4(grp.matrix));
    reserveRoad(ctx,path,width);
  };
  grp.updateMatrix();
  // 公園の面（地上5cm）より上に舗装。東口の取付道路だけは隣の道路と少し重ねる。
  const ribbon = (points:[number,number][], width:number, y=.15) => {
    const path = points.map(([l,d])=>new THREE.Vector3(X(l),gy+y,Z(d)));
    const envelope = paveRoad(b,path,points,width,3,()=>0);
    reserve(points,envelope);
  };
  const coast=ctx.route.stations.some(st=>st.name==='羽倉崎');
  const fittings=southFixtures(ctx,grp,'みさき公園');
  const loop = (side:number, door:number, run:number) => {
    const x = door+side*16;
    const arc = (d:number, sign:number) => Array.from({length:15},(_,i): [number,number] =>
      [x+sign*7*Math.cos(i*Math.PI/14),d+sign*7*Math.sin(i*Math.PI/14)]);
    ribbon([[x+7,-1],...arc(run,1),...arc(-run,-1),[x+7,0]],6.3);
    box(x,0,.078,7.4,run*2,.14,0xbdbbae);
    box(x,0,.22,6.85,run*2,.08,0x83985f);
    for (const s of [-1,1]) {
      disc(x,run*s,.082,3.72,.129,0xbdbbae);
      disc(x,run*s,.215,3.4,.078,0x83985f);
      tree(x,run*s,5.6);
    }
    for (let d=8;d<run-3;d+=8) for (const s of [-1,1]) tree(x,d*s,4.3+trees());
    box(door+side*2.9,0,.074,5.8,(run+9)*2,.14,0xc4bba8);
    box(door+side*5.7,0,.21,.2,(run+8)*2,.066,0xe1ddd2);
    for (let i=-4;i<=4;i++) {
      // 歩道から中央島、島から園路・商店側へ続く横断帯
      for (const a of [9,23]) box(door+side*a,i*.72,.165,5.4,.34,.017,0xdcdacb);
    }
    box(x,0,.294,7.7,6.6,.032,0xc5bdac);
    for (let d=-run;d<=run;d+=4) box(door+side*4.5,d,.222,.28,3.9,.018,0xd6ad48);
    // 列車からも見える乗り場の上屋・ベンチ・路線色の縁取り
    for (const s of [-1,1]) {
      const d = s*(run-3), l=door+side*3.7;
      const foot=coast?.144:.21;
      for (const a of [-4,0,4]) box(l,d+a,foot,.17,.17,2.98-foot,0x737b79);
      box(l,d,2.92,3.7,10,.25,0xd0d1cc);
      box(l+side*1.86,d,2.92,.08,10,.18,side>0?0x39898d:0x385578);
      if(!coast)box(l,d+.15,.44,.5,4,.24,0x84593c);
      else if(!plazaSeat(ctx,grp,X(l+side*.45),gy+.144,Z(d),west*side))
        box(l+side*.45,d,.144,.5,2.12,.33,0x84593c);
      box(l+side*1.25,d-3.6,foot,.09,.09,2.61-foot,0x6e6961);
      box(l+side*1.25,d-3.6,2.03,.14,.73,.66,0x3c676d);
    }
  };
  loop(1,w,19);
  loop(-1,e,14);
  fittings.build();

  // 東口。2区間で元の地図の端がずれるので、どちらも残っている道路の内側へ取り付ける。
  // 通し運転の境界では北側が泉佐野側の座標、南側が和歌山側の座標になる。
  const north = ctx.route.stations.some(s => s.name === '泉佐野');
  ribbon([[e-23,-9],[-54,-9],[-62,-11],[-70,-12]],6.2,.153);
  const east = e-16;
  ribbon([[east,-21],[east,-31],[-42,-42],[-42,-75],[-40,-91]],5.8,.158);
  if (north) ribbon([[-42,-74],[-54,-74],[-70,-76]],5.5,.159);
  else ribbon([[-42,-40],[-59,-40],[-69,-40]],6,.16);
  ribbon([[east,21],[east,38],[-41,49],[-41,81],[-39,99],[-39,116]],5.6,.16);
  // 地図の道路は駅敷地で二つに切れる。両端を東口側道でつなぎ直す。
  ribbon([[-57,-10],[-57,north?-74:-40]],4.8,.156);
  // 西口。ホール側の回送スペースと車寄せ、園路へつながる並木。
  ribbon([[w+16,26],[w+16,39],[w+14,54],[w+14,93]],6.2,.158);
  ribbon([[w+16,-26],[w+16,-44],[w+11,-57],[w+11,-83]],6,.159);
  box(w+14,98,.08,17,14,.06,0x75776f);
  box(w+11,-87,.078,17,12,.065,0x73756d);
  box(w+28,0,.079,5.6,130,.091,0xc8bda5);
  for (let i=-6;i<=6;i++) if (i) {
    tree(w+30,i*9,4.8+trees()*2);
    box(w+30,i*9,.17,1.7,4.6,.32,0x7f8f52);
  }
  // 園の入口を示す門柱とゲート
  for (const d of [-63,63]) {
    for (const l of [w+27,w+30]) box(l,d,.1,.52,.65,4.6,0x77634c);
    box(w+28,d,4.32,6.1,1.5,.55,0x446e67);
  }

  // 沿道の低い店、連続する舗装と駐輪場。裏側が線路、ガラスと庇を街路側へ向ける。
  const shop = (l:number,d:number,face:number,span:number,h:number,color:number,trim:number) => {
    box(l,d,.072,16,span+3,.047,0xa9a596);
    box(l,d,.105,10,span,h,color);
    box(l,d,h+.1,10.65,span+.65,.33,0x596168);
    box(l+5.04*face,d,.38,.11,span-1.1,2.35,0x41515b);
    box(l+5.8*face,d,2.85,1.8,span+.1,.24,trim);
    for (let t=1.5;t<span;t+=3.15) {
      box(l+5.12*face,d-span/2+t,.4,.09,.13,2.3,0xc1c1b9);
      if (h>5) for (const f of [-1,1]) box(l+5.035*f,d-span/2+t,4,.1,1.7,1.45,0x48545d);
    }
    box(l-2,d+span*.19,h+.43,2.4,3,.91,0x9da5a4);
  };
  shop(29,53,1,20,6.4,0xd6c9aa,0x337f81);
  shop(28,78,1,17,3.8,0xdecdbb,0xaf6542);
  shop(28,-52,1,23,4.2,0xc1c3ba,0x487080);
  shop(-26,-56,-1,21,6.9,0xcabca7,0x526782);
  shop(-26,50,-1,25,4.3,0xe7dcca,0xa9683b);
  shop(-26,79,-1,17,6.5,0xd2c8bd,0x53847b);
  for (const [l,d,len] of [[37,53,20],[36,78,17],[36,-52,23],[-34,-56,21],[-34,50,25],[-34,79,17]]) {
    box(l+(l>0?2:-2),d,.081,6.1,len+3,.053,0xb6ad9a);
  }

  shop(30,103,1,15,4.7,0xe3dfcf,0x4c677a);
  box(37.5,103,.078,5.4,10,.051,0xadab9e);
  // 駐輪場。屋根を公園側の並木と改札口の間へ向ける。
  for (const d of [-34,33]) {
    box(w+1,d,.076,7.6,12,.083,0x989b96);
    for (const off of [-5,0,5]) box(w+.6,d+off,.155,.12,.12,2.51,0x727b7d);
    box(w+1,d,2.62,7.3,11.9,.18,0x77888b);
    for (let i=-4;i<=4;i++) {
      box(w-1,d+i,.23,2.5,.055,.44,0x3a484c);
      box(w-1.5,d+i,.63,.06,.46,.067,0x535756);
    }
  }
  // 和歌山方面の地図には公園駐車場の入口がある。分割点の北側だけを含む場合は車庫前で転回する。
  if (ctx.route.stations.some(s => s.name === '和歌山市')) {
    ribbon([[w+14,97],[56,97],[67.5,97]],5.6,.158);
  }
  // 回送車庫。駅広場の行き止まりは道路の切断面ではなく、建物・車寄せに納める。
  box(w+11,-99,.085,15.2,12.2,4.7,0xbebba9);
  box(w+11,-99,4.785,15.9,12.9,.35,0x5b686a);
  for (const l of [w+7,w+11,w+15]) {
    box(l,-92.8,.12,3.6,.25,3.85,0x424a4e);
    box(l,-92.55,3.97,3.7,.42,.23,0x9c563f);
  }
  box(w+14,106,.08,15,2.2,.69,0x647c49);
  // 商店の向かいと駅寄りの植込み。道路際は玄関までを舗装する。
  for (const [d,l,roof] of [[35,-52,0x535869],[55,-53,0x734f47],[78,-52,0x494a47]]) {
    box(l,d,.08,14.4,17.8,.046,0x8a955d);
    box(l,d,.126,8.1,11.3,5.52,0xc8bda8);
    b.add('body',P.cone4,M(X(l),gy+6.72,Z(d),0,9.2,2.3,12.4),roof);
    for (const floor of [1,3.85]) for (const off of [-3,0,3]) box(l+4.07,d+off,floor,.08,1.8,1.06,0x485359);
    box(l+4.11,d,.13,.12,1.5,2.1,0x6c5141);
    box(l+7.15,d,.095,6.1,2.5,.038,0xa9a793);
    tree(l+4.7,d+6,4.3);
  }
  for (const [l,a,z] of [[-18,-98,-25],[-18,27,95],[20,-97,-28],[20,29,115],[-50,-66,-20]]) {
    box(l,(a+z)/2,.074,4.5,z-a,.04,0x859962);
    for(let d=a+3;d<z-2;d+=9+trees()*7) tree(l+trees()-.5,d,3.5+trees()*2.7);
  }

  // 路外の小さな平面駐車場と送迎待ちの車
  const parking = (x:number,d:number) => {
    box(x,d,.076,24,19,.063,0x87887f);
    for (let i=-3;i<=3;i++) {
      box(x+8,d+i*2.6,.141,5.4,.1,.023,0xe1ddcd);
      if (i===3 || i===-1 || i===2) continue;
      const c = [0x7a8a91,0xe3e0d8,0x35485b,0xc2cbc7,0x6f3231][i+3];
      emitParkedCar(b,X(x+8),gy+.146,Z(d+i*2.6+1.3),-west*Math.PI/2,c);
    }
    for (const side of [-1,1]) tree(x-10,d+side*7,4.8);
  };
  parking(-39,119);
  parking(-40,-95);

  // 小型バス。客は乗降場にとどめ、車道の真ん中には散らさない。
  const bus = w+8;
  box(bus,12,.41,2.27,7.6,2.35,0xe7e1d3);
  box(bus,12,.85,2.3,7.63,.45,0x318584);
  box(bus,12,1.43,2.31,7.65,1.09,0x344851);
  box(bus,12,2.75,2.1,7.2,.13,0xd1d5d0);
  for (const dz of [-2.5,2.5]) for (const dl of [-1.08,1.08])
    b.add('body',P.cyl,M(X(bus+dl),gy+.54,Z(12+dz),0,.81,.22,.81,0,Math.PI/2),0x333835);
  for (const dz of [-3.5,-1.9,-.45,1,2.5,3.55]) box(bus,12+dz,1.43,2.33,.08,1.1,0xd9dbd2);
}
