import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const origin = new URL(process.argv[2] ?? 'http://localhost:5173').origin;
const profile = await mkdtemp(join(tmpdir(), 'oson-webxr-test-'));
const browser = spawn(process.env.AR_BROWSER_CHROMIUM ?? 'chromium', [
  '--headless', '--remote-debugging-port=0', '--disable-dev-shm-usage',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  `--user-data-dir=${profile}`,
  ...(process.env.AR_BROWSER_NO_SANDBOX ? ['--no-sandbox'] : []),
  ...(process.env.AR_BROWSER_CERT_PIN ? [`--ignore-certificate-errors-spki-list=${process.env.AR_BROWSER_CERT_PIN}`] : []),
  'about:blank',
], { stdio: 'ignore' });
const browserExited = new Promise((resolve) => {
  browser.once('exit', resolve);
  browser.once('error', resolve);
});
let ws;
const errors = [];

async function retry(predicate, label) {
  for (let attempt = 0; attempt < 160; attempt++) {
    const value = await predicate();
    if (value) return value;
    await sleep(125);
  }
  throw new Error(`Timed out: ${label}`);
}

try {
  const port = await retry(async () => {
    try { return (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; }
    catch { return null; }
  }, 'Chromium startup');
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  ws = new WebSocket(targets.find((target) => target.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 0;
  const pending = new Map();
  ws.onmessage = ({ data }) => {
    const msg = JSON.parse(data);
    if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description);
    pending.get(msg.id)?.(msg);
    pending.delete(msg.id);
  };
  function call(method, params = {}) {
    return new Promise((resolve, reject) => {
      const key = ++id;
      pending.set(key, (msg) => msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result));
      ws.send(JSON.stringify({ id: key, method, params }));
    });
  }
  async function run(expression, userGesture = false) {
    const response = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture });
    if (response.exceptionDetails) throw new Error(response.exceptionDetails.exception?.description);
    return response.result.value;
  }
  const wait = (expression, label) => retry(async () => {
    try { return await run(expression); }
    catch (error) { if (/context|navigation/i.test(String(error))) return null; throw error; }
  }, label);
  function click(text) {
    const selector = `[...document.querySelectorAll('button')].find(b=>b.innerText.trim()===${JSON.stringify(text)}&&!b.disabled)`;
    return clickSelector(selector, text);
  }
  async function clickSelector(selector, label = selector) {
    await wait(`Boolean(${selector} && !${selector}.disabled)`, label);
    await run(`${selector}.click(); true`, true);
  }

  await call('Page.enable');
  await call('Runtime.enable');
  await call('Network.enable');
  await call('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
    const mode = new URLSearchParams(location.search).get('ar-test');
    window.testAr = { surface: 'wall', frames: 0, launches: [], cancelled: 0 };
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type, ...args) {
      if (mode !== 'viewer' && !args.length && (type === 'webgl2' || type === 'webgl')) return null;
      return getContext.call(this, type, ...args);
    };
    if (mode === 'missing') {
      const fetchAsset = window.fetch;
      window.fetch = (url, init) => init?.headers?.Range ? Promise.resolve(new Response('', { status: 404 })) : fetchAsset(url, init);
    }
    const supports = DOMTokenList.prototype.supports;
    DOMTokenList.prototype.supports = function(token) { return token === 'ar' && mode === 'ios' ? true : supports.call(this, token); };
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function() {
      if (this.rel === 'ar' || this.href.startsWith('intent://')) {
        testAr.launches.push({ href: this.href, active: navigator.userActivation.isActive });
      } else click.call(this);
    };
    const matrix = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];
    const projection = [1,0,0,0, 0,1,0,0, 0,0,-1.002,-1, 0,0,-0.2,0];
    class TestSession extends EventTarget {
      renderState = {};
      environmentBlendMode = 'alpha-blend';
      inputSources = [];
      updateRenderState(state) { Object.assign(this.renderState,state); }
      async requestReferenceSpace(type) { return Object.assign(new EventTarget(), {type}); }
      async requestHitTestSource() { return { cancel() { testAr.cancelled++; } }; }
      requestAnimationFrame(callback) {
        return window.requestAnimationFrame(time => callback(time, {
          session: this,
          getViewerPose: () => ({views:[{transform:{matrix},projectionMatrix:projection}]}),
          getHitTestResults: () => {
            testAr.frames++;
            const hit = matrix.slice();
            hit[12]=0.1; hit[13]=-0.2; hit[14]=-0.8;
            if (testAr.surface === 'wall') hit[5]=0;
            return [{getPose:() => ({transform:{matrix:hit}})}];
          }
        }));
      }
      cancelAnimationFrame(id) { window.cancelAnimationFrame(id); }
      async end() { this.dispatchEvent(new Event('end')); }
    }
    const xr = mode === 'xr' ? {
      isSessionSupported: async () => true,
      requestSession: async (name, init) => {
        testAr.session = { name, features: init.requiredFeatures, active: navigator.userActivation.isActive };
        return new TestSession();
      }
    } : undefined;
    Object.defineProperty(navigator, 'xr', {value:xr, configurable:true});
    if (xr) {
      Object.defineProperty(window, 'XRSession', {value:TestSession, configurable:true});
      Object.defineProperty(window, 'XRWebGLBinding', {value:undefined, configurable:true});
      Object.defineProperty(window, 'XRWebGLLayer', {value:class {
        framebuffer=null; framebufferWidth=390; framebufferHeight=844;
        getViewport() { return {x:0,y:0,width:390,height:844}; }
      }, configurable:true});
      WebGL2RenderingContext.prototype.makeXRCompatible = async () => {};
    }
  })()` });

  const ar = `document.querySelector('button[aria-label="Kamera orqali partaga joylashtirish (AR)"]')`;
  const find = (text) => `[...document.querySelectorAll('button')].find(b=>b.innerText.trim()===${JSON.stringify(text)})`;
  const status = (text) => wait(`document.body.innerText.includes(${JSON.stringify(text)})`, text);
  async function navigate(slug, mode, userAgent) {
    if (userAgent) await call('Network.setUserAgentOverride', { userAgent });
    await call('Page.navigate', { url: `${origin}/t/${slug}?ar-test=${mode}` });
    await wait(`location.search.includes('ar-test=${mode}') && Boolean(${ar})`, slug);
  }
  const android = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/135.0.0.0 Mobile Safari/537.36';
  const ios = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1';

  await navigate('piramida', 'desktop');
  await clickSelector(ar);
  await wait("Boolean(document.querySelector('dialog[open] img')?.naturalWidth)", 'desktop QR fallback');
  await status('Bu brauzerda AR mavjud emas.');
  await navigate('hayvon-hujayrasi', 'viewer');
  await wait("Boolean(document.querySelector('canvas')) && performance.getEntriesByType('resource').some(entry => entry.name.endsWith('/models/real/animal-cell.glb'))", 'lesson WebGL model');

  if (origin.startsWith('https:')) {
    for (const [mode, agent] of [['ios', ios], ['android', android]]) {
      await navigate('hayvon-hujayrasi', mode, agent);
      await clickSelector(ar);
      await status('Darsdagi 3D modelga o‘tish');
      await click('Kamerada ochish');
      const launch = await wait('testAr.launches[0]', mode + ' native launch');
      assert(launch.active);
      const expected = `${origin}/models/real/animal-cell.${mode === 'ios' ? 'usdz' : 'glb'}`;
      assert.equal(mode === 'ios' ? launch.href : new URL(launch.href).searchParams.get('file'), expected);
    }
    await navigate('hayvon-hujayrasi', 'missing', android);
    await clickSelector(ar);
    await status('AR model faylini ochib bo‘lmadi.');
    assert.equal(await run(`${find('Kamerada ochish')}.disabled`), true);
  }

  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await navigate('quyosh-sistemasi', 'xr', android);
  const confirm = find('Shu yerga qo‘yish');
  const exit = `document.querySelector('button[aria-label="AR’dan chiqish"]')`;
  for (let pass = 1; pass <= 2; pass++) {
    await run("testAr.surface='wall'; testAr.frames=0; true");
    await clickSelector(ar);
    await wait(`testAr.frames > 2 && ${confirm}?.disabled === true`, 'wall rejected');
    assert.deepEqual(await run('testAr.session.features'), ['hit-test', 'dom-overlay']);
    assert.equal(await run('testAr.session.active'), true);
    await run("testAr.surface='desk'; true");
    await click('Shu yerga qo‘yish');
    await clickSelector(`document.querySelector('button[aria-label="Modelni kattalashtirish"]')`);
    await status('110%');
    if (pass === 1) {
      await call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 165, y: 380, id: 1 }, { x: 225, y: 380, id: 2 }] });
      await call('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 140, y: 380, id: 1 }, { x: 253, y: 380, id: 2 }] });
      await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await wait("parseInt(document.querySelector('output[aria-label=\"Model o‘lchami\"]').textContent, 10) > 110", 'two-finger pinch');
    }
    await clickSelector(`document.querySelector('button[aria-label="O‘ngga aylantirish"]')`);
    await click('Qismlar nomini ko‘rsatish');
    await click('Qismlarni ajratish');
    await click('Ma’lumot');
    await wait("Boolean(document.querySelector('section[aria-label=\"Qism haqida ma’lumot\"] h2'))", 'information panel');
    await click('Keyingi');
    await click('Qismlarni birlashtirish');
    await click('Modelni tiklash');
    await status('100%');
    if (pass === 1) {
      await call('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 1, mobile: true });
      assert(await run(`(() => {
        const r = document.querySelector('[aria-label="AR boshqaruvi"]').getBoundingClientRect();
        return r.width > 0 && r.x >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
      })()`));
      await click('Qayta joylashtirish');
      await click('Shu yerga qo‘yish');
    }
    await clickSelector(exit);
    await wait(`testAr.cancelled===${pass} && !${ar}.disabled`, 'session released');
  }

  assert.deepEqual(errors, []);
  console.log('AR: lesson 3D, desktop QR, HTTPS native checks (when enabled), simulated WebXR placement, pinch, component controls, landscape and repeated cleanup passed.');
} finally {
  ws?.close();
  browser.kill();
  await browserExited;
  await rm(profile, { force: true, recursive: true, maxRetries: 4, retryDelay: 150 });
}
