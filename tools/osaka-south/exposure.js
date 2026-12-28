// Count the new lots that actually reach the unobstructed canvas. A
// submitted draw or a projected box alone is not evidence of visibility.
// Run on frozen colour passes, outside timing and normal comparisons.
async (test=null) => {
  const c=test?.ctx??window.__densha, camera=c.camera, renderer=c.renderer;
  const gl=renderer.getContext(), w=gl.drawingBufferWidth, h=gl.drawingBufferHeight;
  const mod=performance.getEntriesByType('resource').map(e=>e.name).find(s=>s.includes('/deps/three.js'));
  const {ShaderMaterial,Matrix4,Vector3}=test?.three??await import(mod);
  const track=test?.track??(await import('/src/world/namba-frame.ts')).nambaFrame(c).track;
  const plan=test?.plan??(await import('/src/world/field/osaka-south-lots.json')).default;
  if(renderer.getRenderTarget()||gl.isContextLost())throw Error('no colour buffer');
  const lots=new Map();
  for(const [id,[s,l,,,,,,kind]] of plan.sites.entries()){
    const pos=track.at(s,l,0);
    if(!lots.has(kind))lots.set(kind,[]);
    lots.get(kind).push([id,pos.x,pos.z]);
  }
  const matrices=new Matrix4(), center=new Vector3();
  const tags=[], markers=new Map();
  c.scene.traverseVisible(o=>{
    if(!o.isInstancedMesh||!o.count||!/^osaka-(Shell|Detail)_OS_/.test(o.name))return;
    const k=plan.names.indexOf(o.name.split('_OS_')[1]);
    const [x0,,z0,x1,,z1]=plan.bounds[k], m=o.material;
    if(m.transparent||m.alphaTest||!m.depthTest||!m.depthWrite||!m.colorWrite)
      throw Error('non-opaque building '+o.name);
    const offset=tags.length;
    const drawn=new Set();
    for(let i=0;i<o.count;i++){
      o.getMatrixAt(i,matrices);
      center.set((x0+x1)/2,0,(z0+z1)/2).applyMatrix4(matrices).applyMatrix4(o.matrixWorld);
      const a=lots.get(k).filter(([,x,z])=>Math.hypot(center.x-x,center.z-z)<.01);
      if(a.length!==1||drawn.has(a[0][0]))throw Error('unknown or duplicate lot '+o.name);
      const id=a[0][0];
      tags.push([id,+o.name.startsWith('osaka-Detail_')]);
      drawn.add(id);
    }
    // Two exact RGB signatures. Ignore partially transparent foreground,
    // faded edges and pixels that cannot be assigned unambiguously.
    const shader=new ShaderMaterial({
      side:m.side,depthFunc:m.depthFunc,
      uniforms:{offset:{value:offset},show:{value:0}},
      vertexShader:`
        #include <common>
        #include <logdepthbuf_pars_vertex>
        uniform float offset;
        flat varying vec2 label;
        void main(){
          float id=offset+float(gl_InstanceID);
          label=vec2(mod(id,64.0),floor(id/64.0))*4.0+2.0;
          vec3 transformed=position;
          #include <project_vertex>
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader:`
        #include <logdepthbuf_pars_fragment>
        uniform float show;
        flat varying vec2 label;
        void main(){
          #include <logdepthbuf_fragment>
          gl_FragColor=vec4(vec3(label/255.0,1.0)*show,1.0);
        }`
    });
    markers.set(o,shader);
  });
  if(tags.length>=4096)throw Error('label overflow');
  const saved=renderer.renderBufferDirect;
  const passes=[];
  function frame(){
    const pixels=new Uint8Array(w*h*4);
    (test?.render??window.nambaRender).call(renderer,c.scene,camera);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('readback failed');
    const {calls,triangles}=renderer.info.render;
    passes.push([calls,triangles]);
    return pixels;
  }
  const before=frame();
  let dark,light;
  try{
    renderer.renderBufferDirect=function(eye,scene,g,m,o,...tail){
      const marker=eye===camera&&scene===c.scene?markers.get(o):null;
      return saved.call(this,eye,scene,g,marker||m,o,...tail);
    };
    dark=frame();
    for(const shader of markers.values())shader.uniforms.show.value=1;
    light=frame();
  }finally{
    renderer.renderBufferDirect=saved;
    for(const shader of markers.values())shader.dispose();
  }
  const after=frame();
  if(new Set(passes.map(x=>x.join(':'))).size!==1||before.some((v,i)=>v!==after[i]))
    throw Error('normal pass changed during probe');
  const records=new Map();
  let changed=0,total=0;
  for(let k=0;k<dark.length;k+=4){
    if(dark[k]===light[k]&&dark[k+1]===light[k+1]&&dark[k+2]===light[k+2])continue;
    changed++;
    if(dark[k]||dark[k+1]||dark[k+2]||light[k+2]!==255||light[k]%4!==2||light[k+1]%4!==2)continue;
    const code=(light[k]>>2)+(light[k+1]>>2)*64;
    if(code>=tags.length)continue;
    const [id,detail]=tags[code];
    if(!records.has(id))records.set(id,[0,0,0,0]);
    const record=records.get(id);
    record[detail]++;
    record[2+ +((k/4)%w>=w/2)]++;
    total++;
  }
  return {px:[w,h],passes,tags:tags.length,changed,total,
    rows:Array.from(records.entries()).map(([id,v])=>[id,...v]).sort((a,b)=>a[0]-b[0])};
}
