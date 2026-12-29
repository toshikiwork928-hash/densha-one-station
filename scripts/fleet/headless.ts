import * as T from 'three';

// Canvasの実画素はscripts/fleet/capture.cjsで比較。この検査は実車体・表示面・乗降点・車端を使う。
export const drawnText:string[]=[];
const sink: any = new Proxy(function () {}, {
  get: (_, k) => k === Symbol.toPrimitive ? () => 0
    : k === 'fillText' ? (text:string) => {drawnText.push(text);}
    : k === 'getImageData' ? (_x: number, _y: number, w: number, h: number) => ({width:w,height:h,data:new Uint8ClampedArray(w*h*4)})
    : k === 'createImageData' ? (w: number, h: number) => ({width:w,height:h,data:new Uint8ClampedArray(w*h*4)})
    : k === 'measureText' ? () => ({width:100}) : sink,
  apply: () => sink, set: () => true,
});
Object.assign(globalThis, {document:{createElement:()=>({width:0,height:0,getContext:()=>sink})},
  window:{innerWidth:393,innerHeight:850,devicePixelRatio:1},location:{search:''},matchMedia:()=>({matches:false})});
T.PMREMGenerator.prototype.fromScene = function () {return new T.WebGLRenderTarget(1,1);};
T.PMREMGenerator.prototype.dispose = function () {};
export const renderer = {compile(){}} as unknown as T.WebGLRenderer;
export const { createTrainSet, setTrainNight } = await import('../../src/world/train-models');
