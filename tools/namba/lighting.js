// Inspect the installed meshes, not the recipe. Even with the train at
// Namba the hall exists and may be culled. Check in its own local frame.
async (checkPoints) => {
  const {scene}=window.__densha;
  const {PLATFORM_TOP}=await import('/src/world/platform-level.ts');
  const hall=scene.getObjectByName('station-hall-新今宮');
  hall.updateWorldMatrix(true,true);
  const inv=hall.matrixWorld.clone().invert(), m=inv.clone(), point=hall.position.clone();
  const near=(a,b)=>Math.abs(a-b)<.003;
  const covers=[],pools=[],bulbs=[],lights=[];
  for (const o of [...scene.children,...hall.children]){
    if(o.isPointLight){
      point.copy(o.position).applyMatrix4(inv);
      if(Math.abs(point.z)<112)lights.push(point.toArray());
    }
    if(!o.isInstancedMesh)continue;
    const cover=o.name==='North_Shell_NM_Cover';
    const lamp=o.geometry.type==='BoxGeometry'&&o.material.isMeshBasicMaterial;
    const floor=o.geometry.type==='PlaneGeometry'&&o.renderOrder===2;
    if(!cover&&!lamp&&!floor)continue;
    for(let j=0;j<o.count;j++){
      o.getMatrixAt(j,m);
      m.premultiply(o.matrixWorld).premultiply(inv);
      const [x,y,z]=point.setFromMatrixPosition(m).toArray();
      if(Math.abs(z)>112||Math.abs(x)>30)continue;
      const [w,h,d]=point.setFromMatrixScale(m).toArray();
      if(cover)covers.push([x,z,w*6]);
      if(lamp&&near(w,.18)&&near(h,.06)&&near(d,1.6)&&near(y,4.1))bulbs.push([x,y,z]);
      if(floor&&near(y,PLATFORM_TOP+.03))pools.push([x,z,w,d]);
    }
  }
  const missed=covers.filter(([cx,cz,cw])=>!pools.some(([x,z,w,d])=>
    near(x,cx)&&near(z,cz)&&near(w,cw)&&near(d,10.4)));
  const floating=lights.filter(([x,y,z])=>!covers.some(([cx,cz,cw])=>
    near(Math.abs(x-cx),1.72*cw/6)&&near(Math.abs(z-cz),2.55)&&near(y,4.5)));
  if (covers.length && (covers.length!==36 || missed.length || pools.length!==36 || bulbs.length ||
      (checkPoints && (lights.length!==2 || floating.length)))) {
    throw Error('Shin-Imamiya lighting '+JSON.stringify({covers:covers.length,pools:pools.length,
      missed:missed.slice(0,2),sample:pools.slice(0,2),bulbs:bulbs.length,lights,floating}));
  }
  if(!covers.length && (!bulbs.length||!pools.length))throw Error('missing fallback station lighting');
  return {covers:covers.length,pools:pools.length,bulbs:bulbs.length,lights};
}
