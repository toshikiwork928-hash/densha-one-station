// Preserve all GLB accessors in headless tests, omit only browser image decoding.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
export function offline(){
  const cache=new Map<string,Buffer>();
  globalThis.fetch=async url=>{
    const file=String(url).split('/').at(-1)!;
    if(!/^(north-city|namba-city|osaka-south|koya|platform-bench|senshu-mid|senshu-bank)(-lite)?\.glb\.gz$/.test(file))throw Error(file);
    if(!cache.has(file)){
      const bytes=gunzipSync(readFileSync('src/world/field/'+file));
      const off=20+bytes.readUInt32LE(12);
      const json=JSON.parse(bytes.subarray(20,off).toString());
      delete json.images;delete json.textures;delete json.samplers;
      json.materials=json.materials.map(()=>({}));
      const header=Buffer.from(bytes.subarray(0,20));
      const body=Buffer.from(JSON.stringify(json));
      const pad=Buffer.alloc((4-body.length%4)%4,32);
      const result=Buffer.concat([header,body,pad,bytes.subarray(off)]);
      result.writeUInt32LE(result.length,8);result.writeUInt32LE(body.length+pad.length,12);
      cache.set(file,result);
    }
    return new Response(new Uint8Array(cache.get(file)!));
  };
}
