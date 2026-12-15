/*
 * Run from the project root: install optional playwright-core and @sparticuz/chromium
 * locally (or in QA_TOOLS/node_modules). QA_URL points to a Vite server, or use
 * QA_DIST=1 for an unmodified production UI smoke test (no dev-only camera jumps).
 */
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const env = process.env;
const optional = (id) => require(require.resolve(id, { paths: [path.resolve(env.QA_TOOLS || '.')] }));
const { chromium } = optional('playwright-core'),
  pk = optional('@sparticuz/chromium'),
  bin = pk.default || pk;
const output = env.QA_OUT || 'output/mobile',
  cache = env.QA_CACHE;
const url = env.QA_URL || 'http://127.0.0.1:8765/',
  dist = env.QA_DIST === '1';
const play = env.QA_PLAY === '1';
assert(!play || !dist, 'QA_PLAY requires Vite, not a production server');
const cacheURLs = new Set(
  cache
    ? ['urls', 'textures'].flatMap((file) => fs.readFileSync(path.join(cache, file), 'utf8').trim().split(/\s+/))
    : [],
);
const { outputFiles } = require('esbuild').buildSync({
  stdin: {
    contents: "export {ROUTES,lineOf} from './src/route'; export {selectableServices} from './src/route/service';",
    resolveDir: process.cwd(),
  },
  platform: 'node',
  bundle: true,
  write: false,
  format: 'cjs',
});
const registry = { exports: {} };
new Function('module', 'require', outputFiles[0].text)(registry, require);
const { ROUTES, lineOf, selectableServices } = registry.exports;
const ids = env.QA_ROUTES ? env.QA_ROUTES.split(',') : Object.keys(ROUTES);
const views = (env.QA_VIEWS || '393x850,1129x938').split(',').map((v) => v.split('x').map(Number));
const points = env.QA_POINTS ? JSON.parse(env.QA_POINTS) : null;
const modes = env.QA_MODES?.split(',');
const step = Number(env.QA_STEP || 4000);
assert(step > 0);
fs.mkdirSync(output, { recursive: true });
async function run(id) {
  const line = lineOf(id)?.id,
    service =
      env.QA_SERVICE ||
      selectableServices(ROUTES[id], env.QA_TIME || 'noon').find((v) => v.id === 'southern')?.id ||
      selectableServices(ROUTES[id], env.QA_TIME || 'noon')[0]?.id ||
      'local';
  if (dist && !line) {
    console.log('skip unlisted test course', id);
    return;
  }
  const stageId = env.QA_STAGE || 'all',
    timeOfDay = env.QA_TIME || 'noon';
  const started = Date.now(),
    result = {
      id,
      service,
      stageId,
      timeOfDay,
      dist,
      url,
      errors: [],
      warnings: [],
      frames: [],
      touch: [],
      assets: 0,
    };
  const start = () => Math.round((Date.now() - started) / 100) / 10;
  const browser = await chromium.launch({
    executablePath: await bin.executablePath(),
    headless: true,
    args: [...bin.args, '--enable-unsafe-swiftshader', '--lang=ja-JP'],
  });
  try {
    const p = await browser.newPage({
      viewport: { width: views[0][0], height: views[0][1] },
      deviceScaleFactor: 1,
      locale: 'ja-JP',
      timezoneId: 'Asia/Tokyo',
      isMobile: true,
      hasTouch: true,
    });
    p.setDefaultTimeout(130000);
    p.on('pageerror', (e) => {
      result.errors.push(e.message);
      console.error('pageerror', id, e.message);
    });
    p.on('crash', () => result.errors.push('renderer crash'));
    p.on('console', (m) => {
      if (m.type() === 'warning') result.warnings.push(m.text().slice(0, 400));
      if (m.type() === 'error') {
        result.errors.push(m.text().slice(0, 400));
        console.error(m.text().slice(0, 400));
      }
    });
    if (cache)
      await p.route(/^https?:\/\/cdn\.jsdelivr\.net\//, (r) => {
        const x = r.request().url();
        if (!cacheURLs.has(x)) {
          result.errors.push('uncached ' + x);
          return r.abort();
        }
        result.assets++;
        return r.fulfill({
          path: path.join(cache, x.split('/').at(-1)),
          status: 200,
          contentType: x.endsWith('png') ? 'image/png' : 'model/gltf-binary',
          headers: { 'access-control-allow-origin': '*' },
        });
      });
    if (play)
      await p.route(/\/src\/main\.ts(?:[?].*)?$/, async (r) => {
        const response = await r.fetch(),
          body = await response.text();
        await r.fulfill({ response, body: body + '\nwindow.qaClock=game.update;\n' });
      });
    if (!dist)
      await p.addInitScript(() => {
        // Advance only the game loop on demand to avoid redundant GPU work
        // between probes. UI and Playwright keep a native frame scheduler.
        const raf = window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame = (callback) => {
          if (callback.name === 'loop') {
            window.qaGameFrame = callback;
            return 0;
          }
          return raf(callback);
        };
      });
    await p.addInitScript(
      ({ id, service, stageId, timeOfDay }) => {
        localStorage.setItem(
          'densha.env.v1',
          JSON.stringify({ timeOfDay, weather: 'clear', quality: 'low', intensity: 0.6 }),
        );
        localStorage.setItem(
          'densha.selection.v1',
          JSON.stringify({ routeId: id, stageId, service, mode: 'normal', vehicles: {} }),
        );
      },
      { id, service, stageId, timeOfDay },
    );
    const entry = new URL(url);
    if (line) entry.hash = 'line=' + line;
    console.log('start', id, service);
    await p.goto(entry.href, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(
      line ? () => document.querySelector('#go:enabled') : () => window.__densha?.assetsReady,
      null,
      { polling: 200 },
    );
    const cdp = await p.context().newCDPSession(p);
    result.heap = await cdp.send('Runtime.getHeapUsage');
    if (env.QA_GC === '1') {
      // Optional memory relief for shared software-WebGL hosts, not a performance test.
      await cdp.send('HeapProfiler.collectGarbage');
      result.afterForcedGC = await cdp.send('Runtime.getHeapUsage');
    }
    result.loaded = start();
    console.log('ready', id, result.loaded, result.assets);
    const tap = async (selector) => {
      const xy = await p.evaluate((sel) => {
        const b = document.querySelector(sel);
        if (!b) throw Error('missing ' + sel);
        const d = b.getBoundingClientRect(),
          x = d.left + d.width / 2,
          y = d.top + d.height / 2;
        if (!b.contains(document.elementFromPoint(x, y))) throw Error('covered ' + sel + ' ' + [x, y]);
        return [x, y];
      }, selector);
      await p.touchscreen.tap(...xy);
    };
    if (line) {
      result.path = await p.locator('.dispatchPath').innerText();
      assert.equal(await p.locator('[data-dir].on').getAttribute('data-dir'), id);
      await tap('#go');
      if (!dist) await p.evaluate(() => window.qaGameFrame());
      await p.waitForFunction(() => !document.querySelector('#pauseBtn').hidden, null, { polling: 100 });
    } else await p.evaluate(() => window.__densha.actions.startOrRetry());
    if (!dist) {
      const route = await p.evaluate(() => {
        const c = window.__densha;
        return {
          actual: c.route.id,
          actualStage: c.state.sel.stageId,
          actualService: c.route.activeServiceId,
          fromStation: c.route.stations[c.state.fromIndex].name,
          toStation: c.route.stations[c.state.endIndex].name,
          stations: c.route.stations.map((s) => [s.name, s.stopS]),
          start: c.state.train.s,
          end: c.route.stations[c.state.endIndex].stopS,
        };
      });
      Object.assign(result, route);
      assert.equal(result.actual, id);
      if (env.QA_STAGE) assert.equal(result.actualStage, stageId);
      if (env.QA_SERVICE && result.actualService) assert.equal(result.actualService, service);
    }
    for (const [width, height] of views) {
      await p.setViewportSize({ width, height });
      if (!dist) await p.evaluate(() => window.qaGameFrame());
      const shape = await p.evaluate(() => {
        const c = document.querySelector('#c'),
          gl = c.getContext('webgl2');
        return {
          size: [innerWidth, innerHeight],
          webgl: gl.getParameter(gl.VERSION),
          lost: gl.isContextLost(),
          buttons: [...document.querySelectorAll('#touch button')].map((e) => {
            const d = e.getBoundingClientRect();
            return [
              e.dataset.k,
              d.width,
              d.height,
              e.contains(document.elementFromPoint(d.x + d.width / 2, d.y + d.height / 2)),
            ];
          }),
        };
      });
      assert.equal(shape.lost, false);
      assert.equal(shape.buttons.length, 5);
      assert(
        shape.buttons.every((b) => b[3]),
        JSON.stringify(shape),
      );
      const notch = () => p.locator('#notches .on').textContent(),
        before = await notch();
      await tap('[data-k=up]');
      const up = await notch();
      await tap('[data-k=down]');
      const down = await notch();
      assert.notEqual(up, before);
      assert.equal(down, before);
      await tap('#pauseBtn');
      assert(await p.locator('#pauseOverlay').isVisible());
      await tap('#resumeBtn');
      assert(!(await p.locator('#pauseOverlay').isVisible()));
      await tap('[data-k=cam]');
      const view = await p.locator('.camera-view-label').textContent();
      result.touch.push({ ...shape, notches: [before, up, down], view });
      if (!dist) await p.evaluate(() => window.qaGameFrame());
      await p.screenshot({ path: path.join(output, id + '-' + width + '-control.jpg'), quality: 80 });
      console.log('touch', id, width, view, start());
    }
    if (env.QA_WALK) {
      assert(!dist && !play);
      await require('./qa-wakayama-walk.cjs')(p, result, output);
    } else if (play) {
      await p.waitForFunction(() => window.__qa && window.qaClock, null, { polling: 200 });
      // Real Playwright touches take the controls from starting brake to power.
      for (let i = 0; i < 9; i++) await tap('[data-k=up]');
      assert.equal(await p.locator('#notches .on').textContent(), 'P5');
      for (let i = views.length % 5; i !== 3; i = (i + 1) % 5) await tap('[data-k=cam]');
      await p.evaluate(() => {
        const c = window.__densha,
          s = c.state;
        window.qaStats = { buttonPresses: 0, steps: 0, arrivals: [], departures: [], peak: 0 };
        for (const [e, k] of [
          ['arrive', 'arrivals'],
          ['depart', 'departures'],
        ])
          c.events.on(e, (evt) => window.qaStats[k].push([evt.station.name, s.t, s.train.s]));
        // Route the built-in driver through the actual button handlers, rather
        // than rewriting any speed, position, notch or scoring fields.
        const press = (key) => {
          const el = document.querySelector('#touch [data-k=' + key + ']');
          el.dispatchEvent(
            new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch' }),
          );
          window.qaStats.buttonPresses++;
        };
        c.actions.setNotch = (desired) => {
          for (let i = 0; i < 15 && s.train.notch !== desired; i++) {
            const prev = s.train.notch;
            press(desired > prev ? 'up' : 'down');
            if (prev === s.train.notch) break;
          }
        };
      });
      const frames = [];
      for (let i = 0; i < 120; i++) {
        const row = await p.evaluate(
          ({ i, hop }) => {
            const c = window.__densha,
              s = c.state,
              q = window.qaStats;
            const endS = s.train.s + (i === 0 ? 195 : hop),
              nextStop = s.stops.length;
            for (
              let k = 0;
              k < 144000 && s.state !== 'result' && s.train.s < endS && s.stops.length === nextStop;
              k++
            ) {
              if (q.steps > 0 && !(s.state === 'dwell' && s.stops.length === 0)) window.__qa.hook();
              const prev = s.train.s;
              window.qaClock(0.05);
              q.steps++;
              if (!Number.isFinite(s.train.s) || Math.abs(s.train.s - prev) > 4)
                throw Error('position discontinuity');
              q.peak = Math.max(q.peak, s.train.v * 3.6);
              if (k % 120 === 0) c.events.emit('frame', { dt: 0.05, time: s.t, state: s.state });
            }
            c.events.emit('cameraMode', { mode: c.cameraMode, outsideVariant: 2 });
            window.qaGameFrame();
            // The game's frame event runs before cab.update(). When skipping
            // many render frames, refresh visibility from the new camera,
            // including scenery whose LOD is updated every quarter second.
            c.events.emit('frame', { dt: 0.25, time: s.t, state: s.state });
            c.renderer.render(c.scene, c.camera);
            const gl = c.renderer.getContext();
            return {
              s: s.train.s,
              state: s.state,
              t: s.t,
              v: s.train.v * 3.6,
              gl: !gl.isContextLost(),
              camera: c.cameraMode,
              calls: c.renderer.info.render.calls,
              passes: s.passes.map((x) => c.route.stations[x.index].name),
              stops: s.stops.map((x) => [c.route.stations[x.index].name, x.kind, x.err]),
              stats: q,
              penalties: s.penalties,
            };
          },
          { i, hop: step },
        );
        console.log('play', id, i, row.s, row.v, row.t, row.state, row.stops.at(-1), row.stats.steps, start());
        frames.push(row);
        result.play = frames;
        assert(row.gl && row.calls > 0);
        if (i === 0 || i === 1 || row.state === 'result' || env.QA_ALL_IMAGES === '1')
          await p.screenshot({ path: path.join(output, id + '-run-' + i + '.png') });
        if (row.state === 'result') break;
      }
      const last = frames.at(-1);
      assert.equal(last.state, 'result');
      assert.equal(last.stops.at(-1)[0], result.toStation);
      assert(last.stops.every((stop) => stop[1] === 'stop'));
      assert(Object.values(last.penalties).every((count) => count === 0), JSON.stringify(last.penalties));
      assert(Math.abs(result.end - last.s) < 40);
    } else if (!dist) {
      const from = result.stations[0][1],
        to = result.stations.at(-1)[1],
        n = Math.max(2, Math.ceil((to - from) / step));
      let samples =
        points?.slice() || Array.from({ length: n + 1 }, (_, i) => ['s' + i, null, from + ((to - from) * i) / n, 45]);
      if (env.QA_STATIONS === '1')
        samples.push(...result.stations.map(([name, s], i) => ['station' + i, null, s, 0]));
      const targets = await p.evaluate((samples) => {
        const r = window.__densha.route;
        return samples
          .map(([label, name, offset, kmh = 42, clock]) => {
            const st = r.stations.find((x) => x.name === name);
            if (name && !st) throw Error('Station not found: ' + name);
            const s = st ? (st.pass ? st.platform.to + r.trainLength : st.stopS) - offset : offset;
            return { s, label, kmh, clock };
          })
          .sort((a, b) => a.s - b.s);
      }, samples);
      for (const [i, sample] of targets.entries())
        for (const mode of modes || [i % 2 === 0 ? 'outside' : 'cab']) {
          const row = await p.evaluate(
            ({ s, kmh, clock, mode }) => {
              const c = window.__densha,
                st = c.state,
                r = c.route;
              st.paused = true;
              st.state = 'run';
              st.train.s = s;
              st.train.v = kmh / 3.6;
              st.train.notch = 0;
              st.target = r.stations.findIndex((a) => !a.pass && a.stopS >= s);
              if (st.target < 0) st.target = r.stations.length - 1;
              st.flags = {};
              for (const [i, x] of r.stations.entries())
                if (x.pass && x.platform.to + r.trainLength < s) st.flags['passed' + i] = true;
              st.t = clock
                ? clock.split(':').reduce((t, v) => t * 60 + Number(v), 0) - r.startClock
                : r.stations[st.target].scheduledArrival -
                  (r.stations[st.target].stopS - s) / Math.max(st.train.v, 1);
              c.events.emit('stateChange', { from: 'dwell', to: 'run' });
              c.events.emit('notch', { notch: 0, prev: 4 });
              c.cameraMode = mode;
              c.events.emit('cameraMode', { mode, outsideVariant: 2 });
              c.events.emit('frame', { dt: 0.3, time: 0, state: 'run' });
              window.qaGameFrame();
              st.paused = false;
              c.events.emit('frame', { dt: 0.25, time: 0, state: 'run' });
              c.renderer.render(c.scene, c.camera);
              const { calls, triangles } = c.renderer.info.render;
              const hud = [
                ...document.querySelectorAll('#touch button,#notches,#distPanel,#sidePanel,#pauseBtn'),
              ].map((e) => {
                const b = e.getBoundingClientRect();
                return [e.dataset.k || e.id, b.x, b.y, b.width, b.height];
              });
              return {
                s,
                mode,
                calls,
                triangles,
                cam: c.camera.position.toArray(),
                lost: c.renderer.getContext().isContextLost(),
                hud,
                dist: document.querySelector('#distPanel')?.innerText,
              };
            },
            { ...sample, mode },
          );
          assert(row.calls > 0 && row.triangles > 0 && !row.lost && row.cam.every(Number.isFinite));
          const stem = id + '-' + sample.label + '-' + mode;
          assert(/^[a-z0-9_-]+$/i.test(stem));
          if (
            points ||
            i === 0 ||
            i === targets.length - 1 ||
            i === Math.floor(targets.length / 2) ||
            env.QA_ALL_IMAGES === '1'
          ) {
            row.file = stem + '.png';
            await p.screenshot({ path: path.join(output, row.file) });
          }
          result.frames.push(row);
          console.log('point', id, sample.label, mode, row.s, start());
        }
    }
    assert.deepEqual(result.errors, []);
    result.ok = true;
  } catch (e) {
    result.errors.push(e.stack);
    console.error('failed', id, e.message);
    process.exitCode = 1;
  } finally {
    result.seconds = start();
    fs.writeFileSync(path.join(output, id + '.json'), JSON.stringify(result, null, 2));
    console.log('done', id, result.ok, result.seconds, result.frames.length, result.errors.slice(0, 1));
    await browser.close().catch(() => {});
  }
}
(async () => {
  for (const id of ids) await run(id);
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
