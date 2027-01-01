// YHMX-style WebGL2 diorama renderer for USTC Ruziniu Sculpture (孺子牛).
// Features twin sculpted white-concrete bulls pushing an engraved Earth globe (CanvasTexture + bumpMap),
// chiseled "孺子牛 / 七八级同学献" pedestal plaques, USTC-blue traces, aerial mist & 360° Spring drag.
import * as T from 'three'
import { Spring, limit } from '../../src/kinetics.js'
import { air, aerialUniforms, sight } from '../../src/architecture/air.js'
import { buildRuziniuScene } from './ruziniu-model.js'

// 3 curated camera presets:
// 0: Hero 3/4 view matching reference photo (twin bulls + engraved globe + blue S-wave + hedge + trees)
// 1: Close-up of front "孺子牛" CanvasTexture plaque + muscular front-left bull + globe continents
// 2: Rear 3/4 showing "七八级同学献" rear plaque + rear-right symmetrical bull
export const ruziniuViews = [
  { yaw: 0.24, up: 0.30, height: 12.6, focus: 2.35, depth: 28.5 },
  { yaw: 0.08, up: 0.16, height: 10.2, focus: 2.40, depth: 25.0 },
  { yaw: -2.86, up: 0.30, height: 12.6, focus: 2.35, depth: 28.5 }
]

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
  float reach = mix(.78, 1.15, smoothstep(.35, .86, page.y)) * registerShift;
  float slip = smoothstep(.9, 2.8, registerShift / weight);
  float right = z(u * reach), left = z(-u * (reach + .05 + slip * .22));
  float warm = smoothstep(.006, .036, center - left);
  float cold = smoothstep(.006, .036, center - right);
  warm = warm * .46 + .24 * (smoothstep(.005, .024, center - z(-u * reach - v * .54)) + smoothstep(.005, .024, center - z(-u * reach + v * .54)));
  cold = cold * .46 + .24 * (smoothstep(.005, .024, center - z(u * (reach + .15) - v * .54)) + smoothstep(.005, .024, center - z(u * (reach + .15) + v * .54)));
  float ink = max(warm, cold);
  if (film.a <= .01 && ink <= .01) discard;

  vec3 rgb = film.rgb / max(.01, film.a);
  float width = weight * .88;
  float a = z(vec2(width, 0)), b = z(vec2(0, width));
  float c = z(vec2(-width, 0)), e = z(vec2(0, -width));
  float rough = abs(a + c - 2. * center) + abs(b + e - 2. * center);
  float detail = smoothstep(.001, .0042, rough);

  float ao = 0.;
  for (int i = 0; i < 3; i++){
    float radius = weight * (2.5 + float(i * i) * 2.5);
    vec2 axis = i == 0 ? u : i == 1 ? vec2(.071, .997) : vec2(.739, .674);
    vec2 d = axis * radius, h = vec2(-d.y, d.x);
    float r = 1. / (.48 + radius * .185);
    vec4 heights = 100. * r * (vec4(center) - vec4(z(d), z(-d), z(h), z(-h)));
    vec4 slope = heights + clamp(heights.yxwz, -.095, .0);
    vec4 mass = smoothstep(vec4(.014), vec4(.13), slope) * (1. - smoothstep(vec4(.28), vec4(1.75), heights));
    ao += dot(mass, vec4(i == 0 ? .10 : i == 1 ? .062 : .038));
  }
  rgb *= 1. - clamp(ao, 0., .44);
  rgb = mix(rgb, vec3(.018, .024, .036), detail * .115);

  float strength = mix(.085, .36, slip) * mix(.82, 1.15, step(.936, fract(gl_FragCoord.y * .018)));
  rgb = mix(rgb, vec3(.11, .46, .95), cold * strength);
  rgb = mix(rgb, vec3(.82, .30, .18), warm * strength * .38);

  vec3 material = film.rgb / max(.02, film.a);
  float luminance = dot(material, vec3(.26, .66, .08));
  float edge = length(vec2(dFdx(luminance), dFdy(luminance)));
  float alpha = max(film.a, mix(.14, .76, max(slip, trace)) * ink);

  // USTC-blue Ink Blueprint mode (L)
  if (trace > .0001){
    float f = page.x - .104 * page.y + .137 - trace * 1.166;
    float mark = 1. - smoothstep(.0012, .0036, abs(f));
    float traceWeight = 1. - smoothstep(-.024, .003, f);
    vec2 sp = gl_FragCoord.xy;
    float row = fract(.016 * sp.y + .012 * sp.x + drift * .16);
    float stagger = step(.933, row);
    float field = 1. - smoothstep(.42, .56, center);
    float weave = 1. - smoothstep(.12, .236, length(fract(sp * .198) - .5));
    float structural = smoothstep(.00011, .00135, rough);
    vec3 l = texture2D(plate, page - vec2(pixel.x * width, 0.)).rgb;
    vec3 r = texture2D(plate, page + vec2(pixel.x * width, 0.)).rgb;
    vec3 t = texture2D(plate, page + vec2(0., pixel.y * width)).rgb;
    vec3 btm = texture2D(plate, page - vec2(0., pixel.y * width)).rgb;
    float etch = length(2. * material - l - r) + length(2. * material - t - btm);
    float local = smoothstep(.08, .92, etch) * (.24 + .26 * stagger) + smoothstep(.06, .52, edge) * .16;
    float bright = (max(local, structural * .78) + .26 * detail) * (.52 + .48 * field);
    vec3 base = vec3(.042, .068, .108) + vec3(.055, .085, .125) * luminance * field;
    vec3 contour = mix(vec3(.24, .44, .68), vec3(.78, .91, 1.0), field);
    vec3 lines = mix(base, contour, min(1., bright));
    float blueTone = smoothstep(.08, .28, material.b - material.r);
    lines += vec3(.04, .08, .13) * weave * max(0., 1. - field * .95);
    lines = mix(lines, vec3(.14, .62, 1.0), cold * (.54 + field * .36));
    lines = mix(lines, vec3(.95, .42, .26), warm * (.30 + field * .22));
    lines = mix(lines, vec3(.20, .68, 1.0), blueTone * .85);
    lines += vec3(.12, .36, .62) * smoothstep(.983, 1., row) * structural;
    rgb = mix(rgb, lines, traceWeight) + mark * vec3(.18, .62, 1.0);
  }

  // Soft cool-grey aerial mist blended into #EFF2F5 studio background
  if (optic > 0.){
    float path = metric(texture2D(depthPlate, page).r);
    float km = max(0., path - optic + 1.2);
    vec4 point = filmToField * vec4(page * 2. - 1., texture2D(depthPlate, page).r * 2. - 1., 1.);
    vec3 pWorld = point.xyz / point.w;
    float haze = 1. - exp(-km * .013);
    float lowMist = (1. - smoothstep(-0.6, 3.6, pWorld.y)) * smoothstep(2.0, 20.0, km) * .18;
    vec3 mistColor = vec3(.918, .935, .954);
    float flowMist = milky(pWorld * .48 + vec3(0., 1.2, 0.), drift) * .08 * (1. - smoothstep(-0.4, 3.2, pWorld.y));
    rgb = mix(rgb, mistColor, mix(clamp(haze * .68 + lowMist + flowMist, 0., .50), 0., trace * .94));
    alpha *= 1. - smoothstep(115., 185., path);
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
      uniforms.weight.value = limit((h * weight) / 987, 0.76, 1.65)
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

export function createRuziniuDiorama(canvas, report) {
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
  const lens = new T.PerspectiveCamera(35, 1, 0.5, 200)

  // Clean bright studio daylight sculpting white concrete musculature & globe relief!
  const sky = new T.HemisphereLight(0xf6f8fc, 0x9aa6b4, 1.38)
  const light = new T.DirectionalLight(0xfff9f0, 2.55)
  light.position.set(-12.5, 16.5, 11.5)
  light.castShadow = true
  light.shadow.mapSize.set(2048, 2048)
  Object.assign(light.shadow.camera, { top: 12, bottom: -12, left: -12, right: 12, near: 1.0, far: 48 })
  light.shadow.camera.updateProjectionMatrix()
  light.shadow.bias = -0.00025
  light.shadow.normalBias = 0.012
  light.shadow.radius = 2.4

  const bounce = new T.DirectionalLight(0xd9e9ff, 0.72)
  bounce.position.set(12, 9, -10)
  stage.add(sky, light, bounce)

  const model = buildRuziniuScene()
  stage.add(model.group)
  output.shadowMap.needsUpdate = true

  const enter = new Spring(1, 1.45, 0.80, 0.001)
  const trace = new Spring(0, 1.15, 0.92, 0.0007)
  const split = new Spring(0, 2.75, 0.66, 0.001)
  const azimuth = new Spring(0, 2.7, 0.72)
  const tilt = new Spring(0, 2.85, 0.78)
  const viewYaw = new Spring(ruziniuViews[0].yaw, 2.2, 0.78, 0.0005)
  const viewUp = new Spring(ruziniuViews[0].up, 2.2, 0.78, 0.0005)
  const viewHeight = new Spring(ruziniuViews[0].height, 2.2, 0.80, 0.001)
  const viewFocus = new Spring(ruziniuViews[0].focus, 2.2, 0.80, 0.001)
  const viewDepth = new Spring(ruziniuViews[0].depth, 2.2, 0.80, 0.001)
  const lensMotion = [new Spring(1, 3.2, 0.85), new Spring(0, 3.2, 0.85, 0.00006), new Spring(0, 3.2, 0.85, 0.00006)]

  let n = 0, cut = false, active = false, reduced = false, dead = false, needsFrame = false
  let w = 0, h = 0, layout = {}, frameId = 0, previous = 0, elapsed = 0, ready = false
  const sample = new T.Vector3()

  function request() {
    if (!frameId && active && !dead && w && h) frameId = requestAnimationFrame(draw)
  }

  function applyStrata(amount) {
    // 4 layers: [lawnAndTrees, pedestalAndPlaques, steppedDiscsAndBulls, engravedGlobe]
    const offsets = [-0.75, 0.0, 1.15, 2.35]
    for (let i = 0; i < model.layers.length; i++) {
      model.layers[i].position.y = offsets[i] * amount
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

  function setTextures(payload = {}) {
    model.setTextures({
      frontPlaque: payload.frontPlaque ? toOffscreen(payload.frontPlaque) : null,
      rearPlaque: payload.rearPlaque ? toOffscreen(payload.rearPlaque) : null,
      globeColor: payload.globeColor ? toOffscreen(payload.globeColor) : null,
      globeBump: payload.globeBump ? toOffscreen(payload.globeBump) : null
    })
    needsFrame = true
    request()
  }

  function show(next, direction = 1, silent = false) {
    n = Math.max(0, Math.min(ruziniuViews.length - 1, next))
    const target = ruziniuViews[n]
    viewYaw.target = target.yaw
    viewUp.target = target.up
    viewHeight.target = target.height
    viewFocus.target = target.focus
    viewDepth.target = target.depth
    azimuth.target = 0
    tilt.target = 0
    if (silent || reduced || !ready) {
      viewYaw.snap(); viewUp.snap(); viewHeight.snap(); viewFocus.snap(); viewDepth.snap()
      azimuth.snap(); tilt.snap(); enter.snap(1)
    } else {
      enter.snap(0.92); enter.target = 1
    }
    output.shadowMap.needsUpdate = true
    needsFrame = true
    request()
  }

  function resize(width, height, dpr, view = {}) {
    if (!width || !height) return
    w = width; h = height
    layout = { ...layout, ...view }
    if (typeof view.cut === 'boolean' && view.cut !== cut) {
      cut = view.cut
      split.target = cut ? (view.split ?? 0.92) : 0
      if (reduced) split.snap()
      output.shadowMap.needsUpdate = true
    }
    const ratio = Math.min(dpr || 1, 2, Math.sqrt(2700000 / (w * h)))
    const x = Math.round(width * ratio), y = Math.round(height * ratio)
    output.setSize(x, y, false)
    ink.resize(x, y, 1)
    needsFrame = true
    request()
  }

  function setState(options = {}) {
    reduced = !!options.reduced
    trace.target = options.trace ? 1 : 0
    if (typeof options.cut === 'boolean') {
      cut = options.cut
      split.target = cut ? (options.split ?? 0.92) : 0
    }
    if (reduced) {
      enter.snap(1); trace.snap(); split.snap(); azimuth.snap(); tilt.snap()
      viewYaw.snap(); viewUp.snap(); viewHeight.snap(); viewFocus.snap(); viewDepth.snap()
      lensMotion.forEach(s => s.snap())
    }
    output.shadowMap.needsUpdate = true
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
    azimuth.hz = held ? 6.8 : 2.85
    tilt.hz = held ? 6.4 : 2.9
    azimuth.target = x; tilt.target = y
    if (reduced) { azimuth.snap(); tilt.snap(); needsFrame = true }
    request()
  }

  function separate(value, held = false) {
    split.hz = held ? 6.8 : 2.95
    split.target = value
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
    if (!active || dead) return
    const moving = split.moving || enter.moving || azimuth.moving || tilt.moving || trace.moving ||
      viewYaw.moving || viewUp.moving || viewHeight.moving || viewFocus.moving || viewDepth.moving ||
      lensMotion.some(v => v.moving)
    if (!needsFrame && previous && now - previous < (moving ? 12 : 28)) {
      request(); return
    }
    const dt = previous ? Math.min(0.08, (now - previous) * 0.001) : 1 / 60
    if (!reduced && previous) elapsed += dt
    previous = now

    enter.step(dt)
    const tx = azimuth.step(dt)
    const ty = tilt.step(dt)
    const layer = trace.step(dt)
    const exploded = split.step(dt)
    const bYaw = viewYaw.step(dt)
    const bUp = viewUp.step(dt)
    const bHeight = viewHeight.step(dt)
    const bFocus = viewFocus.step(dt)
    const bDepth = viewDepth.step(dt)
    const [mag, shiftX, shiftY] = lensMotion.map(v => v.step(dt))

    const yaw = bYaw + tx + (reduced ? 0 : 0.009 * Math.sin(elapsed * 0.22))
    const up = limit(bUp + ty, -0.05, 0.85)
    const expand = 1 + exploded * 0.25
    const extent = ((layout.heightScale ?? 1) * bHeight * expand) / mag
    const cx = (layout.x ?? 0.688) + shiftX
    const cy = (layout.y ?? 0.468) + shiftY
    const depth = bDepth
    const cos = Math.cos(up)

    lens.position.set(
      depth * cos * Math.sin(yaw),
      depth * Math.sin(up) + bFocus,
      depth * cos * Math.cos(yaw)
    )
    lens.lookAt(0, bFocus, 0)

    const v = (extent * lens.near) / depth
    const u = (v * w) / h
    lens.projectionMatrix.makePerspective(-cx * u, (1 - cx) * u, cy * v, (cy - 1) * v, lens.near, lens.far)
    lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert()
    lens.userData.distance = depth

    model.update(elapsed)
    applyStrata(exploded)
    if (cut || split.moving) output.shadowMap.needsUpdate = true

    const shiftAmt = 0.64 + Math.min(2.6, Math.abs(azimuth.velocity) * 1.4) + 0.65 * layer
    ink.render(stage, lens, shiftAmt, layer, elapsed)

    if (needsFrame || moving || !ready || (!reduced && now % 100 < 34)) {
      const anchors = model.anchors.map(pin => {
        sample.set(pin[0], pin[1], pin[2]).project(lens)
        return [(1 + sample.x) * 0.5, (1 - sample.y) * 0.5]
      })
      report({
        frame: true,
        site: n,
        zoom: mag,
        cut,
        split: split.value,
        anchors,
        ready: !ready,
        angle: yaw,
        elevation: up,
        layer,
        texturesReady: model.texturesReady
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

  return { resize, activate, setState, show, rotate, separate, dolly, setTextures, samples() {} }
}
