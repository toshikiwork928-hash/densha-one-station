// Resolve broad-phase contacts at Namba using the actual instanced ends.
// Only the old platform strip may occupy the last 4 cm of the 1.55 m
// test band. Check the new extension, handrails and visible trim too.
import assert from 'node:assert/strict';
import {Matrix4,Vector3,type InstancedMesh,type Mesh,type PlaneGeometry,type CylinderGeometry} from 'three';
import type {GameContext} from '../../src/core/context';
import {NAMBA_TRACKS} from '../../src/route/routes/namba';
import {PLATFORM_TOP,PLATFORM_EDGE,TURNOUT_EDGE} from '../../src/world/platform-level';

type P={s:number,l:number,h:number};
function atLimit(a:P,b:P,key:keyof P,bound:number):P{
  const t=(bound-a[key])/(b[key]-a[key]);
  return {s:a.s+t*(b.s-a.s),l:a.l+t*(b.l-a.l),h:a.h+t*(b.h-a.h)};
}

export function endTest(c:GameContext,canonical:GameContext){
  const axis=canonical.track.trackAt(9950); // common terminal straight
  const tracks=Object.values(NAMBA_TRACKS).sort((x,y)=>x-y);
  assert.equal(tracks.length,8);
  const eps=.003; // route-length float32 transforms
  const point=(v:Vector3):P=>{
    const x=v.x-axis.x,z=v.z-axis.z;
    return {s:9950+x*axis.rz-z*axis.rx,l:x*axis.rx+z*axis.rz,h:v.y-axis.y};
  };
  const matrix=new Matrix4(),v=new Vector3();
  const ends=new Set<number>();
  let closest=Infinity,extension=Infinity,raised=Infinity,front=Infinity;
  let triangles=0,sectionPoints=0,westEdge=-Infinity;
  c.scene.traverse(object=>{
    const mesh=object as InstancedMesh;
    if(!mesh.isInstancedMesh||!/^North_(Shell|Detail)_NM_(West|East|Nose)$/.test(mesh.name))return;
    const pos=mesh.geometry.attributes.position,idx=mesh.geometry.index;
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);
      matrix.premultiply(mesh.matrixWorld);
      const centre=point(v.setFromMatrixPosition(matrix));
      const deck=tracks.filter(x=>x<centre.l).length;
      const left=tracks[deck-1],right=tracks[deck];
      assert(Math.abs(centre.s-9788)<eps&&Math.abs(centre.h)<eps);
      if(mesh.name.startsWith('North_Shell')){
        assert(!ends.has(deck));ends.add(deck);
      }
      const clearance=(p:P)=>{
        // Signed distances keep a whole triangle in the same track gap.
        const gap=Math.min(deck===0?Infinity:p.l-left,deck===tracks.length?Infinity:right-p.l);
        closest=Math.min(closest,gap);
        front=Math.min(front,p.s);
        if(p.s<=9775+eps)extension=Math.min(extension,gap);
        if(p.h>=1.53-1e-6)raised=Math.min(raised,gap);
      };
      for(let k=0;k<(idx?.count??pos.count);k+=3){
        const face=[k,k+1,k+2].map(j=>point(v.fromBufferAttribute(pos,idx?idx.getX(j):j).applyMatrix4(matrix)));
        triangles++;
        for(const [j,p] of face.entries()){
          const q=face[(j+1)%3];
          clearance(p);
          if(deck===0&&Math.abs(p.h-PLATFORM_TOP)<eps&&Math.abs(q.h-PLATFORM_TOP)<eps&&
              (p.s-9780)*(q.s-9780)<0)
            westEdge=Math.max(westEdge,atLimit(p,q,'s',9780).l);
          // A sloping cut can cross an envelope even when both of its
          // original endpoints are outside the restricted half-space.
          for(const [key,x] of [['s',9775],['h',1.53]] as const){
            if((p[key]-x)*(q[key]-x)<0){
              clearance(atLimit(p,q,key,x));sectionPoints++;
            }
          }
        }
      }
    }
  });
  assert.equal(PLATFORM_TOP,1.51);
  assert.equal(PLATFORM_EDGE,1.51);
  assert.equal(TURNOUT_EDGE,1.55);
  assert(ends.size===9&&triangles>0&&sectionPoints>0);
  assert(front>9760&&front<9775&&Number.isFinite(raised));
  assert(closest>=PLATFORM_EDGE-eps&&closest<=PLATFORM_EDGE+eps,'join '+closest);
  assert(extension>=TURNOUT_EDGE-eps,'past old end '+extension);
  assert(raised>=1.9-eps,'above platform '+raised);
  // Test the actual mount against the taper and the back of its three
  // stripes, not an offset from the full-width boarding reference.
  assert(westEdge>-19.90&&westEdge<-19.85);
  let footed=0,grounded=0,westGap:number|null=null;
  for(const id of ['stopSigns','limitSigns'])for(const sign of c.scene.getObjectByName(id)!.children){
    const p=point(v.setFromMatrixPosition(sign.matrixWorld));
    if(p.s<9778||p.s>10032||Math.abs(p.l)>80)continue;
    const board=sign.children[0] as Mesh<PlaneGeometry>;
    const post=sign.children[1] as Mesh<CylinderGeometry>;
    const foot=post.position.y-post.geometry.parameters.height/2;
    const top=post.position.y+post.geometry.parameters.height/2;
    assert(Math.abs(top-(board.position.y-board.geometry.parameters.height/2))<eps);
    const west=p.l<=westEdge&&Math.abs(p.s-9780)<eps;
    if(west||p.s>=9788){
      assert(Math.abs(foot-PLATFORM_TOP)<eps);
      footed++;
    }else{assert(Math.abs(foot)<eps);grounded++}
    if(west){
      assert.equal(westGap,null);
      assert.equal(id,'stopSigns');
      assert.equal(board.position.y,2.2);
      westGap=westEdge-1.185-(p.l+board.geometry.parameters.width/2);
      assert(westGap>.12&&westGap<.16,'board on west stripe: '+westGap);
    }
  }
  assert(footed+grounded>0);
  assert.equal(westGap!==null,c.service?.id==='limited'&&c.route.stations.at(-1)?.name==='なんば');
  return {decks:ends.size,triangles,sectionPoints,closest,extension,raised,front,footed,grounded,westEdge,westGap};
}

// The stock diagnostic projects to a railway alignment via a local
// spatial hash. Some terminal tracks are more than 40 m from that axis.
// Cutting all 16 long edges directly avoids holes in the hash coverage.
export function longEdges(c:GameContext,canonical:GameContext){
  const axis=canonical.track.trackAt(9950);
  const tracks=Object.values(NAMBA_TRACKS).sort((a,b)=>a-b);
  const tris:P[][]=[];
  const v=new Vector3();
  c.scene.traverse(obj=>{
    const m=obj as import('three').Mesh;
    if(m.name!=='body'||m.parent?.name!=='station-board-canopy-なんば'||!m.isMesh)return;
    const pos=m.geometry.attributes.position,ix=m.geometry.index;
    function read(i:number):P{
      v.fromBufferAttribute(pos,ix?ix.getX(i):i).applyMatrix4(m.matrixWorld);
      const x=v.x-axis.x,z=v.z-axis.z;
      return {s:9950+x*axis.rz-z*axis.rx,l:x*axis.rx+z*axis.rz,h:v.y-axis.y};
    }
    for(let i=0;i<(ix?.count??pos.count);i+=3){
      const a=read(i);
      if(Math.abs(a.h-PLATFORM_TOP)>.003)continue;
      const face=[a,read(i+1),read(i+2)];
      if(face.every(p=>Math.abs(p.h-PLATFORM_TOP)<=.003))tris.push(face);
    }
  });
  let cuts=0,low=Infinity,high=-Infinity;
  // Compare the straight that exists in BOTH versions. endTest() cuts
  // every triangle on the other side of the new joint separately.
  for(let s=9788.073;s<10032;s+=.2){
    const spans:number[][]=[];
    for(const face of tris){
      const xs:number[]=[];
      for(let i=0;i<3;i++){
        const p=face[i],q=face[(i+1)%3];
        if((p.s>s)!==(q.s>s))xs.push(atLimit(p,q,'s',s).l);
      }
      if(xs.length)spans.push([Math.min(...xs),Math.max(...xs)]);
    }
    const platforms:number[][]=[];
    for(const [a,b] of spans.sort((x,y)=>x[0]-y[0])){
      const prev=platforms.at(-1);
      if(!prev||a-prev[1]>.003)platforms.push([a,b]);
      else prev[1]=Math.max(prev[1],b);
    }
    assert.equal(platforms.length,9,JSON.stringify({s,platforms,faces:tris.length}));
    for(const [i,t] of tracks.entries()){
      const a=t-platforms[i][1],b=platforms[i+1][0]-t;
      low=Math.min(low,a,b);high=Math.max(high,a,b);
    }
    cuts++;
  }
  assert(low>=PLATFORM_EDGE-.003&&high<=PLATFORM_EDGE+.003,JSON.stringify({low,high}));
  return {faces:tris.length,cuts,edges:cuts*tracks.length*2,low,high};
}
