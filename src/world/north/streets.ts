// Namba imagery and the underlying OSM extract agree on the junctions.
// The in-game platform spacings are wider. Carry attached branches with
// the two side streets where the real centre line would hit a column.
import type { OsmData } from '../osm-town';

type Point=[number,number];
const east:Point[]=[
  [8575.3,31.1],[8626.7,30.6],[8666.2,27.8],[8673.2,27.2],[8718.4,22.3],
  [8785.7,21.4],[8794.7,21.4],[8867.5,23.1],[8892.3,25.8],[8963.4,26.3],
  [8987.6,26.3],[9040.2,26.3],[9086.5,26.6],[9098.2,26.4],[9126.4,25.9],
  [9150.6,24.6],[9156.6,24.1],[9226.2,22.1],[9286.5,22.3],[9351,22.3],
  [9360,22.7],[9420,27.8],[9445.9,32.7],[9496.4,45.4],[9520,52],
  [9551.4,60.3],[9569.6,64.7],[9590,68.9],[9610,72.1],[9632,74.6],
  [9660,75.7],[9694.7,76.5],[9742.6,79.4],[9779.1,81],[9810.3,82],
];
const node=(s:number)=>east.find(p=>p[0]===s)![1];
const joined=new Set([8626.7,8666.2,8785.7,8794.7,8892.3,8963.4,8987.6,
  9098.2,9150.6,9156.6,9226.2,9286.5,9351,9445.9,9496.4]);

// Only widening the east street stranded the buildings on the wrong
// side of it, inside the simulated turnouts. Move the adjoining alleys,
// footprints and land use together, returning gently to the survey grid.
// Controls are the same junctions as above, measured before alignment.
const edgeOffset:Point[]=[
  [9248,0],[9286.5,3.1],[9351,3.6],[9420,9.1],[9445.9,14],[9496.4,25.9],
  [9551.4,39.1],[9569.6,42.1],[9632,44.5],[9679.7,39.6],[9694.7,34.1],
  [9742.6,33.7],[9779.1,20.2],[9810.3,9.8],[9821,7.6],[9927.9,8.2],
  [9973.6,23.5],[10032,22],[10190,0],
];
function shift(s:number,l:number) {
  if(l<8||l>=440||s<9248||s>10190)return 0;
  const i=edgeOffset.findIndex(p=>p[0]>s);
  if(i<1)return 0;
  const [a,u]=edgeOffset[i-1],[b,v]=edgeOffset[i];
  return (u+(s-a)/(b-a)*(v-u))*Math.min(1,(440-l)/334);
}
const move=(p:number[])=>p.map((value,i)=>i%2?value+shift(p[i-1],value):value);

// From the west entrance to the department store the survey alignment
// diverges from the straight station axis. Carry *both* sides of the
// avenue, the overhead deck and all connecting streets with it, instead
// of filling a false gap against the 2F walkway with detached houses.
// [survey station, shift, eastern edge of the uncompressed avenue].
const west=[
  [9883.9,0,-96.1],[9903.7,3.61,-99.7],[9921.8,10.4,-106],
  [9973.2,35.1,-130.8],[10014.1,54.2,-150.5],[10024.9,57.6,-154.4],
  [10045.3,57.4,-155.6],[10052.8,51.1,-143.5],[10076.6,39.5,-127.2],
  [10088.5,39.1,-123.9],[10143.6,38.6,-118],[10200,38.6,-118],
  [10366,0,-118],
];
function westShift(s:number,l:number){
  if(s<=9883.9||s>=10366||l>=-59||l<=-450)return 0;
  const i=west.findIndex(p=>p[0]>s),[a,y,k]=west[i-1],[b,z,t]=west[i];
  const f=(s-a)/(b-a),axis=k+(t-k)*f;
  return (y+(z-y)*f)*Math.min(1,(l+450)/260,(l+59)/(axis+59));
}
function slope(s:number,l:number){return shift(s,l)+westShift(s,l);}
function westLine(p:number[],step=2) {
  const points:number[]=[];
  for(let i=0;i<p.length;i+=step){
    const s=p[i],l=p[i+1];
    points.push(s,l+westShift(s,l));
    if(step===3)points.push(p[i+2]);
    if(i+step>=p.length||l>=-70||l<=-450)continue;
    const end=p[i+step],v=p[i+step+1];
    if(Math.max(end,s)<9884||Math.abs(end-s)<24)continue;
    // A straight projected edge through the inflection would leave a
    // strip of asphalt detached from its frontage. Only split long edges.
    const cut=west.filter(([x])=>x>Math.min(s,end)+5&&x<Math.max(s,end)-5);
    if(end<s)cut.reverse();
    for(const [x] of cut){
      const f=(x-s)/(end-s),u=l+(v-l)*f;
      points.push(x,u+westShift(x,u));
      if(step===3)points.push(p[i+2]+(p[i+5]-p[i+2])*f);
    }
  }
  return points;
}

// On the inside of the 375 m curve, several streets are projected to
// one point and then back across the gymnasium. Trace the side streets
// on the final tangent. Join their ends at the original road crossings.
function arenaStreets(roads:OsmData['roads']){
  const ring=roads.filter(row=>{
    const [a,b,c]=row[3] as number[];
    return !(a===9883.9&&[-135.3,-210.6,-165.7,-331.4,-298.5].includes(b)||
      a===9893.2&&b===-289.5&&c===9886||a===9608.1&&b===-228.6&&c===9715.3);
  });
  ring.push(
    [2,12,'',[9893.2,-345.9,9800,-348.2,9743.5,-349.2,9702,-350.6]],
    [3,5,'',[9893.2,-289.5,9800,-289.3,9743.5,-287.9,9575.1,-279.1]],
    [3,5,'',[9800,-348.2,9800,-289.3]],
    [3,5,'',[9743.5,-349.2,9743.5,-287.9,9748,-211.2,9742.3,-194.2]],
    [3,5,'',[9608.1,-228.6,9715.3,-219,9748,-211.2,9826,-204.3,9854,-203.6,9885.1,-203.4]],
    [3,5,'',[9854,-203.6,9852.4,-154.7,9850.2,-137.1]],
    [3,5,'',[9826,-204.3,9828.1,-166.9,9833.9,-153.8]],
    [3,5,'',[9884.5,-135.3,9883.9,-95.7,9927.2,-136,10005.4,-173.5,10005.2,-180.9]],
  );
  return ring;
}

export function alignNambaStreets(data:OsmData):OsmData {
  const roads=data.roads.map(row=>{
    const [cls,width,name]=row, raw=row[3] as number[];
    // Two separate ways across the south end of Shin-Imamiya.
    // Keep both axes. At their actual intersections with the flanking
    // streets, add explicit vertices for the stop lines and openings.
    if(name==='尼崎平野線'){
      if(raw[0]===8493.2)return [cls,11.9,name,
        [...raw.slice(0,6),8479.15,-13.2,8476.45,31.8,...raw.slice(6)]];
      if(raw[0]===8442)return [cls,11.9,name,
        [...raw.slice(0,4),8458.37,31.8,8461.59,-13.2,...raw.slice(4)]];
    }
    // Two halves of the eastern side street and the branch to the west
    // side of the station. Boundaries stay connected at the same points.
    if(raw[0]===8526.4&&raw[1]===341.2)
      return [cls,width,name,[...raw.slice(0,8),...east.filter(([s])=>s<=9445.9).flat()]];
    if(raw[0]===9810.3&&raw[1]===72.2&&raw[2]===9801.4)
      return [cls,width,name,east.filter(([s])=>s>=9445.9).reverse().flat()];
    // The other two streets share that first point. One runs north
    // along the station, the other turns towards the shops to the east.
    if(raw[0]===9810.3&&raw[2]===9806.1)
      return [cls,width,name,move([...raw.slice(0,-4),...raw.slice(-2)])];
    if(raw[0]===9429.1&&raw[1]===-188.4)
      return [cls,width,name,[...raw.slice(0,10),9794,-174.4,9819,-154.2,9837.9,-137.6,
              9855.4,-124.4,9870.4,-114.1,9883.9,-102.6]];
    if(raw[0]===10045.3&&raw[1]===-155.6&&raw[2]===10024.9)
      return [cls,width,name,[...raw.slice(0,8),9903.7,-99.7,9883.9,-96.1]];
    if(raw.at(-2)===9883.9&&raw.at(-1)===-80.2&&raw[0]===9893.2)
      return [cls,width,name,[...raw.slice(0,-2),9883.9,-96.1]];
    if(raw[0]===9883.9&&raw[1]===-80.2)
      return [cls,width,name,[9883.9,-96.1,9883.9,-69.6,9877.8,-60.3]];
    if(raw[0]===8478.8&&raw[1]===-8.2)
      return [cls,width,name,[8479.15,-13.2,8461.59,-13.2,8396,-13.2,8334,-9.6,...raw.slice(2)]];
    if(raw[0]===8476.7&&raw[1]===29.2)
      return [cls,width,name,[8476.45,31.8,8458.37,31.8,8396,31.8,8312,21.4,...raw.slice(2)]];
    // A collapsed link had left both the side streets and route 25
    // dangling. Use the surveyed ends of those streets as the corners.
    if(raw[0]===9084.9&&raw[1]===-80.1&&raw[2]===raw[0])
      return [2,9,'パークス通',[9084.9,-80.1,9068.6,-75,9010.1,-70.7,8961.8,-49.4]];
    if(raw[0]===9286.5&&raw[1]===19.2&&raw[2]===raw[0]) // collapsed underpass
      return [cls,width,name,[9286.2,-15,9286.5,node(9286.5)]];
    if(raw[0]===9150.6&&raw[1]===17.9) // avoid a 150-degree miter at the fork
      return [cls,width,name,[9150.6,node(9150.6),9151.7,-9.5,9154.2,-14.3]];
    const pts=move(raw);
    // East ends of the perpendicular streets must meet the realignment.
    for(const [s,l] of [[9632,30.1],[9779.1,60.8],[9742.6,31.5],[9810.3,72.2],
                        [9694.7,42.4],[9569.6,22.6],[9551.4,21.2]]){
      if(pts[0]===s&&pts[1]===l)pts[1]=node(s);
      if(pts.at(-2)===s&&pts.at(-1)===l)pts[pts.length-1]=node(s);
    }
    for(let i=0;i<pts.length;i+=2) {
      if(joined.has(raw[i])&&raw[i+1]>15&&raw[i+1]<26)pts[i+1]=node(pts[i]);
    }
    return [cls,width,name,pts];
  });
  // Two distinct carriageways, clear of the actual tree pits and the
  // curved end of the mall. Both meet the same transverse public road.
  roads.push([2,8.4,'パークス通',[9883.9,-90.2,9874,-99.7,9862,-107.9,9847,-115.7,
    9831,-126.3,9814.1,-141.2,9792.5,-158.3,9781.9,-166.8,9770,-167.9,
    9746,-169.8,9718.2,-175.4,9673.3,-185.5,9534.3,-188.4,9429.7,-179.2]]);
  roads.push([3,5,'',[9154.2,-14.3,9079.8,-14.9,8967,-13.2]]);
  const buildings=data.buildings.map(row=>{
    const [s,l,w,d,angle,...attributes]=row;
    const offset=slope(s,l);
    if(!offset || Math.max(w,d)>97)return row;
    const a=angle*Math.PI/180,delta=(slope(s+4,l)-slope(s-4,l))/8;
    const facing=Math.atan2(Math.sin(a)+delta*Math.cos(a),Math.cos(a));
    return [s,l+offset,w,d,facing*180/Math.PI,...attributes];
  });
  const areas=data.areas.map(([type,p])=>[type,westLine(move(p as number[]))]);
  // Remove a fold at the west approach while preserving the
  // endpoints and grade of the entire elevated loop.
  const highways=data.highways?.map(row=>{
    const pts=row[1] as number[],i=pts.indexOf(9838.5),j=pts.indexOf(9973.2);
    if(i<0||j<i||pts[i+1]!==-134.9||pts[j+1]!==-139.2)return row;
    const arc=[9854,-123.1,9866,-116.6,9879,-111.9,9892,-109.8,
               9905,-109.95,9918,-112.6,9932,-118,9952,-128.1];
    return [row[0],[...pts.slice(0,i+3),...arc.flatMap((x,k)=>k%2?[x,12]:[x]),...pts.slice(j)],...row.slice(2)];
  });
  const mapped=arenaStreets(roads).map(([c,w,n,p])=>{
    const line=westLine(p as number[]);
    // North of the last centred Namba track the official forecourt
    // plan replaces the old taxi loop. Midosuji runs west of the new
    // pedestrian area, turning by the southwest corner of the cinema.
    if(n==='御堂筋'&&line[0]===10143.6)
      line.unshift(10430,-85,10367,-78.1,10306,-69,10278,-65.5,10245,-62.5,
                   10226,-62.7,10213,-65.5,10199,-70.8,10179,-76.1);
    if(c===2&&w===11.6&&line[0]===10045.3&&line.at(-2)===10149)
      line.push(10199.3,-241.6,10271.3,-284.6,10341,-328);
    return [c,w,n,line];
  });
  // Side streets on the two sides of the elevated Hanshin route
  // return to the projected ends of なんば楽座 and 大里筋.
  mapped.push([3,5,'',[10213,-65.5,10203,-135,10199.3,-198.6,10199.3,-241.6]],
    [3,5,'',[10278,-65.5,10266,-136.3,10258,-182.7,10249,-229.3,10199.3,-198.6]],
    [3,5,'',[10199.3,-198.6,10173.3,-224.1,10199.3,-241.6]]);
  return {...data,roads:mapped,
      areas,buildings,highways:highways?.map(([w,p,...attrs])=>[w,westLine(p as number[],3),...attrs])};
}
