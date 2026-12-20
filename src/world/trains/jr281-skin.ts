// Original, procedural cream/blue 281 stock. No photo, commercial artwork, or wrapping asset.
import type { V2, Sheet } from './common';
import { faceSheet, paintDoor, sideSheet, Y0 } from './common';
import { JR_CAR_LENGTH } from '../airport-jr-plan';

export const LB281 = JR_CAR_LENGTH - .5, Z281 = LB281 / 2, HW281 = 1.44, TOP281 = 3.86;
export const WHITE281 = '#eeeee7', BLUE281 = '#294c83', ROOF281 = '#aebec9';
const GASKET = '#182229';
const V = (u: number) => (u - .5) * LB281;
export const cab281 = (no: number) => no === 1 || no === 6 || no === 7 || no === 9;
export const pan281 = (no: number) => no === 2 || no === 5 || no === 9;

// Kyoto to airport; the primary operator's seating plan gives Nos. 1 to 9 in this order.
// Window endpoints and door centres are normalized approximations checked against the
// manufacturer's side views, not dimensions asserted for all trains or all periods.
const stock = [
  { name: 'クロ280-1', glass: [.220, .754, 8], doors: [.881], side:'green' },
  { name: 'モハ281-2', glass: [.207, .756, 9], doors: [.079,.885], side:'motor' },
  { name: 'サハ281-1', glass: [.327, .844, 8], doors: [.202,.967], side:'trailer' },
  { name: 'サハ281-101', glass: [.310, .836, 9], doors: [.178,.972], side:'trailer' },
  { name: 'モハ281-1', glass: [.202, .759, 9], doors: [.081,.885], side:'motor' },
  { name: 'クハ281-1', glass: [.482, .834, 6], doors: [.969], side:'luggage' },
  { name: 'クハ280-1', glass: [.314, .805, 8], doors: [.191,.913], side:'cab' },
  { name: 'サハ281-110', glass: [.310, .836, 9], doors: [.178,.972], side:'trailer' },
  { name: 'クモハ281-1', glass: [.307, .808, 8], doors: [.192,.909], side:'cab' },
] as const;
export const variant281 = (no: number) => stock[no - 1];

function prime(s: Sheet) {
  const g=s.c.createLinearGradient(0,0,0,s.H);
  g.addColorStop(0,'#e6e9e5');
  g.addColorStop(.29,'#f5f3ec');
  g.addColorStop(.56,WHITE281);
  g.addColorStop(.86,'#deded7');
  g.addColorStop(1,'#c4c8c7');
  s.base(g,.32,.10);
}
function lowerBand(s: Sheet, left: number, right: number) {
  s.rect(left,right,1.05,1.185,BLUE281,.31,.16);
  s.rect(left,right,1.185,1.202,'#6980a2',.32,.14);
  s.line(left,1.074,right,1.074,'rgba(9,35,74,.64)',1.1);
}

export function paint281Side(no: number, open: boolean) {
  const s=sideSheet(LB281,TOP281,1536,256), w=variant281(no), cab=cab281(no);
  prime(s);
  s.rect(-Z281,Z281,3.558,TOP281,ROOF281,.55,.23);
  s.rect(-Z281,Z281,3.545,3.57,'#667580',.38,.32);
  s.rect(-Z281,Z281,3.575,3.60,'#d4dbe0',.32,.26);
  if(cab) {
    s.poly([[-Z281,3.42],[-Z281,TOP281],[-Z281+3.38,TOP281],[-Z281+3.03,3.64],[-Z281+2.62,3.55]],BLUE281,.27,.16);
    // Separated, shallow teardrop side pane; this is not the main front windshield.
    s.poly([[-Z281+2.42,2.98],[-Z281+2.54,3.36],[-Z281+2.73,3.46],[-Z281+3.20,3.43],[-Z281+3.35,3.31],[-Z281+3.40,3.06],[-Z281+3.26,2.99]],GASKET,.30,.2);
    s.cabGlass(-Z281+2.59,-Z281+3.31,3.055,3.368,'#222a30',.075,['#647a82','#2b3640']);
    s.emit(-Z281+2.54,-Z281+3.37,3.00,3.42,'#000');
    s.line(-Z281+2.65,3.075,-Z281+3.26,3.075,'#8d9a9e',1.15);
    paintDoor(s,-Z281+3.82,.66,3.12,[2.36,2.93],WHITE281,false,false,.24);
    s.rect(-Z281+3.99,-Z281+4.022,1.87,2.02,'#667581',.36,.43,.015);
  }
  lowerBand(s,-Z281,Z281);
  const [aa,bb,count]=w.glass,a=V(aa),b=V(bb),bottom=2.13,top=2.96,seg=(b-a)/count;
  s.rect(a-.079,b+.079,bottom-.044,top+.057,GASKET,.30,.17,.056);
  for(let i=0;i<count;i++) {
    const l=a+i*seg+.026,r=l+seg-.065;
    s.glass(l,r,bottom,top,'#1e2a36',.037, i%4===2?['#708597','#303c48']:['#596e7b','#29333a']);
    s.emit(l,r,bottom,top,s.emitGrad(bottom,top,'#8e806b','#353438'));
    // A little seat and interior shadow read through the pane without flooding
    // the entire side with light when the bridge crosses at sunset.
    for(const q of [.22,.67]) {
      const z=l+(r-l)*q;
      s.rect(z-.038,z+.041,bottom+.090,bottom+.278,'rgba(32,42,48,.54)');
      s.emit(z-.038,z+.041,bottom+.090,bottom+.278,'#3b3737');
    }
    s.line(l+.056,top-.05,r-.038,top-.05,'rgba(143,169,180,.4)',1.13);
    s.rect(l+.045,r-.045,bottom+.055,bottom+.145,'rgba(24,35,44,.6)');
  }
  for(const u of w.doors) {
    const z=V(u), width=.89;
    paintDoor(s,z,width,3.16,[2.12,2.98],WHITE281,false,false,.25);
    if(open){
      s.passengerDoor(z,1.21,.81,3.13,2);
      s.glass(z-.405,z+.405,1.21,3.13,'',.028,['#817a70','#343d44']);
      s.rect(z-.436,z+.436,1.15,1.26,'#879294',.55,.42);
      s.emit(z-.398,z+.390,1.27,3.105,s.emitGrad(1.30,3.10,'#c3a88e','#79705c'));
    }else{
      s.rect(z-.139,z+.139,2.14,2.981,GASKET,.28,.14,.126);
      s.cabGlass(z-.104,z+.104,2.190,2.93,'#17232a',.09,['#667d86','#27343c']);
      s.rect(z+.279,z+.321,1.86,2.03,'#707b7f',.49,.48,.02);
    }
    s.line(z-width*.49,1.18,z+width*.49,1.18,'#717d8d',1.8);
  }
  const labelZ=V(no===6?.65:.59);
  for(const d of [-.32,.22]) {
    s.rect(labelZ+d-.197,labelZ+d+.197,3.142,3.297,'#2c3336',.33,.24,.024);
    s.line(labelZ+d-.134,3.179,labelZ+d+.110,3.179,'#65767a',1.1);
  }
  // Narrow knocked-out panel group outside the windows, not a large fictional colored band.
  const dots=(z:number)=>{for(let row=0;row<4;row++)for(let col=0;col<2;col++) {
    const x=z+col*.187,y=2.16+row*.165;
    s.rect(x,x+.149,y,y+.139, (row+col)%4===1?'#627eaa':'#3c5b8e',.32,.12,.009);
  }};
  const lSpace=no===7||no===9 ? 1.5 : no===1?.65: .72;
  if(no!==6) dots(a-lSpace);
  dots(b+.19);
  if(no===6) {
    // The long blank baggage section is distinctive on this nose-end variant.
    const left=-Z281+5.25;
    s.rect(left,left+2.33,2.25,2.66,'#e2e5e2',.31,.11,.04);
    for(let i=0;i<14;i++)s.line(left+i*.162,2.28,left+i*.162,2.61,'#768eb2',1.4);

  }
  if(cab) {
    if(no===1) {
      const x=V(.814),y=2.68;
      s.rect(x-.086,x+.086,y-.09,y+.09,'#117e64',.38,.14,.02);

    }
  }
  // Light markings are intentionally modest at actual oncoming distance.

  for(const z of [-Z281+.034,Z281-.033])s.line(z,1.20,z,3.54,'rgba(45,62,64,.36)',1.2);
  const maps=s.textures();
  return maps;
}

export const WIND_OUTLINE281: readonly V2[] = [
  [-1.29,3.36],[-1.17,3.49],[-.94,3.578],[-.58,3.629],[-.18,3.647],[.18,3.647],[.58,3.629],[.94,3.578],[1.17,3.49],[1.29,3.36],
  [1.16,3.12],[1.015,2.957],[.82,2.823],[.54,2.772],[.20,2.753],[-.20,2.753],[-.54,2.772],[-.82,2.823],[-1.015,2.957],[-1.16,3.12]];
const mirror=(a: V2[],d:number)=>a.map(([x,y]):V2=>[x*d,y]);
export function paint281Face() {
  const s=faceSheet(HW281,TOP281,1024,768);prime(s);lowerBand(s,-HW281,HW281);
  // Dark blue brow and lowered shoulder follow the contour of the actual glass.
  s.poly([[-HW281,TOP281],[HW281,TOP281],[HW281,3.245],[1.285,3.23],[1.080,2.955],[.840,2.785],[.45,2.708],[-.45,2.708],[-.840,2.785],[-1.080,2.955],[-1.285,3.23],[-HW281,3.245]],BLUE281,.34,.15);
  s.poly([...WIND_OUTLINE281],GASKET,.34,.14);
  const tint=s.c.createLinearGradient(0,s.Y(3.66),0,s.Y(2.73));
  tint.addColorStop(0,'#526b7b');tint.addColorStop(.31,'#516773');tint.addColorStop(.37,'#394d5b');
  tint.addColorStop(.71,'#31424d');tint.addColorStop(1,'#1b272f');
  for(const d of [-1,1]) {
    const pts:V2[]=mirror([[.318,3.592],[.551,3.587],[.864,3.557],[1.111,3.473],[1.229,3.337],[1.119,3.133],[.982,2.974],[.797,2.853],[.595,2.800],[.401,2.796]],d);
    s.poly(pts,tint as unknown as string,.11,.27);
    s.line(d*.428,2.816,d*.787,2.872,'rgba(121,143,156,.75)',2.0);
    s.poly(mirror([[.38,3.52],[.98,3.455],[1.047,3.405],[.389,3.47]],d),'rgba(154,172,182,.15)');
    s.poly(mirror([[.43,2.87],[.86,2.914],[.91,2.956],[.43,2.922]],d),'rgba(164,165,150,.15)');
    // Inset lamps have physical relief above this recessed, oblong surround.
    s.rect(d*.957-.198,d*.957+.198,1.444,1.66,'#373c3c',.36,.16,.105);
    s.line(d*.957-.10,1.636,d*.957+.102,1.636,'rgba(159,173,173,.62)',1.0);
  }
  s.poly([[-.252,3.593],[.252,3.593],[.309,2.792],[-.309,2.792]],'#526677',.26,.24);
  s.poly([[-.214,3.541],[.216,3.541],[.228,3.257],[-.226,3.257]],tint as unknown as string,.11,.26);
  s.cabGlass(-.179,.179,2.908,3.174,'#242d33',.063,['#4a5e68','#26333e']);
  // Only a seam and handle reveal the emergency-through door. It is not a white
  // rectangle drawn over all the central glazing.
  for(const d of [-1,1]) {
    s.line(d*.304,2.767,d*.34,1.238,'rgba(60,74,81,.40)',1.25);
    s.line(d*.345,1.242,d*.346,1.177,'rgba(87,106,119,.55)',1.18);
  }
  s.line(-.195,2.043,.205,2.043,'#737e7a',2.6);
  s.line(-.176,2.062,.174,2.062,'#f8f8ed',1.7);
  s.emit(-HW281,HW281,Y0,TOP281,'#000');
  return s.textures();
}
