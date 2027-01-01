// USTC Old North Gate (老北门) — YHMX-style procedural white-model architecture
// + THREE.CanvasTexture crimson calligraphy signboard (no 3D text geometry)
// + 3 real Quaternius Ultimate Modular Men & Women (CC0 1.0) youth figures walking into the portal.
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { gunzipSync } from 'fflate'
import { Drawing, TAU } from '../../src/architecture/drawing.js'
import { pigment } from '../../src/architecture/pigment.js'
import maleAB64 from './assets/youth-male-a.js'
import femaleAB64 from './assets/youth-female-a.js'
import maleBB64 from './assets/youth-male-b.js'

const PAL = {
  whiteMain: 0xf5f4f0,
  whiteWall: 0xefefe9,
  whiteRoof: 0xf7f6f2,
  whiteShade: 0xe3e3dc,
  grooveReveal: 0xc2c2bc,
  steelFrame: 0xadb4bc,
  steelBar: 0x8d959e,
  steelDark: 0x6f7780,
  plinthTop: 0xe8ecef,
  plinthSide: 0xc9d0d6,
  plinthLine: 0x8b98a6,
  roadBlue: 0x2462b6,
  contourBlue: 0x3b76c2,
  charWhite: 0xf3f2ed
}

// Helper: bake compact 3D voxel contact AO into static white-model materials (excluding animated figures)
function bakeContactAO(root, excludeSet) {
  const size = 96
  const step = size * size
  const texels = new Uint8Array(size * step)
  const bx = 0, by = 2.4, bz = 0.0, invSpan = 1 / 25.0
  const origin = new T.Matrix4().makeScale(size * invSpan, size * invSpan, size * invSpan)
  origin.setPosition(size * (0.5 - bx * invSpan), size * (0.5 - by * invSpan), size * (0.5 - bz * invSpan))
  const toGrid = new T.Matrix4()
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3()

  function visit(node) {
    if (excludeSet.has(node)) return
    if (node.isMesh && node.material?.isMeshStandardMaterial && !node.material.transparent && !node.isSkinnedMesh) {
      const pos = node.geometry.attributes.position
      const index = node.geometry.index?.array
      toGrid.multiplyMatrices(origin, node.matrixWorld)
      const m = index ? index.length : pos.count
      for (let i = 0; i < m; i += 3) {
        a.fromBufferAttribute(pos, index ? index[i] : i).applyMatrix4(toGrid)
        b.fromBufferAttribute(pos, index ? index[i + 1] : i + 1).applyMatrix4(toGrid)
        c.fromBufferAttribute(pos, index ? index[i + 2] : i + 2).applyMatrix4(toGrid)
        if (Math.max(a.x, b.x, c.x) < 0 || Math.min(a.x, b.x, c.x) >= size ||
            Math.max(a.y, b.y, c.y) < 0 || Math.min(a.y, b.y, c.y) >= size ||
            Math.max(a.z, b.z, c.z) < 0 || Math.min(a.z, b.z, c.z) >= size) continue
        b.sub(a); c.sub(a)
        const count = Math.min(18, Math.ceil(1.2 * b.length()) || 1)
        const rows = Math.min(18, 1.2 * c.length())
        for (let k = 0; k <= count; k++) {
          const u = k / count
          const x = a.x + b.x * u, y = a.y + b.y * u, z = a.z + b.z * u
          const n = Math.min(18, Math.ceil((1 - u) * rows) || 1)
          const dy = (1 - u) / n
          for (let j = 0; j <= n; j++) {
            const t = j * dy
            const p = Math.floor(x + t * c.x)
            const q = Math.floor(y + t * c.y)
            const r = Math.floor(z + t * c.z)
            if (p >= 0 && p < size && q >= 0 && q < size && r >= 0 && r < size) {
              texels[p + q * size + r * step] = 255
            }
          }
        }
      }
    }
    node.children?.forEach(visit)
  }
  root.updateMatrixWorld(true)
  visit(root)

  const sky = new T.Data3DTexture(texels, size, size, size)
  sky.format = T.RedFormat
  sky.minFilter = T.LinearFilter
  sky.magFilter = T.LinearFilter
  sky.generateMipmaps = false
  sky.needsUpdate = true

  const baseVec = new T.Vector4(bx, by, bz, invSpan)
  const samplerGLSL = /* glsl */`
    vec3 atWorld = (modelSpot - volumePos.xyz) * volumePos.w + .5;
    vec3 faceUp = normalize(transformDirectionByInverseViewMatrix(nonPerturbedNormal, viewMatrix));
    vec3 voxel = faceUp / 96.;
    vec3 lat = normalize(cross(faceUp, abs(faceUp.y) > .91 ? vec3(1.,0.,0.) : vec3(0.,1.,0.))) / 96.;
    vec3 acr = cross(lat, faceUp);
    float lip = texture(shadeField, atWorld + voxel * 1.4).r;
    float niche = texture(shadeField, atWorld + voxel * 2.8).r;
    vec3 seat = atWorld + voxel * 2.1;
    float bed = texture(shadeField, seat + lat * 2.4).r +
                texture(shadeField, seat - lat * 2.4).r +
                texture(shadeField, seat + acr * 2.4).r +
                texture(shadeField, seat - acr * 2.4).r;
    vec3 insetEdge = abs(atWorld - .5);
    float w = 1. - smoothstep(.38, .48, max(insetEdge.x, max(insetEdge.y, insetEdge.z)));
    float contactTint = w * min(.46, max(0., lip - .05) * .42 + max(0., niche - .05) * .60 + max(0., bed - .35) * .22);
    reflectedLight.indirectDiffuse *= vec3(1.) - vec3(1.02, 1.0, .97) * contactTint;
    reflectedLight.indirectSpecular *= 1. - contactTint * .55;
    reflectedLight.directDiffuse *= 1. - contactTint * .24;
  `
  const used = new Set()
  root.traverse(obj => {
    const m = obj.material
    if (!m?.isMeshStandardMaterial || m.transparent || obj.isSkinnedMesh || used.has(m)) return
    used.add(m)
    const prior = m.onBeforeCompile
    const key = m.customProgramCacheKey?.() || 'gate'
    m.customProgramCacheKey = () => key + '-gate-ao'
    m.onBeforeCompile = (shader, renderer) => {
      prior?.call(m, shader, renderer)
      shader.uniforms.shadeField = { value: sky }
      shader.uniforms.volumePos = { value: baseVec }
      const v = 'varying vec3 modelSpot;\n'
      shader.vertexShader = v + shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nmodelSpot = (modelMatrix * vec4(position, 1.)).xyz;'
      )
      shader.fragmentShader = v + 'uniform highp sampler3D shadeField; uniform vec4 volumePos;\n' +
        shader.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + samplerGLSL)
    }
  })
  return sky
}

// Layer 1: Cool pale-grey survey plinth base with etched USTC-blue avenue lines, ruler ticks & organic contour loops
function buildBasePlinth() {
  const group = new T.Group()
  group.name = 'basePlinth'

  const d = new Drawing()
  // Main architectural plinth slab (y = -0.58 to 0.0)
  d.box(0, -0.29, 0.4, 23.6, 0.58, 18.4, PAL.plinthTop)
  // Crisp horizontal cardboard lamination lines along plinth edge
  for (const ly of [-0.14, -0.29, -0.44]) {
    const c = [[-11.82, ly, -8.82], [11.82, ly, -8.82], [11.82, ly, 9.62], [-11.82, ly, 9.62]]
    for (let i = 0; i < 4; i++) d.line(c[i], c[(i + 1) % 4], PAL.plinthLine)
  }

  // Etched USTC-blue survey graphics directly on the top surface (y = +0.012)
  const ry = 0.012
  const seg = (a, b, w = 0.030, col = PAL.roadBlue) => d.beam([a[0], ry, a[1]], [b[0], ry, b[1]], w, col, 0.006)
  const polyLoop = (pts, w = 0.024, col = PAL.contourBlue, close = false) => {
    const n = close ? pts.length : pts.length - 1
    for (let i = 0; i < n; i++) {
      seg(pts[i], pts[(i + 1) % pts.length], w, col)
    }
  }

  // Central avenue parallel borders aligned precisely to the main portal piers (±1.95..±2.05)
  for (const sx of [-1, 1]) {
    const ax = sx * 2.02
    seg([ax, -8.65], [ax, 9.45], 0.034, PAL.roadBlue)
    // Secondary shoulder line
    seg([ax + sx * 1.65, -8.65], [ax + sx * 1.65, 9.45], 0.022, PAL.contourBlue)
    // Perpendicular millimeter survey ruler ticks along the outer edge of the central avenue!
    let idx = 0
    for (let z = -8.2; z <= 9.2; z += 0.28) {
      const major = idx % 5 === 0
      const len = major ? 0.42 : 0.20
      seg([ax + sx * 0.01, z], [ax + sx * len, z], major ? 0.024 : 0.014, PAL.roadBlue)
      idx++
    }
  }
  // Central axial dashed line & inner portal threshold lines
  seg([0, -8.6], [0, 9.4], 0.020, PAL.contourBlue)
  seg([-6.5, 0.98], [6.5, 0.98], 0.018, PAL.contourBlue)
  seg([-6.5, -0.98], [6.5, -0.98], 0.018, PAL.contourBlue)

  // Left & right side-portal approach lines
  for (const sx of [-1, 1]) {
    seg([sx * 5.05, -8.6], [sx * 5.05, 9.4], 0.022, PAL.contourBlue)
    seg([sx * 6.72, -8.6], [sx * 6.72, 9.4], 0.018, PAL.contourBlue)
  }

  // Flowing organic USTC-blue topographic contour loops on left & right flanks (matching photo!)
  const contourClusters = [
    { cx: -10.8, cz: 3.4, rx: 3.1, rz: 4.4, rings: 5, phase: 0.4 },
    { cx: -10.2, cz: -4.2, rx: 2.8, rz: 3.6, rings: 4, phase: 1.8 },
    { cx: 10.6, cz: -1.6, rx: 3.4, rz: 4.6, rings: 5, phase: 0.9 },
    { cx: 10.4, cz: 5.8, rx: 2.9, rz: 3.1, rings: 4, phase: 2.2 }
  ]
  const clamp = (x, z) => [Math.max(-11.65, Math.min(11.65, x)), Math.max(-8.65, Math.min(9.45, z))]
  for (const c of contourClusters) {
    for (let r = 1; r <= c.rings; r++) {
      const k = r / c.rings
      const pts = []
      const segs = 40
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * TAU
        const wob = 1 + 0.16 * Math.sin(a * 3 + c.phase + r * 0.25) + 0.09 * Math.cos(a * 5 - c.phase)
        pts.push(clamp(c.cx + Math.cos(a) * c.rx * k * wob, c.cz + Math.sin(a) * c.rz * k * wob))
      }
      polyLoop(pts, r % 2 === 0 ? 0.026 : 0.018, r === c.rings ? PAL.roadBlue : PAL.contourBlue, false)
    }
  }

  // Front-right concentric circular survey arc / compass quadrant (visible in lower-right of reference photo!)
  const arcCx = 5.4, arcCz = 10.1
  for (let i = 0; i < 4; i++) {
    const rad = 2.6 + i * 0.48
    const pts = []
    for (let s = 0; s <= 32; s++) {
      const a = Math.PI + (s / 32) * (Math.PI * 0.68)
      const px = arcCx + Math.cos(a) * rad
      const pz = arcCz + Math.sin(a) * rad
      if (px >= -11.6 && px <= 11.6 && pz >= -8.6 && pz <= 9.45) pts.push([px, pz])
    }
    if (pts.length > 2) polyLoop(pts, i === 0 ? 0.028 : 0.019, i % 2 === 0 ? PAL.roadBlue : PAL.contourBlue, false)
  }
  // Short radial tick spokes crossing the front-right survey arc
  for (let s = 1; s <= 6; s++) {
    const a = Math.PI + (s / 7) * (Math.PI * 0.62)
    const p0 = [arcCx + Math.cos(a) * 2.45, arcCz + Math.sin(a) * 2.45]
    const p1 = [arcCx + Math.cos(a) * 4.2, arcCz + Math.sin(a) * 4.2]
    if (p0[1] <= 9.45 && p1[1] >= -8.6) seg(p0, clamp(p1[0], p1[1]), 0.014, PAL.contourBlue)
  }

  group.add(d.finish({ shade: true, cast: false, ink: 0.35, ground: true }))
  return group
}

// Helper: delicate architectural double-leaf silver-steel side gate (exact match to photo!)
function addSideGate(d, centerX, centerZ, gapWidth, gateHeight) {
  const leafW = (gapWidth - 0.08) / 2
  const railMidY = 1.24
  const frameT = 0.044
  const barT = 0.018

  for (const s of [-1, 1]) {
    const lx0 = s < 0 ? centerX - gapWidth / 2 + 0.03 : centerX + 0.015
    const lx1 = lx0 + leafW - 0.005
    const cx = (lx0 + lx1) / 2

    // Outer perimeter vertical stiles
    d.box(lx0, gateHeight / 2, centerZ, frameT, gateHeight, frameT, PAL.steelFrame)
    d.box(lx1, gateHeight / 2, centerZ, frameT, gateHeight, frameT, PAL.steelFrame)
    // Top rail, waist transom rail, bottom rail
    d.box(cx, gateHeight - frameT / 2, centerZ, leafW, frameT, frameT, PAL.steelFrame)
    d.box(cx, railMidY, centerZ, leafW, frameT * 0.92, frameT, PAL.steelFrame)
    d.box(cx, 0.08, centerZ, leafW, frameT * 0.85, frameT, PAL.steelFrame)
    // Subtle lower inner horizontal brace
    d.box(cx, 0.66, centerZ, leafW, barT * 1.1, barT * 1.4, PAL.steelBar)

    // Upper half: airy open frame with crisp thin side mullion accent
    // Lower half: 8 fine vertical steel picket bars!
    const bars = 8
    for (let i = 1; i <= bars; i++) {
      const bx = lx0 + (leafW * i) / (bars + 1)
      d.box(bx, (railMidY + 0.08) / 2, centerZ, barT, railMidY - 0.1, barT * 1.3, PAL.steelBar)
    }

    // Small circular lock/handle plate near meeting stile (matching right gate detail in reference photo)
    const lockX = s < 0 ? lx1 - 0.085 : lx0 + 0.085
    d.column(lockX, 1.04, centerZ + 0.026, 0.075, 0.016, PAL.steelDark, 14, 1, Math.PI / 2, 0, 0)

    // Hinge pins anchored into pier reveal
    const hingeX = s < 0 ? lx0 - 0.032 : lx1 + 0.032
    d.box(hingeX, 0.48, centerZ, 0.06, 0.07, 0.06, PAL.steelDark)
    d.box(hingeX, 2.02, centerZ, 0.06, 0.07, 0.06, PAL.steelDark)
  }
}

// Helper: rusticated white pier with 7 horizontal ashlar stone courses & crisp shadow reveals
function addRusticatedPier(d, cx, w, depth, totalH) {
  const courses = 7
  const ch = totalH / courses
  const reveal = 0.022
  // Inner recessed dark-shadow core so every groove wraps cleanly around all 4 faces
  d.box(cx, totalH / 2, 0, w - 0.09, totalH - 0.02, depth - 0.09, PAL.grooveReveal)
  // 7 crisp protruding horizontal ashlar blocks
  for (let i = 0; i < courses; i++) {
    const by = i * ch + ch / 2
    const bh = ch - reveal
    d.box(cx, by, 0, w, bh, depth, i % 2 === 0 ? PAL.whiteMain : PAL.whiteWall)
    // Subtle dark hairline inside groove recess
    if (i > 0) {
      const gy = i * ch
      const a = cx - w / 2 - 0.002, b = cx + w / 2 + 0.002
      const z0 = -depth / 2 - 0.002, z1 = depth / 2 + 0.002
      d.line([a, gy, z1], [b, gy, z1], PAL.plinthLine)
      d.line([a, gy, z0], [b, gy, z0], PAL.plinthLine)
      d.line([a, gy, z0], [a, gy, z1], PAL.plinthLine)
      d.line([b, gy, z0], [b, gy, z1], PAL.plinthLine)
    }
  }
}

// Layer 2: 4 rusticated stone piers, 2 steel double-leaf side gates, 4 spherical bollards & 3 Kenney GLTF characters
function buildPiersGatesAndPeople() {
  const group = new T.Group()
  group.name = 'piersAndIronGates'
  const d = new Drawing()

  const pierH = 3.65
  const pierD = 1.96
  // Exact portal geometry matching reference photo:
  // Outer Left [-6.58, -5.10], Side Left [-5.10, -3.45], Inner Left [-3.45, -1.95],
  // Center Portal [-1.95, +1.95] (w=3.90),
  // Inner Right [+1.95, +3.45], Side Right [+3.45, +5.10], Outer Right [+5.10, +6.58]
  addRusticatedPier(d, -5.84, 1.48, pierD, pierH)
  addRusticatedPier(d, -2.70, 1.50, pierD, pierH)
  addRusticatedPier(d, 2.70, 1.50, pierD, pierH)
  addRusticatedPier(d, 5.84, 1.48, pierD, pierH)

  // Delicate double-leaf silver-steel gates in left & right side portals
  addSideGate(d, -4.275, 0.24, 1.65, 2.46)
  addSideGate(d, 4.275, 0.24, 1.65, 2.46)

  // 4 white spherical stone bollards across the front of the central portal (matching photo!)
  const bollardXs = [-1.26, -0.42, 0.42, 1.26]
  const bollardZ = 1.06
  for (const bx of bollardXs) {
    // Low circular plinth base + slender neck ring
    d.column(bx, 0.045, bollardZ, 0.175, 0.09, PAL.whiteWall, 20)
    d.column(bx, 0.115, bollardZ, 0.095, 0.06, PAL.whiteShade, 16)
  }

  group.add(d.finish({ shade: true, cast: true, ink: 0.34 }))

  // Smooth high-tessellation spherical stone bollard heads
  const sphereGeo = new T.SphereGeometry(0.185, 24, 18)
  const sphereMat = pigment(false)
  // Color vertices crisp matte white
  const count = sphereGeo.attributes.position.count
  const cols = new Float32Array(count * 3)
  const cw = new T.Color(PAL.whiteMain)
  for (let i = 0; i < count; i++) {
    cols[i * 3] = cw.r; cols[i * 3 + 1] = cw.g; cols[i * 3 + 2] = cw.b
  }
  sphereGeo.setAttribute('color', new T.BufferAttribute(cols, 3))
  for (const bx of bollardXs) {
    const s = new T.Mesh(sphereGeo, sphereMat)
    s.position.set(bx, 0.305, bollardZ)
    s.castShadow = true
    s.receiveShadow = true
    group.add(s)
  }

  // Container for animated Kenney Mini Characters 1 (CC0) GLTF scale figures (excluded from static AO bake!)
  const peopleGroup = new T.Group()
  peopleGroup.name = 'kenneyCharacters'
  group.add(peopleGroup)

  return { group, peopleGroup }
}

// Decode compact base64 gzipped GLB cleanly in both main thread and Web Worker
function decodeGlb(b64) {
  const bin = atob(b64)
  const raw = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) raw[i] = bin.charCodeAt(i)
  return gunzipSync(raw).buffer
}

const AXIS_X = new T.Vector3(1, 0, 0)
const AXIS_Y = new T.Vector3(0, 1, 0)
const AXIS_Z = new T.Vector3(0, 0, 1)
const TMP_QL = new T.Quaternion()
const TMP_QS = new T.Quaternion()
const TMP_QD = new T.Quaternion()

// Helper: capture rest-pose bone frames so rotations apply cleanly in character-root space.
// Note: Three.js GLTFLoader sanitizes dots out of node names ("UpperArm.L" -> "UpperArmL")!
function bindYouthRig(root) {
  root.updateMatrixWorld(true)
  const byName = new Map()
  root.traverse(o => { if (o.name) byName.set(o.name, o) })
  const findBone = name => byName.get(name) || byName.get(name.replace('.', ''))
  const bones = {}
  const keys = [
    ['Hips', 'Hips'],
    ['Torso', 'Torso'],
    ['UpperArmL', 'UpperArm.L'],
    ['LowerArmL', 'LowerArm.L'],
    ['UpperArmR', 'UpperArm.R'],
    ['LowerArmR', 'LowerArm.R'],
    ['UpperLegL', 'UpperLeg.L'],
    ['LowerLegL', 'LowerLeg.L'],
    ['UpperLegR', 'UpperLeg.R'],
    ['LowerLegR', 'LowerLeg.R']
  ]
  for (const [k, rawName] of keys) {
    const b = findBone(rawName)
    if (!b || !b.parent) continue
    const parentRestQ = b.parent.getWorldQuaternion(new T.Quaternion())
    bones[k] = {
      b,
      restLocalQ: b.quaternion.clone(),
      restPosY: b.position.y,
      parentRestQ,
      parentRestInvQ: parentRestQ.clone().invert()
    }
  }
  const qLowerL = new T.Quaternion().setFromAxisAngle(AXIS_Z, -1.34)
  const qLowerR = new T.Quaternion().setFromAxisAngle(AXIS_Z, +1.34)

  function applyCharRot(nm, qChar) {
    const info = bones[nm]
    if (!info) return
    TMP_QD.copy(info.parentRestInvQ).multiply(qChar).multiply(info.parentRestQ)
    info.b.quaternion.copy(TMP_QD).multiply(info.restLocalQ)
  }

  return function setWalkPhase(t) {
    const s = Math.sin(t)
    const stride = s * 0.24
    const armSwing = s * 0.20
    // Lower arms out of T-pose naturally against torso sides, then swing smoothly opposite legs
    applyCharRot('UpperArmL', TMP_QS.setFromAxisAngle(AXIS_X, +armSwing).multiply(qLowerL))
    applyCharRot('UpperArmR', TMP_QS.setFromAxisAngle(AXIS_X, -armSwing).multiply(qLowerR))
    // Gentle forward elbow bend
    applyCharRot('LowerArmL', TMP_QL.setFromAxisAngle(AXIS_X, -0.22 - Math.max(0, -armSwing) * 0.35))
    applyCharRot('LowerArmR', TMP_QL.setFromAxisAngle(AXIS_X, -0.22 - Math.max(0, +armSwing) * 0.35))
    // Opposite leg stride with natural knee flexion on trailing/lifting leg
    applyCharRot('UpperLegL', TMP_QL.setFromAxisAngle(AXIS_X, -stride))
    applyCharRot('LowerLegL', TMP_QL.setFromAxisAngle(AXIS_X, Math.max(0, -stride) * 0.85 + 0.05))
    applyCharRot('UpperLegR', TMP_QL.setFromAxisAngle(AXIS_X, +stride))
    applyCharRot('LowerLegR', TMP_QL.setFromAxisAngle(AXIS_X, Math.max(0, +stride) * 0.85 + 0.05))
    // Subtle counter-twist on torso (never mutate bones.Hips.position — CharacterArmature has scale=100!)
    applyCharRot('Torso', TMP_QL.setFromAxisAngle(AXIS_Y, -s * 0.045))
  }
}

// Parse and normalize the 3 real Quaternius Ultimate Modular Men & Women (CC0 1.0) youth GLB models
function loadYouthCharacters(peopleGroup, onLoaded) {
  const loader = new GLTFLoader()
  const whiteMat = new T.MeshStandardMaterial({
    color: PAL.charWhite,
    roughness: 0.74,
    metalness: 0.02,
    side: T.FrontSide
  })

  // Realistic college-youth scale (~1.18–1.24 vs 3.65 piers) clearly visible behind the 0.49 bollards
  // Walking together through the central archway behind the 4 spherical bollards
  const specs = [
    { b64: maleAB64, x: -0.68, zStart: 0.28, zMin: -2.4, zMax: 0.76, speed: 0.24, phase: 0.8, scaleH: 1.24, baseH: 1.87 },
    { b64: femaleAB64, x: 0.12, zStart: 0.16, zMin: -2.4, zMax: 0.76, speed: 0.24, phase: 3.9, scaleH: 1.18, baseH: 1.82 },
    { b64: maleBB64, x: 1.18, zStart: -0.58, zMin: -2.6, zMax: 0.45, speed: 0.21, phase: 2.1, scaleH: 1.22, baseH: 1.86 }
  ]

  const actors = []
  let done = 0

  specs.forEach(spec => {
    const buffer = decodeGlb(spec.b64)
    loader.parse(
      buffer,
      '',
      gltf => {
        const root = gltf.scene
        root.traverse(obj => {
          if (obj.isMesh || obj.isSkinnedMesh) {
            obj.material = whiteMat
            obj.castShadow = true
            obj.receiveShadow = true
            obj.frustumCulled = false
          }
        })

        // Bind character-space humanoid walk rig & immediately set natural arms-down mid-stride pose (NO T-pose!)
        const setWalkPhase = bindYouthRig(root)
        setWalkPhase(spec.phase)

        // Scale to realistic architectural college-student height (~0.85–0.90 vs 3.65 piers) & seat feet on pavement
        const k = spec.scaleH / spec.baseH
        root.scale.setScalar(k)
        root.position.y = -0.008

        // Wrap in positioned rig facing -Z (walking into the central archway!)
        const rig = new T.Group()
        rig.rotation.y = Math.PI
        rig.position.set(spec.x, 0, spec.zStart)
        rig.add(root)
        peopleGroup.add(rig)

        actors.push({ rig, setWalkPhase, ...spec, z: spec.zStart, animT: spec.phase })
        done++
        onLoaded?.(done)
      },
      err => {
        console.error('Quaternius GLB parse failed:', err)
        done++
        onLoaded?.(done)
      }
    )
  })

  return actors
}

// Layer 3: Smooth white fascia lintel beam + THREE.CanvasTexture crimson calligraphy signboard (ZERO 3D text geometry!)
function buildLintelAndSign() {
  const group = new T.Group()
  group.name = 'lintelAndSign'

  const d = new Drawing()
  // Smooth white fascia lintel beam (y = 3.65..4.46, spanning neatly over all 4 piers)
  d.box(0, 4.055, 0, 13.18, 0.81, 2.02, PAL.whiteMain)
  // Subtle underside reveal soffit molding
  d.box(0, 3.655, 0, 13.14, 0.03, 1.98, PAL.whiteShade)
  group.add(d.finish({ shade: true, cast: true, ink: 0.30 }))

  // Flush front signboard plane using THREE.CanvasTexture (no 3D extruded calligraphy geometry!)
  const signGeo = new T.PlaneGeometry(7.85, 0.84)
  const signMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    transparent: true,
    alphaTest: 0.015,
    roughness: 0.42,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  })
  const signMesh = new T.Mesh(signGeo, signMat)
  signMesh.position.set(0, 4.055, 1.018)
  signMesh.name = 'calligraphySign'
  signMesh.visible = false
  group.add(signMesh)

  return { group, signMesh, signMat }
}

// Layer 4: 3-tier stepped cornice overhang + recessed flat roof deck with raised parapet rim
function buildSteppedRoof() {
  const group = new T.Group()
  group.name = 'steppedRoof'
  const d = new Drawing()

  // 3 outward-stepping cornice bands (y = 4.46..4.90)
  d.box(0, 4.535, 0, 13.54, 0.15, 2.34, PAL.whiteWall)
  d.box(0, 4.685, 0, 13.92, 0.15, 2.66, PAL.whiteMain)
  d.box(0, 4.835, 0, 14.32, 0.15, 2.98, PAL.whiteRoof)

  // Raised perimeter parapet rim framing the recessed flat roof deck (y = 4.91..5.16)
  const rimH = 0.25
  const rimY = 4.91 + rimH / 2
  const rimT = 0.28
  const outerW = 14.32
  const outerD = 2.98
  // Front & rear parapet rails
  d.box(0, rimY, outerD / 2 - rimT / 2, outerW, rimH, rimT, PAL.whiteMain)
  d.box(0, rimY, -outerD / 2 + rimT / 2, outerW, rimH, rimT, PAL.whiteMain)
  // Left & right parapet rails
  d.box(-outerW / 2 + rimT / 2, rimY, 0, rimT, rimH, outerD - rimT * 2, PAL.whiteMain)
  d.box(outerW / 2 - rimT / 2, rimY, 0, rimT, rimH, outerD - rimT * 2, PAL.whiteMain)
  // Crisp thin recessed roof tray inner shadow floor
  d.box(0, 4.915, 0, outerW - rimT * 2 - 0.02, 0.02, outerD - rimT * 2 - 0.02, PAL.whiteShade)

  group.add(d.finish({ shade: true, cast: true, ink: 0.34 }))
  return group
}

export function buildGateScene(onActorsLoaded) {
  const basePlinth = buildBasePlinth()
  const { group: piersAndIronGates, peopleGroup } = buildPiersGatesAndPeople()
  const { group: lintelAndSign, signMesh, signMat } = buildLintelAndSign()
  const steppedRoof = buildSteppedRoof()

  const layers = [basePlinth, piersAndIronGates, lintelAndSign, steppedRoof]
  const group = new T.Group()
  group.add(...layers)

  // Bake static 3D voxel contact AO (explicitly exclude animated Kenney figures & transparent calligraphy plane)
  const excludeSet = new Set([peopleGroup, signMesh])
  const shadowField = bakeContactAO(group, excludeSet)

  // Parse and animate 3 genuine Quaternius Ultimate Modular Men & Women (CC0 1.0) youth figures
  const actors = loadYouthCharacters(peopleGroup, onActorsLoaded)

  let signTexture = null
  let signReady = false
  function setSignTexture(sourceCanvasOrBitmap) {
    if (!sourceCanvasOrBitmap) return
    if (signTexture) signTexture.dispose()
    signTexture = new T.CanvasTexture(sourceCanvasOrBitmap)
    signTexture.colorSpace = T.SRGBColorSpace
    signTexture.anisotropy = 8
    signTexture.needsUpdate = true
    signMat.map = signTexture
    signMat.needsUpdate = true
    signMesh.visible = true
    signReady = true
  }

  let hasWalked = false
  function update(elapsed, dt, reduced = false) {
    if (!actors.length) return false
    if (reduced) {
      return false
    }
    const step = Math.min(0.05, dt || 0.016)
    for (const a of actors) {
      a.animT += step * 2.9
      a.setWalkPhase(a.animT)
      // Calm architectural stroll looping inward through the central portal (-Z) with subtle world-space bob
      a.z -= a.speed * step
      if (a.z < a.zMin) a.z = a.zMax
      a.rig.position.z = a.z
      a.rig.position.y = Math.abs(Math.sin(a.animT)) * 0.016
    }
    hasWalked = true
    return hasWalked
  }

  const anchors = [
    [0, 4.05, 1.02],    // calligraphy sign
    [0, 1.0, 0.2],      // center portal & Kenney figures
    [4.27, 1.24, 0.24], // right metal gate
    [-4.27, 1.24, 0.24] // left metal gate
  ]

  return {
    layers,
    group,
    anchors,
    update,
    setSignTexture,
    get signReady() { return signReady },
    get actorsCount() { return actors.length },
    shadowField
  }
}

// Normalized elevation profile (0..1) for the live A—A' cross-section canvas
export function gateElevation(nx, nz) {
  const x = nx * 10.5
  const z = nz * 6.0
  let h = 0.14
  if (Math.abs(z) < 1.35) {
    // Stepped roof overhang
    if (Math.abs(x) < 7.15) {
      // Show 4 piers underneath in the cross-section profile
      const inPier = (Math.abs(x) > 1.95 && Math.abs(x) < 3.45) || (Math.abs(x) > 5.10 && Math.abs(x) < 6.58)
      h = inPier ? 0.88 : (z > -0.1 ? 0.72 : 0.82)
      if (Math.abs(z) < 0.7 && Math.abs(x) < 6.8) h = 0.90
    }
  }
  return h
}
