import * as THREE from 'three';
import { FONT } from '../../core/config';
import { canvasTexture, cv } from './common';

const plane = new THREE.PlaneGeometry(1, 1);
const skin = new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({side: THREE.DoubleSide}));
const ray = new THREE.Raycaster();
const ink = new Map<string, THREE.MeshBasicMaterial>();

// RailFile 50506F orthographic side photographs for all six physical cars:
// outer aperture ~22 x 11 px on a ~1160 px body. 50506 and 50706 have
// distinct sign/door spacing. Mid-car shelves are measured from the door
// of each real car; apply the offsets to the existing shared mid-car door.
// https://railfile.jp/nankai/car/1994/09/50506.html
// https://railfile.jp/nankai/car/1994/09/50706.html
// The live LED photographed at Namba has a 2.35:1 illuminated aperture
// below the rounded dark bezel, with a blue upper 69% and red lower 31%.
// https://chachapien.livedoor.blog/archives/13345780.html
// https://yohei223-1000.hatenablog.jp/entry/20170308/p1
export function rapitSideDisplayLayout(length: number, head: boolean, nambaCab: boolean, physicalCar: number) {
  const center = head ? length * (nambaCab ? .809 : .877) : 1.10 + ({2:1.36,3:2.08,4:1.36,5:1.32}[physicalCar] ?? 1.36);
  return {z:center-length/2, y:3.35, width:.38, height:.195};
}

function material(label: string, dest: string, dark: boolean) {
  const suffix = /α/.test(label) ? 'α' : /β/.test(label) ? 'β' : '';
  const key = JSON.stringify([suffix,dest,dark]);
  const old=ink.get(key);
  if(old) return old;
  const W=258, H=132;
  const [atlas, g] = cv(W*2,H);
  const [_, screen] = cv(240,102);
  const text=(t:string, x:number, y:number, h:number, max:number, font=FONT, weight=700) => {
    screen.fillStyle='#f3f4f8';screen.textAlign='center';screen.textBaseline='middle';
    screen.font=`${weight} ${h}px ${font}`;screen.fillText(t,x,y,max);
  };
  const isAirport = /関西空港|関空/.test(dest), isNamba = /なんば|難波/.test(dest);
  for(const phase of [0,1]){
    g.save();g.translate(W*phase,0);
    g.fillStyle='#101420';g.beginPath();g.roundRect(1,3,W-2,H-6,23);g.fill();
    g.strokeStyle='#343b48';g.lineWidth=2;g.stroke();
    g.fillStyle='#050813';g.beginPath();g.roundRect(6,9,W-12,H-18,19);g.fill();
    if(!dark){
      // The labels are reproduced, not sampled from or embedded as a photo.
      screen.fillStyle='#162ecd';screen.fillRect(0,0,240,71);
      screen.fillStyle='#e01b36';screen.fillRect(0,71,240,31);
      if(!phase){
        text('ラピート'+suffix,120,35,54,230,FONT,600);
        text('Ltd.Exp. rapi:t'+(suffix?'-'+suffix:''),120,87,23,231,'Georgia, serif',700);
      } else if(isAirport){
        text('関西',44,26,44,80);text('空港',160,34,64,148);
        screen.fillStyle='#d9dce4';screen.fillRect(0,71,33,31);
        screen.fillStyle='#ffffff';screen.beginPath();
        screen.moveTo(16.5,75);screen.lineTo(18,85);screen.lineTo(28,91);screen.lineTo(28,94);
        screen.lineTo(18,91);screen.lineTo(18,96);screen.lineTo(21,99);screen.lineTo(12,99);
        screen.lineTo(15,96);screen.lineTo(15,91);screen.lineTo(5,94);screen.lineTo(5,91);
        screen.lineTo(15,85);screen.closePath();screen.fill();
        text('KANSAI-AIRPORT',135,86,22,200,'Arial, sans-serif',500);
      } else {
        text(isNamba?'なんば':dest,120,35,63,232,FONT,600);
        if(isNamba) text('なんば',120,87,25,223,FONT,500);
      }
      // Fine dot separation, modest alpha so it does not shimmer in motion.
      screen.fillStyle='rgba(0,0,25,.18)';
      for(let x=1;x<240;x+=3)screen.fillRect(x,0,.65,102);
      for(let y=1;y<102;y+=3)screen.fillRect(0,y,240,.65);
      g.beginPath();g.roundRect(9,15,240,102,16);g.clip();
      g.drawImage(screen.canvas,9,15);
    }
    g.restore();
  }
  const map=canvasTexture(atlas,true);
  map.repeat.x=.5;
  const m=new THREE.MeshBasicMaterial({map, alphaTest:.5, toneMapped:false});
  ink.set(key,m);
  return m;
}

export function addRapitSideDisplays(body:THREE.Group,shell:THREE.BufferGeometry,length:number,head:boolean,nambaCab:boolean,physicalCar:number,label:string,dest:string,dark=false){
  const {z,y,width,height}=rapitSideDisplayLayout(length,head,nambaCab,physicalCar);
  const m=material(label,dest,dark);
  skin.geometry=shell;
  for(const side of [-1,1]){
    const profile=(dy:number)=>{
      ray.ray.origin.set(3*side,y+dy,z);ray.ray.direction.set(-side,0,0);
      return ray.intersectObject(skin,false)[0]?.point.x;
    };
    const lo=profile(-height/2), hi=profile(height/2),mid=profile(0);
    if(lo===undefined||hi===undefined||mid===undefined)continue;
    // The display lies on the slanted shoulder, rather than hovering
    // vertically outside the skin at the widest sampled cross-section.
    const tilt=Math.atan2((lo-hi)*side,height);
    const curved=Math.max(0, (mid-(lo+hi)*.5)*side);
    const display=new THREE.Mesh(plane,m);
    display.name='rapit-side-display';
    display.rotation.set(-tilt,side*Math.PI/2,0,'YXZ');
    display.scale.set(width,Math.hypot(height,hi-lo),1);
    display.position.set((lo+hi)*.5+side*(curved+.0025),y,z);
    if(!dark)display.onBeforeRender=()=>{m.map!.offset.x=performance.now()%9000>=3900?.5:0;};
    body.add(display);
  }
}
