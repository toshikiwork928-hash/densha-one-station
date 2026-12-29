// 原図の1002/1802/1302/1602/1102/1502と1032/1702。部品の個数は見える範囲の近似。
// 断面・車番ごとにメッシュを複製せず、既存の画材バッチに床下を統合する。
import { CylinderGeometry } from 'three';
import { GeoBatch, M, P, basePart } from '../batch';
import { HALF_1000, layout1000 } from './c1000-layout';
import { adder, addTruckBodySupport, type CarKind } from './common';

export type Gear1000 = 'motor' | 'trailer' | 'trailer16' | 'control' | 'control17';
export function gear1000(no: string): Gear1000 {
  switch (no.slice(0,2)) {
    case '15': return 'control';
    case '17': return 'control17';
    case '16': return 'trailer16';
    case '18': return 'trailer';
    default: return 'motor';
  }
}
// 車輪だけは望遠で角が目立つため、多角形の分割を増やす。小さな軸受・留具は共通部品。
const wheel=basePart(new CylinderGeometry(.5,.5,1,20));
const grey=0x434448, mat=0x2e3033, rim=0x666968;

function truck(b: GeoBatch, z: number, frame: number, lightCover: boolean) {
  const box=adder(b);
  // 1802・1302・1602は側面で見える軸箱の蓋が明るい。1002・1102の暗い蓋を区別する。
  const cover=lightCover?0x868c96:0x625855;
  addTruckBodySupport(b,z,frame,'bolsterless',mat);
  box(0,.66,z,1.9,.26,1,mat);
  for(const s of [-1,1]) {
    const pin=(x:number,y:number,d:number,diameter:number,depth:number,color:number) =>
      b.add('paint',diameter>=.5?wheel:P.cyl,M(s*x,y,z+d,0,diameter,depth,diameter,0,Math.PI/2),color);
    box(s*.877,.56,z,.17,.245,1.81,0x34383a);
    box(s*.976,.537,z,.042,.098,1.62,lightCover?0x54575d:grey);
    box(s*1.014,.499,z,.034,.045,1.69,0x696b6a);
    box(s*.904,.634,z,.204,.173,.58,0x222528);
    for(const d of [-1,1]) {
      const axle=d*1.029;
      pin(.61,.43,axle,.86,.135,0x3e4144);
      pin(.687,.43,axle,.710,.033,0x26292c);
      pin(.712,.43,axle,.529,.027,0x3d3c3c);
      box(s*.88,.52,z+axle,.181,.274,.366,0x373940);
      box(s*.968,.63,z+d*.746,.096,.102,.68,0x484d50,0,0,-s*.08);
      pin(.999,.43,axle,.296,.112,0x3e4145);
      pin(1.066,.43,axle,.246,.055,lightCover?0x777e87:0x595151);
      pin(1.102,.43,axle,.201,.023,cover);
      pin(1.117,.43,axle,.121,.012,lightCover?0x828893:0x5a5252);
      for (const dz of [-.102,.102]) box(s*1.037,.512,z+axle+dz,.065,.041,.033,0x838385);
      box(s*.937,.575,z+axle,.16,.08,.409,0x464648);
      box(s*.912,.695,z+axle,.18,.05,.286,0x313234);
      box(s*1.031,.402,z+d*.54,.042,.037,.64,0x525b5a,d*.14);
      box(s*1.005,.743,z+d*.466,.102,.096,.55,lightCover?0x707984:0x545454,d*.154);
      pin(1.056,.712,d*.284,.108,.048,rim);
      pin(1.02,.634,d*1.216,.081,.06,rim);
    }
  }
}

type Case = [number,number,'cool'|'vent'|'cover'|'box'|'tank'|'pump'|'small'];
// 写真のx端。海側を左が難波でそろえ、山側も同じ向きへ反転してから読み取る。
// 大箱の切れ目、右端の補機、モータ車の3連通風器を基準にする。配線単位の実測ではない。
const motorA: Case[] = [
  [325,366,'box'],[378,414,'small'],[438,476,'box'],[502,587,'cool'],
  [596,690,'cover'],[703,732,'small'],[752,802,'box'],[817,871,'box']];
const motorB: Case[] = [
  [325,366,'box'],[378,416,'small'],[438,476,'box'],[502,706,'vent'],
  [737,765,'small'],[773,802,'box'],[812,884,'box']];
// 先頭電動車の台車寄りの箱は1100・1300にはない。山側の3つの蓋も少し難波方へ寄る。
const intermediateB:Case[]=motorB.slice(1).map(([l,r,k])=>k==='vent'?[l-2,r-2,k]:[l,r,k]);
const trailerA: Case[] = [
  [318,341,'small'],[352,402,'box'],[446,465,'box'],[472,500,'box'],
  [511,572,'box'],[580,638,'box'],[660,712,'box'],[742,762,'small'],[780,842,'tank'],[842,870,'box']];
const trailer16A: Case[] = [
  [318,341,'small'],[347,403,'box'],[418,442,'small'],[446,462,'box'],
  [464,496,'box'],[497,556,'box'],[562,659,'box'],[664,692,'box'],[694,714,'small'],
  [726,775,'box'],[795,872,'tank']];
const trailerB: Case[] = [
  [321,367,'box'],[369,394,'box'],[397,428,'small'],[433,476,'box'],
  [495,639,'box'],[657,678,'small'],[696,713,'box'],[748,830,'pump'],[832,862,'box']];
const controlA: Case[] = [
  [409,481,'box'],[482,495,'small'],[536,554,'small'],[565,616,'box'],[650,688,'box'],
  [706,774,'tank'],[775,808,'box'],[812,852,'box']];
const controlB: Case[] = [
  [409,481,'box'],[536,554,'small'],[565,615,'box'],[650,688,'box'],[714,786,'tank'],[808,852,'box']];

// 電動車中央の機器箱。海側は片側の細い格子と反対端の3列、山側は
// 小さな点検蓋を含む張り出しが3つ。原図の難波方を左にして測った寸法。
// 小さい表示や横桟だけを平面にし、影を落とす外箱と蓋は厚みを持たせる。
function motorPanels(b:GeoBatch, side:number, centre:number, span:number, type:'vent'|'cool'|'cover') {
  const box=adder(b), scale=19.5/1126;
  const at=(px:number)=>centre-span/2+px*scale;
  const line=(px:number,width:number,y:number,h:number,x:number,color:number)=>
    b.add('paint',P.plane,M(side*x,y,at(px),side*Math.PI/2,width*scale,h,1),color);
  box(side*1.126,.618,centre,.038,.603,span-.027,type==='vent'?0x715952:0x3f3638);
  if(type==='cover'){
    // 格子の隣の狭い点検扉と、白い表示が縦に並ぶ広い扉。2等分しない。
    box(side*1.149,.625,at(12.5),.042,.56,23*scale,0x67534e);
    box(side*1.149,.625,at(59),.042,.56,66*scale,0x725955);
    line(13,22,.502,.025,1.175,0x443733);
    line(42,2,.68,.126,1.175,0x40322f);
    line(59,65,.451,.019,1.175,0x3a2d2d);
    for(const y of [.649,.595,.542])line(64,11,y,.03,1.176,0xc6bbb0);
    for(const y of [.746,.596])line(85,4,y,.045,1.176,0xb8a799);
    return;
  }
  if(type==='vent'){
    for(const i of [0,1,2]){
      const x=45.5+68*i;
      line(x,44,.474,.123,1.148,0x3b302d);
      box(side*1.161,.70,at(x),.052,.363,45*scale,0x493932);
      line(x,43,.704,.322,1.19,0x956f60);
      line(x+8,17,.707,.26,1.193,0x583f39);
      line(x+8,16,.688,.181,1.196,0x785650);
      line(x-10,17,.704,.282,1.194,0xa97d6e);
      line(x,43,.849,.023,1.198,0xbc9285);
      line(x+19,1.2,.703,.286,1.197,0xb79382);
      for(const z of [-20,20])line(x+z,1,.593,.061,1.201,0xcfb998);
    }
    for(const y of [.78,.663,.614,.562])line(80,10,y,.028,1.152,0xc4bbae);
    return;
  }
  line(29,34,.623,.542,1.148,0x725953);
  box(side*1.16,.626,at(35),.047,.522,33*scale,0x66504c);
  line(35,31,.831,.031,1.187,0x8e746b);
  line(35,31,.472,.026,1.187,0x8c756b);
  for(const d of [-7,7])line(35+d,10,.501,.038,1.19,0xccc2b8);
  for(const [p,w] of [[9,15],[58,7],[66,7],[74,7]]){
    const first=p===9;
    line(p,w,.621,first?.381:.52,1.154,0x272424);
    for(let j=0;j<(first?4:6);j++){
      line(p,w-.6,(first?.488:.418)+j*.08,first?.027:.019,1.158,
        first&&j<2?0xafa597:0x796e69);
    }
  }
}

function equipment(b:GeoBatch, side:number, boxes:Case[], reverse=false) {
  const box=adder(b), x=side*1.126;
  for (const [i,[a,c,kind]] of boxes.entries()) {
    const z=((a+c)*.5-600)*(reverse?-1:1)*19.5/1126, l=(c-a)*19.5/1126;
    const col=[0x61514a,0x564b47,0x594d4b,0x60534e][i%4];
    const h=kind==='small'?.44:.60;
    box(side*.913,.908,z,.21,.084,l,0x303234);
    if(kind==='tank'||kind==='pump'){
      const pump=kind==='pump';
      b.add('paint',P.cyl,M(side*.86,.651,z,0,.43,l,.43,Math.PI/2),pump?0x55585b:col);
      for(const d of [-.34,.34])b.add('paint',P.cyl,M(side*.86,.651,z+l*d,0,.46,.064,.46,Math.PI/2),0x383837);
      if(pump)box(x,.66,z,.136,.193,.58,0x606468);
    }else{
      box(side*.805,.925-h/2,z,.615,h,l,0x323132);
      if (kind==='vent'||kind==='cool'||kind==='cover') {
        motorPanels(b,side,z,l,kind);
        continue;
      }
      const count=l>1.48?2:1;
      for(let j=0;j<count;j++){
        const c=z-l*.5+l*(j+.5)/count, span=l/count-.044;
        box(x,.926-h*.5,c,.038,h-.054,span,col);
        box(x+side*.023,.94-h*.45,c,.014,.023,.119,0xb6b0a7);
        box(x+side*.023,.94-h*.53,c,.014,.021,.086,0x998d81);
        box(x+side*.019,.926-h+.062,c,.018,.022,span*.87,0x706961);
        for(const d of [-1,1])box(x+side*.021,.827,c+span*d*.415,.024,.064,.026,0x80797a);
      }
    }
  }
}

export function add1000Gear(b:GeoBatch, length:number, kind:CarKind, gear:Gear1000) {
  const box=adder(b), end=length/2, cut=kind==='head'?.65:0;
  box(0,1,cut/2,2.6,.12,length-cut,0x393d40);
  // 1120pxの外板上で運転台寄りだけ223px、中間車は219px、反対側は約981px。
  // 見えている車輪の位置だけを合わせ、走行計算の支点・路面高さは保つ。
  for (const sign of [-1,1]) {
    const inset=kind==='head'&&sign<0?3.19:3.12;
    truck(b,sign*(end-inset),-end+cut,kind==='pan'||gear==='trailer'||gear==='trailer16');
    const z=sign*(end-1.04);
    box(0,.85,z,1.86,.2,.43,0x353437);
    if(kind!=='head'||sign>0) {
      for(const x of [-1.11,1.11]){
        for(const d of [-1,1])box(x,.691,z+d*.19,.047,.506,.047,grey);
        box(x,.448,z,.105,.046,.462,rim);
      }
    }
  }
  add1000Trim(b, length, kind === 'head', gear);
  if(gear==='motor'){
    equipment(b,-1,kind==='head'?motorA:motorA.slice(1));
    equipment(b,1,kind==='head'?motorB:intermediateB);
  }else if(gear==='trailer'||gear==='trailer16'){
    equipment(b,-1,gear==='trailer'?trailerA:trailer16A);
    equipment(b,1,trailerB);
  }else{
    // 和歌山市方先頭車だけは車体自身が逆向き。実写の海側がローカル+Xに来る。
    equipment(b,1,gear==='control17'?trailerA:controlA,true);
    equipment(b,-1,gear==='control17'?trailerB:controlB,true);
  }
}

// 和歌山市方の妻は上段、難波方は下段。1002−1802・1032−1702では他の妻より少し上。
// 1002写真の右端の板中心は原図でおよそ179,215、左隣の板との段差は約18px。
export function guardHeights1000(gear:Gear1000, cab:boolean, end:number):number[] {
  if (cab && end < 0) return [];
  const reverse = gear === 'control' || gear === 'control17';
  const high = end > 0 && !reverse;
  const first = cab && gear === 'motor' || gear === 'control17' || gear === 'trailer' && end < 0;
  const bottom = (first ? 1.477 : 1.34) + (high ? .312 : 0);
  return [bottom, bottom+.62];
}

function add1000Trim(b:GeoBatch, length:number, cab:boolean, gear:Gear1000) {
  const add=adder(b), l=layout1000(length,cab);
  const reverse=gear==='control'||gear==='control17';
  for(const s of [-1,1]){
    const patch=(z:number,y:number,w:number,h:number,color:number,offset=0) =>
      b.add('paint',P.plane,M(s*(HALF_1000+.004+offset),y,z,s*Math.PI/2,w,h,1),color);
    for (const end of [-1,1]) {
      for(const y of guardHeights1000(gear,cab,end)){
        const z=length/2;
        add(s*1.232,y,end*(z+.026),.106,.245,.057,0x6b777b);
        add(s*1.264,y,end*(z+.115),.049,.18,.17,0xb3bec4);
        add(s*1.29,y+.075,end*(z+.113),.01,.016,.17,0xd7dfe0);
      }
    }
    if (cab) {
      const a=l.crew-l.crewWidth/2-.055;
      add(s*1.397,1.92,a,.028,.467,.023,0xa5b1b6);
      for(const y of [1.7,2.137])add(s*1.381,y,a,.05,.03,.032,0x787e85);
      add(s*1.381,1.168,l.crew,.054,.026,l.crewWidth-.05,0x979fa4);
    }
    // 優先座席等の表示。クハ1502・1702では運転室に近い最初の2枚に並ぶ。
    const half=(l.paneWidth+l.mullion)/2;
    const labels=reverse?[l.pairs[0]-half,l.pairs[0]+half]:[l.ends.at(-1)!,l.pairs[2]+half];
    for (const [i,z] of labels.entries()) {
      const small=!reverse && i===1;
      const w=small?.206:.338, h=small?.098:.161;
      patch(z,2.737-h/2,w,h,0x287da6);
      patch(z,2.717,w*.96,.021,0x56a8c3,.001);
      for(let j=-2;j<=2;j++)patch(z+w*j*.163,2.731-h*.57,w*.073,h*.24,0xc7dbdd,.001);
      if(!small)patch(z,2.518,.334,.082,0x5e696b);
    }
    // 1602の戸袋。最初の扉の車端側は社章と同じ区画のため掲示は7か所。
    if (gear==='trailer16') for(const [i,d] of l.doors.entries()) {
      for (const leaf of [-1,1]) {
        if (!i && leaf<0) continue;
        const z=d+leaf*(l.doorWidth/2+.202);
        patch(z,2.696,.31,.362,0xd8dedd);
        patch(z,2.817,.31,.113,0xca5385,.001);
        patch(z,2.82,.235,.027,0xf8dbed,.002);
        for (const y of [2.711,2.656,2.602])patch(z,y,.252,.019,0xa4aeb4,.001);
      }
    }
  }
}
