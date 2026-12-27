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

export function alignNambaStreets(data:OsmData):OsmData {
  const roads=data.roads.map(row=>{
    const [cls,width,name]=row, raw=row[3] as number[];
    // Two halves of the eastern side street and the branch to the west
    // side of the station. Boundaries stay connected at the same points.
    if(raw[0]===8526.4&&raw[1]===341.2)
      return [cls,width,name,[...raw.slice(0,8),...east.filter(([s])=>s<=9445.9).flat()]];
    if(raw[0]===9810.3&&raw[1]===72.2)
      return [cls,width,name,east.filter(([s])=>s>=9445.9).reverse().flat()];
    if(raw[0]===8478.8&&raw[1]===-8.2)
      return [cls,width,name,[8478.8,-13.2,8396,-13.2,8334,-9.6,...raw.slice(2)]];
    if(raw[0]===8476.7&&raw[1]===29.2)
      return [cls,width,name,[8476.7,31.8,8396,31.8,8312,21.4,...raw.slice(2)]];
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
  roads.push([3,5,'',[9154.2,-14.3,9079.8,-14.9,8967,-13.2]]);
  const buildings=data.buildings.map(row=>{
    const [s,l,w,d,angle,...attributes]=row;
    const offset=shift(s,l);
    if(!offset || Math.max(w,d)>97)return row;
    const a=angle*Math.PI/180,delta=(shift(s+4,l)-shift(s-4,l))/8;
    const facing=Math.atan2(Math.sin(a)+delta*Math.cos(a),Math.cos(a));
    return [s,l+offset,w,d,facing*180/Math.PI,...attributes];
  });
  const areas=data.areas.map(([type,p])=>[type,move(p as number[])]);
  return {...data,roads,areas,buildings};
}
