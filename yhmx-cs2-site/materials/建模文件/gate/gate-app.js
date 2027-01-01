// Standalone homepage shell for USTC Old North Gate (老北门) white-model demo.
// Renders "中国科学技术大学" calligraphy onto a high-res CanvasTexture (zero 3D text geometry),
// mounts 3 animated Kenney Mini Characters (CC0) GLTF assets walking into the central portal,
// with USTC-blue orbital HUD, contours, mist, and 360° Spring drag.
import { fillIcons, icon } from '../../src/icons.js'
import { $, $$, p, animate, say, clean, beep, enableAudio, syncSettings, trackTilt, soundAvailable, eye } from '../../src/runtime.js'
import { Spring, runner, limit, resist, nearestAngle, settle, glide } from '../../src/kinetics.js'
import { initTactile } from '../../src/tactile.js'
import { initCompass } from '../../src/compass.js'
import { initTrays } from '../../src/trays.js'
import { initRuler } from '../../src/architecture/ruler.js'
import { gateElevation } from './gate-model.js'
import { gateViews } from './gate-diorama.js'
import logo from '../cs2-wordmark.svg'

const TAU = Math.PI * 2
const fix = n => +n.toFixed(2)
const polar = (r, a) => fix(r * Math.sin(a)) + ',' + fix(-r * Math.cos(a))
const make = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')

const stops = [
  ['老北门正面', '01', 'NORTH GATE'],
  ['门洞人物近景', '02', 'PORTAL DETAIL'],
  ['背面与俯瞰', '03', 'REAR VIEW']
]
const frames = stops.map(s => [s[0], '', 0.655, 0.505])

// Render high-resolution crimson calligraphy "中国科学技术大学" to an offscreen Canvas for THREE.CanvasTexture
function renderCalligraphyCanvas() {
  const c = document.createElement('canvas')
  c.width = 2048
  c.height = 256
  const ctx = c.getContext('2d')
  ctx.clearRect(0, 0, c.width, c.height)

  const text = '中国科学技术大学'
  const chars = [...text]
  // STXingkai (华文行楷) matches USTC's classic cursive calligraphy plaque closely
  ctx.font = 'bold 148px "STXingkai", "华文行楷", "FZShuTi", "STKaiti", "KaiTi", serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  const startX = 190
  const endX = 1858
  const stepX = (endX - startX) / (chars.length - 1)
  const midY = 136

  // Pass 1: subtle architectural wall drop-shadow giving realistic raised-plaque depth from a pure CanvasTexture
  ctx.save()
  ctx.shadowColor = 'rgba(58, 12, 14, 0.42)'
  ctx.shadowOffsetX = 3
  ctx.shadowOffsetY = 6
  ctx.shadowBlur = 7
  ctx.fillStyle = '#8e1218'
  chars.forEach((ch, i) => ctx.fillText(ch, startX + i * stepX, midY))
  ctx.restore()

  // Pass 2: rich crimson lacquer gradient face
  const grad = ctx.createLinearGradient(0, 56, 0, 206)
  grad.addColorStop(0, '#d92830')
  grad.addColorStop(0.45, '#be1a22')
  grad.addColorStop(1, '#8c1016')
  ctx.fillStyle = grad
  chars.forEach((ch, i) => ctx.fillText(ch, startX + i * stepX, midY))

  // Pass 3: razor-thin upper stroke thickness/gloss edge
  ctx.lineWidth = 1.6
  ctx.strokeStyle = 'rgba(255, 196, 190, 0.34)'
  chars.forEach((ch, i) => ctx.strokeText(ch, startX + i * stepX, midY - 1))

  return c
}

// 1. Icons, inline CS·2 wordmark (.word-art inherits currentColor in Ink mode), settings
fillIcons()
const logotype = $('#home-h')
if (logotype) {
  logotype.setAttribute('aria-label', 'CS·2 59个人的一年 老北门')
  logotype.insertAdjacentHTML('afterbegin', logo)
  const mark = $('svg', logotype)
  mark.setAttribute('aria-hidden', 'true')
  mark.classList.add('word-art')
  logotype.classList.add('lettered')
}
syncSettings()
initTactile()
initTrays()
trackTilt()

// 2. Clock
const time = $('#time')
function clock() {
  const now = new Date()
  time.dateTime = now.toISOString()
  time.textContent = now.toTimeString().slice(0, 5)
}
clock()
setInterval(clock, 10000)

// 3. Toast
const toastEl = $('.demo-toast')
let toastTimer = 0
function toast(msg) {
  say(msg)
  if (!toastEl) return
  toastEl.textContent = msg
  toastEl.hidden = false
  toastEl.classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toastEl.classList.remove('show')
    setTimeout(() => { if (!toastEl.classList.contains('show')) toastEl.hidden = true }, 220)
  }, 2400)
}
const outOfScopeMsg = label => (label ? `「${label}」` : '该入口') + ' · 本演示仅展示老北门白模首页'

initCompass(() => {
  const trigger = $('.nav-trigger')
  const nav = $('.rail')
  if (nav?.dataset.opened === 'false') {
    trigger?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
  }
})

// 4. USTC-blue orbital degree dial (heliograph), registration grid & contour background
function buildHeliograph() {
  const face = $('.heliograph svg')
  if (!face) return null
  face.innerHTML = '<g fill="none" stroke="currentColor">' +
    '<circle r="189" stroke-width=".9"/>' +
    '<circle r="241" stroke-width=".75" opacity=".32"/>' +
    '<circle r="268" stroke-width=".85" stroke-dasharray=".8 4.2" opacity=".68"/>' +
    '<circle r="286" stroke-width=".6" stroke-dasharray="14 8 2 8" opacity=".28" stroke="#1e6feb"/>' +
    '<g class="rotor">' +
    make(120, i => {
      const a = (TAU * i) / 120
      const major = i % 10 === 0
      const mid = i % 5 === 0
      const col = major ? '#1e6feb' : 'currentColor'
      return '<path d="M' + polar(194, a) + 'L' + polar(major ? 222 : mid ? 209 : 201, a) +
        '" stroke="' + col + '" stroke-width="' + (major ? 2.2 : 0.78) + '" opacity="' + (major ? 0.85 : 0.50) + '"/>'
    }) +
    make(4, i => '<path transform="rotate(' + (i * 90 + 21) + ')" d="M-4 -237L0 -250L4 -237Z" fill="#1e6feb" stroke="none"/>') +
    '<circle r="223" stroke="#1e6feb" stroke-dasharray="68 122 3 5 3 5 3 5 110 368" stroke-width="2.6" opacity=".82"/>' +
    '</g>' +
    make(12, i => {
      const a = (TAU * i) / 12
      return '<text transform="translate(' + polar(232, a) + ')" text-anchor="middle" fill="currentColor" stroke="none" dy="2.5" font-size="7.4" opacity=".8">' +
        String(i * 30).padStart(3, '0') + '</text>'
    }) +
    '</g>'
  return $('.rotor', face)
}

function buildRegistration(w, h) {
  const box = $('.registration')
  if (!box) return
  const mobile = w / h < 0.86
  const r = Math.max(36, Math.round(h * 0.082))
  const gw = Math.ceil(w / r), gh = Math.ceil(h / r)
  box.innerHTML = '<defs><pattern id="gate-grid" width="' + r + '" height="' + r + '" patternUnits="userSpaceOnUse">' +
    '<path d="M0 0H' + r + 'V' + r + 'H0Z" fill="none" stroke="currentColor" stroke-width=".46" opacity=".13"/>' +
    '<path d="M-3 0H3M0-3V3M' + (r - 3) + ' 0h3M' + r + ' -3v6M-3 ' + r + 'h6M0 ' + (r - 3) + 'v3M' + (r - 3) + ' ' + r + 'h3m0-3v3" fill="none" stroke="#1e6feb" stroke-width=".88" opacity=".48"/>' +
    '<circle cx="' + r * 0.5 + '" cy="' + r * 0.5 + '" r=".85" fill="currentColor" opacity=".32"/></pattern></defs>' +
    '<rect width="100%" height="100%" fill="url(#gate-grid)"/>' +
    '<g stroke="#1e6feb" fill="none" opacity=".55">' +
    make(4, i => {
      const x = Math.round((i % 2 ? 0.976 : 0.024) * w)
      const y = Math.round((i >= 2 ? 0.898 : 0.134) * h)
      return '<path transform="translate(' + x + ' ' + y + ')" d="M-8 0H8 M0-8V8"/>'
    }) +
    (!mobile ? make(gh * 2, i => '<path d="M' + (0.024 * w - 1) + ' ' + (r * i * 0.5) + 'h' + (i % 5 ? 3.5 : 9) + '" opacity=".45"/>') : '') +
    make(gw, i => '<path d="M' + (r * i) + ' ' + (0.134 * h) + 'v' + (i % 5 ? 3 : 9) + '" opacity=".32"/>') +
    '</g>'
}

function buildContourSheet() {
  const paper = $('.chart-paper')
  if (!paper) return
  const root = document.createElement('div')
  root.className = 'contour-sheet'
  const canvas = document.createElement('canvas')
  const size = 960
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  ctx.save()
  ctx.translate(size / 2, size / 2)
  ctx.scale(size / 2, size / 2)
  const centers = [
    [-0.25, -0.18, 1.0, 0.72, 18],
    [0.42, 0.34, 0.65, 0.52, 11]
  ]
  for (const [cx, cy, rx, ry, rings] of centers) {
    for (let r = 1; r <= rings; r++) {
      const k = r / rings
      const major = r % 4 === 0
      ctx.beginPath()
      const segs = 120
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * TAU
        const wob = 1 + 0.14 * Math.sin(a * 3 + r * 0.25) + 0.08 * Math.cos(a * 5 - cx * 2)
        const x = cx + Math.cos(a) * rx * k * wob
        const y = cy + Math.sin(a) * ry * k * wob
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.strokeStyle = major ? '#1e6feb' : '#26384d'
      ctx.globalAlpha = major ? 0.55 : 0.34
      ctx.lineWidth = (major ? 2.4 : 1.15) / (size / 2)
      ctx.stroke()
    }
  }
  ctx.restore()

  let flow = ''
  for (let r = 0; r < 3; r++) {
    const k = 0.34 + r * 0.24
    const pts = []
    for (let i = 0; i <= 80; i++) {
      const a = (i / 80) * TAU
      const wob = 1 + 0.14 * Math.sin(a * 3 + r * 0.9) + 0.08 * Math.cos(a * 5)
      pts.push(fix(610 + Math.cos(a) * 440 * k * wob) + ',' + fix(610 + Math.sin(a) * 340 * k * wob))
    }
    flow += 'M' + pts.join('L') + 'Z'
  }
  root.innerHTML = '<svg viewBox="0 0 1220 1220"><path d="' + flow + '" fill="none" stroke="#1e6feb" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="32 220 8 36 120 260"/></svg>'
  root.prepend(canvas)
  paper.replaceChildren(root)
}

function initOrbitProbe() {
  const orbitSvg = $('.lib-orbit')
  const probe = $('.lib-probe', orbitSvg)
  if (!orbitSvg || !probe) return { start() {}, stop() {} }
  let t = 0.14
  const tick = runner(dt => {
    if (document.hidden || clean() || p.reduce) return false
    t = (t + dt * 0.062) % 1
    const a = t * TAU
    probe.setAttribute('transform', 'translate(' + fix(477 * Math.cos(a)) + ' ' + fix(94 * Math.sin(a)) + ')')
    return true
  })
  return {
    start() { if (!p.reduce) tick() },
    stop() { tick.stop() }
  }
}

// 5. Live A—A' cross-section canvas sampling gateElevation
function initCrossSection() {
  const cut = document.createElement('button')
  cut.className = 'cross-section'
  cut.dataset.action = 'slice-quick'
  cut.title = '分层剖切 (C)'
  cut.setAttribute('aria-label', '分层剖切')
  cut.innerHTML = '<div><span>A</span><canvas width="730" height="146"></canvas><span>A′</span></div><b>老北门立面剖面 · 分层 (C)</b>'
  $('.home-hud').prepend(cut)
  const source = $('canvas', cut)
  const ctx = source.getContext('2d')
  const bearing = new Spring(gateViews[0].yaw, 2.5, 0.82, 0.001)
  const depth = new Spring(0, 2.4, 0.82, 0.001)
  let dark = false

  function paint() {
    if (!ctx) return
    const line = dark ? '#eaf2fc' : '#131820'
    const blue = dark ? '#2e9bff' : '#1e6feb'
    ctx.clearRect(0, 0, 730, 146)
    ctx.fillStyle = line
    ctx.globalAlpha = 0.42
    for (let i = 0; i < 32; i++) ctx.fillRect(1 + i * 23.43, 128, 1.45, i % 5 === 0 ? 12 : 6)
    ctx.fillRect(0, 127, 730, 1.5)

    const yaw = (bearing.value - 0.25) * 0.35
    const u = Math.cos(yaw), v = Math.sin(yaw)
    for (let i = 8; i >= 0; i--) {
      const z = (i / 8 - 0.5) * 0.8 + depth.value
      ctx.beginPath()
      for (let j = 0; j <= 128; j++) {
        const x = j / 64 - 1
        const h = gateElevation(x * u + z * v, -x * v + z * u)
        const y = 123 - h * 92 - i * 2.2
        if (j === 0) ctx.moveTo(0, y)
        else ctx.lineTo((j / 128) * 729, y)
      }
      ctx.strokeStyle = i === 0 ? line : i === 3 ? blue : i === 6 ? '#5ea9ff' : line
      ctx.globalAlpha = i === 0 ? 0.92 : i === 3 ? 0.82 : i === 6 ? 0.50 : 0.22
      ctx.lineWidth = i === 0 ? 3.2 : i === 3 ? 2.4 : 1.2
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  }

  const update = runner(dt => {
    if (document.hidden || clean()) return false
    bearing.step(dt); depth.step(dt); paint()
    return bearing.moving || depth.moving
  })
  paint()
  return (angle, isDark) => {
    dark = isDark
    bearing.target = angle
    depth.target = p.reduce ? 0 : limit(eye.y * 0.14, -0.15, 0.15)
    if (p.reduce) { bearing.snap(); depth.snap(); paint() }
    else update()
  }
}

// 6. Wire bottom stop-names + mechanical spring site-ruler
const stopWrap = $('.stop-names')
const stopBtns = stops.map(([name, code], i) => {
  const b = document.createElement('button')
  b.type = 'button'
  b.setAttribute('aria-pressed', i === 0 ? 'true' : 'false')
  b.innerHTML = '<span>' + code + '</span><b>' + name + '</b>'
  b.onclick = () => { selectView(i); beep() }
  stopWrap.append(b)
  return b
})

const rotor = buildHeliograph()
buildContourSheet()
const probe = initOrbitProbe()
const updateSection = initCrossSection()
const ruler = initRuler(frames, delta => selectView(site + delta))

// 7. Mount WebGL2 Diorama + 360° Spring Drag + Modes (White / Ink / Cut / Zoom)
const stage = $('#home')
const view = $('.diorama')
const folio = $('.station-letter')
const angleReadout = $('.site-tools span')
const modeBtns = ['white', 'ink', 'cut'].map(k => $('[data-shade=' + k + ']', stage))
const zoomBtn = $('.inspect-site')
const sliceRule = $('.slice-rule')
const gapInput = $('#stratum-gap')
const gapOut = $('.slice-rule output')
const quickSliceBtn = $('.terrain-toggle')

let site = 0
let ink = false
let sliced = false
let zoomMag = 1
let space = 0.96
let api = null
let drag = null
let tx = 0, ty = 0
let width = 0, height = 0
let lastActorsLoaded = 0
let lastSignReady = false

function updateAzimuth(yaw) {
  const deg = String(((Math.round((yaw * 180) / Math.PI) % 360) + 360) % 360).padStart(3, '0') + '°'
  if (angleReadout && angleReadout.textContent !== deg) angleReadout.textContent = deg
  if (rotor) rotor.style.rotate = fix(-yaw * 57.2958) + 'deg'
  updateSection(yaw, ink)
}

function send(...args) { api?.send(...args) }

function getLayout() {
  const w = view.clientWidth || innerWidth
  const h = view.clientHeight || innerHeight
  const portrait = w / h < 1.02 || (w <= 695 && h >= w)
  const wide = h < 520 || (w <= 760 && h < 619)
  stage.dataset.shape = portrait ? 'portrait' : wide ? 'wide' : 'desk'
  const aspect = w / h
  const heightScale = portrait ? Math.max(1.42, Math.min(1.85, 1.55 / aspect)) : Math.max(0.95, Math.min(1.22, Math.pow(1.6 / aspect, 0.34)))
  return {
    x: clean() ? 0.50 : portrait ? 0.50 : 0.688,
    y: portrait ? 0.49 : 0.478,
    heightScale,
    cut: sliced,
    split: space
  }
}

function measure() {
  const w = view.clientWidth, h = view.clientHeight
  if (!w || !h) return
  width = w; height = h
  buildRegistration(w, h)
  send('resize', w, h, devicePixelRatio || 1, getLayout())
}

function setGap(v, held = false) {
  space = limit(v, 0, 1.8)
  const pct = Math.round((space / 1.8) * 100)
  gapInput.value = pct
  gapOut.value = pct + '%'
  gapInput.style.setProperty('--ratio', pct + '%')
  if (sliced) send('separate', space, held)
}
gapInput.oninput = () => setGap((+gapInput.value / 100) * 1.8, true)
gapInput.onchange = () => setGap((+gapInput.value / 100) * 1.8)

function syncModeUI() {
  stage.dataset.mode = ink ? 'ink' : 'white'
  stage.classList.toggle('sliced', sliced)
  document.body.classList.toggle('night-plan', ink)
  sliceRule.hidden = !sliced
  modeBtns[0].setAttribute('aria-pressed', String(!ink && !sliced))
  modeBtns[1].setAttribute('aria-pressed', String(ink))
  modeBtns[2].setAttribute('aria-pressed', String(sliced))
  quickSliceBtn?.setAttribute('aria-pressed', String(sliced))
  updateSection(gateViews[site].yaw + tx, ink)
}

function selectView(next) {
  const target = Math.max(0, Math.min(stops.length - 1, next))
  site = target; tx = 0; ty = 0; zoomMag = 1
  zoomBtn?.setAttribute('aria-pressed', 'false')
  stage.dataset.climate = stops[site][1]
  folio.textContent = stops[site][1]
  stopBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(i === site)))
  ruler(site)
  send('dolly', 1, 0, 0, false)
  send('show', site, 1, false)
  send('rotate', 0, 0, false)
  say(stops[site][0])
  animate(folio, [{ translate: '18% 6%', opacity: 0.08 }, { translate: '0 0', opacity: 0.5 }], 520, 0, glide)
}

function setInk(next) {
  ink = !!next
  syncModeUI()
  send('setState', { reduced: p.reduce, trace: ink, cut: sliced, split: space })
  say(ink ? '蓝图线稿视图' : '白模日光视图')
}

function setCut(next) {
  sliced = !!next
  syncModeUI()
  send('setState', { reduced: p.reduce, trace: ink, cut: sliced, split: space })
  send('resize', width, height, devicePixelRatio || 1, getLayout())
  setGap(sliced ? 0.96 : 0)
  say(sliced ? '已展开四层建筑切片：测绘基座 / 门垛铁门与人物 / 横梁贴图 / 阶梯檐顶' : '已合拢老北门白模')
}

function resetView() {
  tx = nearestAngle(tx, 0, TAU); ty = 0; zoomMag = 1
  zoomBtn?.setAttribute('aria-pressed', 'false')
  send('dolly', 1, 0, 0, false)
  send('rotate', tx, ty, false)
  say('已回正视角')
}

function toggleZoom() {
  zoomMag = zoomMag > 1.1 ? 1 : 1.50
  zoomBtn?.setAttribute('aria-pressed', String(zoomMag > 1.1))
  if (zoomBtn) $('b', zoomBtn).textContent = zoomMag > 1.1 ? '全景' : '近观'
  send('dolly', zoomMag, 0, -0.015, false)
}

modeBtns[0].onclick = () => { if (sliced) setCut(false); setInk(false) }
modeBtns[1].onclick = () => setInk(!ink)
modeBtns[2].onclick = () => setCut(!sliced)
if (quickSliceBtn) quickSliceBtn.onclick = () => { setCut(!sliced); beep() }
if (zoomBtn) zoomBtn.onclick = () => { toggleZoom(); beep() }
$('.reset-site').onclick = () => { resetView(); beep() }

// Unconstrained 360° Spring pointer drag on .diorama
function rotateNow(held = false) {
  const parallax = p.parallax && !p.reduce && !clean() && !drag && zoomMag === 1
  const dx = parallax ? -eye.x * 0.045 : 0
  const dy = parallax ? -eye.y * 0.024 : 0
  send('rotate', tx + dx, ty + dy, held)
}

view.onpointerdown = e => {
  if (e.button || !e.isPrimary || drag) return
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, time: e.timeStamp, vx: 0, vy: 0, a: tx, b: ty, gap: space }
  view.setPointerCapture(e.pointerId)
}
view.onpointermove = e => {
  if (!drag || drag.id !== e.pointerId) return
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y
  if (!drag.moved && Math.hypot(dx, dy) < 3) return
  if (!drag.moved) view.classList.add('spinning')
  drag.moved = true
  const k = 3.2 / Math.max(280, Math.min(width, height) * 0.82)
  const dt = Math.max(0.006, (e.timeStamp - drag.time) * 0.001)
  tx = drag.a - dx * k
  if (sliced) {
    setGap(drag.gap - dy / Math.max(120, height * 0.30), true)
  } else {
    const rawY = drag.b + dy * k * 0.65
    ty = rawY < -0.22 ? -0.22 + resist(rawY + 0.22, 0.14) : rawY > 0.56 ? 0.56 + resist(rawY - 0.56, 0.14) : rawY
  }
  drag.vx = ((drag.px - e.clientX) * k) / dt
  drag.vy = ((e.clientY - drag.py) * k * 0.65) / dt
  drag.px = e.clientX; drag.py = e.clientY; drag.time = e.timeStamp
  rotateNow(true)
}
const endDrag = e => {
  if (!drag || drag.id !== e.pointerId) return
  if (!p.reduce && e.type === 'pointerup' && e.timeStamp - drag.time < 90) {
    tx += limit(drag.vx * 0.12, -0.85, 0.85)
    if (!sliced) ty += limit(drag.vy * 0.08, -0.14, 0.14)
  }
  ty = limit(ty, -0.22, 0.56)
  drag = null; view.classList.remove('spinning')
  rotateNow(false)
}
view.onpointerup = view.onpointercancel = view.onlostpointercapture = endDrag
view.ondblclick = resetView
view.addEventListener('wheel', e => {
  if (!e.deltaY || e.ctrlKey || e.metaKey) return
  e.preventDefault()
  zoomMag = limit(zoomMag * Math.exp(-limit(e.deltaY, -160, 160) * 0.0018), 0.78, 2.2)
  zoomBtn?.setAttribute('aria-pressed', String(zoomMag > 1.1))
  send('dolly', zoomMag, 0, 0, false)
}, { passive: false })

async function mountEngine() {
  if (typeof window.FieldArchitecture !== 'function') return
  api = window.FieldArchitecture(
    view,
    () => { view.dataset.renderer = 'still'; say('三维渲染上下文不可用') },
    data => {
      if (!data?.frame) return
      lastActorsLoaded = data.actorsLoaded ?? lastActorsLoaded
      lastSignReady = !!data.signReady
      if (!view.classList.contains('rendered')) {
        view.classList.add('rendered')
        stage.classList.add('printed')
        probe.start()
        animate($('.sun'), [{ scale: '0.62', rotate: '-12deg' }, { scale: '1', rotate: '0deg' }], 720, 0, settle)
      }
      updateAzimuth(data.angle)
    }
  )
  measure()
  send('setState', { reduced: p.reduce, trace: ink, cut: sliced, split: space })
  send('show', site, 1, true)
  send('activate', true)
  rotateNow(false)

  // Generate crimson calligraphy "中国科学技术大学" CanvasTexture on main thread & transfer to WebGL2 renderer
  await document.fonts?.ready
  const signCanvas = renderCalligraphyCanvas()
  if (view.dataset.renderer === 'main' || typeof createImageBitmap !== 'function') {
    send('setSign', signCanvas)
  } else {
    try {
      const bitmap = await createImageBitmap(signCanvas)
      send('setSign', bitmap)
    } catch {
      send('setSign', signCanvas)
    }
  }
}

// 8. Settings modal & clean mode
const returnFocus = new WeakMap()
$('#audio').checked = p.sound
$('#audio').onchange = e => {
  if (!soundAvailable) return
  p.sound = e.target.checked
  if (p.sound) enableAudio()
  syncSettings(true)
}
$('#reduce').onchange = e => {
  p.reduce = e.target.checked
  syncSettings(true)
  send('setState', { reduced: p.reduce, trace: ink, cut: sliced, split: space })
  if (p.reduce) probe.stop(); else probe.start()
}
$('#parallax').onchange = e => { p.parallax = e.target.checked; syncSettings(true) }

function openSettings() {
  const dlg = $('dialog#settings')
  if (!dlg || dlg.open) return
  returnFocus.set(dlg, document.activeElement)
  dlg.showModal()
}
function closePanel() {
  const dlg = $('dialog[open]')
  if (!dlg) return
  const prev = returnFocus.get(dlg)
  returnFocus.delete(dlg)
  dlg.close()
  prev?.focus?.({ preventScroll: true })
}
const settingsDlg = $('dialog#settings')
if (settingsDlg) {
  settingsDlg.addEventListener('cancel', e => { e.preventDefault(); closePanel() })
  settingsDlg.addEventListener('click', e => {
    if (e.target !== settingsDlg) return
    const b = settingsDlg.getBoundingClientRect()
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) closePanel()
  })
}

let cleanTimer = 0
function setClean(on) {
  const b = $('.restore')
  document.body.classList.toggle('clean', on)
  b.hidden = !on
  for (const target of $$('.nav>.mark,.rail,.utilities,.home-hud')) target.inert = on
  if (on) {
    probe.stop()
    clearTimeout(cleanTimer)
    cleanTimer = setTimeout(() => b.classList.add('quiet'), 1700)
  } else {
    clearTimeout(cleanTimer)
    b.classList.remove('quiet')
    probe.start()
  }
  measure()
}

async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else if (document.fullscreenEnabled) await document.documentElement.requestFullscreen()
  } catch { say('浏览器未允许全屏') }
}

document.addEventListener('click', e => {
  const target = e.target.closest('a,button')
  if (!target || target.disabled || e.defaultPrevented) return
  if (target.matches('a[href^="#"]')) {
    const page = target.hash.slice(1)
    if (page === 'main') { e.preventDefault(); $('#main').focus({ preventScroll: true }); return }
    e.preventDefault()
    if (page === 'home') return
    const names = { projects: '活动档案', ideas: '同学手记', gallery: '影像记录', log: '班级终端' }
    toast(outOfScopeMsg(names[page] || page))
    return
  }
  const { action, open } = target.dataset
  if (open === 'settings') { openSettings(); return }
  if (open === 'profile') { toast(outOfScopeMsg('班级档案')); return }
  if (action === 'slice-quick') { setCut(!sliced); beep(); return }
  if (action === 'fullscreen') { fullscreen(); return }
  if (action === 'clean') { setClean(!clean()); return }
  if ('close' in target.dataset) { closePanel(); return }
  beep()
})

document.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return
  const key = e.key.toLowerCase()
  if (key === 'escape') {
    if ($('dialog[open]')) return
    if (clean()) setClean(false)
    return
  }
  if ($('dialog[open]') || e.target.matches('input')) return
  if (key === 'l') { e.preventDefault(); setInk(!ink); beep() }
  else if (key === 'c') { e.preventDefault(); setCut(!sliced); beep() }
  else if (key === 'x') { setClean(!clean()) }
  else if (key === 'f' && document.fullscreenEnabled) fullscreen()
  else if (key === 'a') { tx -= 0.18; rotateNow(false) }
  else if (key === 'd') { tx += 0.18; rotateNow(false) }
  else if (key === 'w') { ty = limit(ty + 0.08, -0.22, 0.56); rotateNow(false) }
  else if (key === 's') { ty = limit(ty - 0.08, -0.22, 0.56); rotateNow(false) }
  else if (key === 'home') { e.preventDefault(); resetView() }
  else if (key === 'arrowleft') { e.preventDefault(); selectView(site - 1) }
  else if (key === 'arrowright') { e.preventDefault(); selectView(site + 1) }
  else if (key === 'j') { toast(outOfScopeMsg('班级终端')) }
})

window.addEventListener('resize', measure)
window.addEventListener('fieldview', () => { if (!drag) rotateNow(false) })
window.addEventListener('pointerdown', () => enableAudio(), { passive: true })

stage.classList.add('printed')
syncModeUI()
ruler(0)
mountEngine()

window.GATE_DEMO = {
  view: selectView,
  setInk,
  setCut,
  dragTo: (x, y) => { tx = x; ty = y; send('rotate', tx, ty, false) },
  reset: resetView,
  state: () => ({
    site,
    ink,
    sliced,
    tx,
    ty,
    zoomMag,
    angle: angleReadout?.textContent || '',
    rendered: view.classList.contains('rendered'),
    mode: stage.dataset.mode,
    renderer: view.dataset.renderer,
    charactersLoaded: lastActorsLoaded,
    signReady: lastSignReady
  })
}
