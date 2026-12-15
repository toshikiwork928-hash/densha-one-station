// Render-only reproducible camera. All positions are measured from actual actor
// instances, not reconstructed from the animation path. Does not move the train.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

module.exports = async function cameraTrace(page, result, output) {
  assert.match(result.id, /^misaki-wakayamako(-up)?$/);
  result.islands = [];
  for (const [index, lat] of [-5.2, 9.2].entries()) {
    const trace = await page.evaluate(
      ({ lat }) => {
        const c = window.__densha;
        const station = c.route.stations.find((x) => x.name === '和歌山市');
        const sc = (station.platform.from + station.platform.to) / 2,
          up = c.route.id.endsWith('-up');
        const l = up ? 4 - lat : lat,
          sign = up ? -1 : 1;
        const origin = c.track.at(sc, l, 1.1);
        const right = c.track
          .at(sc, l + sign, 1.1)
          .sub(origin)
          .normalize();
        const north = right.clone().set(-right.z, 0, right.x);
        const at = (x, y, z) =>
          origin
            .clone()
            .addScaledVector(right, x)
            .addScaledVector(north, z)
            .add(c.camera.up.clone().set(0, y, 0));
        c.cameraMode = 'outside';
        c.events.emit('cameraMode', { mode: 'outside', outsideVariant: 3 });
        c.camera.fov = 62;
        c.camera.updateProjectionMatrix();
        c.camera.position.copy(at(2.4, 1.65, -100));
        c.camera.lookAt(at(0.8, 1, -92.5));
        c.camera.updateMatrixWorld(true);
        const step = (time, render = false) => {
          c.events.emit('frame', { dt: 0, time, state: c.state.state });
          if (render) c.renderer.render(c.scene, c.camera);
          const actors = c.scene.getObjectByName('pilot-profile'),
            rows = [];
          for (let i = 0; i < (actors?.count ?? 0); i++) {
            const a = actors.instanceMatrix.array;
            const pos = origin.clone().set(a[i * 16 + 12], a[i * 16 + 13], a[i * 16 + 14]);
            const rel = pos.clone().sub(origin);
            const x = rel.dot(right),
              z = rel.dot(north),
              y = rel.y;
            if (Math.abs(x) > 3.5 || Math.abs(y) > 0.1 || z < -110 || z > -74) continue;
            // Central 2.6 x 3 m support at z=-90 and its two 0.4 m side columns.
            const rect = (cz, w, d) =>
              Math.hypot(Math.max(0, Math.abs(x) - w), Math.max(0, Math.abs(z - cz) - d));
            const gap = Math.min(rect(-90, 1.3, 1.5), rect(-88.2, 0.2, 0.2), rect(-91.8, 0.2, 0.2));
            const { x: u, y: v, z: depth } = pos.add(c.camera.up).project(c.camera);
            rows.push({
              time,
              x,
              y,
              z,
              gap,
              coat: Array.from(actors.instanceColor.array.slice(i * 3, i * 3 + 3)),
              uv: [u, v, depth],
            });
          }
          return rows;
        };
        window.qaWalker = step;
        const rows = [];
        for (let i = 0; i < 241; i++) rows.push(...step(i * 0.25));
        return { sc, l, origin: origin.toArray(), rows };
      },
      { lat },
    );
    const { rows } = trace;
    const stats = { index, lat, ...trace, frames: [] };
    result.islands.push(stats);
    assert(rows.length > 0, 'No actual actor found on island ' + index);
    const peak = rows.reduce((a, b) => (b.z > a.z ? b : a));
    const hit = rows.find(
      (row, i) => row.z > peak.z - 0.07 && row.time >= 4 && rows[i - 12]?.z < peak.z - 1.5,
    );
    stats.minGap = Math.min(...rows.map((r) => r.gap));
    stats.penetrations = rows.filter((r) => r.gap === 0).length;
    stats.zRange = [Math.min(...rows.map((r) => r.z)), peak.z];
    console.log(
      'island',
      index,
      'samples',
      rows.length,
      'gap',
      stats.minGap,
      'penetrations',
      stats.penetrations,
      stats.zRange,
    );
    assert(hit);
    for (const dt of [-3, -1.25, -0.5, 0, 2, 10.75, 13]) {
      const time = hit.time + dt;
      const { row, canvas } = await page.evaluate((t) => {
        const row = window.qaWalker(t, true);
        // Preserve the full UI screenshot below. Also read the uncomposited
        // WebGL canvas because the departure banner can mask the walker's head.
        return {
          row,
          canvas: document.querySelector('#touch')
            ? window.__densha.renderer.domElement.toDataURL('image/png')
            : null,
        };
      }, time);
      const file = result.id + '-island-' + index + '-t' + time + '.png';
      await page.screenshot({ path: path.join(output, file) });
      if (canvas)
        fs.writeFileSync(path.join(output, 'canvas-' + file), Buffer.from(canvas.split(',')[1], 'base64'));
      stats.frames.push({ file, time, row });
    }
  }
  if (process.env.QA_WALK !== 'baseline') {
    for (const it of result.islands) {
      assert(it.rows.length >= 241, 'A platform walker was lost');
      assert(it.minGap > 0.4, 'Walker too close to platform support: ' + it.minGap);
      assert(it.zRange[1] - it.zRange[0] > 5, 'Walker is stationary');
    }
  }
};
