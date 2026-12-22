// Bundle with esbuild --platform=node --format=esm --external:three into node_modules/.cache.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildClassicBody } from '../src/world/trains/classic-body';
import { fold7100Z, fold7100Corner, FOLD_7100, CORNER_7100_R, BODY_WIDTH_FACTOR_7100 } from '../src/world/trains/c7100-cab';

const zf = -9.75;
function close(actual: number, expected: number) {
  assert(Math.abs(actual - expected) < 2e-5, `${actual} != ${expected}`);
}
for (const kind of ['7100', '7169F'] as const) {
  const car = buildClassicBody(kind, 'head', -2 * zf, []);
  const face = car.face!.getAttribute('position');
  const skin = car.shell.getAttribute('position');
  const row = new THREE.Vector3();
  const point = new THREE.Vector3();
  let seam = 0, waist = 0;
  for (let i = 0; i < face.count; i++) {
    row.fromBufferAttribute(face, i);
    if (row.y > 1.4 && row.y < 2) {
      close(row.z, fold7100Z(row.x/BODY_WIDTH_FACTOR_7100,row.y,zf));
      waist++;
    }
    if (row.y>1.15 && row.y<3.13 && Math.abs(Math.abs(row.x) - fold7100Corner(1.45,CORNER_7100_R).startX*BODY_WIDTH_FACTOR_7100) < 1e-5) {
      let hit = false;
      for (let j = 0; j < skin.count; j++) {
        if (point.fromBufferAttribute(skin, j).distanceTo(row) < 1e-5) { hit = true; break; }
      }
      assert(hit, 'Unmatched side seam');
      seam++;
    }
  }
  assert(seam > 10 && waist > 10);
  // Three genuine planes through the painted waist; folded vertices duplicate
  // position, not smooth their normals across the geometric crease.
  const normals=car.face!.getAttribute('normal');
  let folded=0;
  for(const sign of [-1,1]){
    const found=[];
    for(let i=0;i<face.count;i++) if(Math.abs(face.getY(i)-1.65)<1e-5 && Math.abs(face.getX(i)-sign*.46*BODY_WIDTH_FACTOR_7100)<1e-5)
      found.push(new THREE.Vector3().fromBufferAttribute(normals,i));
    assert(found.some(n=>Math.abs(n.x)<1e-5 && Math.abs(n.z)>.999));
    assert(found.some(n=>Math.abs(Math.abs(n.x)-Math.sin(Math.atan(FOLD_7100/BODY_WIDTH_FACTOR_7100)))<.025));
    folded+=found.length;
  }
  assert(folded>=4);
  const c=fold7100Corner(1.45,CORNER_7100_R);
  close((c.endZ-c.startZ)/c.radius,Math.cos(c.alpha));
  assert(c.startZ>.26 && c.endZ>.59);
  // The sketch dimensionless ratios and side-on visibility are independent
  // checks, not just a positive slope.
  const half=1.37, flat=.46*BODY_WIDTH_FACTOR_7100;
  assert(flat/half>.30 && flat/half<.33);
  assert(c.endZ/half>.43 && c.endZ/half<.51);
  const [paneNear,paneFar]=[.505,1.205];
  assert(fold7100Z(paneFar,2.5,zf)-fold7100Z(paneNear,2.5,zf)>.24);

  for (const [mesh, depth, x] of [
    [car.marks!.l, .017, 1.105], [car.marks!.r, .017, -1.105], [car.led!, .006, .85],
  ] as const) {
    const p = mesh.getAttribute('position');
    mesh.computeBoundingBox();
    close(mesh.boundingBox!.getCenter(point).x, x*BODY_WIDTH_FACTOR_7100);
    for (let i = 0; i < p.count; i++) close(fold7100Z(p.getX(i)/BODY_WIDTH_FACTOR_7100, p.getY(i), zf) - p.getZ(i), depth);
  }
  const paint = car.paint.getAttribute('position');
  // Check the deployed plate itself, including its bevel and contact with the sill.
  const plate = new THREE.Box3();
  let tip = 0;
  for (let i = 0; i < paint.count; i++) {
    point.fromBufferAttribute(paint, i);
    if (point.y < 1.19 || point.y > 1.221 || point.z > zf-.17 || Math.abs(point.x) > .45) continue;
    plate.expandByPoint(point);
    if (point.z < zf-.19) tip = Math.max(tip, Math.abs(point.x));
  }
  close(plate.min.y, 1.192);
  close(plate.max.y, 1.22);
  close(plate.min.z, zf-.052-.394*.36);
  assert(tip > .21*BODY_WIDTH_FACTOR_7100 && tip < .23*BODY_WIDTH_FACTOR_7100);
  for (const sign of [-1, 1]) {
    const contact = new THREE.Vector3(.405 * sign * BODY_WIDTH_FACTOR_7100, 1.196, zf + .007);
    const root = new THREE.Vector3(.37 * sign * BODY_WIDTH_FACTOR_7100, 1.192, zf - .052);
    for (const vertex of [contact, root]) {
      let found = false;
      for (let i = 0; i < paint.count; i++) {
        if (point.fromBufferAttribute(paint, i).distanceTo(vertex) < 1e-5) { found = true; break; }
      }
      assert(found, 'Tread must overlap the seated sill');
    }
  }
  console.log(kind, { seam, waist, mounts: 3, tread: 'seated' });
}
