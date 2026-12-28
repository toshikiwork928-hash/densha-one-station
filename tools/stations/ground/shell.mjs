// The shell's XYZ and UV attributes are identical in both LODs, as verified
// by check_assets.py. This reader emits the points as [X, Q, height].
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
const field='src/world/field';
const plans=JSON.parse(readFileSync(join(field,'ground-stations.json')));
export function triangles(name,emit,lite=true) {
  const plan=plans[name];
  const id=name==='孝子'?'kyoshi':'senshu';
  const bytes=gunzipSync(readFileSync(join(field,`station-${id}${lite?'-lite':''}.glb.gz`)));
  const end=20+bytes.readUInt32LE(12),json=JSON.parse(bytes.subarray(20,end));
  function data(id){
    const a=json.accessors[id],v=json.bufferViews[a.bufferView];
    const arr=({5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array})[a.componentType];
    if(v.byteStride)throw Error('Expected tightly packed coordinates');
    return new arr(bytes.buffer,bytes.byteOffset+end+8+(v.byteOffset??0)+(a.byteOffset??0),
      a.count*(a.type==='VEC3'?3:1));
  }
  for(const part of json.meshes){
    if(!plan.pieces.includes(part.name.replace(/^(Shell|Detail)_/,'')))continue;
    const p=part.primitives[0],indices=data(p.indices),positions=data(p.attributes.POSITION);
    const pt=(i)=>{const j=3*indices[i];return [positions[j]-plan.originX,positions[j+2],positions[j+1]];};
    for(let i=0;i<indices.length;i+=3)emit([pt(i),pt(i+1),pt(i+2)],part.name);
  }
}
