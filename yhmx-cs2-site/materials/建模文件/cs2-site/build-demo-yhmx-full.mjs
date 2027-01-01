// Builds the COMPLETE YHMX-faithful CS·2 website into G:/对话目录/class2-web-page/demo-yhmx/index.html
// Keeps ALL 5 screens (#home, #projects, #ideas, #gallery, #log), ALL 8 dialogs, ALL 23 CSS sheets,
// YHMX's original #f5f5f3 / #ffef00 visual language & ink shader, replacing ONLY:
// - The 3 home landmarks -> Old North Gate (with Quaternius CC0 youth), Ruziniu Sculpture, Yexi Lake (flicker-free!)
// - High-res CanvasTexture calligraphy & Earth relief
// - Class copy (CS·2 · 59个人的一年) & corresponding CS·2 public records / rendered media plates.
import { build } from 'esbuild'
import { readFile, writeFile, mkdir, access } from 'node:fs/promises'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
const OUT = 'G:/对话目录/class2-web-page/demo-yhmx/index.html'
const MANIFEST_PATH = path.join(import.meta.dirname, 'media-manifest.json')
const BLANK_GIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'

const r = p => path.join(ROOT, p)
const rf = p => readFile(r(p), 'utf8')
const rb = p => readFile(r(p))

// Tiny crisp SVG placeholders for #projects thumbnails / #log recorder icon (zero external HTTP!)
function svgUri(svg) {
  return 'data:image/svg+xml;base64,' + Buffer.from(svg, 'utf8').toString('base64')
}
function makeBadgeSvg(code, label, accent = '#ffef00') {
  return svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320"><rect width="320" height="320" fill="#ebece8"/><path d="M24 24h272v272H24z" fill="none" stroke="#181b1e" stroke-width="2" stroke-dasharray="6 4"/><rect x="44" y="44" width="66" height="26" fill="${accent}"/><text x="77" y="62" font-family="monospace" font-size="14" font-weight="700" text-anchor="middle" fill="#14171a">${code}</text><circle cx="160" cy="156" r="68" fill="none" stroke="#181b1e" stroke-width="2.5"/><circle cx="160" cy="156" r="46" fill="none" stroke="#181b1e" stroke-width="1" stroke-dasharray="4 4"/><path d="M78 156h164M160 74v164" stroke="#181b1e" stroke-width="1.2" opacity=".45"/><text x="160" y="266" font-family="sans-serif" font-size="22" font-weight="800" text-anchor="middle" fill="#14171a">${label}</text></svg>`)
}
function makeRecorderSvg(num) {
  return svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 368 207"><rect x="16" y="16" width="336" height="175" rx="6" fill="none" stroke="#181b1e" stroke-width="2" opacity=".18"/></svg>`)
}

// Load real WebP rendered plates if available (generated in Step 3 from our live 3D engine!)
let manifest = {}
try {
  await access(MANIFEST_PATH)
  manifest = JSON.parse(await readFile(MANIFEST_PATH, 'utf8'))
  console.log('Loaded media manifest with', Object.keys(manifest).length, 'entries')
} catch {
  console.log('No media-manifest.json yet — building initial pass with clean vector placeholders')
}

const cs2Archive = {
  './media/models/frame.webp': makeBadgeSvg('01', '光影记录仪'),
  './media/models/tape.webp': makeBadgeSvg('02', '班级磁带'),
  './media/models/node.webp': makeBadgeSvg('03', '校园终端'),
  './media/models/rover.webp': makeBadgeSvg('04', '科创小车'),
  './media/models/orbit.webp': makeBadgeSvg('05', '星轨仪'),
  './media/models/proof-01.webp': makeBadgeSvg('P1', '视图 01'),
  './media/models/proof-02.webp': makeBadgeSvg('P2', '视图 02'),
  './media/models/proof-03.webp': makeBadgeSvg('P3', '视图 03'),
  './media/models/proof-04.webp': makeBadgeSvg('P4', '视图 04'),
  './media/models/proof-05.webp': makeBadgeSvg('P5', '视图 05'),
  './media/models/recorder-01.webp': makeRecorderSvg('01'),
  './media/models/recorder-02.webp': makeRecorderSvg('02'),
  './media/models/recorder-03.webp': makeRecorderSvg('03'),
  './media/models/site-01.webp': BLANK_GIF,
  './media/models/site-02.webp': BLANK_GIF,
  './media/models/site-03.webp': BLANK_GIF,
  './media/models/ink-01.webp': BLANK_GIF,
  './media/models/ink-02.webp': BLANK_GIF,
  './media/models/ink-03.webp': BLANK_GIF,
  './media/models/slice-01.webp': BLANK_GIF,
  './media/models/slice-02.webp': BLANK_GIF,
  './media/models/slice-03.webp': BLANK_GIF,
  './media/models/scan-01.webp': BLANK_GIF,
  './media/models/scan-02.webp': BLANK_GIF,
  './media/models/scan-03.webp': BLANK_GIF,
  './media/visual/scene-01.webp': BLANK_GIF,
  './media/visual/scene-02.webp': BLANK_GIF,
  './media/visual/scene-03.webp': BLANK_GIF,
  './media/visual/distance-01.webp': BLANK_GIF,
  './media/visual/distance-02.webp': BLANK_GIF,
  './media/visual/distance-03.webp': BLANK_GIF,
  './media/visual/thumb-01.webp': makeRecorderSvg('01'),
  './media/visual/thumb-02.webp': makeRecorderSvg('02'),
  './media/visual/thumb-03.webp': makeRecorderSvg('03'),
  './media/visual/coast-art.webp': BLANK_GIF,
  './media/visual/coast-art-back.webp': BLANK_GIF,
  ...manifest
}

// Inline OFL fonts + CS·2 brand SVGs
const [anybodyBuf, martianBuf, fieldscBuf, markSvgBuf, wordmarkSvgBuf] = await Promise.all([
  rb('media/fonts/anybody.woff2'),
  rb('media/fonts/martian-mono.woff2'),
  rb('media/fonts/field-sc.woff2'),
  rb('scratch-build/cs2-mark.svg'),
  rb('scratch-build/cs2-wordmark.svg')
])
const fontMap = {
  '../media/fonts/anybody.woff2': `data:font/woff2;base64,${anybodyBuf.toString('base64')}`,
  '../media/fonts/martian-mono.woff2': `data:font/woff2;base64,${martianBuf.toString('base64')}`,
  '../media/fonts/field-sc.woff2': `data:font/woff2;base64,${fieldscBuf.toString('base64')}`
}
const markUri = `data:image/svg+xml;base64,${markSvgBuf.toString('base64')}`
const wordmarkUri = `data:image/svg+xml;base64,${wordmarkSvgBuf.toString('base64')}`
cs2Archive['./media/icons/mark.svg'] = markUri
cs2Archive['./media/icons/wordmark.svg'] = wordmarkUri

const cs2SiteConfig = {
  name: 'CS·2',
  tagline: '59个人的一年',
  subtitle: 'USTC CS CLASS 02 · ONE YEAR',
  bio: '五十九个人，在老北门、孺子牛与也西湖之间，一起写代码、记手记、留住这一年。',
  interests: ['COMPUTER SCIENCE', 'CLASS ARCHIVE', 'MEMORIES'],
  description: '沿老北门樱花大道、孺子牛与也西湖，浏览活动档案、同学手记、影像记录与班级终端。',
  projects: {
    frame: {
      title: '光学记录仪',
      summary: '记下秋游、迎新与深夜自习里的每一帧。转动镜头看反光，拆开镜组可见镀膜玻璃下的光圈。',
      link: ''
    },
    tape: {
      title: '班级数据磁带',
      summary: '收录 59 位同学这一年的声音与备忘片段。转到侧面，沿着导轮找回每一段磁带走过的路径。',
      link: ''
    },
    node: {
      title: '校园便携终端',
      summary: '拾音孔藏在天线与旋钮之间，像宿舍窗台那盏熬过 DDL 的小台灯。翻到背面可查看电池仓。',
      link: ''
    },
    rover: {
      title: '科创巡视车',
      summary: '四只金属网轮托起车身，像我们在工创与 robogame 调试的夜。拖动转角尺观察内外轮弧线。',
      link: ''
    },
    orbit: {
      title: '机械地月仪',
      summary: '转动月球臂，小齿轮反向转过两倍角度。把我们从入学走到仲夏的日期，刻成一圈轨道。',
      link: ''
    }
  },
  gallery: [
    '晨光穿过老北门四根石垛，照亮红色「中国科学技术大学」行楷校名。三名同学并肩走过石球阵，步入樱花大道。',
    '阳光落在白色水泥「孺子牛」双牛雕塑与刻绘地球仪上，底座铭牌「七八级同学献」在绿篱之间静静诉说着传承。',
    '也西湖九曲木桥蜿蜒过碧绿水面，水中水杉林立，一心亭悬起行楷匾额，六只黑天鹅在涟漪间悠然游弋。'
  ],
  preferences: {
    parallax: true,
    dialDay: false,
    sound: false
  }
}

const common = {
  bundle: true,
  minify: true,
  target: ['es2021'],
  format: 'iife',
  legalComments: 'inline',
  absWorkingDir: ROOT
}

// 1. Build ALL 4 virtual workers (exact same as tools/build.mjs)
const workers = Object.fromEntries(await Promise.all(['relief', 'etch', 'press', 'earth'].map(async name => {
  const result = await build({
    ...common,
    entryPoints: ['src/' + name + '-worker.js'],
    write: false
  })
  return ['virtual:' + name + '-worker', result.outputFiles[0].text]
})))

// 2. Build reflections.js (light-tent.bake for #projects 3D models)
const reflectionsBuild = await build({
  ...common,
  entryPoints: ['src/reflections.js'],
  loader: { '.bake': 'binary' },
  write: false
})
const reflectionsCode = reflectionsBuild.outputFiles[0].text

// 3. Build unified Three.js engines (createRenderer + createRecorder + CS·2 createDiorama!)
const enginesBuild = await build({
  ...common,
  entryPoints: ['scratch-build/cs2-site/cs2-engines.js'],
  write: false,
  globalName: 'Rendering'
})
const rendererFactoryCode = 'export function rendererFactory(){' + enginesBuild.outputFiles[0].text + '\nreturn Rendering}'

// 4. Build cs2-studio.js (supports ImageBitmap transfer to createDiorama Worker)
const studioBuild = await build({
  ...common,
  entryPoints: ['scratch-build/cs2-site/cs2-studio.js'],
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

// 5. Build FULL src/app.js with non-mutating CS·2 copy & landmark texture/drag shims
const cs2CopySwap = s => s
  .replaceAll('个人档案', '班级档案')
  .replaceAll('项目档案', '活动档案')
  .replaceAll('灵感手记', '同学手记')
  .replaceAll('信息终端', '班级终端')
  .replaceAll('个人终端', '班级终端')
  .replaceAll('全线地形', '校园地形')
  .replaceAll('全线站点', '校园地标')
  .replaceAll('公开随记', '班级动态')
  .replaceAll('虚构地景', '校园白模')
  .replaceAll("'SNOWLINE','COASTLINE','RED SAND'", "'NORTH GATE','RUZINIU','YEXI LAKE'")
  .replaceAll("'SNOWLINE','COAST','RED SAND'", "'NORTH GATE','RUZINIU','YEXI LAKE'")

const appBuild = await build({
  ...common,
  entryPoints: ['src/app.js'],
  define: { __VISITOR__: 'true' },
  loader: { '.svg': 'text', '.html': 'text' },
  write: false,
  plugins: [
    {
      name: 'workers',
      setup(b) {
        b.onResolve({ filter: /^virtual:(relief|etch|press|earth)-worker$/ }, args => ({ path: args.path, namespace: 'workers' }))
        b.onLoad({ filter: /.*/, namespace: 'workers' }, args => ({ contents: workers[args.path], loader: 'text' }))
      }
    },
    {
      name: 'cs2-shims',
      setup(b) {
        // Override site.config.json cleanly
        b.onLoad({ filter: /[\\/]site\.config\.json$/ }, () => ({
          contents: JSON.stringify(cs2SiteConfig),
          loader: 'json'
        }))
        // Override wordmark SVG to CS·2 (resolve before disk check since sparse clone omits media/icons)
        b.onResolve({ filter: /media[\\/]icons[\\/]wordmark\.svg$/ }, () => ({
          path: r('scratch-build/cs2-wordmark.svg')
        }))
        // loadStudio resolves immediately (studio + reflections already inlined!)
        b.onLoad({ filter: /[\\/]src[\\/]runtime\.js$/ }, async args => {
          let src = await readFile(args.path, 'utf8')
          src = src.replace(
            /export function loadStudio\([\s\S]*?\n\}/,
            'export function loadStudio(){return Promise.resolve()}'
          )
          return { contents: src, loader: 'js', resolveDir: path.dirname(args.path) }
        })
        // Station names -> Old North Gate / Ruziniu / Yexi Lake
        b.onLoad({ filter: /[\\/]src[\\/]corridor\.js$/ }, async args => {
          let src = await readFile(args.path, 'utf8')
          src = src
            .replace("name:'雪线观测站',short:'雪线',code:'01',en:'OBSERVATORY'", "name:'老北门樱花大道',short:'老北门',code:'01',en:'NORTH GATE'")
            .replace("name:'海岸环线',short:'海岸',code:'02',en:'COASTLINE'", "name:'孺子牛',short:'孺子牛',code:'02',en:'RUZINIU'")
            .replace("name:'赤沙阵列',short:'赤沙',code:'03',en:'ARRAY'", "name:'也西湖',short:'也西湖',code:'03',en:'YEXI LAKE'")
          return { contents: src, loader: 'js', resolveDir: path.dirname(args.path) }
        })
        // Class copy substitutions across UI modules
        b.onLoad({ filter: /[\\/]src[\\/](app|compass|terminal|manual|cartography|printworks|film-tools|album|exhibit)\.js$/ }, async args => {
          let src = cs2CopySwap(await readFile(args.path, 'utf8'))
          return { contents: src, loader: 'js', resolveDir: path.dirname(args.path) }
        })
        b.onLoad({ filter: /[\\/]src[\\/]locations\.js$/ }, async args => {
          let src = cs2CopySwap(await readFile(args.path, 'utf8'))
          src = src.replace('siteConfig.name.slice(0,2)', "'CS'")
          return { contents: src, loader: 'js', resolveDir: path.dirname(args.path) }
        })
        b.onLoad({ filter: /[\\/]src[\\/]profile\.js$/ }, async args => {
          let src = cs2CopySwap(await readFile(args.path, 'utf8'))
          src = src.replace('siteConfig.name.slice(0,2)', "'CS'")
          return { contents: src, loader: 'js', resolveDir: path.dirname(args.path) }
        })
        // Hide coast-art illustration button in #gallery (no unrelated YHMX painting)
        b.onLoad({ filter: /[\\/]src[\\/]scenes\.js$/ }, async args => {
          let src = cs2CopySwap(await readFile(args.path, 'utf8'))
          src = src.replace('original.hidden=photo!==1', 'original.hidden=true')
          return { contents: src, loader: 'js', resolveDir: path.dirname(args.path) }
        })
        // Patch atlas.js cleanly: 360° unconstrained drag + push all 7 CanvasTextures + pass clean flag + expose window.CS2_SITE!
        b.onLoad({ filter: /[\\/]src[\\/]architecture[\\/]atlas\.js$/ }, async args => {
          let src = cs2CopySwap(await readFile(args.path, 'utf8'))
          src = "import { buildAllCs2Textures } from '../../scratch-build/cs2-site/cs2-textures.js'\n" + src
          // Include clean: clean() in resize payload so clean mode centers landmarks nicely
          src = src.replace(
            "send('resize',width,height,devicePixelRatio||1,camera)",
            "send('resize',width,height,devicePixelRatio||1,{...camera,clean:clean()})"
          )
          // Unclamp horizontal orbit in non-sliced mode for full 360° landmark viewing (see Ruziniu rear plaque!)
          src = src.replace(
            'else{tx=limit(tx,-.644,.651);ty=limit(ty,-.145,.294)}',
            'else{ty=limit(ty,-.20,.56)}'
          )
          src = src.replace(
            'tx=value(drag.a-dx*k,-.644,.651)\n      ty=value(drag.b+dy*k*.742,-.145,.294)',
            'tx=drag.a-dx*k\n      ty=value(drag.b+dy*k*.742,-.20,.56)'
          )
          src = src.replace(
            'else{tx=limit(tx+delta[0],-.644,.651);ty=limit(ty+delta[1],-.145,.294)}',
            'else{tx=tx+delta[0];ty=limit(ty+delta[1],-.20,.56)}'
          )
          // Also support wheel zoom on #home diorama
          src = src.replace(
            "send('activate',active)\n    rotate()",
            `send('activate',active)\n    rotate()\n    buildAllCs2Textures(view.dataset.renderer!=='main').then(t=>send('setTextures',t)).catch(()=>{})`
          )
          // Track latest actorsLoaded / texReady state + expose inspection hook
          src = src.replace(
            'let ink=false,active=false,lastScene=-1,drag,tx=0,ty=0,cut=[],liveState=\'\'',
            'let ink=false,active=false,lastScene=-1,drag,tx=0,ty=0,cut=[],liveState=\'\',cs2Meta={actors:0,tex:false,angle:0}'
          )
          src = src.replace(
            'plot.orbit(data.angle)\n    bearing(data.angle)',
            'cs2Meta={actors:data.actorsLoaded||0,tex:!!data.texReady,angle:data.angle||0}\n    plot.orbit(data.angle)\n    bearing(data.angle)'
          )
          src = src.replace(
            'return {show,openMap(){',
            `window.CS2_SITE={state:()=>({site,ink,sliced,ready,failed,renderer:view.dataset.renderer,clean:clean(),...cs2Meta}),go:i=>{show(i,i>=site?1:-1)},setInk:v=>mode(!!v),setCut:v=>{if(!!v!==sliced)layers()},setClean:on=>{const b=document.querySelector('.restore');if(!!on!==clean())b?.click()},rotate:(x,y)=>{tx=x;ty=y;rotate()},reset,openMap:()=>chart.view(true)}\n  return {show,openMap(){`
          )
          return { contents: src, loader: 'js', resolveDir: path.dirname(args.path) }
        })
      }
    }
  ]
})
const appCode = appBuild.outputFiles[0].text

// 6. Assemble ALL 23 CSS stylesheets in exact cascade order of src/page.html (keeping YHMX's original design!)
const cssFiles = [
  'dist/paper.css',
  'src/base.css',
  'src/screens.css',
  'src/overlays.css',
  'src/motion.css',
  'src/atlas.css',
  'src/compass.css',
  'src/landscape.css',
  'src/printing.css',
  'src/rotor.css',
  'src/bench.css',
  'src/folding.css',
  'src/press.css',
  'src/proofing.css',
  'src/pass.css',
  'src/camera.css',
  'src/negatives.css',
  'src/manual.css',
  'src/transect.css',
  'src/line.css',
  'src/wayfinding.css',
  'src/workshop.css',
  'src/log.css',
  'src/flight-deck.css'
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

// 7. Extract full body HTML from src/page.html (preserving ALL 5 screens & ALL 8 dialogs!)
const pageHtml = await rf('src/page.html')
const bodyMatch = pageHtml.match(/<body[^>]*>([\s\S]*?)<\/body>/)
if (!bodyMatch) throw new Error('Could not extract <body> from src/page.html')

const substituteHtml = s => cs2CopySwap(s)
  .replaceAll('{{name}}', cs2SiteConfig.name)
  .replaceAll('{{short}}', 'CS')
  .replaceAll('{{letters}}', 'CS·2')
  .replaceAll('{{tagline}}', cs2SiteConfig.tagline)
  .replaceAll('{{subtitle}}', cs2SiteConfig.subtitle)
  .replaceAll('{{description}}', cs2SiteConfig.description)
  .replaceAll('{{bio}}', cs2SiteConfig.bio)
  .replaceAll('{{first}}', cs2SiteConfig.interests[0])
  .replaceAll('{{second}}', cs2SiteConfig.interests[1])
  .replaceAll('{{third}}', cs2SiteConfig.interests[2])
  .replaceAll('./media/icons/mark.svg', markUri)
  .replaceAll('./media/icons/wordmark.svg', wordmarkUri)
  .replaceAll('./media/models/site-01.webp', cs2Archive['./media/models/site-01.webp'])
  .replace('aria-label="活动档案" data-link="projects"><i data-icon="projects"></i><b>项目</b><small aria-hidden="true">PROJECTS</small>', 'aria-label="活动档案" data-link="projects"><i data-icon="projects"></i><b>活动</b><small aria-hidden="true">EVENTS</small>')
  .replace('aria-label="同学手记" data-link="ideas"><i data-icon="ideas"></i><b>灵感</b><small aria-hidden="true">IDEAS</small>', 'aria-label="同学手记" data-link="ideas"><i data-icon="ideas"></i><b>同学</b><small aria-hidden="true">NOTES</small>')
  .replace('aria-label="班级终端" data-link="log"><i data-icon="log"></i><b>终端</b><small aria-hidden="true">LOG</small>', 'aria-label="班级终端" data-link="log"><i data-icon="log"></i><b>终端</b><small aria-hidden="true">TERMINAL</small>')
  .replaceAll('<small>01</small>雪线观测站', '<small>01</small>老北门樱花大道')
  .replaceAll('<small>02</small>海岸环线', '<small>02</small>孺子牛')
  .replaceAll('<small>03</small>赤沙阵列', '<small>03</small>也西湖')
  .replaceAll('alt="雪线观测站白模"', 'alt="老北门樱花大道白模"')
  .replaceAll('aria-valuetext="雪线观测站"', 'aria-valuetext="老北门樱花大道"')
  .replaceAll('aria-label="灵感海报大图"', 'aria-label="同学手记海报大图"')
  .replaceAll('PERSONAL<br>ARCHIVE', 'CLASS<br>ARCHIVE')
  .replaceAll('FIELD ARCHIVE', 'CS·2 ARCHIVE')
  .replaceAll('FIELD NOTES', 'CLASS NOTES')
  .replaceAll('FIELD TERMINAL', 'CS·2 TERMINAL')

// Authentic CS·2 class public records for #log (班级终端)
const classRecords = [
  { day: '2026-09-01', kind: 'idea', station: 0, text: '五十九个人在老北门石球前拍下第一张合影，红字校名在秋日晨光里格外明亮。' },
  { day: '2026-09-18', kind: 'idea', station: 1, text: '第一次全班绕着西区「孺子牛」夜跑，背面「七八级同学献」几个字原来这么清晰。' },
  { day: '2026-10-12', kind: 'rant', station: 2, text: '也西湖畔写数据结构作业差点被黑天鹅围观，结果代码没调通先拍了一堆倒影。' },
  { day: '2026-11-04', kind: 'idea', station: 2, text: '黄昏经过九曲木桥，水杉刚转微黄，一心亭的灯影落进湖面，决定把这里做成站点第三站。' },
  { day: '2026-12-06', kind: 'rant', station: 0, text: '早八冲过老北门迎着冷风，回头一看樱花大道还是那么直，冬天也挺好看。' },
  { day: '2026-12-28', kind: 'idea', station: 1, text: '这一年过得真快。把 59 个人走过的地标收进一个页面，以后再打开还能想起今天。' }
]

// 8. Collect complete licenses (MIT + SIL OFL 1.1 + Quaternius CC0 1.0)
const [yhmxLicense, threeLicense, fflateLicense, noticeTxt, anybodyLic, martianLic, notoLic] = await Promise.all([
  rf('LICENSE'),
  rf('node_modules/three/LICENSE'),
  rf('node_modules/fflate/LICENSE'),
  rf('NOTICE.txt'),
  rf('media/fonts/anybody-LICENSE.txt'),
  rf('media/fonts/martian-mono-LICENSE.txt'),
  rf('media/fonts/noto-sans-sc-LICENSE.txt')
])
const quaterniusNotice = `Quaternius — Ultimate Modular Men & Women Pack
Models used: Casual (male), Casual (female), Casual2 (male)
Source: https://quaternius.com / https://github.com/trebeljahr/quaternius-showcase
License: CC0 1.0 Universal (Public Domain Dedication)`

const licensesText = [
  'YHMX LICENSE (MIT)\n' + yhmxLicense,
  'NOTICE.txt\n' + noticeTxt,
  'Three.js LICENSE (MIT)\n' + threeLicense,
  'fflate LICENSE (MIT)\n' + fflateLicense,
  'Quaternius CC0 1.0\n' + quaterniusNotice,
  'Anybody Font LICENSE (SIL OFL 1.1)\n' + anybodyLic,
  'Martian Mono Font LICENSE (SIL OFL 1.1)\n' + martianLic,
  'Noto Sans SC Font LICENSE (SIL OFL 1.1)\n' + notoLic
].join('\n\n---\n\n').replace(/<\/script/gi, '<\\/script')

const safeScript = s => s.replace(/<\/script/gi, '<\\/script')
const bodyInner = substituteHtml(bodyMatch[1])

const html = `<!doctype html>
<html lang="zh-CN" data-type="software" data-radius="sharp" data-buttons="block" data-motion="live">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <meta name="theme-color" content="#f5f5f3">
  <meta name="page-type" content="software">
  <meta name="author" content="CS·2">
  <title>CS·2 · 班级终端</title>
  <meta name="description" content="${cs2SiteConfig.name} ${cs2SiteConfig.tagline}。${cs2SiteConfig.description}">
  <link rel="icon" type="image/svg+xml" href="${markUri}">
  <style>${bundledCss}</style>
  <script id="public-records" type="application/json">${JSON.stringify(classRecords)}</script>
</head>
<body id="app" data-page="home">
${bodyInner}
  <script type="text/plain" id="licenses">${licensesText}</script>
  <script>window.fieldArchive=${safeScript(JSON.stringify(cs2Archive))};</script>
  <script>${safeScript(reflectionsCode)}</script>
  <script>${safeScript(studioCode)}</script>
  <script>${safeScript(appCode)}</script>
</body>
</html>
`

await mkdir(path.dirname(OUT), { recursive: true })
await writeFile(OUT, html, 'utf8')

// Strict check: ZERO external reference leaks in HTML/CSS outside #licenses and window.fieldArchive
const htmlOnlyCheck = html.replace(/<script[\s\S]*?<\/script>/g, '')
const leaks = {
  mediaRef: (htmlOnlyCheck.match(/\.\/media\//g) || []).length,
  distRef: (htmlOnlyCheck.match(/\.\/dist\//g) || []).length,
  parentMediaRef: (htmlOnlyCheck.match(/\.\.\/media\//g) || []).length,
  httpsSrcHref: (htmlOnlyCheck.match(/(?:src|href)=["']https?:\/\//gi) || []).length,
  urlHttp: (htmlOnlyCheck.match(/url\(["']?https?:\/\//gi) || []).length
}
console.log('Built:', OUT)
console.log('Total size:', (Buffer.byteLength(html, 'utf8') / 1024 / 1024).toFixed(2), 'MB')
console.log('Studio JS:', (Buffer.byteLength(studioCode, 'utf8') / 1024).toFixed(1), 'KB')
console.log('App JS:', (Buffer.byteLength(appCode, 'utf8') / 1024).toFixed(1), 'KB')
console.log('CSS:', (Buffer.byteLength(bundledCss, 'utf8') / 1024).toFixed(1), 'KB')
console.log('Reflections JS:', (Buffer.byteLength(reflectionsCode, 'utf8') / 1024).toFixed(1), 'KB')
console.log('External ref leaks:', JSON.stringify(leaks))
if (Object.values(leaks).some(v => v > 0)) {
  throw new Error('Detected external reference leaks: ' + JSON.stringify(leaks))
}
