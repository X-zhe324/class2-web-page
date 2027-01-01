/**
 * WebGL1 2.5D Depth-Displaced Mesh Stage + Real Z-Occluded 3D Planetary Orbital Rings
 * - Pass 1: Depth Anything V2 RG16 displaced mesh (224x126 Uint16Array, ±8° drag, damped spring return)
 * - Pass 2 (optional, Home only): 3 tilted 3D planetary orbital rings rendered with a FIXED non-orbiting
 *   camera against Pass 1's live Z-buffer so the rear half genuinely disappears behind the landmark,
 *   the front half floats cleanly in front, dragging the landmark NEVER moves the rings, and switching
 *   landmarks causes ZERO ring jump.
 * - Cleanly supports pause (STILL), hidden tab, off-screen IntersectionObserver, and reduced-motion (0 rAF).
 */
import { Spring, runner, limit } from '../kinetics.js';
import { store } from '../store.js';

const GRID_W = 224;
const GRID_H = 126;
const ASPECT = 16 / 9;

// ---------- Pass 1: Depth-Displaced Landmark ----------
const VS_MESH = `
  precision highp float;
  attribute vec2 aUv;
  attribute float aDepth;
  attribute float aSlope;

  uniform mat4 uMvp;
  uniform float uAspect;
  uniform float uCamDist;
  uniform float uHalfH;
  uniform float uDepthScale;
  uniform float uDepthCurve;
  uniform float uPivotDepth;
  uniform float uShiftX;
  uniform float uShiftY;
  uniform float uModelScale;

  varying vec2 vUv;
  varying float vSlope;

  void main() {
    float d = pow(clamp(aDepth, 0.0, 1.0), max(0.25, uDepthCurve));
    float z = (d - uPivotDepth) * uDepthScale;
    float nx = aUv.x * 2.0 - 1.0;
    float ny = 1.0 - aUv.y * 2.0;
    float rayScale = (uCamDist - z) / uCamDist;
    vec3 pos = vec3(nx * uHalfH * uAspect * rayScale, ny * uHalfH * rayScale, z);

    vec4 clip = uMvp * vec4(pos, 1.0);
    clip.xy = clip.xy * uModelScale + vec2(uShiftX, uShiftY) * clip.w;
    gl_Position = clip;

    vUv = aUv;
    vSlope = aSlope;
  }
`;

const FS_MESH = `
  precision highp float;
  varying vec2 vUv;
  varying float vSlope;

  uniform sampler2D uColorTex;
  uniform float uEdgeSoftness;
  uniform float uCliffSmooth;
  uniform float uTiltMag;
  uniform vec2 uTexel;

  void main() {
    vec3 col = texture2D(uColorTex, vUv).rgb;

    float edgeAmt = smoothstep(0.22, 0.88, vSlope) * clamp(uTiltMag, 0.0, 1.0) * uCliffSmooth;
    if (edgeAmt > 0.005) {
      vec2 o = uTexel * 1.6;
      vec3 blurred = (
        texture2D(uColorTex, vUv + vec2(o.x, 0.0)).rgb +
        texture2D(uColorTex, vUv - vec2(o.x, 0.0)).rgb +
        texture2D(uColorTex, vUv + vec2(0.0, o.y)).rgb +
        texture2D(uColorTex, vUv - vec2(0.0, o.y)).rgb
      ) * 0.25;
      col = mix(col, blurred, edgeAmt * 0.55);
    }

    float border = max(uEdgeSoftness, 0.001);
    float mx = smoothstep(0.0, border * 1.45, vUv.x) * smoothstep(0.0, border * 1.15, 1.0 - vUv.x);
    float my = smoothstep(0.0, border * 1.15, vUv.y) * smoothstep(0.0, border * 0.95, 1.0 - vUv.y);
    gl_FragColor = vec4(col, mx * my);
  }
`;

// ---------- Pass 2: 3D Planetary Orbital Rings (ribbon + ticks + flowing particles) ----------
const VS_RING = `
  precision highp float;
  attribute vec3 aPos;
  attribute vec4 aColor;
  attribute float aSize;

  uniform mat4 uMvp;
  uniform float uShiftX;
  uniform float uShiftY;
  uniform float uRingScale;
  uniform float uDpr;

  varying vec4 vColor;

  void main() {
    vec4 clip = uMvp * vec4(aPos, 1.0);
    clip.xy = clip.xy * uRingScale + vec2(uShiftX, uShiftY) * clip.w;
    gl_Position = clip;
    gl_PointSize = aSize * uDpr;
    vColor = aColor;
  }
`;

const FS_RING = `
  precision highp float;
  varying vec4 vColor;
  uniform float uIsPoint;
  uniform float uGlowMul;

  void main() {
    float a = vColor.a * uGlowMul;
    if (uIsPoint > 0.5) {
      vec2 p = gl_PointCoord * 2.0 - 1.0;
      float r2 = dot(p, p);
      if (r2 > 1.0) discard;
      float core = exp(-r2 * 4.5);
      float halo = exp(-r2 * 1.8) * 0.45;
      gl_FragColor = vec4(vColor.rgb, clamp((core + halo) * a, 0.0, 1.0));
    } else {
      gl_FragColor = vec4(vColor.rgb, clamp(a, 0.0, 1.0));
    }
  }
`;

function mat4Mul(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
  }
  return o;
}

function mat4Perspective(fovRad, aspect, near, far) {
  const f = 1 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, (2 * far * near) * nf, 0]);
}

function mat4LookAt(eye, target, up) {
  let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
  let len = Math.hypot(zx, zy, zz) || 1;
  zx /= len; zy /= len; zz /= len;
  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  len = Math.hypot(xx, xy, xz) || 1;
  xx /= len; xy /= len; xz /= len;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  return new Float32Array([
    xx, yx, zx, 0,
    xy, yy, zy, 0,
    xz, yz, zz, 0,
    -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
    -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
    -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
    1,
  ]);
}

function rotRingPt(x, y, z, rx, rz, rySpin) {
  // Spin in ring plane (X-Y), tilt around X then Z
  const cs = Math.cos(rySpin), sn = Math.sin(rySpin);
  const x0 = x * cs - y * sn, y0 = x * sn + y * cs;
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const y1 = y0 * cx - z * sx, z1 = y0 * sx + z * cx;
  const cz = Math.cos(rz), sz = Math.sin(rz);
  return [x0 * cz - y1 * sz, x0 * sz + y1 * cz, z1];
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });
}

function compileShader(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || 'Shader compile failed');
  return sh;
}

function makeProgram(gl, vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compileShader(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compileShader(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'Program link failed');
  return p;
}

const RING_DEFS = [
  {
    name: 'primary',
    radius: 0.98,
    rx: 1.21,  // ~69° inclination
    rz: -0.24, // -13.7° roll
    speed: 0.085,
    color: [0.118, 0.435, 0.922], // #1E6FEB
    glow: [0.180, 0.608, 1.000],  // #2E9BFF
    alpha: 0.72,
    dashed: false,
    ticks: 72,
    particles: 16,
    nodes: [
      { angle: 0.25, size: 9.5, color: [0.180, 0.608, 1.0] },
      { angle: 3.65, size: 7.5, color: [1.0, 1.0, 1.0] },
    ],
  },
  {
    name: 'inner',
    radius: 0.79,
    rx: 1.30,  // ~74.5° inclination
    rz: 0.23,  // +13.2° counter-tilt
    speed: -0.058,
    color: [0.180, 0.608, 1.000],
    glow: [0.35, 0.74, 1.0],
    alpha: 0.50,
    dashed: true,
    ticks: 48,
    particles: 12,
    nodes: [
      { angle: 1.9, size: 8.5, color: [0.957, 0.447, 0.714] }, // #F472B6 sakura satellite
    ],
  },
  {
    name: 'outer',
    radius: 1.18,
    rx: 1.13,  // ~64.7° inclination
    rz: -0.09, // -5.2°
    speed: 0.036,
    color: [0.118, 0.435, 0.922],
    glow: [0.180, 0.608, 1.0],
    alpha: 0.34,
    dashed: false,
    ticks: 36,
    particles: 10,
    nodes: [
      { angle: 0.85, size: 6.5, color: [0.180, 0.608, 1.0] },
      { angle: 4.10, size: 6.0, color: [0.118, 0.435, 0.922] },
    ],
  },
];

export function createDepthStage(canvas, opts = {}) {
  const params = {
    depthScale: 0.36,
    depthCurve: 1.05,
    pivotDepth: 0.42,
    maxYawDeg: 8,
    maxPitchDeg: 8,
    hoverStrength: 0.14,
    springHz: 1.75,
    springDamping: 0.78,
    fovDeg: 38,
    modelScale: 1.16,
    modelOffsetX: 0.12,
    modelOffsetY: -0.015,
    edgeSoftness: 0.10,
    cliffSmooth: 0.28,
    rings: Boolean(opts.rings),
    ringSpeed: 1.0,
    ringGlow: 1.0,
    ringScale: 0.94,
    ringOffsetX: 0.19,
    ringOffsetY: -0.03,
    ...(opts.params || {}),
  };
  const onCamera = typeof opts.onCamera === 'function' ? opts.onCamera : () => {};
  const onReady = typeof opts.onReady === 'function' ? opts.onReady : () => {};

  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: false, antialias: true, preserveDrawingBuffer: true })
          || canvas.getContext('experimental-webgl', { alpha: true, premultipliedAlpha: false, antialias: true, preserveDrawingBuffer: true });
  if (!gl) {
    return { ok: false, destroy() {}, loadScene: async () => {}, setParams() {}, setAmbient() {}, getState: () => ({ ok: false }) };
  }

  let progMesh, progRing;
  try {
    progMesh = makeProgram(gl, VS_MESH, FS_MESH);
    progRing = makeProgram(gl, VS_RING, FS_RING);
  } catch (err) {
    console.warn('DepthStage WebGL init failed:', err);
    return { ok: false, destroy() {}, loadScene: async () => {}, setParams() {}, setAmbient() {}, getState: () => ({ ok: false }) };
  }

  const mLoc = {
    aUv: gl.getAttribLocation(progMesh, 'aUv'),
    aDepth: gl.getAttribLocation(progMesh, 'aDepth'),
    aSlope: gl.getAttribLocation(progMesh, 'aSlope'),
    uMvp: gl.getUniformLocation(progMesh, 'uMvp'),
    uAspect: gl.getUniformLocation(progMesh, 'uAspect'),
    uCamDist: gl.getUniformLocation(progMesh, 'uCamDist'),
    uHalfH: gl.getUniformLocation(progMesh, 'uHalfH'),
    uDepthScale: gl.getUniformLocation(progMesh, 'uDepthScale'),
    uDepthCurve: gl.getUniformLocation(progMesh, 'uDepthCurve'),
    uPivotDepth: gl.getUniformLocation(progMesh, 'uPivotDepth'),
    uShiftX: gl.getUniformLocation(progMesh, 'uShiftX'),
    uShiftY: gl.getUniformLocation(progMesh, 'uShiftY'),
    uModelScale: gl.getUniformLocation(progMesh, 'uModelScale'),
    uColorTex: gl.getUniformLocation(progMesh, 'uColorTex'),
    uEdgeSoftness: gl.getUniformLocation(progMesh, 'uEdgeSoftness'),
    uCliffSmooth: gl.getUniformLocation(progMesh, 'uCliffSmooth'),
    uTiltMag: gl.getUniformLocation(progMesh, 'uTiltMag'),
    uTexel: gl.getUniformLocation(progMesh, 'uTexel'),
  };

  const rLoc = {
    aPos: gl.getAttribLocation(progRing, 'aPos'),
    aColor: gl.getAttribLocation(progRing, 'aColor'),
    aSize: gl.getAttribLocation(progRing, 'aSize'),
    uMvp: gl.getUniformLocation(progRing, 'uMvp'),
    uShiftX: gl.getUniformLocation(progRing, 'uShiftX'),
    uShiftY: gl.getUniformLocation(progRing, 'uShiftY'),
    uRingScale: gl.getUniformLocation(progRing, 'uRingScale'),
    uDpr: gl.getUniformLocation(progRing, 'uDpr'),
    uIsPoint: gl.getUniformLocation(progRing, 'uIsPoint'),
    uGlowMul: gl.getUniformLocation(progRing, 'uGlowMul'),
  };

  // Shared static grid index buffer
  const indices = new Uint16Array(GRID_W * GRID_H * 6);
  let ii = 0;
  const row = GRID_W + 1;
  for (let gy = 0; gy < GRID_H; gy++) {
    for (let gx = 0; gx < GRID_W; gx++) {
      const a = gy * row + gx, b = a + 1, c = a + row, d = c + 1;
      indices[ii++] = a; indices[ii++] = c; indices[ii++] = b;
      indices[ii++] = b; indices[ii++] = c; indices[ii++] = d;
    }
  }
  const ebo = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

  // Dynamic ring vertex buffers (triangle-strip ribbon + line ticks + glowing points)
  const ringTriVbo = gl.createBuffer();
  const ringLineVbo = gl.createBuffer();
  const ringPtsVbo = gl.createBuffer();
  const ringTriArr = new Float32Array(2600 * 7);
  const ringLineArr = new Float32Array(2600 * 7);
  const ringPtsArr = new Float32Array(260 * 8);

  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  const cache = new Map();
  let activeKey = '';
  let activeEntry = null;
  let loadSeq = 0;
  let destroyed = false;
  let ambientActive = true;
  let inViewport = true;
  let ringPhase = 0;

  const yawSpring = new Spring(0, params.springHz, params.springDamping, 0.04);
  const pitchSpring = new Spring(0, params.springHz, params.springDamping, 0.04);
  const scaleSpring = new Spring(1, 1.9, 0.85, 0.002);

  let isDragging = false;
  let lockedAngle = null;
  let introTime = 1;
  let introFromYaw = -7.4;
  let introFromPitch = 4.2;

  function getPlacement(w) {
    if (w <= 767) return { shiftX: 0, shiftY: -0.04, scale: 1.02 };
    return { shiftX: params.modelOffsetX, shiftY: params.modelOffsetY, scale: params.modelScale };
  }

  function getRingPlacement(w) {
    if (w <= 767) return { shiftX: 0, shiftY: -0.04, scale: 0.72 };
    return { shiftX: params.ringOffsetX, shiftY: params.ringOffsetY, scale: params.ringScale };
  }

  function computeCamera(fixedZero = false) {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, rect.width || window.innerWidth);
    const h = Math.max(1, rect.height || window.innerHeight);
    const viewAspect = w / h;
    const fovRad = (limit(params.fovDeg, 18, 75) * Math.PI) / 180;
    const fitH = Math.max(1, ASPECT / viewAspect);
    const camDist = 2.0 * fitH;
    const halfH = Math.tan(fovRad / 2) * camDist;

    const yr = fixedZero ? 0 : (yawSpring.value * Math.PI) / 180;
    const pr = fixedZero ? 0 : (pitchSpring.value * Math.PI) / 180;
    const ex = Math.sin(yr) * Math.cos(pr) * camDist;
    const ey = Math.sin(pr) * camDist;
    const ez = Math.cos(yr) * Math.cos(pr) * camDist;
    const mvp = mat4Mul(mat4Perspective(fovRad, viewAspect, 0.08, 40.0), mat4LookAt([ex, ey, ez], [0, 0, 0], [0, 1, 0]));
    return { mvp, camDist, halfH, place: getPlacement(w), ringPlace: getRingPlacement(w), w, h, scaleMul: scaleSpring.value };
  }

  function makeProjector(cam) {
    return (u, v, rawDepth) => {
      const d = Math.pow(limit(rawDepth, 0, 1), Math.max(0.25, params.depthCurve));
      const z = (d - params.pivotDepth) * params.depthScale;
      const nx = u * 2 - 1, ny = 1 - v * 2;
      const rayScale = (cam.camDist - z) / cam.camDist;
      const x = nx * cam.halfH * ASPECT * rayScale;
      const y = ny * cam.halfH * rayScale;
      const m = cam.mvp;
      const cx = m[0] * x + m[4] * y + m[8] * z + m[12];
      const cy = m[1] * x + m[5] * y + m[9] * z + m[13];
      const cw = m[3] * x + m[7] * y + m[11] * z + m[15];
      const s = cam.place.scale * cam.scaleMul;
      const ndcX = (cx / cw) * s + cam.place.shiftX;
      const ndcY = (cy / cw) * s + cam.place.shiftY;
      return { x: (ndcX * 0.5 + 0.5) * cam.w, y: (0.5 - ndcY * 0.5) * cam.h };
    };
  }

  function drawPlanetaryRings(fixedCam) {
    if (!params.rings || !activeEntry) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const zScale = 0.72; // scale ring Z span to straddle the landmark depth (-0.28 .. +0.28) cleanly
    let ti = 0, li = 0, pi = 0;
    const pushQuad = (aIn, aOut, bIn, bOut, col, alpha) => {
      if (ti + 42 > ringTriArr.length) return;
      const pushV = (p) => {
        ringTriArr[ti++] = p[0]; ringTriArr[ti++] = p[1]; ringTriArr[ti++] = p[2];
        ringTriArr[ti++] = col[0]; ringTriArr[ti++] = col[1]; ringTriArr[ti++] = col[2]; ringTriArr[ti++] = alpha;
      };
      pushV(aIn); pushV(aOut); pushV(bIn);
      pushV(bIn); pushV(aOut); pushV(bOut);
    };

    const pushLine = (a, b, col, alpha) => {
      if (li + 14 > ringLineArr.length) return;
      ringLineArr[li++] = a[0]; ringLineArr[li++] = a[1]; ringLineArr[li++] = a[2];
      ringLineArr[li++] = col[0]; ringLineArr[li++] = col[1]; ringLineArr[li++] = col[2]; ringLineArr[li++] = alpha;
      ringLineArr[li++] = b[0]; ringLineArr[li++] = b[1]; ringLineArr[li++] = b[2];
      ringLineArr[li++] = col[0]; ringLineArr[li++] = col[1]; ringLineArr[li++] = col[2]; ringLineArr[li++] = alpha;
    };
    const pushPt = (p, col, alpha, size) => {
      if (pi + 8 > ringPtsArr.length) return;
      ringPtsArr[pi++] = p[0]; ringPtsArr[pi++] = p[1]; ringPtsArr[pi++] = p[2];
      ringPtsArr[pi++] = col[0]; ringPtsArr[pi++] = col[1]; ringPtsArr[pi++] = col[2]; ringPtsArr[pi++] = alpha;
      ringPtsArr[pi++] = size;
    };

    for (let ri = 0; ri < RING_DEFS.length; ri++) {
      const def = RING_DEFS[ri];
      const spin = ringPhase * def.speed;
      const segs = 96;
      for (let s = 0; s < segs; s++) {
        if (def.dashed && (s % 4 === 3)) continue;
        const a0 = (s / segs) * Math.PI * 2;
        const a1 = ((s + 1) / segs) * Math.PI * 2;
        const p0 = rotRingPt(Math.cos(a0) * def.radius, Math.sin(a0) * def.radius, 0, def.rx, def.rz, spin);
        const p1 = rotRingPt(Math.cos(a1) * def.radius, Math.sin(a1) * def.radius, 0, def.rx, def.rz, spin);
        p0[2] *= zScale; p1[2] *= zScale;
        const avgZ = (p0[2] + p1[2]) * 0.5;
        const depthFade = avgZ >= 0 ? 1.0 : 0.72;
        // Solid sci-fi glowing ribbon (core + soft outer halo) so rings read crisply over light backdrops!
        const hw = ri === 0 ? 0.0085 : (ri === 1 ? 0.0055 : 0.0040);
        const ghw = ri === 0 ? 0.022 : (ri === 1 ? 0.013 : 0.009);
        const i0 = rotRingPt(Math.cos(a0) * (def.radius - hw), Math.sin(a0) * (def.radius - hw), 0, def.rx, def.rz, spin);
        const o0 = rotRingPt(Math.cos(a0) * (def.radius + hw), Math.sin(a0) * (def.radius + hw), 0, def.rx, def.rz, spin);
        const i1 = rotRingPt(Math.cos(a1) * (def.radius - hw), Math.sin(a1) * (def.radius - hw), 0, def.rx, def.rz, spin);
        const o1 = rotRingPt(Math.cos(a1) * (def.radius + hw), Math.sin(a1) * (def.radius + hw), 0, def.rx, def.rz, spin);
        i0[2] *= zScale; o0[2] *= zScale; i1[2] *= zScale; o1[2] *= zScale;
        pushQuad(i0, o0, i1, o1, def.color, def.alpha * 0.88 * depthFade);

        const gi0 = rotRingPt(Math.cos(a0) * (def.radius - ghw), Math.sin(a0) * (def.radius - ghw), 0, def.rx, def.rz, spin);
        const go0 = rotRingPt(Math.cos(a0) * (def.radius + ghw), Math.sin(a0) * (def.radius + ghw), 0, def.rx, def.rz, spin);
        const gi1 = rotRingPt(Math.cos(a1) * (def.radius - ghw), Math.sin(a1) * (def.radius - ghw), 0, def.rx, def.rz, spin);
        const go1 = rotRingPt(Math.cos(a1) * (def.radius + ghw), Math.sin(a1) * (def.radius + ghw), 0, def.rx, def.rz, spin);
        gi0[2] *= zScale; go0[2] *= zScale; gi1[2] *= zScale; go1[2] *= zScale;
        pushQuad(gi0, go0, gi1, go1, def.glow, def.alpha * 0.24 * depthFade);

        pushLine(p0, p1, def.color, Math.min(1, def.alpha * 1.15 * depthFade));
      }
      // Fine radial calibration ticks
      for (let t = 0; t < def.ticks; t++) {
        const ang = (t / def.ticks) * Math.PI * 2;
        const major = t % 6 === 0;
        const rIn = def.radius - (major ? 0.042 : 0.020);
        const rOut = def.radius + (major ? 0.042 : 0.020);
        const t0 = rotRingPt(Math.cos(ang) * rIn, Math.sin(ang) * rIn, 0, def.rx, def.rz, spin);
        const t1 = rotRingPt(Math.cos(ang) * rOut, Math.sin(ang) * rOut, 0, def.rx, def.rz, spin);
        t0[2] *= zScale; t1[2] *= zScale;
        pushLine(t0, t1, major ? def.glow : def.color, (major ? 0.62 : 0.28) * def.alpha / 0.72);
      }
      // Flowing luminous particles with short tail
      for (let k = 0; k < def.particles; k++) {
        const baseA = (k / def.particles) * Math.PI * 2 + ringPhase * def.speed * 2.4;
        const pp = rotRingPt(Math.cos(baseA) * def.radius, Math.sin(baseA) * def.radius, 0, def.rx, def.rz, spin * 0.4);
        pp[2] *= zScale;
        pushPt(pp, def.glow, 0.82 * (pp[2] >= 0 ? 1 : 0.68), 4.6 + (k % 3) * 1.4);
        const tailA = baseA - (def.speed >= 0 ? 0.08 : -0.08);
        const tp = rotRingPt(Math.cos(tailA) * def.radius, Math.sin(tailA) * def.radius, 0, def.rx, def.rz, spin * 0.4);
        tp[2] *= zScale;
        pushLine(tp, pp, def.glow, 0.56);
      }
      // Orbiting satellite beacon nodes
      for (const n of def.nodes) {
        const np = rotRingPt(Math.cos(n.angle + spin * 1.5) * def.radius, Math.sin(n.angle + spin * 1.5) * def.radius, 0, def.rx, def.rz, spin * 0.2);
        np[2] *= zScale;
        pushPt(np, n.color, 0.95, n.size);
      }
    }

    gl.useProgram(progRing);
    gl.depthMask(false);
    gl.enable(gl.DEPTH_TEST);
    gl.uniformMatrix4fv(rLoc.uMvp, false, fixedCam.mvp);
    gl.uniform1f(rLoc.uShiftX, fixedCam.ringPlace.shiftX);
    gl.uniform1f(rLoc.uShiftY, fixedCam.ringPlace.shiftY);
    gl.uniform1f(rLoc.uRingScale, fixedCam.ringPlace.scale);
    gl.uniform1f(rLoc.uDpr, dpr);
    gl.uniform1f(rLoc.uGlowMul, params.ringGlow);

    // Draw glowing flat 3D ribbon bands first
    if (ti > 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, ringTriVbo);
      gl.bufferData(gl.ARRAY_BUFFER, ringTriArr.subarray(0, ti), gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(rLoc.aPos);
      gl.vertexAttribPointer(rLoc.aPos, 3, gl.FLOAT, false, 28, 0);
      gl.enableVertexAttribArray(rLoc.aColor);
      gl.vertexAttribPointer(rLoc.aColor, 4, gl.FLOAT, false, 28, 12);
      gl.disableVertexAttribArray(rLoc.aSize);
      gl.vertexAttrib1f(rLoc.aSize, 1.0);
      gl.uniform1f(rLoc.uIsPoint, 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, ti / 7);
    }
    // Draw line ribbons + ticks + particle trails
    if (li > 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, ringLineVbo);
      gl.bufferData(gl.ARRAY_BUFFER, ringLineArr.subarray(0, li), gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(rLoc.aPos);
      gl.vertexAttribPointer(rLoc.aPos, 3, gl.FLOAT, false, 28, 0);
      gl.enableVertexAttribArray(rLoc.aColor);
      gl.vertexAttribPointer(rLoc.aColor, 4, gl.FLOAT, false, 28, 12);
      gl.disableVertexAttribArray(rLoc.aSize);
      gl.vertexAttrib1f(rLoc.aSize, 1.0);
      gl.uniform1f(rLoc.uIsPoint, 0.0);
      gl.drawArrays(gl.LINES, 0, li / 7);
    }
    // Draw glowing particles & satellite nodes
    if (pi > 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, ringPtsVbo);
      gl.bufferData(gl.ARRAY_BUFFER, ringPtsArr.subarray(0, pi), gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(rLoc.aPos);
      gl.vertexAttribPointer(rLoc.aPos, 3, gl.FLOAT, false, 32, 0);
      gl.enableVertexAttribArray(rLoc.aColor);
      gl.vertexAttribPointer(rLoc.aColor, 4, gl.FLOAT, false, 32, 12);
      gl.enableVertexAttribArray(rLoc.aSize);
      gl.vertexAttribPointer(rLoc.aSize, 1, gl.FLOAT, false, 32, 28);
      gl.uniform1f(rLoc.uIsPoint, 1.0);
      gl.drawArrays(gl.POINTS, 0, pi / 8);
    }
    gl.depthMask(true);
  }

  function renderFrame() {
    if (destroyed) return;
    const cam = computeCamera(false);
    const fixedCam = computeCamera(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    if (activeEntry) {
      // Pass 1: Landmark mesh writes real 3D Z-buffer depths
      gl.useProgram(progMesh);
      gl.depthMask(true);
      gl.enable(gl.DEPTH_TEST);
      gl.bindBuffer(gl.ARRAY_BUFFER, activeEntry.vbo);
      gl.enableVertexAttribArray(mLoc.aUv);
      gl.vertexAttribPointer(mLoc.aUv, 2, gl.FLOAT, false, 16, 0);
      gl.enableVertexAttribArray(mLoc.aDepth);
      gl.vertexAttribPointer(mLoc.aDepth, 1, gl.FLOAT, false, 16, 8);
      gl.enableVertexAttribArray(mLoc.aSlope);
      gl.vertexAttribPointer(mLoc.aSlope, 1, gl.FLOAT, false, 16, 12);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, activeEntry.colorTex);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
      gl.uniform1i(mLoc.uColorTex, 0);
      gl.uniformMatrix4fv(mLoc.uMvp, false, cam.mvp);
      gl.uniform1f(mLoc.uAspect, ASPECT);
      gl.uniform1f(mLoc.uCamDist, cam.camDist);
      gl.uniform1f(mLoc.uHalfH, cam.halfH);
      gl.uniform1f(mLoc.uDepthScale, params.depthScale);
      gl.uniform1f(mLoc.uDepthCurve, params.depthCurve);
      gl.uniform1f(mLoc.uPivotDepth, params.pivotDepth);
      gl.uniform1f(mLoc.uShiftX, cam.place.shiftX);
      gl.uniform1f(mLoc.uShiftY, cam.place.shiftY);
      gl.uniform1f(mLoc.uModelScale, cam.place.scale * cam.scaleMul);
      gl.uniform1f(mLoc.uEdgeSoftness, params.edgeSoftness);
      gl.uniform1f(mLoc.uCliffSmooth, params.cliffSmooth);
      gl.uniform1f(mLoc.uTiltMag, Math.min(1, Math.hypot(yawSpring.value, pitchSpring.value) / Math.max(1, params.maxYawDeg)));
      gl.uniform2f(mLoc.uTexel, 1 / activeEntry.colorW, 1 / activeEntry.colorH);
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);

      // Pass 2: Fixed-camera 3D planetary orbital rings tested against real Z-buffer
      drawPlanetaryRings(fixedCam);
    }

    onCamera(makeProjector(cam), { yaw: yawSpring.value, pitch: pitchSpring.value, width: cam.w, height: cam.h, ready: Boolean(activeEntry) });
  }

  const shouldAnimateRings = () => params.rings && ambientActive && inViewport && !store.settings.reducedMotion && !document.hidden;

  const kick = runner(dt => {
    if (destroyed) return false;
    let alive = false;
    if (introTime < 1) {
      introTime = Math.min(1, introTime + dt / 1.05);
      const e = 1 - Math.pow(1 - introTime, 3);
      yawSpring.snap(introFromYaw * (1 - e));
      pitchSpring.snap(introFromPitch * (1 - e));
      scaleSpring.snap(0.95 + 0.05 * e);
      alive = introTime < 1;
    } else if (lockedAngle !== null) {
      yawSpring.snap(lockedAngle.yaw);
      pitchSpring.snap(lockedAngle.pitch);
      scaleSpring.snap(1);
    } else {
      yawSpring.hz = params.springHz; yawSpring.damping = params.springDamping;
      pitchSpring.hz = params.springHz; pitchSpring.damping = params.springDamping;
      yawSpring.step(dt); pitchSpring.step(dt); scaleSpring.step(dt);
      alive = isDragging || yawSpring.moving || pitchSpring.moving || scaleSpring.moving;
    }
    if (shouldAnimateRings()) {
      ringPhase += dt * params.ringSpeed;
      alive = true;
    }
    renderFrame();
    return alive;
  });

  // Auto-pause rings when scrolled off-screen
  const io = typeof IntersectionObserver !== 'undefined'
    ? new IntersectionObserver(entries => {
        inViewport = entries[0]?.isIntersecting !== false;
        if (shouldAnimateRings()) kick();
      }, { threshold: 0.05 })
    : null;
  io?.observe(canvas);

  function resize() {
    if (destroyed) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round((rect.width || window.innerWidth) * dpr));
    const h = Math.max(1, Math.round((rect.height || window.innerHeight) * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w; canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    renderFrame();
  }

  async function buildEntry(colorSrc, depthSrc) {
    const [colorImg, depthImg] = await Promise.all([loadImage(colorSrc), loadImage(depthSrc)]);
    const dw = depthImg.naturalWidth, dh = depthImg.naturalHeight;
    const off = document.createElement('canvas');
    off.width = dw; off.height = dh;
    const octx = off.getContext('2d', { willReadFrequently: true });
    octx.drawImage(depthImg, 0, 0);
    const px = octx.getImageData(0, 0, dw, dh).data;

    const verts = new Float32Array((GRID_W + 1) * (GRID_H + 1) * 4);
    let vi = 0;
    const getD = (x, y) => { const i = (y * dw + x) * 4; return (px[i] * 256 + px[i + 1]) / 65535; };
    const getS = (x, y) => px[(y * dw + x) * 4 + 2] / 255;
    for (let gy = 0; gy <= GRID_H; gy++) {
      const v = gy / GRID_H;
      const fy = limit(v * (dh - 1), 0, dh - 1), y0 = Math.floor(fy), y1 = Math.min(dh - 1, y0 + 1), ty = fy - y0;
      for (let gx = 0; gx <= GRID_W; gx++) {
        const u = gx / GRID_W;
        const fx = limit(u * (dw - 1), 0, dw - 1), x0 = Math.floor(fx), x1 = Math.min(dw - 1, x0 + 1), tx = fx - x0;
        verts[vi++] = u;
        verts[vi++] = v;
        verts[vi++] = (getD(x0, y0) * (1 - tx) + getD(x1, y0) * tx) * (1 - ty) + (getD(x0, y1) * (1 - tx) + getD(x1, y1) * tx) * ty;
        verts[vi++] = (getS(x0, y0) * (1 - tx) + getS(x1, y0) * tx) * (1 - ty) + (getS(x0, y1) * (1 - tx) + getS(x1, y1) * tx) * ty;
      }
    }
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);

    const colorTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, colorTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, colorImg);
    return { vbo, colorTex, colorW: colorImg.naturalWidth, colorH: colorImg.naturalHeight };
  }

  async function loadScene(spec, { introDir = -1 } = {}) {
    const seq = ++loadSeq;
    activeKey = spec.id;
    params.pivotDepth = spec.pivotDepth ?? 0.42;
    if (spec.framing) {
      params.modelScale = spec.framing.modelScale ?? params.modelScale;
      params.modelOffsetX = spec.framing.modelOffsetX ?? params.modelOffsetX;
      params.modelOffsetY = spec.framing.modelOffsetY ?? params.modelOffsetY;
    }
    let entry = cache.get(spec.id);
    if (!entry) {
      entry = await buildEntry(spec.depthColor, spec.depthMap);
      if (destroyed) { gl.deleteBuffer(entry.vbo); gl.deleteTexture(entry.colorTex); return; }
      cache.set(spec.id, entry);
    }
    if (seq !== loadSeq || destroyed) return;
    activeEntry = entry;
    resize();
    replayIntro(introDir);
    onReady(spec.id);
  }

  function replayIntro(dir = -1) {
    lockedAngle = null; isDragging = false;
    if (store.settings.reducedMotion) {
      introTime = 1; yawSpring.snap(0); pitchSpring.snap(0); scaleSpring.snap(1); renderFrame(); return;
    }
    introFromYaw = (dir > 0 ? 1 : -1) * Math.min(7.4, params.maxYawDeg * 0.92);
    introFromPitch = Math.min(4.2, params.maxPitchDeg * 0.55);
    introTime = 0;
    kick();
  }

  function setTarget(yawDeg, pitchDeg, { instant = false } = {}) {
    lockedAngle = null; introTime = 1;
    yawSpring.target = limit(yawDeg, -params.maxYawDeg, params.maxYawDeg);
    pitchSpring.target = limit(pitchDeg, -params.maxPitchDeg, params.maxPitchDeg);
    if (instant || store.settings.reducedMotion) {
      yawSpring.snap(yawSpring.target); pitchSpring.snap(pitchSpring.target); scaleSpring.snap(1); renderFrame();
      if (shouldAnimateRings()) kick();
    } else {
      kick();
    }
  }

  function setAngle(yawDeg, pitchDeg) {
    introTime = 1; isDragging = false;
    lockedAngle = {
      yaw: limit(Number(yawDeg) || 0, -Math.max(params.maxYawDeg, 18), Math.max(params.maxYawDeg, 18)),
      pitch: limit(Number(pitchDeg) || 0, -Math.max(params.maxPitchDeg, 18), Math.max(params.maxPitchDeg, 18)),
    };
    yawSpring.snap(lockedAngle.yaw); pitchSpring.snap(lockedAngle.pitch); scaleSpring.snap(1);
    renderFrame();
  }

  function release() {
    lockedAngle = null; isDragging = false;
    yawSpring.target = 0; pitchSpring.target = 0;
    if (store.settings.reducedMotion) { yawSpring.snap(0); pitchSpring.snap(0); renderFrame(); }
    else kick();
  }

  function setDragging(flag) {
    isDragging = Boolean(flag);
    if (isDragging) { introTime = 1; lockedAngle = null; }
  }

  function setAmbient(flag) {
    ambientActive = Boolean(flag);
    if (shouldAnimateRings()) kick();
    else renderFrame();
  }

  function setParams(partial = {}) {
    Object.keys(partial).forEach(k => { if (k in params) params[k] = partial[k]; });
    renderFrame();
    if (shouldAnimateRings()) kick();
  }

  function getState() {
    return {
      ok: true, sceneId: activeKey, ready: Boolean(activeEntry),
      yaw: Number(yawSpring.value.toFixed(3)), pitch: Number(pitchSpring.value.toFixed(3)),
      locked: lockedAngle !== null, ringsActive: shouldAnimateRings(), params: { ...params },
    };
  }

  function destroy() {
    destroyed = true;
    kick.stop();
    io?.disconnect();
    for (const entry of cache.values()) { gl.deleteBuffer(entry.vbo); gl.deleteTexture(entry.colorTex); }
    cache.clear();
    gl.deleteBuffer(ebo);
    gl.deleteBuffer(ringTriVbo);
    gl.deleteBuffer(ringLineVbo);
    gl.deleteBuffer(ringPtsVbo);
    gl.deleteProgram(progMesh);
    gl.deleteProgram(progRing);
  }

  return { ok: true, loadScene, resize, replayIntro, setTarget, setAngle, release, setDragging, setAmbient, setParams, getState, destroy };
}
