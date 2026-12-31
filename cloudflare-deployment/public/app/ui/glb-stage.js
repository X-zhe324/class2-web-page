/**
 * Lightweight Zero-CDN WebGL1 GLB Viewer for Archive Real 3D Models (Item 7)
 * - Parses glTF 2.0 binary (.glb) directly from ArrayBuffer (Uint16/Uint32 indices, baseColor image)
 * - 3-point studio lighting + Blinn-Phong specular + transparent background
 * - True 360° interactive drag rotation with inertia damping & auto-sleeping rAF (0 idle rAF)
 * - renderSixViews(): renders 6 genuine canonical views (TOP/FRONT/RIGHT/LEFT/BACK/BOTTOM) off the real mesh!
 */
import { runner, limit } from '../kinetics.js';
import { store } from '../store.js';

const VS = `
  precision highp float;
  attribute vec3 aPos;
  attribute vec3 aNorm;
  attribute vec2 aUv;
  uniform mat4 uMvp;
  uniform mat4 uModel;
  varying vec3 vNorm;
  varying vec3 vWorld;
  varying vec2 vUv;
  void main() {
    vec4 wp = uModel * vec4(aPos, 1.0);
    vWorld = wp.xyz;
    vNorm = mat3(uModel) * aNorm;
    vUv = aUv;
    gl_Position = uMvp * wp;
  }
`;

const FS = `
  precision highp float;
  varying vec3 vNorm;
  varying vec3 vWorld;
  varying vec2 vUv;
  uniform sampler2D uBaseTex;
  uniform float uHasTex;
  uniform vec3 uBaseColor;
  uniform vec3 uEye;
  void main() {
    vec3 N = normalize(vNorm);
    vec3 V = normalize(uEye - vWorld);
    vec3 texCol = uHasTex > 0.5 ? texture2D(uBaseTex, vUv).rgb : uBaseColor;

    // 3-point cool industrial studio lighting
    vec3 L1 = normalize(vec3(2.8, 3.2, 3.4));   // key
    vec3 L2 = normalize(vec3(-3.0, 1.2, 1.6));  // cool fill
    vec3 L3 = normalize(vec3(0.4, 2.6, -3.2));  // rim
    float diff1 = max(dot(N, L1), 0.0);
    float diff2 = max(dot(N, L2), 0.0);
    float rim = pow(max(1.0 - max(dot(N, V), 0.0), 0.0), 2.4) * (0.45 + 0.55 * max(dot(N, L3), 0.0));
    vec3 H1 = normalize(L1 + V);
    float spec = pow(max(dot(N, H1), 0.0), 34.0) * 0.28;
    float hemi = 0.5 + 0.5 * N.y;

    vec3 col = texCol * (0.36 + 0.18 * hemi + 0.68 * diff1 + 0.28 * diff2 * vec3(0.76, 0.88, 1.0))
             + vec3(0.92, 0.96, 1.0) * spec
             + vec3(0.24, 0.60, 1.0) * rim * 0.42;
    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

function compile(gl, type, src) {
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'GLB shader err');
  return s;
}
function mat4Mul(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return o;
}
function mat4Persp(fov, aspect, n, f) {
  const k = 1 / Math.tan(fov / 2), nf = 1 / (n - f);
  return new Float32Array([k / aspect, 0, 0, 0, 0, k, 0, 0, 0, 0, (f + n) * nf, -1, 0, 0, 2 * f * n * nf, 0]);
}
function mat4Look(eye, target, up) {
  let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
  let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
  let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
  l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  return new Float32Array([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
    -(xx * eye[0] + xy * eye[1] + xz * eye[2]), -(yx * eye[0] + yy * eye[1] + yz * eye[2]), -(zx * eye[0] + zy * eye[1] + zz * eye[2]), 1]);
}
function mat4RotYX(yaw, pitch) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch);
  return new Float32Array([
    cy, sx * sy, -cx * sy, 0,
    0, cx, sx, 0,
    sy, -sx * cy, cx * cy, 0,
    0, 0, 0, 1,
  ]);
}

function getAccessorSlice(gltf, bin, accIdx) {
  const acc = gltf.accessors[accIdx];
  const bv = gltf.bufferViews[acc.bufferView];
  const byteOffset = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const compCounts = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  const nComp = compCounts[acc.type] || 1;
  const len = acc.count * nComp;
  const ct = acc.componentType;
  if (ct === 5126) return { arr: new Float32Array(bin, byteOffset, len), nComp, count: acc.count, ct };
  if (ct === 5123) return { arr: new Uint16Array(bin, byteOffset, len), nComp, count: acc.count, ct };
  if (ct === 5125) return { arr: new Uint32Array(bin, byteOffset, len), nComp, count: acc.count, ct };
  if (ct === 5121) return { arr: new Uint8Array(bin, byteOffset, len), nComp, count: acc.count, ct };
  throw new Error(`Unsupported accessor componentType ${ct}`);
}

async function parseGLB(buffer) {
  const dv = new DataView(buffer);
  if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('Invalid GLB header');
  const jsonLen = dv.getUint32(12, true);
  const jsonStr = new TextDecoder().decode(new Uint8Array(buffer, 20, jsonLen));
  const gltf = JSON.parse(jsonStr);
  const binStart = 20 + jsonLen;
  const binLen = dv.getUint32(binStart, true);
  const binSlice = buffer.slice(binStart + 8, binStart + 8 + binLen);

  const prims = [];
  for (const m of gltf.meshes || []) {
    for (const p of m.primitives || []) {
      const pos = getAccessorSlice(gltf, binSlice, p.attributes.POSITION);
      const norm = p.attributes.NORMAL !== undefined ? getAccessorSlice(gltf, binSlice, p.attributes.NORMAL) : null;
      const uv = p.attributes.TEXCOORD_0 !== undefined ? getAccessorSlice(gltf, binSlice, p.attributes.TEXCOORD_0) : null;
      const idx = p.indices !== undefined ? getAccessorSlice(gltf, binSlice, p.indices) : null;
      const mat = p.material !== undefined ? gltf.materials[p.material] : null;
      const pbr = mat?.pbrMetallicRoughness || {};
      let imgEl = null;
      const texIdx = pbr.baseColorTexture?.index;
      if (texIdx !== undefined) {
        const imgIdx = gltf.textures[texIdx]?.source;
        const imDef = gltf.images?.[imgIdx];
        if (imDef?.bufferView !== undefined) {
          const bv = gltf.bufferViews[imDef.bufferView];
          const bytes = new Uint8Array(binSlice, bv.byteOffset || 0, bv.byteLength);
          const blob = new Blob([bytes], { type: imDef.mimeType || 'image/jpeg' });
          const url = URL.createObjectURL(blob);
          imgEl = await new Promise((res, rej) => {
            const im = new Image(); im.onload = () => { URL.revokeObjectURL(url); res(im); }; im.onerror = rej; im.src = url;
          });
        }
      }
      prims.push({ pos, norm, uv, idx, imgEl, color: pbr.baseColorFactor ? pbr.baseColorFactor.slice(0, 3) : [0.72, 0.78, 0.85] });
    }
  }
  return prims;
}

export function createGlbStage(canvas, { onAngle } = {}) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, preserveDrawingBuffer: true })
          || canvas.getContext('experimental-webgl', { alpha: true, antialias: true, preserveDrawingBuffer: true });
  if (!gl) return { ok: false, load: async () => {}, destroy() {}, renderSixViews: () => [] };
  const extUint = gl.getExtension('OES_element_index_uint');

  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const locs = {
    aPos: gl.getAttribLocation(prog, 'aPos'),
    aNorm: gl.getAttribLocation(prog, 'aNorm'),
    aUv: gl.getAttribLocation(prog, 'aUv'),
    uMvp: gl.getUniformLocation(prog, 'uMvp'),
    uModel: gl.getUniformLocation(prog, 'uModel'),
    uBaseTex: gl.getUniformLocation(prog, 'uBaseTex'),
    uHasTex: gl.getUniformLocation(prog, 'uHasTex'),
    uBaseColor: gl.getUniformLocation(prog, 'uBaseColor'),
    uEye: gl.getUniformLocation(prog, 'uEye'),
  };

  let meshes = [];
  let yaw = 0.45, pitch = 0.25, vy = 0, vp = 0, dragging = false, lx = 0, ly = 0;
  let destroyed = false;

  const cache = new Map();

  function drawWithAngles(yRad, pRad, eyeDist = 3.1, wOv = 0, hOv = 0) {
    const w = wOv || canvas.width || 640;
    const h = hOv || canvas.height || 480;
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!meshes.length) return;
    gl.enable(gl.DEPTH_TEST);
    const eye = [0, 0.22, eyeDist];
    const vpMat = mat4Mul(mat4Persp(0.62, w / Math.max(1, h), 0.1, 20.0), mat4Look(eye, [0, 0, 0], [0, 1, 0]));
    const modelMat = mat4RotYX(yRad, pRad);
    gl.useProgram(prog);
    gl.uniformMatrix4fv(locs.uMvp, false, vpMat);
    gl.uniformMatrix4fv(locs.uModel, false, modelMat);
    gl.uniform3fv(locs.uEye, eye);

    for (const m of meshes) {
      gl.bindBuffer(gl.ARRAY_BUFFER, m.posBuf);
      gl.enableVertexAttribArray(locs.aPos);
      gl.vertexAttribPointer(locs.aPos, 3, gl.FLOAT, false, 0, 0);
      if (m.normBuf) {
        gl.bindBuffer(gl.ARRAY_BUFFER, m.normBuf);
        gl.enableVertexAttribArray(locs.aNorm);
        gl.vertexAttribPointer(locs.aNorm, 3, gl.FLOAT, false, 0, 0);
      } else {
        gl.disableVertexAttribArray(locs.aNorm);
        gl.vertexAttrib3f(locs.aNorm, 0, 1, 0);
      }
      if (m.uvBuf && m.tex) {
        gl.bindBuffer(gl.ARRAY_BUFFER, m.uvBuf);
        gl.enableVertexAttribArray(locs.aUv);
        gl.vertexAttribPointer(locs.aUv, 2, gl.FLOAT, false, 0, 0);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, m.tex);
        gl.uniform1i(locs.uBaseTex, 0);
        gl.uniform1f(locs.uHasTex, 1.0);
      } else {
        gl.disableVertexAttribArray(locs.aUv);
        gl.uniform1f(locs.uHasTex, 0.0);
      }
      gl.uniform3fv(locs.uBaseColor, m.color);
      if (m.ebo) {
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ebo);
        gl.drawElements(gl.TRIANGLES, m.count, m.idxType, 0);
      } else {
        gl.drawArrays(gl.TRIANGLES, 0, m.count);
      }
    }
    if (!wOv) onAngle?.((yaw * 180) / Math.PI, (pitch * 180) / Math.PI);
  }

  const kick = runner(dt => {
    if (destroyed) return false;
    if (!dragging) {
      yaw += vy * dt * 60;
      pitch = limit(pitch + vp * dt * 60, -1.28, 1.28);
      vy *= 0.90; vp *= 0.90;
      if (Math.abs(vy) < 0.0008) vy = 0;
      if (Math.abs(vp) < 0.0008) vp = 0;
    }
    drawWithAngles(yaw, pitch);
    return dragging || vy !== 0 || vp !== 0;
  });

  function resize() {
    if (destroyed) return;
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round((r.width || 560) * dpr));
    canvas.height = Math.max(1, Math.round((r.height || 460) * dpr));
    drawWithAngles(yaw, pitch);
  }

  function uploadPrims(prims) {
    return prims.map(p => {
      const posBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, p.pos.arr, gl.STATIC_DRAW);
      let normBuf = null;
      if (p.norm) { normBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, normBuf); gl.bufferData(gl.ARRAY_BUFFER, p.norm.arr, gl.STATIC_DRAW); }
      let uvBuf = null;
      if (p.uv) { uvBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf); gl.bufferData(gl.ARRAY_BUFFER, p.uv.arr, gl.STATIC_DRAW); }
      let ebo = null, count = p.pos.count, idxType = gl.UNSIGNED_SHORT;
      if (p.idx) {
        count = p.idx.count;
        ebo = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
        if (p.idx.ct === 5125 && !extUint) {
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(p.idx.arr), gl.STATIC_DRAW);
          idxType = gl.UNSIGNED_SHORT;
        } else {
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, p.idx.arr, gl.STATIC_DRAW);
          idxType = p.idx.ct === 5125 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
        }
      }
      let tex = null;
      if (p.imgEl) {
        tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, p.imgEl);
      }
      return { posBuf, normBuf, uvBuf, ebo, count, idxType, tex, color: p.color };
    });
  }

  async function load(url) {
    let entry = cache.get(url);
    if (!entry) {
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`HTTP ${resp.status} loading ${url}`);
      const buf = await resp.arrayBuffer();
      const prims = await parseGLB(buf);
      if (destroyed) return;
      entry = uploadPrims(prims);
      cache.set(url, entry);
    }
    meshes = entry;
    yaw = 0.45; pitch = 0.25; vy = 0; vp = 0;
    resize();
  }

  function renderSixViews() {
    if (!meshes.length) return [];
    const views = [
      ['TOP', 0, 1.48],
      ['FRONT', 0, 0.08],
      ['RIGHT', Math.PI / 2, 0.08],
      ['LEFT', -Math.PI / 2, 0.08],
      ['BACK', Math.PI, 0.08],
      ['BOTTOM', 0, -1.48],
    ];
    const ow = canvas.width, oh = canvas.height;
    const tw = 360, th = 270;
    canvas.width = tw;
    canvas.height = th;
    const off = document.createElement('canvas'); off.width = tw; off.height = th;
    const octx = off.getContext('2d');
    const out = [];
    for (const [label, yv, pv] of views) {
      drawWithAngles(yv, pv, 3.05, tw, th);
      octx.clearRect(0, 0, tw, th);
      octx.drawImage(canvas, 0, 0, tw, th, 0, 0, tw, th);
      out.push({ label, src: off.toDataURL('image/png') });
    }
    canvas.width = ow;
    canvas.height = oh;
    drawWithAngles(yaw, pitch);
    return out;
  }

  const onDown = e => {
    if (store.settings.reducedMotion) return;
    dragging = true; lx = e.clientX; ly = e.clientY; vy = 0; vp = 0;
    try { canvas.setPointerCapture?.(e.pointerId); } catch {}
    kick();
  };
  const onMove = e => {
    if (!dragging) return;
    const dx = e.clientX - lx, dy = e.clientY - ly;
    lx = e.clientX; ly = e.clientY;
    vy = dx * 0.011; vp = dy * 0.009;
    yaw += vy; pitch = limit(pitch + vp, -1.28, 1.28);
    drawWithAngles(yaw, pitch);
  };
  const onUp = () => { dragging = false; kick(); };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);

  return {
    ok: true,
    load,
    resize,
    renderSixViews,
    setAngle(yDeg, pDeg) { yaw = (yDeg * Math.PI) / 180; pitch = (pDeg * Math.PI) / 180; drawWithAngles(yaw, pitch); },
    destroy() {
      destroyed = true; kick.stop();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      for (const list of cache.values()) {
        for (const m of list) {
          gl.deleteBuffer(m.posBuf);
          if (m.normBuf) gl.deleteBuffer(m.normBuf);
          if (m.uvBuf) gl.deleteBuffer(m.uvBuf);
          if (m.ebo) gl.deleteBuffer(m.ebo);
          if (m.tex) gl.deleteTexture(m.tex);
        }
      }
      cache.clear();
      gl.deleteProgram(prog);
    },
  };
}
