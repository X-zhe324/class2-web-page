// USTC Ruziniu Sculpture (孺子牛) — YHMX-style procedural white-concrete sculpture
// Twin muscular charging bulls pushing an engraved Earth globe (CanvasTexture + bump relief),
// chamfered concrete pedestal with USTC-blue circuit traces & "孺子牛 / 七八级同学献" CanvasTexture plaques,
// stepped circular pads with blue S-wave grooves, boxwood hedge & flanking architectural scale trees.
import * as T from 'three'
import { Drawing, TAU, rand } from '../../src/architecture/drawing.js'
import { pigment } from '../../src/architecture/pigment.js'

const PAL = {
  concreteMain: 0xeef0f2,
  concreteWarm: 0xe6e8eb,
  concreteLight: 0xf4f5f7,
  concreteShade: 0xd3d8de,
  concreteGroove: 0x9fa9b5,
  bullWhite: 0xf1f2f4,
  bullCool: 0xe4e7ec,
  blueMain: 0x1e6feb,
  blueDeep: 0x1852a8,
  curbWhite: 0xe9ecef,
  lawnBase: 0x6f8150,
  lawnDark: 0x5c6e3f,
  hedgeDark: 0x4b6835,
  hedgeMid: 0x617f45,
  hedgeLight: 0x779557,
  bark: 0x595146,
  leafA: 0x688052,
  leafB: 0x809868,
  leafC: 0x50673d
}

// Smooth organic closed loft mesh along a CatmullRomCurve3 using stable parallel-transport frames
function loftProfile(stations, options = {}) {
  const { segs = 28, radial = 20, ribAmp = 0, ribStart = 0.25, ribEnd = 0.65, color = PAL.bullWhite, capStart = true, capEnd = true } = options
  const pts = stations.map(s => new T.Vector3(s[0], s[1], s[2]))
  const curve = new T.CatmullRomCurve3(pts, false, 'centripetal', 0.5)

  // Smooth interpolation helper for rx, ry, flattenTop, etc.
  const sampleScalar = (idx, t) => {
    const f = t * (stations.length - 1)
    const i0 = Math.min(stations.length - 1, Math.floor(f))
    const i1 = Math.min(stations.length - 1, i0 + 1)
    const u = f - i0
    const s = u * u * (3 - 2 * u)
    return stations[i0][idx] * (1 - s) + stations[i1][idx] * s
  }

  // Parallel-transport (Bishop) frame along curve
  const positions = []
  const colors = []
  const indices = []
  const baseCol = new T.Color(color)

  let tangent = curve.getTangent(0).normalize()
  let up = Math.abs(tangent.y) > 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0)
  let side = new T.Vector3().crossVectors(up, tangent).normalize()
  let normal = new T.Vector3().crossVectors(tangent, side).normalize()
  const rotQ = new T.Quaternion()

  for (let i = 0; i <= segs; i++) {
    const t = i / segs
    const c = curve.getPoint(t)
    const nextT = curve.getTangent(t).normalize()
    if (i > 0) {
      rotQ.setFromUnitVectors(tangent, nextT)
      side.applyQuaternion(rotQ).normalize()
      normal.crossVectors(nextT, side).normalize()
      tangent.copy(nextT)
    }

    const ry = sampleScalar(3, t)
    const rz = sampleScalar(4, t)
    const ribMask = ribAmp > 0 && t > ribStart && t < ribEnd
      ? Math.sin(((t - ribStart) / (ribEnd - ribStart)) * Math.PI)
      : 0
    const ribWave = ribMask * ribAmp * Math.sin(t * 48)

    for (let j = 0; j < radial; j++) {
      const a = (j / radial) * TAU
      const ca = Math.cos(a), sa = Math.sin(a)
      // Subtle anatomical muscular flank ridge + rib modulation
      const sideFactor = Math.abs(sa)
      const rMod = 1 + ribWave * sideFactor
      const vx = c.x + normal.x * (ca * ry) + side.x * (sa * rz * rMod)
      const vy = c.y + normal.y * (ca * ry) + side.y * (sa * rz * rMod)
      const vz = c.z + normal.z * (ca * ry) + side.z * (sa * rz * rMod)
      positions.push(vx, vy, vz)
      colors.push(baseCol.r, baseCol.g, baseCol.b)
    }
  }

  for (let i = 0; i < segs; i++) {
    const row0 = i * radial
    const row1 = (i + 1) * radial
    for (let j = 0; j < radial; j++) {
      const jn = (j + 1) % radial
      indices.push(row0 + j, row1 + j, row1 + jn)
      indices.push(row0 + j, row1 + jn, row0 + jn)
    }
  }

  if (capStart) {
    const c0 = curve.getPoint(0)
    const idx0 = positions.length / 3
    positions.push(c0.x, c0.y, c0.z)
    colors.push(baseCol.r, baseCol.g, baseCol.b)
    for (let j = 0; j < radial; j++) {
      indices.push(idx0, (j + 1) % radial, j)
    }
  }
  if (capEnd) {
    const c1 = curve.getPoint(1)
    const idx1 = positions.length / 3
    positions.push(c1.x, c1.y, c1.z)
    colors.push(baseCol.r, baseCol.g, baseCol.b)
    const lastRow = segs * radial
    for (let j = 0; j < radial; j++) {
      indices.push(idx1, lastRow + j, lastRow + ((j + 1) % radial))
    }
  }

  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mesh = new T.Mesh(geo, pigment(false))
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

// Sculpted muscular charging white-concrete bull (local space facing +X, hoof baseline near y=0)
function buildSculptedBull() {
  const bull = new T.Group()

  // 1. Muscular torso, haunch, deep rib barrel, towering shoulder hump & thick charging neck
  bull.add(loftProfile([
    [-1.48, 1.04, 0, 0.16, 0.18],
    [-1.24, 1.18, 0, 0.42, 0.44],
    [-0.86, 1.16, 0, 0.48, 0.49], // rounded muscular rump/haunch
    [-0.35, 1.08, 0, 0.44, 0.42], // taut waist
    [0.24, 1.14, 0, 0.56, 0.50],  // deep barrel ribs
    [0.72, 1.32, 0, 0.64, 0.56],  // massive charging shoulder hump
    [1.14, 1.24, 0, 0.54, 0.48],  // thick muscular crest
    [1.42, 0.96, 0, 0.39, 0.35],  // neck throat
    [1.56, 0.80, 0, 0.24, 0.24]
  ], { segs: 34, radial: 24, ribAmp: 0.045, ribStart: 0.32, ribEnd: 0.64, color: PAL.bullWhite }))

  // Prominent dorsal ridge / muscular crest hump backing the globe push
  bull.add(loftProfile([
    [0.10, 1.48, 0, 0.12, 0.16],
    [0.54, 1.66, 0, 0.28, 0.30],
    [0.98, 1.56, 0, 0.24, 0.26],
    [1.30, 1.22, 0, 0.14, 0.18]
  ], { segs: 16, radial: 16, color: PAL.concreteLight }))

  // 2. Lowered charging head pitched downward ~38 deg with squared muzzle
  bull.add(loftProfile([
    [1.36, 1.02, 0, 0.26, 0.28],
    [1.58, 0.92, 0, 0.33, 0.34], // broad bony forehead
    [1.82, 0.72, 0, 0.24, 0.23], // nose bridge
    [2.02, 0.50, 0, 0.19, 0.21], // squared strong muzzle
    [2.12, 0.42, 0, 0.12, 0.14]
  ], { segs: 18, radial: 18, color: PAL.bullWhite }))

  // Subtle carved snout & brow ridge accents + ears + bold sweeping curved horns!
  for (const s of [-1, 1]) {
    // Sculpted shoulder deltoid tucked seamlessly into chest musculature
    bull.add(loftProfile([
      [0.44, 1.18, s * 0.24, 0.30, 0.20],
      [0.68, 0.94, s * 0.30, 0.26, 0.17],
      [0.88, 0.72, s * 0.28, 0.16, 0.13]
    ], { segs: 12, radial: 16, color: PAL.bullWhite }))

    // Sculpted flared ear
    bull.add(loftProfile([
      [1.46, 0.98, s * 0.24, 0.06, 0.08],
      [1.40, 1.00, s * 0.42, 0.05, 0.07],
      [1.36, 0.98, s * 0.52, 0.02, 0.03]
    ], { segs: 8, radial: 10, color: PAL.bullWhite }))

    // Bold forward-sweeping curved tapered horn (iconic charging silhouette!)
    bull.add(loftProfile([
      [1.56, 1.02, s * 0.20, 0.095, 0.095],
      [1.64, 1.14, s * 0.42, 0.078, 0.078],
      [1.82, 1.24, s * 0.52, 0.055, 0.055],
      [2.06, 1.38, s * 0.44, 0.032, 0.032],
      [2.24, 1.54, s * 0.36, 0.012, 0.012]
    ], { segs: 16, radial: 12, color: PAL.concreteLight }))

    // Subtle brow ridge & eye recess accent
    bull.add(loftProfile([
      [1.62, 0.96, s * 0.18, 0.06, 0.05],
      [1.72, 0.88, s * 0.22, 0.05, 0.04]
    ], { segs: 6, radial: 8, color: PAL.concreteShade }))
  }

  // 3. Four articulated bracing legs (staggered stride matching charging pose in reference photo!)
  // Front-right leg (closer to viewer, bracing boldly forward onto lower circular terrace)
  bull.add(loftProfile([
    [0.78, 1.02, 0.35, 0.26, 0.22],
    [1.06, 0.68, 0.36, 0.18, 0.16],
    [1.36, 0.42, 0.38, 0.125, 0.115],
    [1.64, 0.18, 0.40, 0.105, 0.10],
    [1.72, -0.02, 0.40, 0.135, 0.125]
  ], { segs: 18, radial: 14, color: PAL.bullWhite }))

  // Front-left leg (slightly tucked & gripping powerfully)
  bull.add(loftProfile([
    [0.72, 1.00, -0.35, 0.25, 0.21],
    [0.98, 0.62, -0.36, 0.175, 0.15],
    [1.22, 0.34, -0.36, 0.12, 0.11],
    [1.42, 0.12, -0.36, 0.105, 0.10],
    [1.48, -0.04, -0.36, 0.13, 0.12]
  ], { segs: 18, radial: 14, color: PAL.bullCool }))

  // Hind-right leg (massive haunch driving powerfully backward from upper step)
  bull.add(loftProfile([
    [-0.92, 1.18, 0.32, 0.34, 0.26],
    [-1.18, 0.80, 0.36, 0.22, 0.18],
    [-1.46, 0.56, 0.38, 0.14, 0.13], // sharp backward hock
    [-1.42, 0.24, 0.38, 0.105, 0.10],
    [-1.50, 0.04, 0.38, 0.135, 0.125]
  ], { segs: 20, radial: 14, color: PAL.bullWhite }))

  // Hind-left leg (extended slightly further back for kinetic balance)
  bull.add(loftProfile([
    [-0.96, 1.16, -0.32, 0.33, 0.25],
    [-1.28, 0.78, -0.36, 0.21, 0.17],
    [-1.62, 0.52, -0.38, 0.135, 0.125],
    [-1.70, 0.22, -0.38, 0.105, 0.10],
    [-1.82, 0.02, -0.38, 0.135, 0.125]
  ], { segs: 20, radial: 14, color: PAL.bullCool }))

  // 4. Iconic upward-curled arching S-curve tail matching BOTH bulls in the reference photo!
  bull.add(loftProfile([
    [-1.36, 1.18, 0, 0.10, 0.10],
    [-1.56, 1.48, 0.06, 0.085, 0.085],
    [-1.48, 1.82, 0.10, 0.072, 0.072],
    [-1.20, 1.84, 0.08, 0.062, 0.062],
    [-1.08, 1.56, 0.04, 0.052, 0.052],
    [-1.18, 1.32, 0.0, 0.068, 0.068],
    [-1.22, 1.18, -0.02, 0.025, 0.025]
  ], { segs: 22, radial: 12, color: PAL.bullWhite }))

  return bull
}

// Helper: chamfered octagonal polygon XZ vertices
function chamferRectXZ(hx, hz, ch) {
  return [
    [-hx + ch, -hz], [hx - ch, -hz],
    [hx, -hz + ch], [hx, hz - ch],
    [hx - ch, hz], [-hx + ch, hz],
    [-hx, hz - ch], [-hx, -hz + ch]
  ]
}

function shapeFromXZ(pts) {
  const s = new T.Shape()
  pts.forEach(([x, z], i) => {
    if (i === 0) s.moveTo(x, -z)
    else s.lineTo(x, -z)
  })
  s.closePath()
  return s
}

function extrudeFlat(shape, y0, y1, topHex, sideHex, lineHex = PAL.concreteGroove) {
  const geo = new T.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1, curveSegments: 28 })
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, y0, 0)
  const pos = geo.attributes.position, norm = geo.attributes.normal
  const cols = new Float32Array(pos.count * 3)
  const cT = new T.Color(topHex), cS = new T.Color(sideHex)
  for (let i = 0; i < pos.count; i++) {
    const c = norm.getY(i) > 0.65 ? cT : cS
    cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b
  }
  geo.setAttribute('color', new T.BufferAttribute(cols, 3))
  const mesh = new T.Mesh(geo, pigment(true))
  mesh.castShadow = true
  mesh.receiveShadow = true
  const g = new T.Group()
  g.add(mesh)
  if (lineHex !== null) {
    g.add(new T.LineSegments(new T.EdgesGeometry(geo, 36), new T.LineBasicMaterial({ color: lineHex, transparent: true, opacity: 0.34 })))
  }
  return g
}

// Architectural scale-model broadleaf tree (slender bark trunk + forked limbs + airy irregular polyhedral puffs)
const leafPuffGeo = new T.IcosahedronGeometry(1, 0)
function addScaleTree(d, x, z, yBase, scale = 1, seed = 1) {
  const r = rand(seed)
  // Slender tapering trunk
  d.column(x, yBase + 0.56 * scale, z, 0.068 * scale, 1.12 * scale, PAL.bark, 8, 0.60)
  // 4 organic upper forked branches
  for (let b = 0; b < 4; b++) {
    const a = (b / 4) * TAU + r() * 0.6
    d.beam(
      [x, yBase + 0.84 * scale, z],
      [x + Math.cos(a) * 0.40 * scale, yBase + (1.38 + r() * 0.28) * scale, z + Math.sin(a) * 0.40 * scale],
      0.032 * scale, PAL.bark, 0.032 * scale
    )
  }
  // Airy broadleaf crown made of 18 small overlapping irregular icosahedral leaf puffs
  const tones = [PAL.leafA, PAL.leafB, PAL.leafC]
  const tmpM = new T.Matrix4()
  const tmpP = new T.Vector3()
  const tmpQ = new T.Quaternion()
  const tmpE = new T.Euler()
  const tmpS = new T.Vector3()
  for (let i = 0; i < 18; i++) {
    const ang = r() * TAU
    const tier = i / 18
    const dist = (tier < 0.28 ? 0.18 : 0.46) * scale * (0.45 + r() * 0.82) * (1 - tier * 0.35)
    const cx = x + Math.cos(ang) * dist
    const cz = z + Math.sin(ang) * dist
    const cy = yBase + (1.22 + tier * 1.18 + (r() - 0.5) * 0.22) * scale
    const rad = (0.20 + r() * 0.17) * scale * (1 - tier * 0.18)
    tmpQ.setFromEuler(tmpE.set(r() * TAU, r() * TAU, r() * TAU))
    tmpS.set(rad * (0.88 + r() * 0.3), rad * (0.76 + r() * 0.26), rad * (0.88 + r() * 0.3))
    tmpM.compose(tmpP.set(cx, cy, cz), tmpQ, tmpS)
    d.geometry(leafPuffGeo, tmpM, tones[i % 3])
  }
}

// Layer 1: Chamfered white curb, green lawn, dense textured boxwood hedge & 8 flanking scale trees
function buildLawnAndTrees() {
  const group = new T.Group()
  group.name = 'lawnAndTrees'

  // Stepped chamfered hexagonal/octagonal white concrete curb framing the green lawn
  const outerCurb = shapeFromXZ(chamferRectXZ(6.55, 4.95, 1.95))
  const innerLawn = shapeFromXZ(chamferRectXZ(6.05, 4.45, 1.72))
  group.add(extrudeFlat(outerCurb, -0.34, -0.02, PAL.curbWhite, PAL.concreteShade))
  // Raised crisp curb lip ring
  const lipShape = shapeFromXZ(chamferRectXZ(6.48, 4.88, 1.90))
  const lipHole = new T.Path()
  chamferRectXZ(6.08, 4.48, 1.72).reverse().forEach(([x, z], i) => {
    if (i === 0) lipHole.moveTo(x, -z); else lipHole.lineTo(x, -z)
  })
  lipHole.closePath()
  lipShape.holes.push(lipHole)
  group.add(extrudeFlat(lipShape, -0.04, 0.12, PAL.concreteLight, PAL.concreteShade))

  // Slightly sunken green lawn bed
  group.add(extrudeFlat(innerLawn, -0.14, 0.0, PAL.lawnBase, PAL.lawnDark, null))

  // Dense trimmed boxwood hedge hugging front & front-chamfered flanks of the pedestal
  const d = new Drawing()
  const r = rand(303)
  const addHedgeSegment = (x0, z0, x1, z1, steps) => {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2
    const len = Math.hypot(x1 - x0, z1 - z0)
    const ang = -Math.atan2(z1 - z0, x1 - x0)
    d.frame(cx, 0, cz, 0, ang, 0, () => {
      // Lower crisp trimmed boxwood core (leaves inscription plaques 100% unobstructed!)
      d.box(0, 0.17, 0, len + 0.20, 0.34, 0.46, PAL.hedgeDark)
      // Dense textured boxwood micro-clusters
      const tones = [PAL.hedgeDark, PAL.hedgeMid, PAL.hedgeLight]
      for (let i = 0; i < steps; i++) {
        const u = (i / (steps - 1) - 0.5) * len
        for (let k = 0; k < 4; k++) {
          const vz = (r() - 0.5) * 0.40
          const vy = 0.12 + r() * 0.20
          const sz = 0.11 + r() * 0.08
          d.box(u + (r() - 0.5) * 0.14, vy, vz, sz, sz * 0.82, sz, tones[Math.floor(r() * 3)], r() * 0.9, r() * 0.9, r() * 0.9)
        }
      }
    })
  }
  // Front & rear clipped boxwood hedge borders set slightly forward so plaques stay completely visible
  addHedgeSegment(-2.85, 3.32, 2.85, 3.32, 28)
  addHedgeSegment(-4.48, 1.62, -2.85, 3.32, 13)
  addHedgeSegment(2.85, 3.32, 4.48, 1.62, 13)
  addHedgeSegment(-2.85, -3.32, 2.85, -3.32, 26)
  addHedgeSegment(-4.48, -1.62, -2.85, -3.32, 12)
  addHedgeSegment(2.85, -3.32, 4.48, -1.62, 12)

  // 8 Flanking architectural scale-model broadleaf trees (4 left, 4 right, matching reference photo!)
  addScaleTree(d, -5.05, 0.25, 0, 1.18, 101)
  addScaleTree(d, -4.75, -1.95, 0, 0.96, 102)
  addScaleTree(d, -4.15, 2.05, 0, 0.78, 103)
  addScaleTree(d, -5.25, -0.95, 0, 0.86, 104)

  addScaleTree(d, 5.05, 0.15, 0, 1.16, 201)
  addScaleTree(d, 4.78, -1.88, 0, 0.98, 202)
  addScaleTree(d, 4.18, 2.02, 0, 0.80, 203)
  addScaleTree(d, 5.22, -0.92, 0, 0.88, 204)

  group.add(d.finish({ shade: true, cast: true, ink: 0.20, ground: true }))
  return group
}

// Layer 2: Faceted white concrete pedestal + USTC-blue circuit traces + front/rear CanvasTexture plaques
function buildPedestalAndPlaques() {
  const group = new T.Group()
  group.name = 'pedestalAndPlaques'

  // Faceted octagonal monolith base (y = 0..1.66)
  const pedShape = shapeFromXZ(chamferRectXZ(3.92, 2.66, 1.18))
  group.add(extrudeFlat(pedShape, 0, 1.66, PAL.concreteWarm, PAL.concreteMain, PAL.concreteGroove))

  // Subtle architectural vertical concrete ribs/flutes around the flanks + upper coping lip
  const d = new Drawing()
  const topLip = shapeFromXZ(chamferRectXZ(4.02, 2.74, 1.22))
  group.add(extrudeFlat(topLip, 1.56, 1.68, PAL.concreteLight, PAL.concreteWarm, PAL.concreteGroove))

  // Vertical concrete pilasters framing the chamfered corners
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      d.box(sx * 3.88, 0.78, sz * 0.72, 0.14, 1.56, 0.28, PAL.concreteLight)
      d.box(sx * 3.88, 0.78, sz * 0.22, 0.14, 1.56, 0.22, PAL.concreteWarm)
      d.box(sx * 2.24, 0.78, sz * 2.64, 0.28, 1.56, 0.14, PAL.concreteLight)
      d.box(sx * 3.30, 0.78, sz * 2.02, 0.22, 1.56, 0.22, PAL.concreteShade, 0, Math.PI / 4, 0)
    }
  }

  // Crisp USTC-blue geometric circuit/line etchings inlaid on front & rear pedestal faces (matching reference photo!)
  const addCircuitFace = sz => {
    const zf = sz * 2.685
    const seg = (x0, y0, x1, y1, w = 0.036, col = PAL.blueDeep) => d.beam([x0, y0, zf], [x1, y1, zf], w, col, 0.012)
    // Left stepped circuit trace
    seg(-2.45, 0.12, -2.45, 1.18, 0.04)
    seg(-2.45, 1.18, -1.92, 1.18, 0.035)
    seg(-1.92, 1.18, -1.92, 1.50, 0.032)
    seg(-2.22, 0.34, -1.68, 0.34, 0.026, PAL.blueMain)
    seg(-2.22, 0.34, -2.22, 0.96, 0.026, PAL.blueMain)
    // Right stepped circuit trace
    seg(2.38, 0.22, 2.38, 1.24, 0.04)
    seg(2.38, 1.24, 1.84, 1.24, 0.035)
    seg(1.84, 1.24, 1.84, 1.48, 0.032)
    seg(2.08, 0.42, 1.62, 0.42, 0.026, PAL.blueMain)
    // Horizontal lower datum lines framing the inscription plaque
    seg(-2.65, 0.14, 2.65, 0.14, 0.022, PAL.blueMain)
    seg(-2.65, 1.48, 2.65, 1.48, 0.024, PAL.blueDeep)
    // Corner accent tabs
    d.box(-2.45, 1.18, zf, 0.09, 0.09, 0.02, PAL.blueMain)
    d.box(2.38, 1.24, zf, 0.09, 0.09, 0.02, PAL.blueMain)
  }
  addCircuitFace(1)
  addCircuitFace(-1)

  // Raised solid white-concrete rectangular plaque tablets lifted cleanly above hedge line (y = 0.82)
  for (const sz of [-1, 1]) {
    d.box(0, 0.82, sz * 2.74, 3.16, 0.94, 0.14, PAL.concreteLight)
  }

  group.add(d.finish({ shade: true, cast: true, ink: 0.28 }))

  // Flush CanvasTexture inscription planes: front "孺 子 牛", rear "七八级同学献"
  const mkPlaqueMat = () => new T.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  })
  const pGeo = new T.PlaneGeometry(3.04, 0.86)
  const frontMat = mkPlaqueMat()
  const rearMat = mkPlaqueMat()

  const frontPlaqueMesh = new T.Mesh(pGeo, frontMat)
  frontPlaqueMesh.position.set(0, 0.82, 2.815)
  frontPlaqueMesh.name = 'frontPlaque'
  group.add(frontPlaqueMesh)

  const rearPlaqueMesh = new T.Mesh(pGeo, rearMat)
  rearPlaqueMesh.position.set(0, 0.82, -2.815)
  rearPlaqueMesh.rotation.y = Math.PI
  rearPlaqueMesh.name = 'rearPlaque'
  group.add(rearPlaqueMesh)

  return { group, frontMat, rearMat }
}

// Layer 3: Two overlapping 3-tier stepped circular pads, USTC-blue S-wave grooves & twin sculpted charging bulls
function buildDiscsAndBulls() {
  const group = new T.Group()
  group.name = 'steppedDiscsAndBulls'

  // Two overlapping 3-tier stepped circular concrete terraces under each bull
  const padCenters = [
    [-0.95, 0.48],
    [0.95, -0.48]
  ]
  const tiers = [
    { r: 2.38, y0: 1.66, y1: 1.84 },
    { r: 1.98, y0: 1.84, y1: 2.02 },
    { r: 1.56, y0: 2.02, y1: 2.18 }
  ]
  const d = new Drawing()
  for (const [cx, cz] of padCenters) {
    for (const [ti, t] of tiers.entries()) {
      d.column(cx, (t.y0 + t.y1) / 2, cz, t.r, t.y1 - t.y0, ti === 2 ? PAL.concreteLight : PAL.concreteMain, 48)
      // Concentric USTC-blue arc inlay groove hugging each step rim!
      d.ring(cx, t.y1 + 0.006, cz, t.r - 0.14, 0.022, ti % 2 === 0 ? PAL.blueDeep : PAL.blueMain, Math.PI / 2, 0, 0, TAU, 56)
    }
  }

  // Signature 4-strand parallel USTC-blue S-wave ribbon sweeping across the saddle between the two terraces!
  for (let s = 0; s < 4; s++) {
    const off = (s - 1.5) * 0.115
    const pts = []
    for (let i = 0; i <= 28; i++) {
      const u = (i / 28 - 0.5) * 2
      const x = u * 2.75
      const z = Math.sin(u * Math.PI * 0.85) * 0.82 + off
      pts.push([x, 1.852, z])
    }
    for (let i = 0; i < pts.length - 1; i++) {
      d.beam(pts[i], pts[i + 1], 0.032, s % 2 === 0 ? PAL.blueDeep : PAL.blueMain, 0.012)
    }
  }

  group.add(d.finish({ shade: true, cast: true, ink: 0.24 }))

  // Twin sculpted white-concrete charging bulls in exact 180° rotational symmetry pushing the Earth globe!
  const bull1 = buildSculptedBull()
  bull1.position.set(-1.56, 2.02, 1.00)
  bull1.rotation.y = -0.44
  bull1.name = 'bullFrontLeft'

  const bull2 = buildSculptedBull()
  bull2.position.set(1.56, 2.02, -1.00)
  bull2.rotation.y = Math.PI - 0.44
  bull2.name = 'bullRearRight'

  group.add(bull1, bull2)
  return group
}

// Layer 4: Large white-concrete engraved Earth globe with CanvasTexture color + bump relief
function buildEngravedGlobe() {
  const group = new T.Group()
  group.name = 'engravedGlobe'

  const geo = new T.SphereGeometry(1.88, 72, 48)
  const mat = new T.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.04,
    bumpScale: 0.085
  })
  const globe = new T.Mesh(geo, mat)
  globe.position.set(0, 4.18, 0)
  // Orient bold recognizable Eurasia / Africa / Europe continents prominently toward hero 3/4 view!
  globe.rotation.y = -0.25
  globe.rotation.x = 0.28
  globe.castShadow = true
  globe.receiveShadow = true
  globe.name = 'earthGlobe'
  group.add(globe)

  return { group, globe, globeMat: mat }
}

// Compact 3D voxel contact AO baker (enhances bull muscle hollows, ribs, plinth recesses & hedge base)
function bakeContactAO(root, excludeSet) {
  const size = 96
  const step = size * size
  const texels = new Uint8Array(size * step)
  const bx = 0, by = 2.8, bz = 0, invSpan = 1 / 16.0
  const origin = new T.Matrix4().makeScale(size * invSpan, size * invSpan, size * invSpan)
  origin.setPosition(size * (0.5 - bx * invSpan), size * (0.5 - by * invSpan), size * (0.5 - bz * invSpan))
  const toGrid = new T.Matrix4()
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3()

  function visit(node) {
    if (excludeSet.has(node)) return
    if (node.isMesh && node.material?.isMeshStandardMaterial && !node.material.transparent) {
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
    vec3 seat = atWorld + voxel * 2.0;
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
    if (!m?.isMeshStandardMaterial || m.transparent || used.has(m)) return
    used.add(m)
    const prior = m.onBeforeCompile
    const key = m.customProgramCacheKey?.() || 'ruz'
    m.customProgramCacheKey = () => key + '-ruz-ao'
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

export function buildRuziniuScene() {
  const lawnAndTrees = buildLawnAndTrees()
  const { group: pedestalAndPlaques, frontMat, rearMat } = buildPedestalAndPlaques()
  const steppedDiscsAndBulls = buildDiscsAndBulls()
  const { group: engravedGlobe, globe, globeMat } = buildEngravedGlobe()

  const layers = [lawnAndTrees, pedestalAndPlaques, steppedDiscsAndBulls, engravedGlobe]
  const group = new T.Group()
  group.add(...layers)

  const shadowField = bakeContactAO(group, new Set())

  let texturesReady = false
  const allocated = []
  function mkTex(src, isColor = true) {
    const t = new T.CanvasTexture(src)
    if (isColor) t.colorSpace = T.SRGBColorSpace
    t.anisotropy = 8
    t.needsUpdate = true
    allocated.push(t)
    return t
  }

  function setTextures({ frontPlaque, rearPlaque, globeColor, globeBump }) {
    while (allocated.length) allocated.pop().dispose()
    if (frontPlaque) { frontMat.map = mkTex(frontPlaque, true); frontMat.needsUpdate = true }
    if (rearPlaque) { rearMat.map = mkTex(rearPlaque, true); rearMat.needsUpdate = true }
    if (globeColor) { globeMat.map = mkTex(globeColor, true); globeMat.needsUpdate = true }
    if (globeBump) { globeMat.bumpMap = mkTex(globeBump, false); globeMat.needsUpdate = true }
    texturesReady = !!(frontPlaque && rearPlaque && globeColor)
  }

  function update(elapsed) {
    // Very subtle meditative rotation of the concrete Earth globe (0.04 rad/s)
    if (globe) {
      globe.rotation.y = -0.25 + Math.sin(elapsed * 0.16) * 0.12
    }
    return false
  }

  const anchors = [
    [0, 4.18, 0],     // engraved globe
    [-1.2, 2.8, 0.9], // front-left bull
    [1.2, 2.8, -0.9], // rear-right bull
    [0, 0.66, 2.82]   // front plaque
  ]

  return {
    layers,
    group,
    anchors,
    update,
    setTextures,
    get texturesReady() { return texturesReady },
    shadowField
  }
}

// Normalized elevation profile (0..1) for live A—A' cross-section canvas
export function ruziniuElevation(nx, nz) {
  const x = nx * 6.5
  const z = nz * 5.0
  const r = Math.hypot(x, z)
  if (r < 1.88) return 0.96 - (r / 1.88) * 0.18
  if (Math.abs(x) < 2.6 && Math.abs(z) < 2.2) return 0.62
  if (Math.abs(x) < 3.9 && Math.abs(z) < 2.6) return 0.34
  return 0.10
}
