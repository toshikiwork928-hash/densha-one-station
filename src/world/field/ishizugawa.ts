import type { GameContext } from '../../core/context';
import { islandOffset } from '../../route/service';
import { readFieldGlb, mountField } from './hamadera';

export async function loadIshizuBridge(ctx:GameContext,low:boolean) {
  const st=ctx.route.coastalLandmarks?.find(o=>o.label==='石津川橋梁'&&o.kind==='steel-bridge'&&o.length===90);
  if(!st)return;
  const lats=ctx.route.tracks.map(c=>c+islandOffset(ctx.route,c,st.s)).sort((a,z)=>a-z);
  if(lats.length!==2 || Math.abs(lats[1]-lats[0]-4)>=.01)return;
  const reverse=st.reversed??ctx.route.id.endsWith('-up');
  try {
    const root=await readFieldGlb(low ? new URL('./ishizu-bridge-lite.glb.gz',import.meta.url)
                                    : new URL('./ishizu-bridge.glb.gz',import.meta.url));
    if(!root.getObjectByName('Shell_Truss') || !root.getObjectByName('Shell_Girders')) throw Error('bridge shells');
    root.name='Ishizugawa_2021';
    root.position.copy(ctx.track.at(st.s,(lats[0]+lats[1])/2,0));
    root.rotation.y=-ctx.track.trackAt(st.s).phi+(reverse?Math.PI:0);
    root.updateMatrixWorld(true);
    mountField(ctx,root,low,false);
  } catch(e) {
    console.warn('石津川橋梁は従来の形状を使用します',e);
  }
}

// Source dates, inferred dimensions and photo references in docs/ishizugawa-survey.md.
// Coordinates in the northbound frame, relative to the midpoint of the two tracks.
// Deliberately independent of Route.id (airport and through services can reverse).
type Point = [number, number, number];
type Member = (a:Point, b:Point, width:number, depth:number, color:number) => void;

export function ishizugawaSteel(member:Member, lite:boolean) {
  // The running lines are open above. Leave space outside the webs for the
  // existing catenary masts, and retain the original concrete deck and rails.
  const red = 0x914941, edge = 0xb5624e, shade = 0x683d39;
  for (const x of [-4.36, 0, 4.36]) {
    const cap = x === 0 ? .15 : .38;
    for (const a of [-45, 0]) {
      const run = (h:number,w:number,d:number,c:number) =>
        member([a+.08,x,h],[a+44.92,x,h],w,d,c);
      run(.83,.11,1.66,red);
      run(1.66,cap,.075,edge);
      run(.11,cap,.16,shade);
      if (!lite) run(1.56,.14,.11,shade);
      for (let i=0;i<=15;i+=lite?3:1) {
        const s=a+.23+i*44.54/15;
        member([s,x,.17],[s,x,1.64],cap-.025,.094,i%5===0?edge:red);
      }
    }
  }
  // A single, not-yet-in-service, pale blue truss west of the double track.
  // s in [-45,45] brackets the existing bridge marker. No new operational track.
  const blue=0x588c9b, light=0x79a5b2, dark=0x385c67, west=-11.55, east=-6.35;
  const deck=(west+east)/2, top=8.65, bottom=.28;
  member([-45,deck,-.34],[45,deck,-.34],5.5,.64,0x566161);
  member([-45,deck,.005],[45,deck,.005],4.75,.06,0x878881);
  for(const end of [-44.25,44.25]){
    const x=end>0?-7.08:deck, head=end>0?-2.60:-1.25;
    member([end,x,-10.1],[end,x,head],end>0?1.62:5.92,1.2,0x918f85);
    member([end,deck,head],[end,deck,-.66],6.12,1.85,0xb2b0a3);
  }
  for(const x of [west,east]) {
    member([-45,x,bottom],[45,x,bottom],.45,.65,blue);
    member([-40,x,top],[40,x,top],.44,.48,blue);
    if (!lite) member([-40,x,top+.24],[40,x,top+.24],.55,.07,light);
    for(let i=0;i<=8;i++) {
      const s=-40+i*10;
      for (const d of [-5,5]) member([s,x,top],[s+d,x,bottom],.3,.3,blue);
      if(!lite){
        member([s,x,top-.45],[s,x,top+.07],.47,1.18,light);
        member([s-5,x,.08],[s-5,x,.77],.5,.87,blue);
      }
    }
  }
  for (let i=0;i<=8;i++) {
    const s=-40+10*i;
    member([s,west,top],[s,east,top],.34,.34,light);
    if(i<8){
      member([s,west,top],[s+10,east,top],.15,.15,dark);
      member([s,east,top],[s+10,west,top],.15,.15,dark);
    }
  }
}
