// 開発サーバーでのみ実行。通常の画面から選び、戸扱いの経過と発車操作後の自動運転に既存のQA機能を使う。
// QA_CHROMIUM=/usr/bin/chromium node scripts/qa-initial-delay.cjs desktop  （スマホ幅は phone）
// PlaywrightはローカルのQA環境を使う。必要に応じてQA_TOOLSとQA_OUTを指定する。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(require.resolve('playwright', { paths: [path.resolve(process.env.QA_TOOLS || '.')] }));
const device = process.argv[2] || 'desktop';
assert(['desktop','phone'].includes(device));
const phone = device === 'phone';
const viewport = phone ? { width:393, height:852 } : { width:1366, height:900 };
const out = path.resolve(process.env.QA_OUT || 'node_modules/.cache/initial-delay', device);
fs.mkdirSync(out, { recursive:true });

async function exercise(page, url) {
  const errors = [], records = [], voices = new Set();
  page.setDefaultTimeout(20 * 60 * 1000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', res => {
    if (res.status() >= 400) errors.push(res.status() + ' ' + res.url());
    const file = path.basename(new URL(res.url()).pathname);
    if (res.ok() && file.endsWith('.mp3')) voices.add(file);
  });
  page.on('console', m => { if (/GL_INVALID|context lost/i.test(m.text())) errors.push(m.text()); });
  // ネットワーク状況によらず内蔵代替素材で比較する。コースと運転設定の保存値は注入しない。
  await page.route('https://cdn.jsdelivr.net/**', route => route.abort('blockedbyclient'));
  const click = selector => phone ? page.locator(selector).tap() : page.locator(selector).click();
  const advanceDwell = sec => page.evaluate(s => window.__advance(s, .05, () => window.__densha.state.state !== 'dwell'), sec);
  async function resize(size) {
    await page.setViewportSize(size);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  }
  async function shot(id) {
    const snapshot = await page.evaluate(() => {
      const { state:st, route, cameraMode } = window.__densha;
      const fields = ['.dispatchPath','.dispatchHint','.recoveryPick','.brief','#clock','#sched','#delay',
        '#doorLamp','#doorTxt','#sigTxt','#notches .on','#svcPanel','#passInfo','.res','.res.st','#card p.sub','.total'];
      const text = Object.fromEntries(fields.map(s => [s, document.querySelector(s)?.innerText]));
      const boxes = {};
      for (const s of ['#banner','#touch','#card','.recoveryPick','.res','#sidePanel','#topbar > .panel','#topRight']) {
        const e = document.querySelector(s);
        if (!e?.clientWidth) continue;
        const {x,y,right,bottom} = e.getBoundingClientRect();
        boxes[s] = { x,y,right,bottom,overflow:e.scrollWidth - e.clientWidth };
      }
      return { state:st.state, delay:st.lateStart, clock:route.startClock + st.t, s:st.train.s,
        hold:st.originSignalWait, notch:st.train.notch, signal:st.signals[st.nextSignal], last:st.stops.at(-1), cameraMode, text, boxes };
    });
    await page.screenshot({ path:path.join(out, id + '.jpg'), quality:92 });
    records.push({ id, ...snapshot });
    fs.writeFileSync(path.join(out, 'checks.json'), JSON.stringify({records,errors,voices:[...voices]}, null, 2));
    console.log(id, snapshot.state, snapshot.text['#clock'], snapshot.text['#doorTxt'], snapshot.signal);
    return snapshot;
  }
  async function phoneSizes(atMenu) {
    for (const [width,height] of [[320,568],[852,393]]) {
      await resize({width,height});
      if (atMenu) await page.locator('.recoveryPick').scrollIntoViewIfNeeded();
      const {boxes} = await shot('600-' + (atMenu ? 'menu-' : 'dwell-') + width);
      if (atMenu) {
        assert(boxes['.recoveryPick'].overflow <= 1);
        continue;
      }
      const a = boxes['#banner'], b = boxes['#touch'];
      if (a && b) assert(a.right <= b.x || a.bottom <= b.y || a.x >= b.right || a.y >= b.bottom, '案内とタッチ操作が重なった');
      assert(boxes['#topbar > .panel'].right <= boxes['#topRight'].x, '時計と右上の操作が重なった');
    }
    await resize(viewport);
  }
  function checkArrival(snapshot) {
    const clock = snapshot.text['#clock'];
    assert.match(clock, /^18:\d\d:\d\d\.\d$/);
    const [,minutes,seconds] = clock.split(':').map(Number);
    const late = ((minutes - 27) * 60 + seconds - 12).toFixed(1);
    assert(snapshot.text['.res'].includes(clock + '（+' + late + ' 秒）'));
    assert(snapshot.text['.res.st'].includes('+' + late + '秒'));
    assert.match(snapshot.text['#card p.sub'], /秒数・得点は計算後に丸めます/);
  }
  console.log(device, '通常入口を開く');
  await page.goto(url, { waitUntil:'domcontentloaded' });
  await click('[data-line=shiokaze]');
  console.log(device, '南海本線を選択');
  await click('[data-tab=env]');
  await click('.env-seg [data-k=low]');
  await click('.env-seg [data-k=evening]');
  await click('[data-tab=stage]');
  await click('[data-dir=namba-izumisano]');
  await click('[data-service=express]');
  await page.locator('[data-range=from]').selectOption({label:'泉大津'});
  await click('[data-shortcut=next]');
  await page.waitForSelector('#go:enabled');
  await page.waitForFunction(() => !!window.__qa?.hook);
  assert.match(await page.locator('.dispatchHint').first().innerText(), /1717/);
  console.log(device, '夕の急行1717 泉大津から岸和田まで');
  for (const [mode,seconds] of [['normal',0],['recovery',20],['recovery',600],['recovery',60],['timeOnly',0]]) {
    const name = mode === 'timeOnly' ? mode : String(seconds);
    await click('[data-mode=' + mode + ']');
    const picker = page.locator('[data-recovery-delay]');
    assert.equal(await picker.count(), Number(mode === 'recovery'));
    if (seconds === 600 && !phone) {
      await picker.focus();
      await page.keyboard.press('End');
      assert.equal(await picker.inputValue(), '600');
    } else if (seconds >= 60) await picker.selectOption(String(seconds));
    if (phone) await page.locator('#selMode').evaluate(e => e.scrollIntoView({block:'start'}));
    const menu = await shot(name + '-menu');
    assert.equal(menu.delay, seconds);
    assert.match(menu.text['.dispatchPath'], /泉大津[\s\S]*18:22:40[\s\S]*岸和田[\s\S]*18:27:12/);
    if (seconds === 600) {
      assert.match(menu.text['.recoveryPick'], /18:32:40/);
      assert.match(menu.text['.brief'], /信号と速度制限を守り[\s\S]*安全減点/);
      if (phone) await phoneSizes(true);
      else {
        await page.locator('.brief').scrollIntoViewIfNeeded();
        await shot('600-guide');
      }
    }
    if (seconds === 60) {
      assert.match(menu.text['.recoveryPick'], /信号待ち.*\s*18:23:53/);
      assert.match(menu.text['.brief'], /信号待ち13\.5秒/);
    }
    await click('#go');
    await page.waitForSelector('#pauseBtn:visible');
    await page.waitForFunction(() => document.querySelector('#doorLamp').textContent === 'ドア開');
    const dwell = await shot(name + '-dwell');
    assert.equal(dwell.signal, seconds === 60 ? 'R' : 'G');
    assert.equal(dwell.text['#doorLamp'], 'ドア開');
    if (seconds === 600 && phone) await phoneSizes(false);
    if (seconds) {
      if (phone) await click('#touch [data-k=cam]');
      else await page.keyboard.press('KeyV');
      const outside = await shot(name + '-outside');
      assert.equal(outside.cameraMode,'outside');
      if (phone) {
        // 俯瞰追従では1番線が上屋に隠れる。既存の編成全景でも同じ位置から比較する。
        await click('#touch [data-k=cam]');
        await click('#touch [data-k=cam]');
        assert.equal(await page.locator('.camera-view-label').innerText(), '編成全景');
        await shot(name + '-formation');
      }
    }
    if (seconds >= 60) {
      if (phone) for (let n = 0; n < 5; n++) await click('#touch [data-k=up]');
      else { await page.keyboard.press('KeyN'); await page.keyboard.press('ArrowUp'); }
      await advanceDwell(20);
      if (seconds === 60) {
        const red = await shot('60-red');
        assert.equal(red.state, 'dwell');
        assert.equal(red.signal, 'R');
        assert.equal(red.s, dwell.s);
        assert.equal(red.text['#doorLamp'], '戸閉');
        assert.match(red.text['#doorTxt'], /出発信号待ち/);
        await advanceDwell(25);
      }
      const run = await shot(name + '-depart');
      assert.equal(run.state,'run');
      assert.equal(run.notch,1);
      assert.equal(run.signal,'G');
      if (phone) assert.match(run.text['#passInfo'], /忠岡\s+定刻 18:24:24/);
      assert.match(run.text['#doorTxt'], seconds === 600 ? /発車時 10分/ : /発車時 1分1[34]秒/);
      assert.match(run.text['#delay'], seconds === 600 ? /5分2[89]秒経過/ : /あと 19\d秒/);
      if (seconds === 60) {
        await page.evaluate(() => window.__advance(400, 1 / 30, window.__qa.hook));
        await page.waitForSelector('#replayBtn');
        const result = await shot('60-result');
        checkArrival(result);
        assert.match(result.text['.res'], /初期遅延 1分\s+信号待ち \+13\.5 秒/);
        assert.match(result.text['.res'], /発車の基準 73\.5秒/);
        assert(result.text['.res'].includes((60 + result.hold - result.last.delay).toFixed(1)));
        await click('#titleBtn');
        await page.waitForSelector('#go:enabled');
        continue;
      }
      if (seconds === 600) {
        if (phone) { await click('#touch [data-k=down]'); await click('#touch [data-k=down]'); }
        else { await page.keyboard.press('KeyN'); await page.keyboard.press('ArrowDown'); }
        assert.equal((await shot('600-brake')).notch, -1);
        await page.evaluate(() => window.__advance(400, 1 / 30, window.__qa.hook));
        await page.waitForSelector('#replayBtn');
        const result = await shot('600-result');
        checkArrival(result);
        assert.equal(result.last.kind,'stop');
        assert.match(result.text['.res'], /初期遅延 10分/);
        assert.match(result.text['.res'], /停止\s+\d+\.\d\/40\s+回復\s+\d+\.\d\/40\s+安全\s+\d+\.\d\/20/);
        assert.equal(result.text['.total'], Math.round(result.last.stopPts + result.last.timePts + 20) + ' 点');
        assert(result.text['.res'].includes((600 - result.last.delay).toFixed(1)));
        if (phone) {
          await resize({width:320,height:568});
          const narrow = await shot('600-result-320');
          assert(narrow.boxes['.res'].overflow <= 1);
          await resize(viewport);
        }
        await click('#replayBtn');
        assert.equal((await shot('600-replay')).cameraMode, 'replay');
        await click('#replayStopBtn');
        await click('#go');
        await page.waitForSelector('#pauseBtn:visible');
        const retry = await shot('600-retry');
        assert.equal(retry.delay,600);
        assert(Math.abs(retry.clock - dwell.clock) < 3);
        await click('#pauseBtn');
        const pausedAt = await page.evaluate(() => window.__densha.state.t);
        await advanceDwell(1);
        assert.equal(await page.evaluate(() => window.__densha.state.t), pausedAt);
        await click('#resumeBtn');
        assert.equal(await page.evaluate(() => window.__densha.state.paused), false);
      }
    }
    await click('#pauseBtn');
    await click('#quitBtn');
    await click('#quitBtn');
    await page.waitForSelector('#go:enabled');
  }
  // 別モードでは遅れを適用しない。通常の再読込後に遅延回復を選び直すと直近の値を使う。
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForSelector('#go:enabled');
  assert.equal(await page.locator('[data-mode=timeOnly]').getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('[data-recovery-delay]').count(), 0);
  await click('[data-mode=recovery]');
  assert.equal(await page.locator('[data-recovery-delay]').inputValue(), '60');
  const restored = await shot('60-restored');
  assert.equal(restored.delay, 60);
  assert.match(restored.text['.dispatchPath'], /泉大津[\s\S]*岸和田/);
  assert(voices.has('mei-cab.mp3') && voices.has('mei-platform.mp3'), '車内・構内放送の音源');
  assert.deepEqual(errors, []);
}

(async () => {
  const { createServer } = await import('vite');
  const server = await createServer({ logLevel:'error', server:{host:'127.0.0.1', port:0, hmr:false} });
  let browser;
  try {
    await server.listen();
    browser = await chromium.launch({ executablePath:process.env.QA_CHROMIUM,
      args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'] });
    const page = await browser.newPage({ viewport, deviceScaleFactor:1, isMobile:phone, hasTouch:phone, locale:'ja-JP' });
    await exercise(page, server.resolvedUrls.local[0]);
    console.log(device, 'OK');
  } finally {
    await browser?.close();
    await server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
