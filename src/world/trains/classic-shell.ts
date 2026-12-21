// 7100/6300 standard nose profile, not an adapted 8300 shell. The physical
// plane down the steel bodyside and the real radius around the cab corner are
// deliberately independent. Both sheet boundaries are sampled at the same seam.
import * as T from 'three';
import { classicGangwayInset, classicWaistSetback, curve6300Z, fold7100Z, fold7100Corner, CORNER_7100_R, SECTION_7100, lower7100CrownY } from './c7100-cab';
import { CLASSIC_WINDSCREENS, classicSideWindows, type ClassicWindow } from './classic-windows';
import { Y0 } from './common';

const TOP=3.84, HALF=1.45;
const clamp=(n:number)=>T.MathUtils.clamp(n,0,1);
const S=(x:number)=>{const v=clamp(x);return v*v*(3-2*v);};
const distinct=(a:number[])=>Array.from(new Set(a.map(x=>Math.round(x*100000)/100000))).sort((m,n)=>m-n);

// Monotone Hermite interpolation: no corner bulge beyond the photo-derived
// cross-section and no ripple through the long, flat steel side wall.
export function classicSectionWidth(y:number):number{
  const a=SECTION_7100, slopes=a.slice(1).map(([x,b],i)=>(x-a[i][0])/(b-a[i][1]));
  let i=a.findIndex(([,b])=>b>=y)-1;
  i=T.MathUtils.clamp(i<0?(y<=Y0?0:a.length-2):i,0,a.length-2);
  if(y<=Y0)return a[0][0];if(y>=TOP)return 0;
  const [x0,y0]=a[i],[x1,y1]=a[i+1], h=y1-y0,t=clamp((y-y0)/h);
  const sec=(j:number)=>j===0?slopes[0]:j===a.length-1?slopes.at(-1)!:
    slopes[j-1]*slopes[j]<=0?0:2/(1/slopes[j-1]+1/slopes[j]);
  return (2*t*t*t-3*t*t+1)*x0+(t*t*t-2*t*t+t)*h*sec(i)
    +(-2*t*t*t+3*t*t)*x1+(t*t*t-t*t)*h*sec(i+1);
}

/** Rounded opening with an actual face setback, leaving a shallow metal return. */
function recess(w:ClassicWindow,u:number,y:number):number{
  const h=(w.top-w.bottom)/2,wc=(w.top+w.bottom)/2,r=w.radius;
  const x=Math.abs(u-w.centre)-(w.half-r),z=Math.abs(y-wc)-(h-r);
  const d=Math.hypot(Math.max(0,x),Math.max(0,z))+Math.min(0,Math.max(x,z))-r;
  return d>=.004?0:S((.004-d)/.027);
}
export function classicWindshieldDepth(x:number,y:number){
  for(const f of CLASSIC_WINDSCREENS){
    const d=recess(f,x,y);
    if(d)return .037*d;
  }
  return 0;
}

type Grid={xyz:number[];uv:number[];tris:number[]; groups?:number;};
const grid=():Grid=>({xyz:[],uv:[],tris:[]});
const add=(g:Grid,x:number,y:number,z:number,u:number,v:number)=>{
  g.xyz.push(x,y,z);g.uv.push(u,v);return g.xyz.length/3-1;
};
function quad(g:Grid,a:number,b:number,c:number,d:number,flip=false){
  g.tris.push(...(flip?[a,c,b,b,c,d]:[a,b,c,b,d,c]));
}
function finish(g:Grid,steel:boolean){
  // Shared original surface/texture parameterisation; lower the 7100 crown
  // in world metres, not UV space. Compute lighting normals after deformation.
  if(!steel) for(let i=1;i<g.xyz.length;i+=3)g.xyz[i]=lower7100CrownY(g.xyz[i]);
  const mesh=new T.BufferGeometry();
  mesh.setAttribute('position',new T.Float32BufferAttribute(g.xyz,3));
  mesh.setAttribute('uv',new T.Float32BufferAttribute(g.uv,2));
  mesh.setIndex(g.tris);mesh.computeVertexNormals();
  if(g.groups!==undefined){
    mesh.addGroup(0,g.groups,0); mesh.addGroup(g.groups,g.tris.length-g.groups,1);
  }
  return mesh;
}

/**
 * The top shoulder is drawn back more than the window-height plane. A second
 * radius down by the blue band lets the cheek actually continue into the side.
 * The long side is still straight, and the side window stations do not move.
 */
function cornerProfile(y:number,steel:boolean){
  const cheek=1-S((y-1.94)/.285),shoulder=S((y-2.99)/.29);
  const width=classicSectionWidth(y);
  return {width,inset:((steel?.238:.218)+.085*cheek+.086*shoulder)*S(width/.80),
    depth:(steel?.221+.071*S((y-1.95)/.23):.292)+.049*shoulder,drop:.126*S((y-3.11)/.73)};
}
function crownSetback(x:number,y:number,steel:boolean){
  // Keep the apertures/lamp seats. The space above/beside them is the formed
  // part of the roof, and has real longitudinal depth (not a brightness stripe).
  return curve6300Z(x,y,0)+classicWaistSetback(x,y,steel)
    + .080*S((y-3.12)/.52)*S((Math.abs(x)-.43)/.73)
    + .063*S((y-3.63)/.21);
}
function closeSample(y:number,t:number,zf:number,steel:boolean){
  // The rolled corner meets the folded plane at t=0 and the flat side at π/2.
  if(!steel){
    const full=classicSectionWidth(y), radius=CORNER_7100_R*S(full/.78),drop=.115*S((y-3.14)/.70);
    const f=fold7100Corner(full,radius);
    const theta=f.alpha+(Math.PI/2-f.alpha)*t/(Math.PI/2);
    const x=f.centerX+radius*Math.sin(theta),cy=y-drop*Math.cos(t);
    const crown=.20*S((y-3.35)/.49)*(1-S(full/.78));
    const z=zf+f.endZ-radius*Math.cos(theta)+crown*(1-Math.cos(t));
    return {x,y:cy,z};
  }
  const {width,inset,depth,drop}=cornerProfile(y,steel);
  const c=Math.cos(t), x=width-inset+inset*Math.sin(t),cy=y-drop*c;
  return {x,y:cy,z:zf+depth*(1-c)+crownSetback(x,cy,steel)*c};
}
export function classicNoseSurfaceAt(x:number,y:number,zf:number): { z:number; angle:number } {
  const {width,inset}=cornerProfile(y,true), edge=width-inset;
  const angle=Math.asin(clamp((Math.abs(x)-edge)/(inset||1)));
  return {z:Math.abs(x)<=edge?zf+crownSetback(x,y,true):closeSample(y,angle,zf,true).z,angle};
}
const rowsFor=(windows:readonly ClassicWindow[],steel:boolean)=>distinct([
  ...SECTION_7100.map(([,y])=>y),1.2,1.4,1.65,1.85,2.14,2.36,2.58,2.83,3.07,
  ...(steel?[3.16,3.22,3.30,3.35,3.47,3.55,3.65]:[]),3.78,3.80,3.814,3.836,3.839,
  ...windows.flatMap(w=>[w.bottom-.004,w.bottom+.032,
    w.top-.032,w.top+.004]),
]);

export function classicShell(length:number,head:boolean,steel:boolean){
  const zf=-length/2,v=(y:number)=>(y-Y0)/(TOP-Y0), shell=grid();
  const sideWindows=classicSideWindows(length,head,true,steel).filter(w=>w.kind==='saloon'||w.kind==='crew');
  const ySide=rowsFor(sideWindows,steel), ys=head?distinct([...ySide,...rowsFor(CLASSIC_WINDSCREENS,steel)]):ySide;
  const sideStart=head?zf+(steel?.341:fold7100Corner(HALF,CORNER_7100_R).endZ):zf, ARC=steel?14:11;
  const stations=distinct([sideStart,-zf,
    ...sideWindows.flatMap(w=>[-1,1].flatMap(s=>[w.centre+s*(w.half+.005),w.centre+s*(w.half-.046)])),
  ]).filter(z=>z>=sideStart-1e-4&&z<=-zf+1e-4);
  const faceSeam:number[][]=[[],[]];
  for(const [n,side] of [1,-1].entries()){
    const lines:number[][]=[];
    if(head)for(let j=0;j<ARC;j++){
      const theta=j*Math.PI/(2*ARC);
      const line=ys.map(y=>{
        const p=closeSample(y,theta,zf,steel);return add(shell,side*p.x,p.y,p.z,(p.z-zf)/length,v(p.y));
      });
      if(j===0)faceSeam[n]=line;
      lines.push(line);
    }
    for(let i=0;i<stations.length;i++)lines.push(ys.map(y=>{
      const z=head&&i===0?closeSample(y,Math.PI/2,zf,steel).z:stations[i];
      let dept=0;
      // Passenger leaves are switched by setDoors(); no fixed geometry in
      // their swept doorway. Only the non-moving panes are physically set in.
      for(const w of sideWindows){const d=recess(w,z,y);if(d){dept=.021*d;break;}}
      return add(shell,side*(classicSectionWidth(y)-dept),y,z,(z-zf)/length,v(y));
    }));
    for(let r=1;r<ys.length;r++){
      const corner=head?ARC:0;
      for(let j=1;j<=corner;j++)
        quad(shell,lines[j-1][r-1],lines[j-1][r],lines[j][r-1],lines[j][r],side<0);
      if(ys[r]<=2.005 || ys[r-1]>=2.905){
        // No glass cut or bulge in this band. A whole straight side span is
        // one strip, not every window column extended pointlessly through it.
        const end=lines.length-1;
        quad(shell,lines[corner][r-1],lines[corner][r],lines[end][r-1],lines[end][r],side<0);
      }else for(let j=corner+1;j<lines.length;j++)
        quad(shell,lines[j-1][r-1],lines[j-1][r],lines[j][r-1],lines[j][r],side<0);
    }
    if(side>0)shell.groups=shell.tris.length;
  }
  const g=finish(shell,steel);
  if(!head)return {shell:g};

  const cap=grid(), widthColumns=distinct([
    -HALF,-1.305,-1.17,-.95,-.69,...(steel?[-.471,-.43,-.39,0,.39,.43,.471]:[-.46,0,.46]),.69,.95,1.17,1.305,HALF,
    ...CLASSIC_WINDSCREENS.flatMap(w=>[-1,1].flatMap(s=>[
      w.centre+s*(w.half+.005),w.centre+s*(w.half-.018),w.centre+s*(w.half-w.radius)
    ])),
  ]);
  const capRows=ys.map(y=>{
    const edge=closeSample(y,0,zf,steel);
    return widthColumns.map(px=>{
      const x=T.MathUtils.clamp(px,-edge.x,edge.x);
      const z=steel?zf+crownSetback(x,edge.y,true)+classicWindshieldDepth(x,edge.y)+classicGangwayInset(x,edge.y)
        :fold7100Z(x,edge.y,zf)+classicWindshieldDepth(x,edge.y);
      return add(cap,x,edge.y,z,(HALF-x)/(2*HALF),v(edge.y));
    });
  });
  // Split normals at the two folds without adding more triangle strips.
  // Each wing keeps its own edge, the middle panel gets coincident vertices.
  const middle = steel ? [] : capRows.map(row => {
    const copy = row.slice();
    for (const x of [-.46, .46]) {
      const j = widthColumns.indexOf(x), i = row[j];
      copy[j] = add(cap, cap.xyz[3*i], cap.xyz[3*i+1], cap.xyz[3*i+2], cap.uv[2*i], cap.uv[2*i+1]);
    }
    return copy;
  });
  for(let r=1;r<ys.length;r++)for(let j=1;j<widthColumns.length;j++){
    const rows = !steel && widthColumns[j-1] >= -.46 && widthColumns[j] <= .46 ? middle : capRows;
    const a=rows[r-1][j-1],b=rows[r][j-1],c=rows[r-1][j],d=rows[r][j];
    if(cap.xyz[c*3]-cap.xyz[a*3]<1e-6 && cap.xyz[d*3]-cap.xyz[b*3]<1e-6)continue;
    quad(cap,a,b,c,d);
  }
  const f=finish(cap,steel), sn=g.getAttribute('normal'),fn=f.getAttribute('normal');
  // Same corner coordinate and tangent from both paint sheets. Clamp-created
  // duplicates at the cap edge get the corner normal too, preventing a glint seam.
  const norm=new T.Vector3(),step=new T.Vector3();
  for(let r=0;r<ys.length;r++){
    const edge=closeSample(ys[r],0,zf,steel);
    for(const [n,side] of [1,-1].entries()){
      const sv=faceSeam[n][r];
      norm.fromBufferAttribute(sn,sv);
      let k=side===1?widthColumns.length-1:0, fk=capRows[r][k];
      const advance=side===1?-1:1;
      while(fn.getX(fk)===0&&fn.getY(fk)===0&&fn.getZ(fk)===0&&side*cap.xyz[fk*3]>=edge.x-1e-6){
        const next=k+advance;if(next<0||next>=widthColumns.length)break;
        k=next;fk=capRows[r][k];
      }
      step.fromBufferAttribute(fn,fk); norm.add(step).normalize();
      sn.setXYZ(sv,norm.x,norm.y,norm.z);
      for(let j=0;j<widthColumns.length;j++){
        const i=capRows[r][j];
        if(side*cap.xyz[i*3]>=edge.x-1e-6)fn.setXYZ(i,norm.x,norm.y,norm.z);
      }
    }
  }
  return {shell:g,face:f};
}
