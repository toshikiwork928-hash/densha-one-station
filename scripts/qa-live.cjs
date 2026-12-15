/**
 * Browser play using ONLY touchscreen taps and normal animation frames.
 * Vite only: reads __densha for gauges and trace; no writes to app state,
 * no time, camera, requestAnimationFrame or gameplay hooks.
 */
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const e = process.env,
  mod = (id) => require(require.resolve(id, { paths: [path.resolve(e.QA_TOOLS || '.')] }));
const { chromium } = mod('playwright-core'),
  pk = mod('@sparticuz/chromium'),
  bin = pk.default || pk;
const out = e.QA_OUT || 'output/live',
  cache = e.QA_CACHE;
const urls = new Set(
  cache
    ? ['urls', 'textures'].flatMap((f) => fs.readFileSync(path.join(cache, f), 'utf8').trim().split(/\s+/))
    : [],
);
const id = e.QA_ROUTES || 'misaki-wakayamako-up',
  service = e.QA_SERVICE || 'local',
  stageId = e.QA_STAGE || '1-2';
const [width, height] = (e.QA_VIEWS || '393x850').split('x').map(Number);
fs.mkdirSync(out, { recursive: true });
const start = Date.now(),
  elapsed = () => Number(((Date.now() - start) / 1000).toFixed(1));
function log(file, row) {
  fs.appendFileSync(path.join(out, file + '.jsonl'), JSON.stringify({ wall: elapsed(), ...row }) + '\n');
}
const errors = [];
const error = (text) => {
  errors.push(text);
  log('errors', { text });
  console.log('error', text);
};
async function run() {
  const browser = await chromium.launch({
    executablePath: await bin.executablePath(),
    headless: true,
    args: [...bin.args, '--enable-unsafe-swiftshader', '--lang=ja-JP'],
  });
  try {
    const p = await browser.newPage({
      viewport: { width, height },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 1,
      locale: 'ja-JP',
      timezoneId: 'Asia/Tokyo',
    });
    p.setDefaultTimeout(180000);
    const cdp = await p.context().newCDPSession(p);
    p.on('pageerror', (ex) => error(ex.message));
    p.on('crash', () => error('renderer crash'));
    p.on('console', (m) => {
      log('console', { level: m.type(), text: m.text().slice(0, 500) });
      if (m.type() === 'error') error(m.text().slice(0, 500));
    });
    p.on('requestfailed', (r) => log('network', { url: r.url(), failure: r.failure() }));
    p.on('response', (r) => log('network', { url: r.url(), status: r.status() }));
    if (cache)
      await p.route(/^https?:\/\/cdn\.jsdelivr\.net\//, (r) => {
        const url = r.request().url();
        if (!urls.has(url)) return r.continue();
        return r.fulfill({
          path: path.join(cache, url.split('/').at(-1)),
          status: 200,
          contentType: url.endsWith('png') ? 'image/png' : 'model/gltf-binary',
          headers: { 'access-control-allow-origin': '*' },
        });
      });
    await p.addInitScript((sel) => localStorage.setItem('densha.selection.v1', JSON.stringify(sel)), {
      routeId: id,
      service,
      stageId,
      mode: 'normal',
      vehicles: {},
    });
    const tap = async (sel, count = 1) => {
      const xy = await p.evaluate((k) => {
        const b = document.querySelector(k),
          d = b.getBoundingClientRect(),
          x = d.left + d.width / 2,
          y = d.top + d.height / 2;
        if (!b.contains(document.elementFromPoint(x, y))) throw Error('tap obscured: ' + k);
        return [x, y];
      }, sel);
      for (let i = 0; i < count; i++) await p.touchscreen.tap(...xy);
      log('touch', { sel, count, xy });
    };
    const view = async () =>
      p.evaluate(() => {
        const c = window.__densha,
          s = c.state,
          r = c.route,
          t = s.train,
          gl = c.renderer.getContext(),
          stamp = (el) => document.querySelector(el)?.innerText;
        const people = c.scene.getObjectByName('pilot-profile'),
          walk = [];
        if (people)
          for (let i = 0; i < people.count; i++) {
            const a = people.instanceMatrix.array,
              pos = c.camera.position.clone().set(a[i * 16 + 12], a[i * 16 + 13] + 1.2, a[i * 16 + 14]);
            const ndc = pos.clone().project(c.camera);
            walk.push({
              pos: pos.toArray(),
              color: Array.from(people.instanceColor.array.slice(i * 3, i * 3 + 3)),
              xy: [((ndc.x + 1) * innerWidth) / 2, ((1 - ndc.y) * innerHeight) / 2],
              z: ndc.z,
            });
          }
        return {
          id: r.id,
          state: s.state,
          paused: s.paused,
          origin: r.stations[s.fromIndex].name,
          goal: r.stations[s.endIndex].name,
          time: s.t,
          clock: stamp('#clock'),
          s: t.s,
          kmh: t.v * 3.6,
          notch: t.notch,
          doors: s.doors,
          limit: Math.min(c.track.limitAt(t.s), s.sigLimit),
          signal: s.signals[s.nextSignal],
          nextSignal: r.signals?.[s.nextSignal]?.s - t.s,
          ats: s.ats.state,
          penalties: s.penalties,
          next: r.stations[s.target]?.name,
          d: r.stations[s.target]?.stopS - t.s,
          stops: s.stops,
          passes: s.passes,
          gl: gl.getParameter(gl.VERSION),
          lost: gl.isContextLost(),
          calls: c.renderer.info.render.calls,
          frame: c.renderer.info.render.frame,
          camera: c.cameraMode,
          label: stamp('.camera-view-label'),
          walk,
        };
      });
    const shot = async (label) => {
      const row = await view(),
        heap = await cdp.send('Runtime.getHeapUsage');
      log('shots', { ...row, file: label + '.png', heap });
      console.log('shot', elapsed(), label, row.clock, row.s, row.kmh, row.notch, row.walk.length);
      await p.screenshot({ path: path.join(out, label + '.png') });
    };
    const url = new URL(e.QA_URL || 'http://127.0.0.1:8765/');
    url.hash =
      'line=' + (id.startsWith('mountain') ? 'mountain' : id.startsWith('airport') ? 'airport' : 'shiokaze');
    await p.goto(url.href, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(
      () => window.__densha?.assetsReady && document.querySelector('#go:enabled'),
      null,
      {
        polling: 200,
      },
    );
    const initial = await view();
    console.log('ready', id, elapsed(), initial.origin, initial.goal);
    assert.equal(initial.id, id);
    if (e.QA_EXPECT) assert.equal(initial.goal, e.QA_EXPECT);
    await shot('title');
    await tap('#go');
    await p.waitForFunction(() => !document.querySelector('#pauseBtn').hidden, null, { polling: 200 });
    const began = (await view()).time;
    await tap('[data-k=cam]', 4);
    await shot('platform0');
    for (const sec of [2, 4, 6]) {
      await p.waitForFunction((t) => window.__densha.state.t >= t, began + sec, {
        timeout: 480000,
        polling: 400,
      });
      await shot('platform' + sec);
    }
    await tap('#pauseBtn');
    await shot('pause');
    const frozen = await view();
    assert(frozen.paused);
    await p.waitForTimeout(550);
    assert.equal((await view()).time, frozen.time);
    await tap('#resumeBtn');
    await tap('[data-k=cam]');
    let last = -Infinity,
      prior = -Infinity,
      seconds = -Infinity,
      previousFrame = 0;
    const checkpoints = [70, 260, 660, 1250, 1800, 2100, 2300, 2500, 2550, 2580],
      origin = initial.s;
    const timeout = Number(e.QA_TIMEOUT || 21600);
    const checkAt = Number(e.QA_PARTIAL_SECONDS || 0);
    assert(Number.isFinite(checkAt) && checkAt >= 0);
    while (elapsed() < timeout) {
      const row = await view();
      if (row.state === 'result') break;
      if (checkAt && row.time - began >= checkAt) {
        // A partial live sample is not a completed journey.
        await shot('partial');
        fs.writeFileSync(
          path.join(out, 'partial.json'),
          JSON.stringify(
            { completed: false, elapsed: elapsed(), gameSeconds: row.time - began, initial, row, errors },
            null,
            2,
          ),
        );
        assert(!row.lost && row.s > origin);
        assert.deepEqual(errors, []);
        return;
      }
      assert(!row.lost);
      assert(!row.paused);
      if (row.frame === previousFrame) {
        await p.waitForTimeout(200);
        continue;
      }
      previousFrame = row.frame;
      if (row.time >= last + 1 || (row.state === 'run' && row.d < 50)) {
        log('trace', row);
        last = row.time;
      }
      if (row.time >= seconds + 5 || elapsed() >= prior + 30) {
        prior = elapsed();
        seconds = row.time;
        console.log(
          'sim',
          elapsed(),
          row.clock,
          row.frame,
          Math.round(row.s),
          Math.round(row.kmh),
          row.notch,
          row.state,
          row.doors,
        );
      }
      if (row.state === 'run' && checkpoints.length && row.s - origin >= checkpoints[0]) {
        const mark = checkpoints.shift();
        if (mark === 260) await tap('[data-k=cam]', 3);
        if (mark === 660) await tap('[data-k=cam]', 2);
        if (mark === 2100) await tap('[data-k=cam]', 4);
        await shot('distance' + String(mark).padStart(4, '0'));
        continue;
      }
      if (row.state === 'dwell' && row.doors !== 'closed') {
        await p.waitForTimeout(350);
        continue;
      }
      // Approach at moderate speed. Read gauges only, step one physical button at a time.
      const running = row.state === 'run';
      const d = running ? row.d : Infinity;
      let goal = Math.min(60, row.limit - 3, 3.6 * Math.sqrt(Math.max(0, 0.94 * (d - 4))));
      if (row.signal === 'R' && row.nextSignal > 0)
        goal = Math.min(goal, 3.6 * Math.sqrt(Math.max(0, 0.87 * (row.nextSignal - 15))));
      if (row.signal === 'Y' && row.nextSignal < 350) goal = Math.min(goal, 41);
      let want = row.notch;
      if (!running) want = 5;
      else if (d <= 6) want = -5;
      else if (goal < 1) want = -4;
      else if (d < 330 && goal < 59) want = row.kmh > goal + 1 ? -5 : row.kmh < goal - 1 ? 0 : -3;
      else if (row.kmh > goal + 1) want = -3;
      else if (row.kmh >= goal - 1) want = 0;
      else if (row.kmh < goal - 4) want = 5;
      else if (row.notch < 0) want = 0;
      if (row.ats !== 'normal') {
        if (row.notch > -4) want = -4;
        else await tap('[data-k=ats]');
      }
      if (want !== row.notch)
        await tap(
          want > row.notch ? '[data-k=up]' : '[data-k=down]',
          Math.min(9, Math.abs(want - row.notch)),
        );
      else await p.waitForTimeout(300);
    }
    const lastRow = await view();
    await shot('result');
    fs.writeFileSync(
      path.join(out, 'result.json'),
      JSON.stringify({ elapsed: elapsed(), initial, lastRow, errors }, null, 2),
    );
    assert.equal(lastRow.state, 'result');
    assert.equal(lastRow.stops.at(-1)?.kind, 'stop');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close().catch(() => {});
  }
}
run().catch((err) => {
  error(err.stack);
  process.exitCode = 1;
});
