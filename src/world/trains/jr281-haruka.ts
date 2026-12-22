import { addIntercarGangways, type GangwayCar } from './intercar-gangways';
import { animatePassengerDoors } from './door-motion';
// Only the AI 281-series (6 + 3). The airport path, motion and timetable are
// still selected by airport-jr-plan; the 225 remains on jr-airport's own path.
import * as THREE from 'three';
import { JR_CAR_LENGTH } from '../airport-jr-plan';
import { registerSceneryCar, type TrainCar } from '../train-models';
import { envMap, type SheetMaps } from './common';
import { add281Lettering, hardware281, nose281, shell281, type Mode281 } from './jr281-shape';
import { cab281, paint281Face, paint281Side, pan281, variant281 } from './jr281-skin';

export function createHaruka281(toKix:boolean,renderer:THREE.WebGLRenderer) {
  const group=new THREE.Group();group.name='oncoming-jr-haruka';
  const materials=new Map<string,THREE.MeshStandardMaterial>();
  const castRoof=new Map<string,THREE.Group>();
  const env=envMap(renderer);
  let night=.0;
  function paint(id:string,create:()=>SheetMaps){
    let material=materials.get(id);
    if(!material){
      const s=create();
      material=new THREE.MeshPhysicalMaterial({
        map:s.map,metalnessMap:s.rm,roughnessMap:s.rm,metalness:1,roughness:1,
        clearcoat:.26,clearcoatRoughness:.33,envMap:env,envMapIntensity:.85-night*.56,
        emissiveMap:s.emissive,emissive:0xffebcd,emissiveIntensity:night*.79,
      });
      material.userData.passengerDoors=s.passengerDoors;
      materials.set(id,material);
    }
    return material;
  }
  const faceMat=paint('face',paint281Face);
  const shapes={cab:shell281(true),mid:shell281(false)};
  const cars:TrainCar[]=[], gangways:GangwayCar[]=[];
  for(let i=0;i<9;i++){
    const no=toKix?9-i:1+i, id=variant281(no).name;
    const cab=cab281(no),pan=pan281(no);
    const kyotoNose=no===1||no===7;
    const flip=cab?(toKix===kyotoNose):toKix;
    const mode:Mode281=i===0?'head':i===8?'tail':cab?'joint':'mid';
    const object=new THREE.Group(),body=new THREE.Group();
    object.name='jr281-'+no;object.userData={physicalNumber:no,vehicleNumber:id,direction:kyotoNose?'kyoto':cab?'kix':undefined,pan,cab,mode};
    if(flip)body.rotation.y=Math.PI;
    const side=(open:boolean)=>paint(no+':'+open,()=>paint281Side(no,open));
    const closed=side(false), shell=new THREE.Mesh(cab?shapes.cab:shapes.mid,[closed,closed]);
    shell.name='train-shell';body.add(shell);
    if(cab) {
      const nose=new THREE.Mesh(nose281(),faceMat);nose.name='haruka-281-formed-front';body.add(nose);
    }
    const key=[cab,pan,mode].join('/');
    if(!castRoof.has(key))castRoof.set(key,hardware281(cab,pan,mode));
    body.add(castRoof.get(key)!.clone());
    add281Lettering(body,no);
    object.add(body);group.add(object);
    cars.push({object,length:JR_CAR_LENGTH,setDoors:animatePassengerDoors(shell,closed,()=>side(true),flip)});
    gangways.push({object,length:JR_CAR_LENGTH,family:'jr281',frontCab:cab&&!flip,rearCab:cab&&flip});
  }
  addIntercarGangways(gangways);
  for (const c of cars) registerSceneryCar(c.object);
  return {cars,group,lights(k:number){
    night=k;
    for(const m of materials.values()){m.emissiveIntensity=k*.79;m.envMapIntensity=.85-k*.56;}
  }};
}
