import type { terminalSection } from './namba';

type Frame = NonNullable<ReturnType<typeof terminalSection>>;

// The same eligibility test is used by the offline street and seat audit.
// Keep public sites, large dedicated structures and the terminal lots intact.
export function southRange(frame:Frame,protectedLot:(s:number,l:number)=>boolean) {
  const from=frame.mapS(3210),to=frame.mapS(8240);
  return ([s,l,w,d,,,type]:number[])=>{
    if((s-from)*(s-to)>=0||Math.abs(frame.mapL(l)-5)>103)return false;
    if(type!==104&&type!==97&&type!==99)return false;
    if(Math.max(w,d)>65&&Math.abs(s-frame.mapS(6931.1))>.05)return false;
    return !protectedLot(s,l);
  };
}
