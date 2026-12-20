// 局所景観の素材試作。既存メッシュ・ゲームロジック・OSMの配置を作り替えない。
// 実写やBVEの配布テクスチャは使わず、小さな原作モノクロマップを既存の色に重ねる。
import * as THREE from 'three';
import type { GameContext } from '../core/context';
import { lineOf } from '../route';

export function landscapeEnabled(ctx: GameContext): boolean {
  const line = lineOf(ctx.route.id)?.id;
  return (line === 'shiokaze' || line === 'airport') &&
    (typeof location === 'undefined' || new URLSearchParams(location.search).get('suwa-materials') !== '0');
}

/** 暖色のしっくい・アスファルトの小石・コンクリートの孔に共用する周期ノイズ。 */
function texture() {
  const n = 128, data = new Uint8Array(n * n * 4), wrap = n - 1;
  const mix = THREE.MathUtils.lerp;
  const hash = (x: number, y: number, salt: number) => {
    let v = Math.imul((x & wrap) + salt, 0x165667b1) ^ Math.imul((y & wrap) + 23, 0x27d4eb2d);
    v = Math.imul(v ^ (v >>> 15), 0x85ebca6b);
    return ((v ^ (v >>> 13)) >>> 0) / 4294967295;
  };
  const noise = (x: number, y: number, k: number, salt: number) => {
    const a = Math.floor(x / k) * k, b = Math.floor(y / k) * k;
    const sm = (v: number) => v * v * (3 - 2 * v);
    const f = sm((x - a) / k), g = sm((y - b) / k);
    return mix(mix(hash(a, b, salt), hash(a + k, b, salt), f),
      mix(hash(a, b + k, salt), hash(a + k, b + k, salt), f), g);
  };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 4;
    const base = .54 * noise(x, y, 32, 87) + .3 * noise(x, y, 8, 94) + .16 * noise(x, y, 2, 41);
    const grain = hash(x, y, 151), pore = hash(x, y, 33);
    data[i] = Math.round(base * 255);
    data[i + 1] = Math.round((.52 * grain + .48 * noise(x, y, 4, 253)) * 255);
    data[i + 2] = Math.round((pore > .80 ? .27 : .50) * 255 + grain * 48);
    data[i + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, n, n);
  tex.name = 'suwa-material-medium';
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

const VERT = `
varying vec3 vSuwaLoc;
varying float vSuwaLive;
uniform vec4 suwaOriginAxis;
`;
const FRAG = `
varying vec3 vSuwaLoc;
varying float vSuwaLive;
uniform sampler2D suwaMap;
uniform vec3 suwaHaze;
uniform float suwaDay;
uniform vec4 suwaCross;
`;

export function attachSuwaMaterials(ctx: GameContext) {
  if (!landscapeEnabled(ctx)) return;
  // ワールド座標を使うため、直線だけでなく曲線・長距離コースでも同じ密度で描画。
  const crossing = ctx.route.id === 'shiokaze' && ctx.route.crossings?.find(cr => cr.id === 'suwanomori');
  const cp = crossing ? ctx.track.at(crossing.s, 0, 0) : new THREE.Vector3();
  const cq = crossing ? ctx.track.at(crossing.s + 1, 0, 0) : new THREE.Vector3(1,0,0);
  const d = new THREE.Vector2(cq.x - cp.x, cq.z - cp.z).normalize();
  const shared = {
    suwaCross: { value: new THREE.Vector4(0, 0, crossing ? 1 : 0, 0) },
    suwaMap: { value: texture() },
    suwaOriginAxis: { value: new THREE.Vector4(cp.x, cp.z, d.x, d.y) },
    suwaHaze: { value: ctx.env.fog.color },
    suwaDay: { value: 1 },
  };
  ctx.events.on('frame', () => {
    // 夜間は明るい地表を作らない。天候による元の霧も変更しない。
    shared.suwaDay.value = 1 - .78 * ctx.light.night;
    if (ctx.envState.weather !== 'clear') shared.suwaDay.value *= .45;
  });
  const seen = new Set<THREE.Material>();
  const flavors = new Map([
    ['town-pavement', 'road'], ['crossing-road', 'crossing'], ['town-envelope', 'wall'],
    ['town-architectural-facade', 'facade'],
    ['ground', 'soil'], ['town-grass','grass'], ['platform-slab','concrete'], ['viaduct-concrete','concrete'],
  ]);
  ctx.scene.traverse(o => {
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return;
    const mat: THREE.Material = o.material;
    // 接地影は既存の影板を扱う独立レイヤーに任せる。
    const kind = mat instanceof THREE.MeshLambertMaterial ? flavors.get(mat.name) : undefined;
    if (!kind || seen.has(mat)) return;
    seen.add(mat);
    const inherited = mat.onBeforeCompile, cache = mat.customProgramCacheKey();
    mat.customProgramCacheKey = () => cache + '|suwa-surface-02:' + kind;
    mat.onBeforeCompile = (shader, renderer) => {
      inherited.call(mat, shader, renderer);
      Object.assign(shader.uniforms, shared);
      shader.vertexShader = VERT + shader.vertexShader.replace('#include <project_vertex>', `
        #include <project_vertex>
        vec3 sw = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vec2 rel = sw.xz - suwaOriginAxis.xy;
        vec2 axis = suwaOriginAxis.zw;
        vSuwaLoc = vec3(dot(rel, axis), sw.y, dot(rel, vec2(-axis.y, axis.x)));
        vSuwaLive = 1.0;
      `);
      const stain = kind === 'road' || kind === 'crossing' ? `
        // 目地・標示・水色の面を除き、舗装のムラだけを作る。
        float range = max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b)-min(min(diffuseColor.r,diffuseColor.g),diffuseColor.b);
        float darkRoad = (1.0-smoothstep(0.115,0.20,max(diffuseColor.r,diffuseColor.g)))*
          (1.0-smoothstep(0.023,0.048,range));
        diffuseColor.rgb *= mix(vec3(1.0),vec3(0.88,0.89,0.91)+.26*broad+.15*grain,coverage*darkRoad);
        ${kind === 'crossing' ? `
        // 8号踏切の記録写真にある赤茶の舗装。既存のゴム板や交通判定を覆わない。
        float lateral = vSuwaLoc.z - suwaCross.y;
        float across = 1.0 - smoothstep(2.01, 2.14, abs(vSuwaLoc.x - suwaCross.x));
        float outer = 1.0 - smoothstep(7.7, 8.05, abs(lateral - 1.7));
        float ends = smoothstep(1.3,1.44,abs(lateral-1.7));
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.31,.125,.095)+broad*.077+grain*.028,
          suwaCross.z * across * outer * ends * vSuwaLive);
        ` : ''}
      ` : kind === 'soil' ? `
        float chips = .45*broad+.16*grain+.11*(surf.b-.55);
        float foothill = smoothstep(.01,.16,broad);
        diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(.96,.91,.85),vec3(.80,.91,.67),foothill)+chips,coverage*.85);
      ` : kind === 'grass' ? `
        // 草地だけ、斑と繊維の方向。区画・高さ・種類は変えない。
        float greenPatch = smoothstep(-.08,.15,broad);
        vec3 grass = mix(vec3(.93,.92,.85),vec3(1.01,1.06,.94),greenPatch);
        diffuseColor.rgb *= mix(vec3(1.0),grass+.10*grain,coverage*.86);
      ` : kind === 'wall' ? `
        // 既存の軒下・基礎の陰影を強調する。窓/ドアなど無地UVの部品は変更しない。
        float decorated = step(0.01, vMapUv.y);
        diffuseColor.rgb *= mix(vec3(1.0),vec3(.94,.943,.946)+.13*broad+.035*grain,coverage*decorated);
      ` : kind === 'facade' ? `
        // アトラスに焼いた窓・軒の陰影を弱い材質調整で残す。追加の陰影サンプルを持たない。
        diffuseColor.rgb *= mix(vec3(1.0),vec3(.99,.98,.96)+.025*broad,coverage);
      ` : `
        diffuseColor.rgb *= mix(vec3(1.0),vec3(.87,.875,.88)+.28*broad+.15*grain,coverage);
      `;
      shader.fragmentShader = FRAG + shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        float coverage = vSuwaLive * (1.0 - smoothstep(110.0, 430.0, length(vViewPosition))) * suwaDay;
        vec3 surf = texture2D(suwaMap, vec2(vSuwaLoc.x + .84*vSuwaLoc.y, vSuwaLoc.z + .31*vSuwaLoc.y)*.52).rgb;
        float broad = surf.r-.5, grain = surf.g-.5;
        ${stain}
      `).replace('#include <opaque_fragment>', `
        // 沿線の背景材だけに薄い空気遠近。信号の視認距離と運転環境は変更しない。
        float suwaDepth = smoothstep(160.0,840.0,length(vViewPosition))*vSuwaLive*suwaDay;
        outgoingLight = mix(outgoingLight, suwaHaze*.74, suwaDepth*${kind === 'wall' || kind === 'facade' ? '.32' : '.09'});
        #include <opaque_fragment>
      `);
    };
    mat.needsUpdate = true;
  });
}

/** 住宅の付属品のみ、既存の区画と走行判定の外で増やさない。 */
export function suwaFacadeDetail(ctx: GameContext, s: number): boolean {
  return Number.isFinite(s) && landscapeEnabled(ctx);
}

/** 本線・空港線に限定。終端外の背景にも元の地物が置かれている。 */
export function routeArchitecture(ctx: GameContext): boolean {
  return landscapeEnabled(ctx) && (typeof location === 'undefined' ||
    new URLSearchParams(location.search).get('nankai-photo-architecture') !== '0');
}

/** 3列×4段のオリジナルatlasの各タイル。ミップ時に隣の色を読まないよう内側だけ使う。 */
export function photoTile(tile: number, reverse = false): readonly [number,number,number,number] {
  const u = tile % 3 / 3, v = (3 - Math.floor(tile / 3)) / 4, p = .0055;
  return reverse ? [u + 1/3 - p, v + p, u + p, v + 1/4 - p] : [u + p, v + p, u + 1/3 - p, v + 1/4 - p];
}

export function massTile(tile: number): readonly [number,number,number,number] {
  const x=tile%2*.5,y=tile<2?.5:0,p=.004;
  return [x+p,y+p,x+.5-p,y+.5-p];
}
