// Unified YHMX-style WebGL2 diorama renderer hosting all 3 CS·2 USTC landmarks:
// 0: 老北门樱花大道 (with CanvasTexture crimson calligraphy + 3 Quaternius CC0 youth figures)
// 1: 孺子牛 (twin sculpted concrete bulls + relief Earth globe + chiseled CanvasTexture plaques)
// 2: 也西湖 (flicker-free cutaway white plinth + jade water + Nine-Turn Bridge + Yixin Pavilion + 6 black swans)
// Preserves the author YHMX's original ink/blueprint shader, chromatic registration, lighting & Spring physics.
import * as T from 'three'
import { Spring, limit } from '../../src/kinetics.js'
import { air, aerialUniforms, sight } from '../../src/architecture/air.js'
import { storeSamples } from '../../src/architecture/samples.js'
import { buildGateScene } from '../gate/gate-model.js'
import { buildRuziniuScene } from '../ruziniu/ruziniu-model.js'
import { buildYexihuScene } from '../yexihu/yexihu-model.js'

const CS2_VIEWS = [
  { yaw: 0.34, up: 0.24, height: 15.8, focus: 2.15, depth: 32.0, cx: 0.692, cy: 0.482 },
  { yaw: 0.24, up: 0.30, height: 13.0, focus: 2.35, depth: 28.5, cx: 0.692, cy: 0.472 },
  { yaw: 0.76, up: 0.36, height: 18.2, focus: 1.05, depth: 38.0, cx: 0.698, cy: 0.452 }
]

const CS2_CUT_VIEWS = [
  { yaw: 0.42, up: 0.34, height: 18.5, focus: 2.25, depth: 36.0, cx: 0.70, cy: 0.455 },
  { yaw: 0.36, up: 0.36, height: 15.6, focus: 2.45, depth: 33.0, cx: 0.70, cy: 0.455 },
  { yaw: 0.80, up: 0.42, height: 21.0, focus: 1.25, depth: 42.0, cx: 0.70, cy: 0.448 }
]

const STRATA_OFFSETS = [
  [-0.65, 0.0, 0.95, 1.85], // Gate: [basePlinth, piersAndIronGates, lintelAndSign, steppedRoof]
  [-0.70, 0.0, 1.00, 2.05], // Ruziniu: [lawnAndTrees, pedestalAndPlaques, steppedDiscsAndBulls, engravedGlobe]
  [-0.75, 0.0, 1.02, 2.05]  // Yexi Lake: [cutawayPlinthAndBed, waterAndSwans, islandBridgePavilion, treesAndCypresses]
]

// Exact YHMX screen-space chromatic edge + paired AO + dark blueprint shader
const screenFragment = `
uniform sampler2D plate;
uniform sampler2D depthPlate;
uniform vec2 pixel;
uniform float registerShift, weight, trace, drift, optic;
varying vec2 page;
${air}
float metric(float d){ return 136. / (340. - 339.6 * d); }
float z(vec2 delta){
  float d = texture2D(depthPlate, page + delta * pixel).r;
  if (optic <= 0.) return d;
  float range = metric(d) - optic;
  return clamp(.36 + .01 * range / (1. + .012 * max(range, 0.)), 0., 1.);
}
void main(){
  vec4 film = texture2D(plate, page);
  float center = z(vec2(0.));
  vec2 u = vec2(.94, .34), v = vec2(-.34, .94);
  float reach = mix(.82, 1.22, smoothstep(.36, .86, page.y)) * registerShift;
  float slip = smoothstep(.86, 2.78, registerShift / weight);
  float right = z(u * reach), left = z(-u * (reach + .06 + slip * .24));
  float warm = smoothstep(.005, .034, center - left);
  float cold = smoothstep(.005, .034, center - right);
  warm = warm * .48 + .25 * (smoothstep(.004, .022, center - z(-u * reach - v * .55)) + smoothstep(.004, .022, center - z(-u * reach + v * .55)));
  cold = cold * .48 + .25 * (smoothstep(.004, .022, center - z(u * (reach + .16) - v * .55)) + smoothstep(.004, .022, center - z(u * (reach + .16) + v * .55)));
  float ink = max(warm, cold);
  if (film.a <= .01 && ink <= .01) discard;

  vec3 rgb = film.rgb / max(.01, film.a);
  float width = weight * .89;
  float a = z(vec2(width, 0)), b = z(vec2(0, width));
  float c = z(vec2(-width, 0)), e = z(vec2(0, -width));
  float rough = abs(a + c - 2. * center) + abs(b + e - 2. * center);
  float detail = smoothstep(.0009, .004, rough);

  float ao = 0.;
  for (int i = 0; i < 3; i++){
    float radius = weight * (2.6 + float(i * i) * 2.6);
    vec2 axis = i == 0 ? u : i == 1 ? vec2(.071, .997) : vec2(.739, .674);
    vec2 d = axis * radius, h = vec2(-d.y, d.x);
    float r = 1. / (.47 + radius * .181);
    vec4 heights = 100. * r * (vec4(center) - vec4(z(d), z(-d), z(h), z(-h)));
    vec4 slope = heights + clamp(heights.yxwz, -.097, .0);
    vec4 mass = smoothstep(vec4(.013), vec4(.125), slope) * (1. - smoothstep(vec4(.26), vec4(1.72), heights));
    ao += dot(mass, vec4(i == 0 ? .105 : i == 1 ? .068 : .042));
  }
  rgb *= 1. - clamp(ao, 0., .44);
  rgb = mix(rgb, vec3(.016, .021, .029), detail * .125);

  // Signature YHMX cyan / vermilion edge registration
  float strength = mix(.11, .52, slip) * mix(.80, 1.22, step(.936, fract(gl_FragCoord.y * .018)));
  rgb = mix(rgb, vec3(.023, .59, .74), cold * strength);
  rgb = mix(rgb, vec3(1., .124, .043), warm * strength * .62);

  vec3 material = film.rgb / max(.02, film.a);
  float luminance = dot(material, vec3(.26, .66, .08));
  float edge = length(vec2(dFdx(luminance), dFdy(luminance)));
  float alpha = max(film.a, mix(.15, .80, max(slip, trace)) * ink);

  // Signature YHMX dark ink blueprint scanline mode (L)
  if (trace > .0001){
    float f = page.x - .104 * page.y + .137 - trace * 1.166;
    float mark = 1. - smoothstep(.0011, .0032, abs(f));
    float traceWeight = 1. - smoothstep(-.024, .003, f);
    vec2 sp = gl_FragCoord.xy;
    float row = fract(.016 * sp.y + .012 * sp.x + drift * .16);
    float stagger = step(.933, row);
    float field = 1. - smoothstep(.42, .55, center);
    float weave = 1. - smoothstep(.12, .236, length(fract(sp * .198) - .5));
    float structural = smoothstep(.000112, .00138, rough);
    vec3 l = texture2D(plate, page - vec2(pixel.x * width, 0.)).rgb;
    vec3 r = texture2D(plate, page + vec2(pixel.x * width, 0.)).rgb;
    vec3 t = texture2D(plate, page + vec2(0., pixel.y * width)).rgb;
    vec3 btm = texture2D(plate, page - vec2(0., pixel.y * width)).rgb;
    float etch = length(2. * material - l - r) + length(2. * material - t - btm);
    float local = smoothstep(.081, .95, etch) * (.225 + .26 * stagger) + smoothstep(.061, .53, edge) * .147;
    float bright = (max(local, structural * .74) + .272 * detail) * (.5 + .5 * field);
    vec3 base = vec3(.008, .012, .015) + vec3(.045, .054, .06) * luminance * field;
    vec3 contour = mix(vec3(.242, .308, .366), vec3(.79, .874, .874), field);
    vec3 lines = mix(base, contour, min(1., bright));
    float redSign = smoothstep(.12, .36, material.r - max(material.g, material.b));
    float blueTone = smoothstep(.08, .28, material.b - material.r);
    lines += vec3(.053, .074, .086) * weave * max(0., 1. - field * .95);
    lines = mix(lines, vec3(.005, .574, 1.), cold * (.48 + field * .361));
    lines = mix(lines, vec3(1., .093, .027), warm * (.48 + field * .361));
    lines = mix(lines, vec3(1., .823, .005), blueTone * .72);
    lines = mix(lines, vec3(1., .28, .24), redSign * .92);
    lines += vec3(.14, .191, .143) * smoothstep(.983, 1., row) * structural;
    rgb = mix(rgb, lines, traceWeight) + mark * vec3(.81, .72, .075);
  }

  // Gentle warm-paper atmospheric haze blending into YHMX's #f5f5f3 background
  if (optic > 0.){
    float path = metric(texture2D(depthPlate, page).r);
    float km = max(0., path - optic + 1.4);
    vec4 point = filmToField * vec4(page * 2. - 1., texture2D(depthPlate, page).r * 2. - 1., 1.);
    vec3 pWorld = point.xyz / point.w;
    float haze = 1. - exp(-km * .010);
    float lowMist = (1. - smoothstep(-0.7, 3.6, pWorld.y)) * smoothstep(3.0, 24.0, km) * .14;
    vec3 mistColor = vec3(.956, .956, .948);
    float flowMist = milky(pWorld * .44 + vec3(0., 1.1, 0.), drift) * .06 * (1. - smoothstep(-0.4, 3.4, pWorld.y));
    rgb = mix(rgb, mistColor, mix(clamp(haze * .62 + lowMist + flowMist, 0., .42), 0., trace * .94));
    alpha *= 1. - smoothstep(125., 200., path);
  }

  gl_FragColor = vec4(rgb, alpha);
  #include <colorspace_fragment>
}`

function createInkLayer(output) {
  const target = new T.WebGLRenderTarget(16, 16, {
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
    depthBuffer: true,
    samples: Math.min(output.capabilities.maxSamples, 4),
    depthTexture: new T.DepthTexture(16, 16)
  })
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const scene = new T.Scene()
  const uniforms = {
    ...aerialUniforms(),
    plate: { value: target.texture },
    depthPlate: { value: target.depthTexture },
    optic: { value: 0 },
    pixel: { value: new T.Vector2(1 / 16, 1 / 16) },
    registerShift: { value: 1.0 },
    weight: { value: 1 },
    trace: { value: 0 },
    drift: { value: 0 }
  }
  const material = new T.ShaderMaterial({
    uniforms,
    depthWrite: false,
    depthTest: false,
    vertexShader: 'varying vec2 page; void main(){ page = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: screenFragment
  })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material)
  quad.frustumCulled = false
  scene.add(quad)
  return {
    resize(w, h, weight = 1) {
      target.setSize(w, h)
      uniforms.pixel.value.set(1 / w, 1 / h)
      uniforms.weight.value = limit((h * weight) / 987, 0.76, 1.68)
    },
    render(stage, eye, shift, amount, time) {
      sight(uniforms, eye)
      uniforms.optic.value = eye.userData.distance || 0
      uniforms.trace.value = amount
      uniforms.drift.value = time
      uniforms.registerShift.value = shift * uniforms.weight.value
      output.setRenderTarget(target)
      output.render(stage, eye)
      output.setRenderTarget(null)
      output.render(scene, camera)
    }
  }
}

function toOffscreen(source) {
  if (typeof OffscreenCanvas === 'function' && typeof ImageBitmap === 'function' && source instanceof ImageBitmap) {
    const oc = new OffscreenCanvas(source.width, source.height)
    oc.getContext('2d').drawImage(source, 0, 0)
    return oc
  }
  return source
}

export function createDiorama(canvas, report) {
  const context = canvas.getContext('webgl2', {
    antialias: false,
    alpha: true,
    preserveDrawingBuffer: true,
    premultipliedAlpha: false
  })
  if (!context) throw Error('无三维绘制上下文')

  const output = new T.WebGLRenderer({
    canvas,
    context,
    alpha: true,
    premultipliedAlpha: false,
    preserveDrawingBuffer: true,
    antialias: false
  })
  output.setClearColor(0x000000, 0)
  output.shadowMap.enabled = true
  output.shadowMap.type = T.PCFShadowMap
  output.shadowMap.autoUpdate = false

  const ink = createInkLayer(output)
  const stage = new T.Scene()
  const lens = new T.PerspectiveCamera(35, 1, 0.5, 220)

  // Signature YHMX warm-paper studio daylight lighting
  const sky = new T.HemisphereLight(0xeef5ff, 0x9aa4ae, 1.40)
  const light = new T.DirectionalLight(0xfff4e4, 2.45)
  light.position.set(-13.2, 17.2, 12.6)
  light.castShadow = true
  light.shadow.mapSize.set(2048, 2048)
  Object.assign(light.shadow.camera, { top: 15, bottom: -15, left: -16, right: 16, near: 0.8, far: 54 })
  light.shadow.camera.updateProjectionMatrix()
  light.shadow.bias = -0.00025
  light.shadow.normalBias = 0.012
  light.shadow.radius = 2.3

  const bounce = new T.DirectionalLight(0xdcecff, 0.66)
  bounce.position.set(11, 9, -10)
  stage.add(sky, light, bounce)

  const built = new Map()
  const texCache = {}
  const sample = new T.Vector3()
  let actorsLoaded = 0

  function applyCachedTextures(siteIdx, model) {
    if (siteIdx === 0 && texCache.gateSign) {
      model.setSignTexture(texCache.gateSign)
    } else if (siteIdx === 1 && (texCache.ruziniuFront || texCache.globeColor)) {
      model.setTextures({
        frontPlaque: texCache.ruziniuFront || null,
        rearPlaque: texCache.ruziniuBack || null,
        globeColor: texCache.globeColor || null,
        globeBump: texCache.globeBump || null
      })
    } else if (siteIdx === 2 && (texCache.yexihuLake || texCache.yexihuPavilion)) {
      model.setTextures({
        lakePlaque: texCache.yexihuLake || null,
        pavilionPlaque: texCache.yexihuPavilion || null
      })
    }
  }

  function getOrBuild(idx) {
    if (built.has(idx)) return built.get(idx)
    let model
    if (idx === 0) {
      model = buildGateScene(count => {
        actorsLoaded = count
        output.shadowMap.needsUpdate = true
        needsFrame = true
        request()
      })
    } else if (idx === 1) {
      model = buildRuziniuScene()
    } else {
      model = buildYexihuScene()
    }
    applyCachedTextures(idx, model)
    built.set(idx, model)
    return model
  }

  function setTextures(payload = {}) {
    for (const [k, v] of Object.entries(payload)) {
      if (v) texCache[k] = toOffscreen(v)
    }
    for (const [idx, model] of built.entries()) {
      applyCachedTextures(idx, model)
    }
    needsFrame = true
    request()
  }

  const enter = new Spring(1, 1.42, 0.78, 0.001)
  const trace = new Spring(0, 1.13, 0.92, 0.0007)
  const split = new Spring(0, 2.81, 0.641, 0.001)
  const azimuth = new Spring(0, 2.67, 0.73)
  const tilt = new Spring(0, 2.86, 0.79)
  const lensMotion = [new Spring(1, 3.21, 0.853), new Spring(0, 3.21, 0.853, 0.000059), new Spring(0, 3.21, 0.853, 0.000059)]

  let n = -1, current = null, active = false, reduced = false, dead = false, needsFrame = false
  let w = 0, h = 0, layout = {}, frameId = 0, previous = 0, elapsed = 0, lastShadow = 0, ready = false
  let switchAt = 0

  function request() {
    if (!frameId && active && !dead && current && w && h) frameId = requestAnimationFrame(draw)
  }

  function show(next, direction = 1, silent = false, stamp = 0) {
    const cut = !!layout.cut
    if (n === next && current?.__cut === cut) return
    const first = n === -1
    if (current) stage.remove(current.group)
    n = Math.max(0, Math.min(2, next))
    current = getOrBuild(n)
    current.__cut = cut
    split.snap(0)
    split.target = cut ? (layout.split ?? 0.92) : 0
    if (first || silent || reduced) split.snap()
    stage.add(current.group)
    if (first || silent || reduced) enter.snap(1)
    else { enter.snap(0); enter.target = 1 }
    switchAt = first || silent || reduced ? 0 : stamp
    layout.direction = direction
    output.shadowMap.needsUpdate = true
    ready = false; previous = 0; elapsed = 0; lastShadow = 0; needsFrame = true
    azimuth.snap(0); tilt.snap(0)
    lensMotion.forEach((s, i) => s.snap(i === 0 ? 1 : 0))
    request()
  }

  function resize(width, height, dpr, view = {}) {
    if (!width || !height) return
    w = width; h = height
    layout = { ...layout, ...view }
    const ratio = view.proof ? 1 : Math.min(dpr || 1, 2, Math.sqrt(2700000 / (w * h)))
    const x = Math.round(width * ratio), y = Math.round(height * ratio)
    output.setSize(x, y, false)
    ink.resize(x, y, view.proof && !view.cut ? 0.704 : 1)
    needsFrame = true
    request()
  }

  function setState(options = {}) {
    reduced = !!options.reduced
    trace.target = options.trace ? 1 : 0
    if (reduced) {
      enter.snap(1); trace.snap(); azimuth.snap(); tilt.snap(); split.snap()
      lensMotion.forEach(s => s.snap())
      output.shadowMap.needsUpdate = true
    }
    needsFrame = true
    request()
  }

  function activate(on) {
    if (dead || active === on) return
    active = on; previous = 0
    if (on) { needsFrame = true; request() }
    else { cancelAnimationFrame(frameId); frameId = 0 }
  }

  function rotate(x, y, held = false) {
    if (dead) return
    azimuth.hz = held ? 6.4 : 2.9
    tilt.hz = held ? 6.1 : 2.94
    azimuth.target = x; tilt.target = y
    if (reduced) { azimuth.snap(); tilt.snap(); needsFrame = true }
    request()
  }

  function separate(value, held = false) {
    if (!layout.cut) return
    split.target = value
    split.hz = held ? 6.78 : 2.975
    if (reduced) { split.snap(); needsFrame = true }
    output.shadowMap.needsUpdate = true
    request()
  }

  function dolly(zoom, x, y, tracking = false) {
    for (const [i, k] of lensMotion.entries()) {
      k.target = [zoom, x, y][i]
      if (reduced || tracking) k.snap()
    }
    needsFrame = true
    request()
  }

  function draw(now) {
    frameId = 0
    if (!active || dead || !current) return
    const moving = split.moving || enter.moving || azimuth.moving || tilt.moving || trace.moving || lensMotion.some(v => v.moving)
    if (!needsFrame && previous && now - previous < (moving ? 12 : 28)) {
      request(); return
    }
    const dt = previous ? Math.min(0.08, (now - previous) * 0.001) : 1 / 60
    if (!reduced && previous) elapsed += dt
    previous = now

    if (switchAt) {
      const age = limit((Date.now() - switchAt) * 0.001 - dt, 0, 1.37)
      if (age > 0.035) { enter.step(age); split.step(age) }
      switchAt = 0
    }

    const p = enter.step(dt)
    const tx = azimuth.step(dt)
    const ty = tilt.step(dt)
    const layer = trace.step(dt)
    const exploded = split.step(dt)
    const [mag, shiftX, shiftY] = lensMotion.map(v => v.step(dt))

    const isCut = !!layout.cut
    const base = isCut ? CS2_CUT_VIEWS[n] : CS2_VIEWS[n]
    const aspect = w / h
    const isPortrait = aspect < 1.02 || (w <= 695 && h >= w)
    const isClean = !!layout.clean
    const heightScale = isPortrait ? Math.max(1.42, Math.min(1.88, 1.55 / aspect)) : isClean ? 0.94 : Math.max(0.95, Math.min(1.26, Math.pow(1.62 / aspect, 0.34)))
    const expand = isCut ? 1 + exploded * 0.16 : 1
    const extent = base.height * heightScale * (1 + (1 - p) * 0.12) * expand / mag
    const cx = (isClean || isPortrait ? 0.50 : base.cx) + shiftX
    const cy = (isClean ? 0.50 : isPortrait ? 0.49 : base.cy) + shiftY
    const depth = base.depth
    const yaw = base.yaw + tx + (layout.direction || 1) * 0.34 * (1 - p) + (reduced ? 0 : 0.008 * Math.sin(elapsed * 0.20))
    const up = limit(base.up + ty + 0.12 * (1 - p), 0.02, 0.95)
    const cos = Math.cos(up)

    lens.position.set(
      depth * cos * Math.sin(yaw),
      depth * Math.sin(up) + base.focus,
      depth * cos * Math.cos(yaw)
    )
    lens.lookAt(0, base.focus, 0)

    const v = (extent * lens.near) / depth
    const u = (v * w) / h
    lens.projectionMatrix.makePerspective(-cx * u, (1 - cx) * u, cy * v, (cy - 1) * v, lens.near, lens.far)
    lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert()
    lens.userData.distance = depth

    const moved = current.update(elapsed, dt, reduced) === true
    const offs = STRATA_OFFSETS[n]
    for (let i = 0; i < current.layers.length; i++) {
      current.layers[i].position.y = (isCut ? offs[i] * exploded : 0)
    }
    if (isCut || split.moving || (moved && elapsed - lastShadow > 0.10)) {
      output.shadowMap.needsUpdate = true
      lastShadow = elapsed
    }

    const shiftAmt = 0.72 + Math.max(0, 1 - p) * 5.0 + Math.min(2.8, Math.abs(azimuth.velocity) * 1.5) + 0.68 * layer
    ink.render(stage, lens, shiftAmt, layer, elapsed)

    if (needsFrame || moving || !ready || (!reduced && now % 100 < 34)) {
      const anchors = current.anchors.map(pin => {
        sample.set(pin[0], pin[1], pin[2]).project(lens)
        return [(1 + sample.x) * 0.5, (1 - sample.y) * 0.5]
      })
      const texOk = n === 0 ? !!current.signReady : !!current.texturesReady
      report({
        frame: true,
        site: n,
        zoom: mag,
        cut: isCut,
        split: split.value,
        anchors,
        ready: !ready,
        angle: yaw,
        elevation: up,
        layer,
        actorsLoaded,
        texReady: texOk
      })
    }
    needsFrame = false
    ready = true
    if (!reduced || moving) request()
  }

  canvas.addEventListener('webglcontextlost', () => {
    dead = true
    cancelAnimationFrame(frameId)
    report({ lost: true })
  })

  return { resize, activate, setState, show, rotate, separate, dolly, setTextures, samples: storeSamples }
}
