import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildClassicBody} from '../src/world/trains/classic-body';
import {BODY_HALF_7100,BODY_WIDTH_FACTOR_7100} from '../src/world/trains/c7100-cab';
import {paintClassicSide} from '../src/world/trains/classic-surface';
import {addSideDisplays} from '../src/world/trains/side-displays';
import {addSideLettering} from '../src/world/trains/side-lettering';
import {addFleet7100Number} from '../src/world/trains/fleet7100-lettering';
import {buildHeadSigns} from '../src/world/trains/front-headsign';
import {paintedDoorSill} from '../src/world/scenery-pilot-boarding';
const sink:any=new Proxy(function(){},{
  get:(_,k)=>k===Symbol.toPrimitive?()=>0:k==='data'?new Uint8ClampedArray(4):sink,
  set:()=>true,apply:()=>sink,
});
Object.assign(globalThis,{window:{innerWidth:393,innerHeight:850,devicePixelRatio:1},location:{search:''},
  document:{createElement:()=>({width:0,height:0,getContext:()=>sink})},matchMedia:()=>({matches:false})});
const EPS=2e-5;
const close=(a:number,b:number,t=EPS)=>assert(Math.abs(a-b)<t,`${a} != ${b}`);
for(const [type,trainKind] of [['7100','commuter-old'],['7169F','commuter-7100-restored']] as const){
  for(const head of [true,false]){
    const len=19.5,body=buildClassicBody(type,head?'head':'mid',len,[]);
    body.shell.computeBoundingBox();
    close(body.shell.boundingBox!.min.x,-BODY_HALF_7100);close(body.shell.boundingBox!.max.x,BODY_HALF_7100);
    const group=new THREE.Group();
    addSideDisplays(group,body.shell,trainKind,head,len,'普通','なんば',1);
    if(head)addSideLettering(group,trainKind,len,false);
    addFleet7100Number(group,'7169',type==='7100'&&head?body.face:undefined,type==='7169F'?{length:len,head}:undefined);
    if(head)group.add(...buildHeadSigns(trainKind,body,'普通','なんば',true));
    for(const o of group.children){
      if(o.name.startsWith('7100-number-side')||o.name==='NANKAI'||o.name==='side-display'||o.name==='side-display-frame')
        assert(Math.abs(o.position.x)>=BODY_HALF_7100 && Math.abs(o.position.x)<BODY_HALF_7100+.02,o.name);
      if(o.name.startsWith('7100-number-front'))assert((o as THREE.Mesh).geometry===body.face);
      if(o.name==='cab-headsign-1')assert((o as THREE.Mesh).geometry===body.led);
    }
    assert(group.children.filter(x=>x.name==='side-display').length===2);
    const doors=paintClassicSide(type,len,head,true).passengerDoors!;
    for(const d of doors)for(const side of [0,1]){
      const s=paintedDoorSill(body.shell,side,d)!;
      assert(s && Math.sign(s.x)===(side===0?1:-1));
      close(Math.abs(s.x),BODY_HALF_7100,.005);
      close(s.y,1.19);
      // Engine boarding slot accepts up to 60cm, including the original
      // 15cm Namba gap plus the 8cm narrower body. Actual platform placement
      // is separate and unchanged, as are door position and travel.
      assert(.15+(1.45-Math.abs(s.x))<.60);
    }
    if(head){
      body.head!.computeBoundingBox();
      close(body.head!.boundingBox!.max.x,(.326+.085*Math.cos(Math.PI/10))*BODY_WIDTH_FACTOR_7100,.001);
      for(const g of body.glows)close(Math.abs(g.x),.326*BODY_WIDTH_FACTOR_7100);
    }
    console.log(type,head?'head':'mid',{shellWidth:BODY_HALF_7100*2,boarding:doors.length*2,signsAndNumbers:group.children.length});
  }
}
