import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const indexPath = path.join(root, 'index.html');
const captureScreenshots = process.argv.includes('--screenshots');
assert.ok(existsSync(indexPath), `缺少交付页面：${indexPath}`);

function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google\\Chrome\\Application\\chrome.exe'),
  ].filter(Boolean);
  const executable = candidates.find(existsSync);
  assert.ok(executable, '未找到 Chrome/Edge；可设置 CHROME_PATH');
  return executable;
}

async function freePort() {
  const server = createServer();
  await new Promise((resolve, reject) => server.listen(0, '127.0.0.1', resolve).once('error', reject));
  const { port } = server.address();
  await new Promise(resolve => server.close(resolve));
  return port;
}

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function waitFor(fn, description, timeout = 30000) {
  const start = Date.now();
  let lastError;
  while (Date.now() - start < timeout) {
    try {
      const value = await fn();
      if (value) return value;
    } catch (error) {
      lastError = error;
    }
    await delay(100);
  }
  throw new Error(`等待超时：${description}${lastError ? `；${lastError.message}` : ''}`);
}

class CDP {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.nextId = 0;
    this.pending = new Map();
    this.events = [];
  }
  async open() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', event => {
      const message = JSON.parse(event.data);
      if (message.id) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        if (message.error) pending.reject(new Error(`${pending.method}: ${message.error.message}`));
        else pending.resolve(message.result);
      } else {
        this.events.push(message);
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.nextId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, method });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async evaluate(expression) {
    const result = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    }
    return result.result.value;
  }
  close() {
    this.ws.close();
  }
}

const executable = findBrowser();
const port = await freePort();
const profile = mkdtempSync(path.join(tmpdir(), 'laobeimen-cdp-'));
const browserOutput = [];
const browser = spawn(executable, [
  '--headless=new',
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${profile}`,
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-background-networking',
  '--disable-component-update',
  '--disable-features=Translate,MediaRouter',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--window-size=1440,1000',
  'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] });
browser.stderr.on('data', chunk => browserOutput.push(chunk.toString()));
const browserExited = new Promise(resolve => browser.once('exit', resolve));

let cdp;
try {
  const target = await waitFor(async () => {
    const response = await fetch(`http://127.0.0.1:${port}/json/list`);
    const targets = await response.json();
    return targets.find(item => item.type === 'page');
  }, 'Chrome DevTools 页面');
  cdp = new CDP(target.webSocketDebuggerUrl);
  await cdp.open();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Network.enable');
  await cdp.send('Log.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  });

  const diagnostics = () => cdp.evaluate('window.__LAOBEIMEN__.getDiagnostics()');
  const waitUntilReady = () => waitFor(async () => cdp.evaluate('window.__LAOBEIMEN__?.getDiagnostics().ready === true'), '场景 ready');
  const reloadAndWait = async () => {
    const previousOrigin = await cdp.evaluate('performance.timeOrigin');
    await cdp.send('Page.reload', { ignoreCache: true });
    await waitFor(async () => cdp.evaluate(`performance.timeOrigin > ${previousOrigin} && window.__LAOBEIMEN__?.getDiagnostics().ready === true`), '重新载入场景');
  };
  const click = async selector => {
    const point = await cdp.evaluate(`(() => {
      const element = document.querySelector(${JSON.stringify(selector)});
      if (!element) return null;
      const rect = element.getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    })()`);
    assert.ok(point, `控件不存在：${selector}`);
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: point.x, y: point.y });
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: point.x, y: point.y, button: 'left', buttons: 1, clickCount: 1 });
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: point.x, y: point.y, button: 'left', buttons: 0, clickCount: 1 });
  };
  const key = async (keyName, code, virtualKey) => {
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: keyName, code, windowsVirtualKeyCode: virtualKey, nativeVirtualKeyCode: virtualKey });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code, windowsVirtualKeyCode: virtualKey, nativeVirtualKeyCode: virtualKey });
  };
  const capture = async (filename, save = true) => {
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
    if (save) {
      writeFileSync(path.join(root, filename), Buffer.from(data, 'base64'));
      console.log(`SCREENSHOT ${filename}`);
    }
    return data;
  };

  await cdp.send('Page.navigate', { url: pathToFileURL(indexPath).href });
  await waitUntilReady();
  const initial = await diagnostics();

  assert.equal(initial.piers, 4, '应有四个门垛');
  assert.equal(initial.openings, 3, '应有三个真实门洞');
  assert.equal(initial.beams, 1, '应有一根通长横梁');
  assert.equal(initial.people, 3, '应有三个低模人物');
  assert.equal(initial.stoneBalls, 10, '前景参考对应十颗石球');
  assert.equal(initial.schoolName, '中国科学技术大学');
  assert.equal(initial.schoolNameTexture, true, '校名应使用贴图');
  assert.equal(initial.schoolNameColor, '#b43a32', '校名应使用砖红色');
  assert.equal(initial.modelAsset, 'Quaternius Casual_Male.glb', '应使用指定的现成低模');
  assert.equal(initial.peopleMeshCount, 3, '三个人物都必须有真实网格');
  assert.deepEqual(initial.walkClipNames, ['Walk', 'Walk', 'Walk'], '三个人物都应播放 Walk 动画');
  assert.deepEqual(initial.centralOpening, { minX: -2.4, maxX: 2.4 }, '中央门洞净宽应为 4.8');
  assert.equal(initial.pathSamples.length, 3, '三个人物都应有可检查的行走路径');
  for (const samples of initial.pathSamples) {
    assert.equal(samples.length, 41);
    for (let i = 0; i < samples.length; i++) {
      assert.ok(Math.abs(samples[i].x) < initial.centralOpening.maxX, '人物路径不能穿过门垛');
      assert.ok(samples[i].y >= 0, '人物不能走到地面以下');
      if (i > 0) assert.ok(samples[i].z < samples[i - 1].z, '人物应持续朝门内行走');
    }
  }
  console.log('PASS 离线结构、四个人物路径采样与红字贴图');

  const loopExit = await waitFor(async () => {
    const current = await diagnostics();
    const progress = (6.2 - current.peoplePositions[2].z) / 10.4;
    return progress >= 0.968 && progress <= 0.982 ? { current, progress } : null;
  }, '第三位人物进入循环淡出区间', 12000);
  const exitVisual = loopExit.current.peopleVisualStates?.[2];
  assert.ok(exitVisual, '应能从真实人物读取可见性和透明度');
  assert.equal(exitVisual.visible, true, `人物在 progress=${loopExit.progress.toFixed(3)} 仍应渐隐，不应直接消失`);
  assert.ok(exitVisual.opacity > 0 && exitVisual.opacity < 0.9, '循环末端应正在淡出');
  const loopEntry = await waitFor(async () => {
    const current = await diagnostics();
    const progress = (6.2 - current.peoplePositions[2].z) / 10.4;
    return progress >= 0.005 && progress <= 0.025 ? { current, progress } : null;
  }, '第三位人物进入循环淡入区间', 5000);
  const entryVisual = loopEntry.current.peopleVisualStates?.[2];
  assert.equal(entryVisual.visible, true, '人物在淡入区间应可见');
  assert.ok(entryVisual.opacity > 0 && entryVisual.opacity < 0.9, '循环起点应正在淡入，不应突然不透明地出现');
  console.log('PASS 人物循环边界渐隐渐显，无可见瞬移');

  await click('#pause');
  assert.equal((await diagnostics()).paused, true, '暂停按钮应暂停人物');
  const pausedA = (await diagnostics()).peoplePositions;
  await delay(220);
  const pausedB = (await diagnostics()).peoplePositions;
  assert.deepEqual(pausedB, pausedA, '暂停时人物位置应保持稳定');
  assert.equal(await cdp.evaluate("document.querySelector('#pause').textContent"), '继续');
  await click('#pause');
  await waitFor(async () => {
    const current = (await diagnostics()).peoplePositions;
    return current.some((position, index) => Math.abs(position.z - pausedB[index].z) > 0.01);
  }, '继续后人物恢复行走');
  console.log('PASS 暂停、位置稳定与继续行走');

  const initialCamera = initial.camera;
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 900, y: 500, button: 'left', buttons: 1, clickCount: 1 });
  for (let i = 1; i <= 12; i++) {
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 900 + i * 12, y: 500 + i * 3, button: 'left', buttons: 1 });
    await delay(18);
  }
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 1044, y: 536, button: 'left', buttons: 0, clickCount: 1 });
  await waitFor(async () => {
    const current = await diagnostics();
    return Math.abs(current.camera.targetYaw - initialCamera.targetYaw) > 0.2 && current.viewSettled;
  }, '拖拽改变视角并由弹簧回稳');
  console.log('PASS 真实鼠标拖拽与阻尼弹簧回稳');

  await click('#reset');
  await waitFor(async () => {
    const current = (await diagnostics()).camera;
    return current.targetYaw === initialCamera.targetYaw && current.targetPitch === initialCamera.targetPitch && current.targetScale === 1;
  }, '复位目标');
  await waitFor(async () => (await diagnostics()).viewSettled, '复位弹簧稳定');
  const resetCamera = (await diagnostics()).camera;
  assert.ok(Math.abs(resetCamera.yaw - initialCamera.yaw) < 0.003, '复位后 yaw 应回到初始值');
  assert.ok(Math.abs(resetCamera.pitch - initialCamera.pitch) < 0.003, '复位后 pitch 应回到初始值');
  console.log('PASS 复位按钮恢复初始视角');

  await cdp.evaluate("document.querySelector('#scene').focus()");
  await key('ArrowRight', 'ArrowRight', 39);
  await waitFor(async () => {
    const current = await diagnostics();
    return current.camera.targetYaw > initialCamera.targetYaw + 0.05 && current.viewSettled;
  }, '键盘旋转并回稳');
  await key('Home', 'Home', 36);
  await waitFor(async () => (await diagnostics()).viewSettled && (await diagnostics()).camera.targetYaw === initialCamera.targetYaw, 'Home 复位');
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 900, y: 500, deltaX: 0, deltaY: -100000 });
  await waitFor(async () => (await diagnostics()).camera.targetScale === 1.65 && (await diagnostics()).viewSettled, '滚轮缩放上限');
  assert.ok((await diagnostics()).camera.scale <= 1.65001, '缩放不得超过上限');
  await click('#reset');
  await waitFor(async () => (await diagnostics()).viewSettled, '截图前视角稳定');
  console.log('PASS 键盘、Home 复位与滚轮缩放边界');

  await delay(500);
  const desktopImage = await capture('screenshot-desktop.png', captureScreenshots);
  const contrast = await cdp.evaluate(`(async () => {
    const image = new Image();
    image.src = 'data:image/png;base64,${desktopImage}';
    await image.decode();
    const surface = document.createElement('canvas');
    surface.width = image.width;
    surface.height = image.height;
    const context = surface.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0);
    const mean = (x, y, width, height) => {
      const pixels = context.getImageData(x, y, width, height).data;
      let sum = 0;
      for (let i = 0; i < pixels.length; i += 4) sum += 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2];
      return sum / (pixels.length / 4);
    };
    return { paper: mean(1260, 470, 70, 140), stone: mean(1075, 475, 28, 90) };
  })()`);
  assert.ok(contrast.paper - contrast.stone >= 10 && contrast.stone < 240, `门垛应与纸面保持清晰明度差：${JSON.stringify(contrast)}`);
  console.log(`PASS 白模与纸面明度差 ${JSON.stringify(contrast)}`);

  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await reloadAndWait();
  const mobile = await cdp.evaluate(`(() => ({
    width: innerWidth,
    height: innerHeight,
    scrollWidth: document.documentElement.scrollWidth,
    title: document.querySelector('h1').textContent,
    buttons: [...document.querySelectorAll('.control')].map(button => {
      const rect = button.getBoundingClientRect();
      return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, height: rect.height };
    }),
  }))()`);
  assert.equal(mobile.width, 390);
  assert.equal(mobile.height, 844);
  assert.equal(mobile.title, 'CS·2');
  assert.ok(mobile.scrollWidth <= 390, '手机页面不得横向溢出');
  for (const button of mobile.buttons) {
    assert.ok(button.left >= 0 && button.right <= 390, '手机控件不得裁切');
    assert.ok(button.bottom <= 844, '手机控件应位于视口内');
    assert.ok(button.height >= 44, '手机控件触控高度至少 44px');
  }
  await delay(500);
  if (captureScreenshots) await capture('screenshot-mobile.png');
  console.log('PASS 390×844 手机布局、无溢出与 44px 触控目标');

  for (const [width, height] of [[844, 390], [740, 360]]) {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
    await delay(350);
    const layout = await cdp.evaluate(`(() => {
      const rect = selector => {
        const r = document.querySelector(selector).getBoundingClientRect();
        return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
      };
      const heroParts = [...document.querySelectorAll('.hero > *')]
        .filter(element => getComputedStyle(element).display !== 'none')
        .map(element => {
          const r = element.getBoundingClientRect();
          return { top: r.top, bottom: r.bottom };
        });
      return {
        scrollWidth: document.documentElement.scrollWidth,
        heroTop: Math.min(...heroParts.map(part => part.top)),
        heroBottom: Math.max(...heroParts.map(part => part.bottom)),
        topbarBottom: rect('.topbar').bottom,
        footerTop: rect('.bottom-bar').top,
        controls: [...document.querySelectorAll('.control')].map(button => {
          const r = button.getBoundingClientRect();
          return { left: r.left, right: r.right, bottom: r.bottom };
        }),
      };
    })()`);
    assert.ok(layout.scrollWidth <= width, `${width}×${height} 不得横向溢出`);
    assert.ok(layout.heroTop >= layout.topbarBottom + 4, `${width}×${height} 标题不得与顶栏重叠`);
    assert.ok(layout.heroBottom <= layout.footerTop - 8, `${width}×${height} 标题正文区不得与页脚重叠：${JSON.stringify(layout)}`);
    for (const control of layout.controls) {
      assert.ok(control.left >= 0 && control.right <= width && control.bottom <= height, `${width}×${height} 控件不得裁切`);
    }
  }
  console.log('PASS 844×390 与 740×360 短横屏无裁切、无页脚重叠');

  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  await reloadAndWait();
  const normalMotion = await diagnostics();
  assert.equal(normalMotion.reducedMotion, false);
  assert.equal(normalMotion.paused, false);
  await cdp.evaluate("document.querySelector('#scene').focus()");
  await key('ArrowRight', 'ArrowRight', 39);
  await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await waitFor(async () => {
    const current = await diagnostics();
    return current.reducedMotion && current.paused && current.viewSettled;
  }, '不刷新页面切换减少动态效果', 3000);
  const reduced = await diagnostics();
  const reducedPositions = reduced.peoplePositions;
  await delay(220);
  assert.deepEqual((await diagnostics()).peoplePositions, reducedPositions, '切换减少动态效果后人物不得继续移动');
  await key('ArrowRight', 'ArrowRight', 39);
  const reducedRotated = await diagnostics();
  assert.ok(Math.abs(reducedRotated.camera.targetYaw - reduced.camera.targetYaw - 0.12) < 1e-9, '减少动态效果时仍可手动旋转');
  assert.equal(reducedRotated.viewSettled, true, '减少动态效果时视角直接到位');
  await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  await waitFor(async () => (await diagnostics()).reducedMotion === false, '恢复普通动态偏好', 3000);
  assert.equal((await diagnostics()).paused, true, '切回普通模式不得未经操作自动恢复人物');
  console.log('PASS 运行时切换 prefers-reduced-motion、立即停稳且切回不自动恢复');

  const externalRequests = cdp.events
    .filter(event => event.method === 'Network.requestWillBeSent')
    .map(event => event.params.request.url)
    .filter(url => /^https?:/i.test(url));
  assert.deepEqual(externalRequests, [], '离线页面不应请求外部资源');
  const finalDiagnostics = await diagnostics();
  assert.deepEqual(finalDiagnostics.externalRequests, [], '页面性能记录中也不应有外部资源');
  const pageErrors = cdp.events.filter(event => event.method === 'Runtime.exceptionThrown');
  assert.equal(pageErrors.length, 0, '页面不应产生运行时异常');
  const consoleErrors = cdp.events.filter(event =>
    (event.method === 'Runtime.consoleAPICalled' && event.params.type === 'error') ||
    (event.method === 'Log.entryAdded' && event.params.entry.level === 'error'));
  assert.equal(consoleErrors.length, 0, `控制台不应有错误：${JSON.stringify(consoleErrors)}`);

  console.log('PASS 零外部请求、零运行时异常、零控制台错误');
  console.log(JSON.stringify({
    result: 'ALL PASS',
    browser: path.basename(executable),
    structure: { piers: initial.piers, openings: initial.openings, beams: initial.beams, people: initial.people, stoneBalls: initial.stoneBalls },
    model: initial.modelAsset,
    walkClips: initial.walkClipNames,
    centralOpening: initial.centralOpening,
    pathSamples: initial.pathSamples.map(samples => samples.length),
    desktop: '1440×1000',
    mobile: '390×844',
    reducedMotion: true,
    screenshots: captureScreenshots,
  }, null, 2));
} catch (error) {
  const exceptions = cdp?.events.filter(event => event.method === 'Runtime.exceptionThrown') || [];
  console.error(`FAIL ${error.stack || error.message}`);
  if (exceptions.length) console.error(JSON.stringify(exceptions, null, 2));
  if (browserOutput.length) console.error(browserOutput.join('').slice(-4000));
  process.exitCode = 1;
} finally {
  if (cdp) {
    await cdp.send('Browser.close').catch(() => {});
    cdp.close();
  }
  if (browser.exitCode === null) browser.kill();
  await Promise.race([browserExited, delay(10000)]);
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
