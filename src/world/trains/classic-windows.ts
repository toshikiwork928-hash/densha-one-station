import type { Sheet } from './common';

// One aperture specification for the related 7100/6100 bodyshell designs.
// Estimates from front and side photos, not certified vehicle dimensions.
// Attachment/door stations and livery remain those of each vehicle.
export interface ClassicWindow {
  readonly kind: 'windscreen' | 'gangway' | 'saloon' | 'passenger' | 'crew';
  readonly centre: number;
  readonly half: number;
  readonly bottom: number;
  readonly top: number;
  readonly radius: number;
}
const SIDE_BOTTOM = 2.01;
const SIDE_TOP = 2.89;
export const CLASSIC_WINDSCREENS: readonly ClassicWindow[] = [
  {kind:'windscreen',centre:.855,half:.350,bottom:2.15,top:2.94,radius:.049},
  {kind:'gangway',centre:0,half:.260,bottom:2.16,top:2.93,radius:.040},
  {kind:'windscreen',centre:-.855,half:.350,bottom:2.15,top:2.94,radius:.049},
];

export function classicDoorStations(length: number, head: boolean, steel: boolean): number[] {
  return steel ? [head?-6.8:-7.2,-2.4,2.4,7.2] :
    (head?[.185,.417,.649,.88]:[.13,.362,.594,.826]).map(f=>(f-.5)*length);
}

export function classicSideWindows(length: number, head: boolean, open: boolean, steel: boolean): ClassicWindow[] {
  const doors = classicDoorStations(length,head,steel);
  const end = length / 2;
  const out: ClassicWindow[] = [];
  const add = (kind: 'saloon' | 'passenger' | 'crew', centre: number) => out.push({
    kind, centre, half: kind==='saloon'?.425:kind==='passenger'?.190:.155,
    bottom: kind==='crew'?2.05:SIDE_BOTTOM, top:kind==='crew'?2.90:SIDE_TOP,
    radius: kind==='saloon'?.050:kind==='passenger'?.044:.028,
  });
  for(let i=1;i<doors.length;i++){
    const midpoint=(doors[i-1]+doors[i])/2;
    for(const offset of [-.48,.48])add('saloon',midpoint+offset);
  }
  if(steel){
    // Stainless cars keep their own door stations and the existing car-end
    // arrangement. The commonplace glass sizes and rails are not steel-specific.
    const rear=(doors[3]+.65+end)/2;
    if(head){
      add('saloon',(-end+.55+.32+doors[0]-.65)/2); add('saloon',rear);
    }else{
      add('saloon',(doors[0]-.65-end)/2); add('saloon',rear-.45); add('saloon',rear+.45);
    }
  }else{
    const rear=length*.47;
    add('saloon',length*((head?.094:.04)-.5)); add('saloon',rear);
    if(!head)add('saloon',rear-.96);
  }
  if(!open)for(const z of doors)for(const offset of [-.325,.325])add('passenger',z+offset);
  if(head)add('crew',-end+(steel?.55:.046*length));
  return out;
}

/** All coordinates including edge/radius are shared by colour, R/M and glow. */
export function paintClassicSideWindows(s: Sheet, panes: readonly ClassicWindow[], steel: boolean): void {
  for(const {kind,centre,half,bottom,top,radius} of panes){
    const l=centre-half,r=centre+half;
    const edge=kind==='crew'?.026:.024;
    s.rect(l-edge,r+edge,bottom-edge,top+edge,steel?'#9ca2a5':'#9ca1a5',.36,.43,radius+.017);
    s.cabGlass(l,r,bottom,top,'',radius,['#53696b','#333e42']);
  }
}
