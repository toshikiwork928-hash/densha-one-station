"""Run from each worktree. Compare the actual CPU scene going into the
clearance test without changing its production builder or tolerance.
Usage: python tools/south/integration-geometry.py airport airport-up ...
"""
import subprocess,sys,tempfile
from pathlib import Path
source=Path('scripts/check-clearance.ts').read_text()
source=source[:source.index('let total = 0;',source.index('const cases:'))]+"""
import { createHash } from 'node:crypto';
for(const [route] of cases){
  if(!process.argv.slice(2).includes(route.id))continue;
  const ctx=context(route);
  // The urban backdrop reads fog.color even in a CPU-only scene.
  if(route.urban)ctx.env={fog:new THREE.Fog(0xffffff,1,1000)} as GameContext['env'];
  ctx.service=applyService(ctx.route,'local');
  await build(ctx);
  ctx.scene.updateMatrixWorld(true);
  let count=0;
  const hashes:string[]=[];
  ctx.scene.traverse((o:any)=>{
    if(!o.isMesh)return;
    const h=createHash('sha256'),g=o.geometry;
    const chain=[];
    for(let p=o;p;p=p.parent)chain.push([p.name,p.userData.clearanceExempt]);
    h.update(JSON.stringify([chain,o.matrixWorld.elements,o.count,o.isBatchedMesh,g.drawRange]));
    const data=[g.index,g.attributes.position,o.instanceMatrix];
    for(const attr of data)if(attr){
      h.update(JSON.stringify([attr.itemSize,attr.count,attr.normalized,attr.array.constructor.name]));
      h.update(attr.array);
    }
    if(o.isBatchedMesh){
      h.update(JSON.stringify(o._instanceInfo));
      h.update(o._matricesTexture.image.data);
    }
    count++;
    hashes.push(h.digest('hex'));
  });
  console.log(JSON.stringify({id:route.id,count,geometry:createHash('sha256').update(hashes.sort().join('')).digest('hex')}));
  hashes.length=0;
}
"""
with tempfile.NamedTemporaryFile(dir='scripts',suffix='.ts',mode='w') as f:
 f.write(source);f.flush()
 out='node_modules/.cache/'+Path(f.name).stem+'.mjs'
 try:
  subprocess.run(['node_modules/.bin/esbuild',f.name,'--bundle','--platform=node','--format=esm','--external:three','--loader:.css=empty','--outfile='+out,'--log-level=warning'],check=True)
  subprocess.run(['node',out,*sys.argv[1:]],check=True)
 finally: Path(out).unlink(missing_ok=True)
