import type { Sheet } from './common';

/** Original side-door artwork. The opposite vestibule window and its sill sit behind the greenish
 * leaf pane; keep the existing opening, emissive mask and material data intact. Closed state only. */
export function finishLeafGlazing(s: Sheet, l:number, r:number, b:number, t:number, type:'1000'|'9000', leaf:number) {
  const ctx=s.c, x=Math.min(s.X(l),s.X(r)),w=Math.abs(s.X(l)-s.X(r)),y=s.Y(t),h=s.Y(b)-y;
  const rr=(a:number,bb:number,ww:number,hh:number,rad:number,col:string|CanvasGradient)=>{
    ctx.fillStyle=col;ctx.beginPath();ctx.roundRect(a,bb,ww,hh,rad);ctx.fill();
  };
  ctx.save();ctx.translate(x,y);
  const radius=Math.min(w*.24,h*.095), lip=Math.max(.8,w*.039);
  rr(0,0,w,h,radius,'#596260');
  rr(lip*.65,lip*.8,w-1.3*lip,h-1.45*lip,radius*.89,'#a5adaa');
  ctx.beginPath();ctx.roundRect(lip*1.45,lip*1.5,w-2.9*lip,h-3*lip,Math.max(0,radius-1.2*lip));ctx.clip();
  ctx.scale(w,h);
  const green=type==='1000',g=ctx.createLinearGradient(0,0,.11,1);
  for(const [f,col] of [[0,'#53625d'],[.12,green?'#819e97':'#84968e'],[.38,green?'#93b2aa':'#9cb5a9'],[.73,green?'#6e8f8a':'#7e9d91'],[1,'#495d59']] as const)g.addColorStop(f,col);
  ctx.fillStyle=g;ctx.fillRect(0,0,1,1);
  const rect=(a:number,bb:number,ww:number,hh:number,col:string)=>{ctx.fillStyle=col;ctx.fillRect(a,bb,ww,hh);};
  // Opposite sliding door, transom shadow and vertical handrail. Paired leaves have a shared horizon.
  const v=leaf<0?.71:.23;
  rect(.06,.13,.88,.047,'rgba(213,221,208,.34)');
  rect(.035,.28,.93,.34,'rgba(149,178,170,.62)');
  rect(.02,.54,.96,.065,'rgba(203,215,202,.38)');
  rect(v,.17,.044,.57,'rgba(68,91,87,.50)');rect(v+.04,.17,.015,.53,'rgba(203,216,200,.63)');
  rect(0,.685,1,.026,'rgba(220,223,203,.43)');
  rect(.07,.74,.86,.075,green?'rgba(92,117,119,.70)':'rgba(87,102,99,.60)');
  // Diffuse near-surface reflection and the narrow inner reveal, not a mirror-like opaque stripe.
  const rfl=ctx.createLinearGradient(0,0,1,.25);
  rfl.addColorStop(0,'rgba(221,230,216,.12)');rfl.addColorStop(.65,'rgba(221,230,216,0)');rfl.addColorStop(1,'rgba(38,62,58,.18)');
  ctx.fillStyle=rfl;ctx.fillRect(0,0,1,1);ctx.restore();
}
