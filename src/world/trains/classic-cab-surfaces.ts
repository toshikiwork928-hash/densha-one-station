// 7100s Keep the original physical controls and radio/indicator functions.
// These are the visible mounting shelves, exposed air line and frame returns
// observed on the separate-handle analogue cab, not extra switches or dials.
import * as T from 'three';
import { GeoBatch, M, P, basePart } from '../batch';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export function classic7100Sill(root:T.Group,sill:number,wall:number){
  const shell=new T.Group();shell.name='7100-cab-sill-detail';root.add(shell);
  const painted=new GeoBatch(), fittings=new GeoBatch();
  const powder=new T.Color(wall).lerp(new T.Color(0x7c8381),.22).getHex();
  // The shallow ledge reads as bent painted steel, with a straight return.
  const ledge=new RoundedBoxGeometry(1.245,.041,.207,2,.011);
  painted.add('metal',basePart(ledge),M(-.815,sill-.092,-1.20),powder);
  ledge.dispose();
  painted.add('metal',P.box,M(-.819,sill-.113,-1.083,0,1.173,.041,.016),0xb0b2ab);
  painted.add('metal',P.box,M(-.812,sill-.148,-1.075,0,1.12,.021,.017),0x525750);
  for(const x of [-1.36,-1.285,-.40,-.254])
    fittings.add('metal',P.cyl6,M(x,sill-.057,-1.127,0,.013,.008,.013),0x7d7b70);
  // Source photo shows metal cocks and visible pneumatic tube below the left
  // window. These stay behind the glass and outside the rail/signal sight line.
  const path=new T.CatmullRomCurve3([
    [-1.36,sill-.19,-1.159],[-1.333,sill+.067,-1.208],[-1.279,sill+.127,-1.201],
    [-1.179,sill+.110,-1.201],[-1.106,sill+.040,-1.189],[-1.009,sill+.046,-1.199],
  ].map(a=>new T.Vector3().fromArray(a)),false,'centripetal');
  const tube=new T.TubeGeometry(path,22,.006,6,false);
  fittings.add('metal',basePart(tube),M(0,0,0),0x393b36);
  tube.dispose();
  for(const [x,y] of [[-1.365,sill-.174],[-1.011,sill+.044]]){
    fittings.add('metal',P.cyl6,M(x,y,-1.19,0,.036,.044,.036),0xa49a82);
    fittings.add('metal',P.cyl6,M(x,y+.024,-1.19,0,.041,.010,.041),0xbbad91);
  }
  fittings.build({metal:new T.MeshStandardMaterial({vertexColors:true,roughness:.49,metalness:.30})},shell);
  painted.build({metal:new T.MeshPhysicalMaterial({vertexColors:true,roughness:.62,metalness:.07,clearcoat:.24,clearcoatRoughness:.37})},shell);
}
