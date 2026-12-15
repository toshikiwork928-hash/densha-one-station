// Lightweight comparison fixture. Render the actual island and pedestrian
// modules in isolation. This does not test the rest of the world or input.
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const env = process.env;
const optional = (id) => require(require.resolve(id, { paths: [path.resolve(env.QA_TOOLS || '.')] }));
const { chromium } = optional('playwright-core'),
  pk = optional('@sparticuz/chromium'),
  bin = pk.default || pk;
const output = env.QA_OUT || 'output/islands',
  id = env.QA_ROUTES || 'misaki-wakayamako-up';
const [width, height] = (env.QA_VIEWS || '446x740').split('x').map(Number);
const trace = require('./qa-wakayama-walk.cjs');
const contents = `
import * as THREE from 'three';
import {EventBus} from './src/core/events';
import {createRng} from './src/core/rng';
import {ROUTES} from './src/route';
import {buildTrack} from './src/route/track';
import {createEnvironment} from './src/env/environment';
import {attachPilotMotion} from './src/world/scenery-pilot-motion';
import {buildWakayamashi} from './src/world/wakayamashi';
import {buildCatenary} from './src/world/catenary';
window.loadIsland=id=>{
 const route=structuredClone(ROUTES[id]), track=buildTrack(route);
 const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,.1,2600);
 const renderer=new THREE.WebGLRenderer({antialias:true});
 renderer.setSize(innerWidth,innerHeight);
 document.body.appendChild(renderer.domElement);
 const env=createEnvironment(scene);
 const ctx=window.__densha={route,track,scene,events:new EventBus(),camera,rng:createRng(),env,renderer,
  state:{train:{s:route.startS},state:'run'},light:{night:0,tunnel:0}};
 buildWakayamashi(ctx);buildCatenary(ctx);
 scene.updateMatrixWorld(true);
 const color=env.hemi.groundColor.clone();
 ctx.events.on('frame',()=>{env.sun.intensity=1.8;env.hemi.intensity=1.1;env.hemi.groundColor.copy(color)});
 attachPilotMotion(ctx).setEnabled(true);
 return renderer.getContext().getParameter(renderer.getContext().VERSION);
}
`;
const code = require('esbuild').buildSync({
  stdin: { contents, resolveDir: process.cwd() },
  bundle: true,
  platform: 'browser',
  format: 'iife',
  write: false,
  define: { 'import.meta.env.DEV': 'true' },
}).outputFiles[0].text;
async function run() {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({
    executablePath: await bin.executablePath(),
    headless: true,
    args: [...bin.args, '--enable-unsafe-swiftshader', '--lang=ja-JP'],
  });
  const result = { id, fixture: 'island + catenary + ambient walkers only', errors: [] };
  try {
    const page = await browser.newPage({
      viewport: { width, height },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 1,
    });
    page.on('pageerror', (e) => result.errors.push(e.message));
    page.on('crash', () => result.errors.push('renderer crash'));
    page.on('console', (m) => {
      if (m.type() === 'error') result.errors.push(m.text());
    });
    await page.route('http://localhost/fixture', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0">',
      }),
    );
    await page.goto('http://localhost/fixture');
    await page.addScriptTag({ content: code });
    result.webgl = await page.evaluate((id) => window.loadIsland(id), id);
    await trace(page, result, output);
    assert.deepEqual(result.errors, []);
    result.ok = true;
  } catch (e) {
    result.errors.push(e.stack);
    throw e;
  } finally {
    fs.writeFileSync(path.join(output, id + '.json'), JSON.stringify(result, null, 2));
    await browser.close().catch(() => {});
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
