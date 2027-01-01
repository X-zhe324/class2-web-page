import { build } from 'esbuild'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..', '..')
const OUT = 'G:/对话目录/class2-web-page/demo/index.html'

const r = p => path.join(ROOT, p)
const rf = p => readFile(r(p), 'utf8')
const rb = p => readFile(r(p))

const common = {
  bundle: true,
  minify: true,
  target: ['es2021'],
  format: 'iife',
  legalComments: 'inline',
  absWorkingDir: ROOT
}

// 1. Build Three.js Old North Gate engine factory (includes embedded Kenney CC0 GLTF assets)
const enginesBuild = await build({
  ...common,
  entryPoints: ['scratch-build/gate/gate-engines.js'],
  write: false,
  globalName: 'Rendering'
})
const rendererFactoryCode = 'export function rendererFactory(){' + enginesBuild.outputFiles[0].text + '\nreturn Rendering}'

// 2. Build worker studio shell
const studioBuild = await build({
  ...common,
  entryPoints: ['scratch-build/gate/gate-studio.js'],
  write: false,
  plugins: [{
    name: 'renderer',
    setup(b) {
      b.onResolve({ filter: /^virtual:renderer$/ }, () => ({ path: 'studio', namespace: 'renderer' }))
      b.onLoad({ filter: /.*/, namespace: 'renderer' }, () => ({ contents: rendererFactoryCode, loader: 'js' }))
    }
  }]
})
const studioCode = studioBuild.outputFiles[0].text

// 3. Build gate-app.js with non-mutating shims for compass/runtime
const appBuild = await build({
  ...common,
  entryPoints: ['scratch-build/gate/gate-app.js'],
  loader: { '.svg': 'text' },
  write: false,
  plugins: [{
    name: 'shims',
    setup(b) {
      b.onLoad({ filter: /[\\/]src[\\/]compass\.js$/ }, async args => {
        let src = await readFile(args.path, 'utf8')
        src = src.replace(
          "const names=['首页','项目档案','灵感手记','影像记录','信息终端']",
          "const names=['首页','活动档案','同学手记','影像记录','班级终端']"
        )
        return { contents: src, loader: 'js', resolveDir: path.dirname(args.path) }
      })
      b.onLoad({ filter: /[\\/]src[\\/]runtime\.js$/ }, async args => {
        let src = await readFile(args.path, 'utf8')
        src = src.replace(
          /export function loadStudio\([\s\S]*?\n\}/,
          'export function loadStudio(){return Promise.resolve()}'
        )
        return { contents: src, loader: 'js', resolveDir: path.dirname(args.path) }
      })
    }
  }]
})
const appCode = appBuild.outputFiles[0].text

// 4. Inline OFL fonts + USTC-blue CS·2 brand mark
const [anybodyBuf, martianBuf, fieldscBuf, markSvgBuf] = await Promise.all([
  rb('media/fonts/anybody.woff2'),
  rb('media/fonts/martian-mono.woff2'),
  rb('media/fonts/field-sc.woff2'),
  rb('scratch-build/library/cs2-mark-blue.svg')
])
const fontMap = {
  '../media/fonts/anybody.woff2': `data:font/woff2;base64,${anybodyBuf.toString('base64')}`,
  '../media/fonts/martian-mono.woff2': `data:font/woff2;base64,${martianBuf.toString('base64')}`,
  '../media/fonts/field-sc.woff2': `data:font/woff2;base64,${fieldscBuf.toString('base64')}`
}
const markUri = `data:image/svg+xml;base64,${markSvgBuf.toString('base64')}`

// 5. Assemble CSS in exact YHMX cascade order + library-theme.css + gate-theme.css
const cssFiles = [
  'dist/paper.css',
  'src/base.css',
  'src/screens.css',
  'src/overlays.css',
  'src/motion.css',
  'src/atlas.css',
  'src/compass.css',
  'src/printing.css',
  'src/wayfinding.css',
  'src/workshop.css',
  'scratch-build/library/library-theme.css',
  'scratch-build/gate/gate-theme.css'
]
const cssParts = await Promise.all(cssFiles.map(async f => {
  let css = await rf(f)
  if (f === 'src/base.css') {
    for (const [k, v] of Object.entries(fontMap)) {
      css = css.replaceAll(`url(${k})`, `url(${v})`)
    }
    css = css.replace(
      '--zh:FieldSC,"PingFang SC","Microsoft YaHei",sans-serif',
      '--zh:FieldSC,"Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif'
    )
  }
  return `/* === ${f} === */\n` + css
}))
const bundledCss = cssParts.join('\n').replace(/<\/style/gi, '<\\/style')

const licensesText = [
  ...(await Promise.all([
    rf('LICENSE'),
    rf('node_modules/three/LICENSE'),
    rf('NOTICE.txt'),
    rf('media/fonts/anybody-LICENSE.txt'),
    rf('media/fonts/martian-mono-LICENSE.txt'),
    rf('media/fonts/noto-sans-sc-LICENSE.txt')
  ])),
  'Kenney Mini Characters 1 (character-male-a.gltf, character-female-a.gltf, character-male-b.gltf)\nLicense: CC0 1.0 Universal (Public Domain Dedication) — https://kenney.nl/assets/mini-characters-1'
].join('\n\n---\n\n').replace(/<\/script/gi, '<\\/script')

// 6. Clean semantic HTML matching YHMX structure (zero external assets, zero CC BY-NC bitmaps)
const html = `<!doctype html>
<html lang="zh-CN" data-type="software" data-radius="sharp" data-buttons="block" data-motion="live">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <meta name="theme-color" content="#eff2f5">
  <title>CS·2 · 老北门白模总图</title>
  <link rel="icon" type="image/svg+xml" href="${markUri}">
  <style>${bundledCss}</style>
</head>
<body id="app" data-page="home">
  <header class="nav">
    <a href="#main" class="skip skip-link">跳到主要内容</a>
    <button class="mark" data-open="profile" aria-label="班级档案" title="班级档案">
      <img src="${markUri}" width="52" height="52" alt="">
      <span><b>班级档案</b><small>CS·2 <i data-icon="expand"></i></small></span>
    </button>
    <nav class="rail" aria-label="主导航" data-opened="false">
      <div class="nav-shade" aria-hidden="true"></div>
      <div class="compass">
        <div class="wings" aria-hidden="true">
          <svg class="protractor" viewBox="-220 -36 440 268"></svg>
          <div class="arm"><i></i><u></u></div>
          <div class="hub-readout"></div>
        </div>
        <button class="nav-trigger" aria-keyshortcuts="T N" aria-expanded="false" aria-controls="sections terminal" aria-haspopup="dialog" aria-label="栏目导航" title="栏目导航">
          <i class="navigator" aria-hidden="true"><svg viewBox="-12 -12 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M0-12v4M0 8v4M-12 0h4M8 0h4M-8.5-8.5l2 2M8.5 8.5l-2-2M-8.5 8.5l2-2M8.5-8.5l-2 2"/></svg><i></i></i>
          <span>导航</span><i data-icon="down"></i>
        </button>
        <div class="rail-items" id="sections">
          <a draggable="false" href="#home" aria-label="首页" data-link="home" aria-current="page"><i data-icon="home"></i><b>首页</b><small aria-hidden="true">HOME</small></a>
          <a draggable="false" href="#projects" aria-label="活动档案" data-link="projects"><i data-icon="projects"></i><b>活动</b><small aria-hidden="true">EVENTS</small></a>
          <a draggable="false" href="#ideas" aria-label="同学手记" data-link="ideas"><i data-icon="ideas"></i><b>同学</b><small aria-hidden="true">NOTES</small></a>
          <a draggable="false" href="#gallery" aria-label="影像记录" data-link="gallery"><i data-icon="gallery"></i><b>影像</b><small aria-hidden="true">GALLERY</small></a>
          <a draggable="false" href="#log" aria-label="班级终端" data-link="log"><i data-icon="log"></i><b>终端</b><small aria-hidden="true">TERMINAL</small></a>
        </div>
      </div>
    </nav>
    <div class="utilities" role="group" aria-label="界面工具">
      <span class="local-time"><span class="running" aria-hidden="true"></span><time id="time"></time></span>
      <button class="icon-button cleaner" data-action="clean" aria-label="隐藏界面" title="隐藏界面 (X)"><i data-icon="hide"></i></button>
      <button class="icon-button" data-open="settings" aria-label="终端设置" title="终端设置"><i data-icon="settings"></i></button>
    </div>
    <p class="sr" role="status" id="announce"></p>
  </header>

  <main id="main" tabindex="-1">
    <section id="home" data-climate="01" data-mode="white" class="screen hero current" data-enter="off" aria-labelledby="home-h">
      <div class="scene-viewport">
        <div class="plot" aria-hidden="true">
          <div class="chart-paper"></div>
          <div class="heliograph" data-tilt>
            <div class="sun-ring"></div><div class="sun"></div>
            <svg viewBox="-280 -280 560 560"></svg>
            <span class="sun-cursor"></span>
          </div>
          <b class="station-letter">01</b>
          <svg class="lib-orbit" viewBox="-510 -196 1020 392" fill="none" aria-hidden="true">
            <g class="arc-orbit">
              <ellipse rx="458" ry="78" stroke="currentColor" stroke-width=".9" stroke-dasharray="1.4 5" opacity=".52"/>
              <ellipse rx="466" ry="84" stroke="#ffffff" stroke-width="2.1" opacity=".82"/>
              <ellipse rx="477" ry="94" pathLength="1000" stroke="currentColor" stroke-width="1.25" opacity=".62"/>
              <ellipse rx="483" ry="101" stroke="#ffffff" stroke-width="2.6" opacity=".66"/>
              <ellipse rx="482" ry="98" pathLength="1000" class="orbit-glow" stroke-width="3.6" stroke-dasharray="168 38 22 8 92 174 210 42 28 218"/>
              <ellipse rx="488" ry="108" stroke="currentColor" stroke-width=".85" opacity=".36" stroke-dasharray="4 9"/>
              <ellipse rx="463" ry="76" pathLength="1000" class="orbit-advance" stroke-width="3.2" stroke-dasharray="14 176 5 12 30 124 4 635"/>
              <path d="M-360 -116h44m16 0h6M126 112h58m6 0h12" class="orbit-glow" stroke-width="4.5"/>
              <g class="lib-probe">
                <circle r="8.5" fill="#2e9bff" fill-opacity=".24"/>
                <circle r="4.2" fill="#1e6feb" stroke="#ffffff" stroke-width="1.5"/>
              </g>
            </g>
          </svg>
          <svg class="registration" width="100%" height="100%"></svg>
        </div>
        <div class="site-drawing">
          <div class="diorama" role="group" tabindex="0" aria-label="老北门三维白模。拖动360度弹簧旋转，滚轮缩放，双击或按 Home 回正"></div>
        </div>
      </div>

      <div class="wrap home-hud">
        <div class="home-info">
          <h1 id="home-h"><span class="sr">CS·2 老北门</span></h1>
          <p class="byline"><i class="signal"></i><b>59个人的一年</b><span aria-hidden="true"></span><span lang="en">USTC OLD NORTH GATE</span></p>
          <a class="btn launch" href="#log" aria-keyshortcuts="J" aria-label="班级终端"><i data-icon="log"></i><strong>班级终端</strong><kbd aria-hidden="true">J</kbd><i data-icon="fast"></i></a>
        </div>

        <div class="slice-rule" hidden>
          <label for="stratum-gap"><i data-icon="layers"></i>层间距 <output for="stratum-gap">53%</output></label>
          <input type="range" id="stratum-gap" min="0" max="100" value="53" aria-label="建筑切片层间距">
          <span>横拖360°旋转 · 竖拖分层</span>
        </div>

        <p class="drag-hint" aria-hidden="true"><i></i><span>DRAG 360° · SCROLL ZOOM · L 蓝图 · C 分层</span></p>

        <div class="studio-tools">
          <button class="terrain-toggle dock-button" aria-keyshortcuts="C" data-shade="map" aria-pressed="false" title="建筑分层切片 (C)">
            <i data-icon="layers"></i><b>分层剖切</b><i data-icon="expand"></i>
          </button>
          <div class="scene-picker">
            <div class="site-ruler" tabindex="0" role="slider" aria-label="拖动切换视角" aria-valuemin="1" aria-valuemax="3" aria-valuenow="1" aria-valuetext="老北门正面">
              <div aria-hidden="true"><i></i><i></i><i></i><span></span></div>
            </div>
            <div class="stop-names" role="group" aria-label="观察机位"></div>
            <span class="sr" aria-live="polite"><span id="scene-n"></span> <span id="scene-name"></span></span>
          </div>
          <div class="atlas-views">
            <button class="dock-button" data-tray="building" aria-expanded="false" aria-controls="building"><i data-icon="drawing"></i><b>模型工具</b><i data-icon="down"></i></button>
          </div>
          <div class="tool-drawer" id="building" role="group" aria-label="模型工具" hidden>
            <div class="render-tools" role="group" aria-label="模型视图">
              <button data-shade="white" aria-label="白模视图" aria-pressed="true" title="白模视图"><i data-icon="solid"></i><b>白模</b></button>
              <button data-shade="ink" aria-label="线稿视图" aria-pressed="false" title="蓝图线稿 (L)"><i data-icon="drawing"></i><b>线稿</b></button>
              <button class="inspect-site" aria-pressed="false" title="放大查看建筑"><i data-icon="magnifier"></i><b>近观</b></button>
              <button class="slice-toggle" data-shade="cut" aria-pressed="false" aria-label="拆分建筑层" title="分层剖切 (C)"><i data-icon="layers"></i><b>分层</b></button>
            </div>
            <div class="site-tools">
              <i data-icon="orbit" aria-hidden="true"></i><b>拖动旋转</b>
              <span aria-hidden="true">019°</span>
              <button class="reset-site" aria-label="视角回正" title="视角回正 (Home)"><i data-icon="reset"></i>回正</button>
            </div>
          </div>
        </div>
      </div>
    </section>
  </main>

  <button class="restore" data-action="clean" hidden><i data-icon="eye"></i><span>恢复界面</span></button>
  <dialog class="panel settings" id="settings" aria-labelledby="settings-h">
    <header><h2 id="settings-h"><i data-icon="settings"></i>终端设置</h2><button class="close" data-close aria-label="关闭设置"><i data-icon="cross"></i></button></header>
    <div class="setting-body">
      <label><span id="sound-label">界面音效</span><input class="switch" id="audio" type="checkbox"></label>
      <label>减少动态效果<input class="switch" id="reduce" type="checkbox"></label>
      <label>鼠标视差<input class="switch" id="parallax" type="checkbox"></label>
      <button class="full-mode" data-action="fullscreen" aria-label="切换全屏" title="切换全屏 (F)"><span>进入全屏</span><i data-icon="full"></i></button>
      <button class="action" data-close>完成<i data-icon="check"></i></button>
    </div>
  </dialog>
  <div class="demo-toast" role="status" aria-live="polite" hidden></div>
  <script type="text/plain" id="licenses">${licensesText}</script>
  <script>${studioCode.replace(/<\/script/gi, '<\\/script')}</script>
  <script>${appCode.replace(/<\/script/gi, '<\\/script')}</script>
</body>
</html>
`

await mkdir(path.dirname(OUT), { recursive: true })
await writeFile(OUT, html, 'utf8')

// Assert zero external reference leaks
const bodyNoLic = html.replace(/<script type="text\/plain" id="licenses">[\s\S]*?<\/script>/, '')
const leaks = {
  mediaRef: (bodyNoLic.match(/\.\/media\//g) || []).length,
  distRef: (bodyNoLic.match(/\.\/dist\//g) || []).length,
  parentMediaRef: (bodyNoLic.match(/\.\.\/media\//g) || []).length,
  httpsSrcHref: (bodyNoLic.match(/(?:src|href)=["']https?:\/\//gi) || []).length,
  urlHttp: (bodyNoLic.match(/url\(["']?https?:\/\//gi) || []).length
}
console.log('Built:', OUT)
console.log('Total size:', (Buffer.byteLength(html, 'utf8') / 1024 / 1024).toFixed(2), 'MB')
console.log('Studio JS:', (Buffer.byteLength(studioCode, 'utf8') / 1024).toFixed(1), 'KB')
console.log('App JS:', (Buffer.byteLength(appCode, 'utf8') / 1024).toFixed(1), 'KB')
console.log('CSS:', (Buffer.byteLength(bundledCss, 'utf8') / 1024).toFixed(1), 'KB')
console.log('External ref leaks:', JSON.stringify(leaks))
if (Object.values(leaks).some(v => v > 0)) {
  throw new Error('Detected external reference leaks: ' + JSON.stringify(leaks))
}
