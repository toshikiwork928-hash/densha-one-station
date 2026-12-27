// The new Blender surfaces take the place of specific OSM fills. Keep
// those original polygons in the offline data for the missing-GLB path.
import type { GameContext } from '../../core/context';
import type { OsmData } from '../osm-town';
import { hasNorthPart } from './field';
import { terminalSection, type TerminalPart } from './namba';
import emiSite from './emi-site.json';

interface Parcel {
  asset: TerminalPart;
  lots: number[][];
  // One vertex identifies each polygon even when it is reversed.
  anchors: number[][];
}

const parcels:Parcel[]=[
  {
    asset:'NM_Nipponbashi',
    lots:[[9294,9353,27,158],[9353,9421,84,155]],
    anchors:[[9294.3,30]],
  },
  {
    asset:'NM_Honmachi',
    lots:[[8553,8604,-37.21,-19.68],[8609,8635.22,-49.13,-17.82]],
    anchors:[],
  },
  {
    asset:'NM_TileSite',
    lots:[[8582,8669,34.34,69.6],[8600,8676,69.5,99.7],[8622,8676,99.6,121.5]],
    anchors:[],
  },
  {
    asset:'NM_HanazonoWest',
    lots:[[8396,8461,-94.8,-37.4],[8441,8463,-134.8,-104.5]],
    anchors:[],
  },
  {
    asset:'NM_SouthCourt',
    lots:[[8344,8399,-60,-20]],
    anchors:[],
  },
  {
    asset:'NM_WestSquare',
    lots:[[8489,8519,-90.5,-35.1]],
    anchors:[[8517.6,-48.3]],
  },
  {
    asset:'NM_Inns',
    lots:[[8479,8510,26,97]],
    anchors:[],
  },
  {
    asset:'NM_Airin',
    lots:[[8386,8450,36.31,71.1]],
    anchors:[],
  },
  {
    asset:'NM_Hanazono',
    lots:[[8416.5,8457,-36.82,-18.21]],
    anchors:[],
  },
  {
    asset:'NM_Arena',
    lots:[[9690,9884,-342,-118],[9608,9691,-309,-201]],
    anchors:[],
  },
  {
    asset:'NM_SkyO',
    lots:[[9992,10092,-68,-31]],
    anchors:[],
  },
  {
    asset:'NM_Approach',
    lots:[[9859,9893,-93,-51],[9893,10047,-90,-50],[10047,10089,-80,-53]],
    anchors:[],
  },
  {
    asset:'NM_Lawn',
    lots:[[8543,8581,92,227],[8580,8610,109,209],[8609,8630,138,190]],
    anchors:[[8595.3,226.6]],
  },
  {
    asset:'NM_Junction',
    lots:[
      [9109,9148,-46,-18],[9121,9141,-66,-46],
      [9088,9102,-65,-23.5],[9074,9082,-66,-20],
      [9036,9068,-64,-39],[9103,9137,30,50],
    ],
    anchors:[[9110.9,-68.3],[9079.7,-63],[9068.2,-34.1],[9154.8,35.5]],
  },
  {
    asset:'NM_Display',
    lots:[[9288,9441,-103,-5]],
    anchors:[[9351.5,-102.7],[9429.5,-88.1],[9302.8,-68.5]],
  },
  {
    asset:'NM_Shikitsu',
    lots:[[9146,9204,-77,-16],[9201,9255,-98,-10],[9254,9282,-112,-10]],
    anchors:[],
  },
  {
    asset:'NM_Square',
    lots:[[9444,9553,-99,-7],[9436,9533,-175,-99]],
    anchors:[],
  },
  {
    asset:'NM_Promenade',
    lots:[[9541,9555,-180,-134]],
    anchors:[[9784.1,-88.8],[9849,-79.8],[9873.4,-67.8],[9811,-94.6]],
  },
  {
    asset:'NM_Grounds',
    lots:[
      [8770,8884,-124,-21],[8758,8771,-111,-41],
      [8800,8840,27,79],[8839,8902,27,99],
      [8684,8719,-78,-20],
    ],
    anchors:[
      [8771.4,-40.7],[8852.4,-93.7],[8838,53.4],[8830.4,26.9],
      [8893.6,45],[8704.5,-69.5],[8696.5,-76.5],
    ],
  },
];

export function terminalLots(ctx:GameContext,data:OsmData) {
  const frame=terminalSection(ctx.route);
  if (!frame) return {data,reserves:[],emi:[]};
  const {mapS,mapL}=frame;
  const active=parcels.filter(p=>hasNorthPart(ctx.scene,p.asset));
  // Former Emi Elementary School. Use the same fence as the Blender
  // surface. The old school was removed, but the parcel isn't housing.
  const emi=active.some(p=>p.asset==='NM_Grounds')
    ? emiSite.flatMap(([x,y])=>[mapS(8800+y),mapL(x)]) : [];
  const reserves=active.flatMap(p=>p.lots.map(([s0,s1,l0,l1])=>{
    const a=mapS(s0),b=mapS(s1),c=mapL(l0),d=mapL(l1);
    return {from:Math.min(a,b),to:Math.max(a,b),lat0:Math.min(c,d),lat1:Math.max(c,d),keepRoads:true};
  }));
  const anchors=active.flatMap(p=>p.anchors.map(([s,l])=>[mapS(s),mapL(l)]));
  if (!anchors.length) return {data,reserves,emi};
  const areas=data.areas.filter(([,coords])=>{
    const points=coords as number[];
    return !anchors.some(([s,l])=>points.some((v,i)=>i%2===0&&Math.abs(v-s)<.001&&Math.abs(points[i+1]-l)<.001));
  });
  return {data:{...data,areas},reserves,emi};
}
