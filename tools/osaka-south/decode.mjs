// Offline processing of PLATEAU Osaka LOD1. The source directory only contains
// data, never code. Use the same pinned Three Draco decoder as the project.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { strict as assert } from 'node:assert';

const dir=path.resolve(process.argv[2]), here=fileURLToPath(new URL('.',import.meta.url));
const draco=path.resolve(here,'../../node_modules/three/examples/jsm/libs/draco/gltf');
const wrap=path.join(dir,'three-wrapper.cjs');
fs.copyFileSync(path.join(draco,'draco_wasm_wrapper.js'),wrap);
const M=await createRequire(import.meta.url)(wrap)({
  wasmBinary:fs.readFileSync(path.join(draco,'draco_decoder.wasm')),
});
const types={
  BYTE:['readInt8',1],UNSIGNED_BYTE:['readUInt8',1],SHORT:['readInt16LE',2],
  UNSIGNED_SHORT:['readUInt16LE',2],INT:['readInt32LE',4],UNSIGNED_INT:['readUInt32LE',4],
  FLOAT:['readFloatLE',4],DOUBLE:['readDoubleLE',8],
};
const read=(o,k,i,b,p)=>{
  const col=o[k];
  if(col==null)return null;
  if(Array.isArray(col))return col[i];
  const [f,n]=types[col.componentType];
  return b[f](p+col.byteOffset+i*n);
};
const keys=['gml_id','_x','_y','_zmin','_zmax','bldg:usage','bldg:storeysAboveGround','bldg:measuredHeight','core:creationDate','gml:name','_xmin','_ymin','_xmax','_ymax'];
const deg=Math.PI/180;
function transform(lon,lat){
  const [C,S,c,s]=[Math.cos(lon*deg),Math.sin(lon*deg),Math.cos(lat*deg),Math.sin(lat*deg)];
  const a=6378137,e2=6.6943799901413165e-3,n=a/Math.sqrt(1-e2*s*s);
  const X=n*c*C,Y=n*c*S,Z=n*(1-e2)*s;
  return (x,y,z)=>{
    x-=X;y-=Y;z-=Z;
    const r=x*C+y*S;
    return [y*C-x*S,z*c-r*s,z*s+r*c];
  };
}
function decode(f,b){
  const num=i=>b.readUInt32LE(i),json=(i,n)=>JSON.parse(b.toString('utf8',i,i+n));
  assert.equal(b.toString('ascii',0,4),'b3dm');
  assert.equal(num(4),1);
  assert.equal(num(8),b.length);
  const N=json(28,num(12)).BATCH_LENGTH;
  const p=28+num(12)+num(16), q=p+num(20), g=q+num(24);
  const attrs=json(p,num(20)), j=json(g+20,num(g+12));
  const bin=g+28+num(g+12);
  const [cx,cy,cz]=j.extensions.CESIUM_RTC.center;
  const batches=Array.from({length:N},(_,i)=>{
    const row=keys.map(k=>read(attrs,k,i,b,q));
    const [,x,y]=row;
    if(y<34.603||y>34.654||x<135.481||x>135.507)return null;
    return {row,enu:transform(x,y),top:-Infinity,bottom:Infinity,pts:new Map()};
  });
  if(!batches.some(Boolean))return [];
  for(const mesh of j.meshes)for(const primitive of mesh.primitives){
    const ext=primitive.extensions.KHR_draco_mesh_compression,v=j.bufferViews[ext.bufferView];
    const bytes=new Int8Array(b.buffer,b.byteOffset+bin+(v.byteOffset??0),v.byteLength);
    const buf=new M.DecoderBuffer(), dec=new M.Decoder(), out=new M.Mesh();
    buf.Init(bytes,bytes.length);
    const st=dec.DecodeBufferToMesh(buf,out);
    assert(st.ok(),st.error_msg());
    const ptr=k=>{
      const a=dec.GetAttributeByUniqueId(out,ext.attributes[k]),values=new M.DracoFloat32Array();
      assert(dec.GetAttributeFloatForAllPoints(out,a,values));
      return values;
    };
    const x=ptr('POSITION'),ids=ptr('_BATCHID');
    for(let i=0;i<out.num_points();i++){
      const batch=batches[ids.GetValue(i)];
      if(!batch)continue;
      const [e,n,h]=batch.enu(cx+x.GetValue(3*i),cy-x.GetValue(3*i+2),cz+x.GetValue(3*i+1));
      batch.bottom=Math.min(batch.bottom,h);
      batch.top=Math.max(batch.top,h);
      const pt=[Math.round(e*100),Math.round(n*100)];
      batch.pts.set(pt.join(','),pt);
    }
    for(const o of [ids,x,out,buf,dec])M.destroy(o);
  }
  const result=[];
  for(const batch of batches){
    if(!batch||batch.pts.size<3)continue;
    const {row,pts,top,bottom}=batch;
    const err=Math.abs((top-bottom)-(row[4]-row[3]));
    if(err>.25&&process.argv[3])console.error(f,row.slice(0,8),bottom,top,[...pts.values()].slice(0,2));
    result.push([...row,Math.round(err*100),[...pts.values()]]);
  }
  return result;
}
const tiles=JSON.parse(fs.readFileSync(path.join(dir,'tiles.json'),'utf8'));
const files=process.argv.slice(3);
let n=0;
const output=fs.openSync(path.join(dir,files.length?'sample.jsonl':'outlines.jsonl'),'w');
for(const f of (files.length?files:Object.keys(tiles).sort())){
  assert(/^27\d{3}-data\d+\.b3dm$/.test(f));
  const rows=decode(f,fs.readFileSync(path.join(dir,f)));
  if(rows.length)fs.writeSync(output,rows.map(v=>JSON.stringify(v)).join('\n')+'\n');
  n+=rows.length;
}
fs.closeSync(output);
console.log(n,'source footprints');
