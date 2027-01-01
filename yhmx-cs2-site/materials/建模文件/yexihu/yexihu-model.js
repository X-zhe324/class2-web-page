// USTC Yexi Lake (也西湖) — YHMX-style architectural cutaway white-model diorama
// Features: square cutaway white plinth with curved USTC-blue technical lines, 3 stepped white shore banks,
// translucent jade-green water section, 6 animated gliding black swans, Nine-Turn Wooden Zigzag Bridge (九曲木桥),
// Yixin Pavilion (一心亭) with CanvasTexture eave plaque, "也西湖" front plinth CanvasTexture plaque,
// 4 iconic bald cypress water trees (水中树), weeping willows & lush island canopy grove.
import * as T from 'three'
import { Drawing, TAU, rand } from '../../src/architecture/drawing.js'
import { pigment } from '../../src/architecture/pigment.js'

const PAL = {
  plinthWhite: 0xf1f3f5,
  plinthSide: 0xe3e7ec,
  plinthStep: 0xeaeef2,
  plinthLine: 0x9aa6b4,
  blueMain: 0x1e6feb,
  blueDeep: 0x1953a8,
  lakeBedCenter: 0x455a49,
  lakeBedEdge: 0x5c7460,
  waterJade: 0x628a7e,
  rockA: 0x93958d,
  rockB: 0x767a72,
  lilyGreen: 0x5e7c44,
  woodDeck: 0xa6947e,
  woodRail: 0x8e7c67,
  woodPile: 0x6b5c4d,
  pavilionStone: 0xebe5d8,
  pavilionRoof: 0xdcd4c4,
  pavilionShade: 0xb7ae9c,
  islandGrass: 0x6a7f49,
  islandMoss: 0x576b3b,
  islandSoil: 0x6e614e,
  cypressA: 0x567b41,
  cypressB: 0x6e9553,
  cypressC: 0x426433,
  willowLight: 0x80a25f,
  willowMid: 0x668849,
  leafA: 0x5c7b43,
  leafB: 0x749356,
  leafC: 0x496634,
  bark: 0x5a4e42,
  barkWet: 0x433b32,
  swanBlack: 0x181d24,
  swanWing: 0x262e38,
  swanBeak: 0xdc4526
}

const HALF = 8.1
const WALL_T = 0.16
const INNER = HALF - WALL_T - 0.006
const puffGeo = new T.IcosahedronGeometry(1, 0)
const tmpM = new T.Matrix4()
const tmpP = new T.Vector3()
const tmpQ = new T.Quaternion()
const tmpE = new T.Euler()
const tmpS = new T.Vector3()

function shapeFromXZ(pts) {
  const s = new T.Shape()
  pts.forEach(([x, z], i) => {
    if (i === 0) s.moveTo(x, -z)
    else s.lineTo(x, -z)
  })
  s.closePath()
  return s
}

function extrudeFlat(shape, y0, y1, topHex, sideHex, lineHex = null, bevel = false) {
  const geo = new T.ExtrudeGeometry(shape, {
    depth: y1 - y0,
    bevelEnabled: bevel,
    bevelThickness: bevel ? 0.014 : 0,
    bevelSize: bevel ? 0.014 : 0,
    bevelSegments: 1,
    curveSegments: 24
  })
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
    g.add(new T.LineSegments(new T.EdgesGeometry(geo, 38), new T.LineBasicMaterial({ color: lineHex, transparent: true, opacity: 0.36 })))
  }
  return g
}

// Smooth organic curved corner shore bank with concentric curved amphitheater white steps.
// Strictly inset inside INNER (±7.934) and vertically stacked with 0.002 gaps so ZERO faces ever Z-fight!
function addSteppedCorner(group, cx, cz, signX, signZ, maxR, levels, stepH, baseTopY, rimPts) {
  const clampIn = v => Math.max(-INNER, Math.min(INNER, v))
  for (let l = 0; l < levels; l++) {
    const r = maxR - l * 0.42
    const y0 = l === 0 ? -0.476 : baseTopY + (l - 1) * stepH + 0.002
    const y1 = baseTopY + l * stepH
    const pts = []
    pts.push([clampIn(cx), clampIn(cz)])
    const segs = 26
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * (Math.PI / 2)
      const wobble = l === 0 ? (1 + 0.06 * Math.sin(a * 4)) : 1
      const px = cx - signX * Math.cos(a) * r * wobble
      const pz = cz - signZ * Math.sin(a) * r * wobble
      pts.push([clampIn(px), clampIn(pz)])
    }
    const tone = l % 2 === 0 ? PAL.plinthWhite : PAL.plinthStep
    group.add(extrudeFlat(shapeFromXZ(pts), y0, y1, tone, PAL.plinthSide, PAL.plinthLine, false))
    if (l === levels - 1 && rimPts) rimPts.push({ cx, cz, y1 })
  }
}

// Smooth height profile along front (z=+HALF) and right (x=+HALF) cutaway walls.
// Dips gracefully down to -0.28 across the open lake cutaway bay and rises cleanly at corners!
function cutawayHeightAt(pos, leftCornerH, rightCornerH) {
  const distLeft = pos + HALF
  const distRight = HALF - pos
  const smooth = (t) => { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c) }
  // Stay flat at exact top corner landing height across the corner stair landing, then curve cleanly down
  const baseDip = -0.28
  const leftSlope = (1 - smooth((distLeft - 2.35) / 2.65)) * (leftCornerH - baseDip)
  const rightSlope = (1 - smooth((distRight - 2.35) / 2.65)) * (rightCornerH - baseDip)
  return baseDip + Math.max(leftSlope, rightSlope)
}

// Single-piece extruded cutaway outer white wall + proud USTC-blue datum beams (zero overlapping boxes!)
function buildSingleCutawayWall(group, d, isRightEdge) {
  const yBot = -0.738
  const segs = 64
  const startCoord = -HALF
  const endCoord = isRightEdge ? HALF - WALL_T - 0.004 : HALF
  const leftH = isRightEdge ? 0.68 : 0.77   // (-X/+Z left corner = 0.77, +X/-Z right corner = 0.68)
  const rightH = 0.66                       // (+X/+Z front corner = 0.66)

  const shape = new T.Shape()
  shape.moveTo(startCoord, yBot)
  shape.lineTo(endCoord, yBot)
  for (let i = segs; i >= 0; i--) {
    const t = startCoord + (i / segs) * (endCoord - startCoord)
    const h = cutawayHeightAt(t, leftH, rightH)
    shape.lineTo(t, h)
  }
  shape.closePath()

  const geo = new T.ExtrudeGeometry(shape, { depth: WALL_T, bevelEnabled: false })
  const pos = geo.attributes.position
  const norm = geo.attributes.normal
  const cols = new Float32Array(pos.count * 3)
  const cT = new T.Color(PAL.plinthWhite)
  const cS = new T.Color(isRightEdge ? PAL.plinthSide : PAL.plinthWhite)
  for (let i = 0; i < pos.count; i++) {
    const c = norm.getY(i) > 0.65 ? cT : cS
    cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b
  }
  geo.setAttribute('color', new T.BufferAttribute(cols, 3))

  if (isRightEdge) {
    // Shape X maps to +Z after rotateY(-Math.PI/2); extrude depth (+Z) maps to -X!
    geo.rotateY(-Math.PI / 2)
    geo.translate(HALF, 0, 0)
  } else {
    // Extrude depth spans [0, WALL_T]; shift so outer face sits at exact z = +HALF
    geo.translate(0, 0, HALF - WALL_T)
  }
  const wallMesh = new T.Mesh(geo, pigment(true))
  wallMesh.castShadow = true
  wallMesh.receiveShadow = true
  group.add(wallMesh)
  group.add(new T.LineSegments(new T.EdgesGeometry(geo, 38), new T.LineBasicMaterial({ color: PAL.plinthLine, transparent: true, opacity: 0.34 })))

  // Curved USTC-blue technical datum lines proud of the outer wall (+0.024 offset — zero Z-fighting!)
  const bluePts = []
  const bSegs = 44
  for (let i = 0; i <= bSegs; i++) {
    const t = startCoord + 0.14 + (i / bSegs) * (endCoord - startCoord - 0.28)
    const h = cutawayHeightAt(t, leftH, rightH)
    const by = Math.max(-0.52, h - 0.24)
    if (isRightEdge) bluePts.push([HALF + 0.024, by, t])
    else bluePts.push([t, by, HALF + 0.024])
  }
  for (let i = 0; i < bluePts.length - 1; i++) {
    d.beam(bluePts[i], bluePts[i + 1], 0.032, PAL.blueMain, 0.014)
    const p0 = [...bluePts[i]], p1 = [...bluePts[i + 1]]
    p0[1] -= 0.12; p1[1] -= 0.12
    if (i % 5 !== 2) d.beam(p0, p1, 0.018, PAL.blueDeep, 0.010)
  }
}

// Layer 1: Square cutaway white plinth, 3 stepped shore corners, recessed lakebed & "也西湖" plaque
function buildCutawayPlinth() {
  const group = new T.Group()
  group.name = 'cutawayPlinthAndBed'
  const d = new Drawing()

  // Bottom stepped white architectural base plate (top at -0.742, cleanly below -0.738 walls!)
  d.box(0, -0.831, 0, HALF * 2 + 0.60, 0.178, HALF * 2 + 0.60, PAL.plinthSide)
  // Recessed square dark jade-olive lakebed silt slab — STRICTLY inset inside perimeter walls (no Z-fighting!)
  d.box(0, -0.6075, 0, HALF * 2 - 0.56, 0.255, HALF * 2 - 0.56, PAL.lakeBedCenter)
  // Subtle paler silt rim contour near center
  d.box(-1.0, -0.464, -1.2, 8.8, 0.026, 8.2, PAL.lakeBedEdge)

  // Solid back-left & back-right white shore retaining walls behind the diorama (zero corner overlap!)
  d.box(-HALF + WALL_T * 0.5, 0.04, -WALL_T * 0.5 - 0.002, WALL_T, 1.556, HALF * 2 - WALL_T - 0.004, PAL.plinthSide)
  d.box(0, 0.04, -HALF + WALL_T * 0.5, HALF * 2 - WALL_T * 2 - 0.008, 1.556, WALL_T, PAL.plinthWhite)

  // Raised white-stone nameplate tablet for "也 西 湖" strictly proud of the front outer wall (z = HALF + 0.006..HALF + 0.146)
  d.box(5.65, -0.06, HALF + 0.076, 3.16, 0.72, 0.14, PAL.plinthWhite)

  // Single-piece extruded front & right cutaway white walls with inlaid USTC-blue datum lines
  buildSingleCutawayWall(group, d, false)
  buildSingleCutawayWall(group, d, true)

  group.add(d.finish({ shade: true, cast: true, ink: 0.22, ground: true }))

  // 3 stepped white terraced corner shore banks matching the reference photo (strictly inset inside INNER!)
  // 1. Left corner (-X, +Z) — bridge landing & curved steps (top y = 0.77)
  addSteppedCorner(group, -HALF, HALF, -1, 1, 4.35, 6, 0.13, 0.12)
  // 2. Right corner (+X, -Z) — weeping willows & curved amphitheater steps (top y = 0.68)
  addSteppedCorner(group, HALF, -HALF, 1, -1, 4.25, 5, 0.14, 0.12)
  // 3. Front corner (+X, +Z) — prominent white curved promenade steps (top y = 0.66)
  addSteppedCorner(group, HALF, HALF, 1, 1, 4.45, 6, 0.12, 0.06)

  // Flush "也西湖" CanvasTexture plane mounted cleanly proud of the tablet face (z = HALF + 0.156)
  const lakePlaqueGeo = new T.PlaneGeometry(3.00, 0.62)
  const lakePlaqueMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  })
  const lakePlaqueMesh = new T.Mesh(lakePlaqueGeo, lakePlaqueMat)
  lakePlaqueMesh.position.set(5.65, -0.06, HALF + 0.156)
  lakePlaqueMesh.name = 'lakePlaque'
  group.add(lakePlaqueMesh)

  return { group, lakePlaqueMat }
}

// Graceful organic sculpted black swan with S-curved neck, raised folded wings & red-orange beak
function buildBlackSwan() {
  const swan = new T.Group()
  const bodyMat = new T.MeshStandardMaterial({ color: PAL.swanBlack, roughness: 0.48, metalness: 0.08 })
  const wingMat = new T.MeshStandardMaterial({ color: PAL.swanWing, roughness: 0.55, metalness: 0.06 })
  const beakMat = new T.MeshStandardMaterial({ color: PAL.swanBeak, roughness: 0.42, metalness: 0.05 })

  // Smooth teardrop hull body
  const bodyGeo = new T.SphereGeometry(0.18, 16, 12)
  bodyGeo.scale(1.48, 0.74, 0.92)
  const body = new T.Mesh(bodyGeo, bodyMat)
  body.position.set(0, 0.08, 0)
  body.castShadow = true
  swan.add(body)

  // Raised folded wing arches flanking back
  for (const s of [-1, 1]) {
    const wGeo = new T.SphereGeometry(0.14, 12, 10)
    wGeo.scale(1.42, 0.78, 0.44)
    const wing = new T.Mesh(wGeo, wingMat)
    wing.position.set(-0.04, 0.16, s * 0.095)
    wing.rotation.z = 0.22
    wing.rotation.x = s * -0.18
    swan.add(wing)
  }

  // Pointed upturned tail tuft
  const tailGeo = new T.ConeGeometry(0.08, 0.20, 8)
  tailGeo.rotateZ(Math.PI * 0.42)
  const tail = new T.Mesh(tailGeo, bodyMat)
  tail.position.set(-0.27, 0.17, 0)
  swan.add(tail)

  // Graceful S-curved neck using TubeGeometry along CatmullRomCurve3
  const neckCurve = new T.CatmullRomCurve3([
    new T.Vector3(0.18, 0.11, 0),
    new T.Vector3(0.28, 0.26, 0),
    new T.Vector3(0.22, 0.42, 0),
    new T.Vector3(0.29, 0.50, 0)
  ])
  const neck = new T.Mesh(new T.TubeGeometry(neckCurve, 14, 0.036, 8, false), bodyMat)
  neck.castShadow = true
  swan.add(neck)

  // Rounded head & crimson-orange beak
  const head = new T.Mesh(new T.SphereGeometry(0.052, 10, 8), bodyMat)
  head.position.set(0.30, 0.50, 0)
  swan.add(head)

  const beakGeo = new T.ConeGeometry(0.022, 0.09, 8)
  beakGeo.rotateZ(-Math.PI / 2)
  const beak = new T.Mesh(beakGeo, beakMat)
  beak.position.set(0.37, 0.49, 0)
  swan.add(beak)

  // Subtle translucent white waterline ripple ring
  const ripGeo = new T.RingGeometry(0.22, 0.30, 24)
  ripGeo.rotateX(-Math.PI / 2)
  const ripMat = new T.MeshBasicMaterial({ color: 0xeef5f4, transparent: true, opacity: 0.34, side: T.DoubleSide, depthWrite: false })
  const ripple = new T.Mesh(ripGeo, ripMat)
  ripple.position.y = 0.015
  swan.add(ripple)

  swan.userData.ripple = ripple
  return swan
}

// Layer 2: Translucent jade-green cutaway water volume, lily pads, shore boulders & 6 animated black swans
function buildWaterAndSwans() {
  const group = new T.Group()
  group.name = 'waterAndSwans'

  // Translucent jade water top sheet strictly inset inside INNER (no wall overlap!)
  const wGeo = new T.PlaneGeometry(INNER * 2 - 0.02, INNER * 2 - 0.02)
  wGeo.rotateX(-Math.PI / 2)
  const wMat = new T.MeshStandardMaterial({
    color: PAL.waterJade,
    roughness: 0.14,
    metalness: 0.18,
    transparent: true,
    opacity: 0.72,
    depthWrite: false
  })
  const waterTop = new T.Mesh(wGeo, wMat)
  waterTop.position.y = 0.02
  waterTop.receiveShadow = true
  group.add(waterTop)

  // Translucent cutaway vertical water edges spanning ONLY the open lake cutaway bay (zero corner intersection!)
  const sideWMat = new T.MeshStandardMaterial({
    color: PAL.waterJade,
    roughness: 0.22,
    metalness: 0.12,
    transparent: true,
    opacity: 0.56,
    side: T.DoubleSide,
    depthWrite: false
  })
  const wallGeo = new T.PlaneGeometry(11.0, 0.30)
  const wallFront = new T.Mesh(wallGeo, sideWMat)
  wallFront.position.set(0, -0.13, HALF - WALL_T - 0.004)
  const wallRight = new T.Mesh(wallGeo, sideWMat)
  wallRight.rotation.y = Math.PI / 2
  wallRight.position.set(HALF - WALL_T - 0.004, -0.13, 0)
  group.add(wallFront, wallRight)

  // Mossy shoreline boulders & floating lily pads
  const d = new Drawing()
  const r = rand(404)
  const rockSpots = [
    [-4.3, 4.9], [-3.8, 5.6], [-4.8, 3.3], [-5.2, 2.3],
    [3.8, 4.4], [4.5, 3.8], [5.1, 3.0], [3.1, 5.2],
    [3.9, -4.6], [4.6, -3.7], [5.2, -2.8], [3.1, -5.2],
    [-2.8, 1.4], [-1.9, 1.7], [1.4, 0.4], [1.9, -0.2], [0.8, 1.1],
    [-3.7, -0.8], [-3.4, -2.2], [-2.0, -3.8], [0.4, -3.4], [1.9, -2.1]
  ]
  for (const [rx, rz] of rockSpots) {
    const rad = 0.20 + r() * 0.24
    tmpQ.setFromEuler(tmpE.set(r() * 0.5, r() * TAU, r() * 0.5))
    tmpS.set(rad * (1.0 + r() * 0.5), rad * (0.55 + r() * 0.35), rad * (0.9 + r() * 0.5))
    tmpM.compose(tmpP.set(rx + (r() - 0.5) * 0.25, 0.02, rz + (r() - 0.5) * 0.25), tmpQ, tmpS)
    d.geometry(puffGeo, tmpM, r() > 0.45 ? PAL.rockA : PAL.rockB)
  }

  // Subtle floating lily pads clustered in front-left cove
  const lilySpots = [[-2.4, 5.2], [-2.1, 5.6], [-2.8, 5.5], [-1.4, 5.8], [-0.9, 5.1], [-0.4, 5.5], [1.5, 5.8], [2.2, 4.9]]
  for (const [lx, lz] of lilySpots) {
    d.column(lx, 0.032, lz, 0.14 + r() * 0.10, 0.02, PAL.lilyGreen, 10)
  }
  group.add(d.finish({ shade: true, cast: true, ink: 0.14, ground: true }))

  // 6 sculpted animated black swans gliding gently across Yexi Lake (matching reference photo positions!)
  const swanSpecs = [
    { cx: -4.2, cz: 0.4, rx: 0.65, rz: 0.45, speed: 0.26, phase: 0.4 },  // left-rear bay
    { cx: -1.1, cz: 4.5, rx: 0.85, rz: 0.50, speed: 0.22, phase: 1.9 },  // front-left cove near bridge
    { cx: 4.4, cz: 0.8, rx: 0.72, rz: 0.55, speed: 0.20, phase: 0.8 },   // right-front cove
    { cx: 3.7, cz: 2.3, rx: 0.60, rz: 0.42, speed: 0.24, phase: 2.6 },   // near bridge & front bank
    { cx: 5.5, cz: -0.6, rx: 0.55, rz: 0.48, speed: 0.19, phase: 3.8 },  // right cove
    { cx: 4.8, cz: -2.2, rx: 0.68, rz: 0.44, speed: 0.21, phase: 4.9 }   // right rear cove
  ]
  const swans = swanSpecs.map(spec => {
    const mesh = buildBlackSwan()
    const x = spec.cx + Math.cos(spec.phase) * spec.rx
    const z = spec.cz + Math.sin(spec.phase) * spec.rz
    mesh.position.set(x, 0.015, z)
    mesh.rotation.y = -Math.atan2(Math.cos(spec.phase) * spec.rz, -Math.sin(spec.phase) * spec.rx)
    group.add(mesh)
    return { mesh, ...spec }
  })

  return { group, waterTop, swans }
}

// Modular weathered timber bridge span with submerged pilings, plank seams & double-rail balustrades
function addBridgeSpan(d, p0, p1, deckY = 0.28, width = 0.78) {
  const dx = p1[0] - p0[0], dz = p1[1] - p0[1]
  const len = Math.hypot(dx, dz)
  const cx = (p0[0] + p1[0]) / 2, cz = (p0[1] + p1[1]) / 2
  const rotY = -Math.atan2(dz, dx)

  d.frame(cx, 0, cz, 0, rotY, 0, () => {
    // Timber deck beam
    d.box(0, deckY, 0, len + 0.12, 0.09, width, PAL.woodDeck)
    // Transverse deck plank seam accents
    const planks = Math.max(4, Math.floor(len / 0.22))
    for (let i = 0; i <= planks; i++) {
      const px = -len / 2 + (i / planks) * len
      d.box(px, deckY + 0.048, 0, 0.024, 0.014, width - 0.04, PAL.woodPile)
    }
    // Submerged structural pilings down to the lakebed
    const pileCount = Math.max(2, Math.round(len / 1.15) + 1)
    for (let i = 0; i < pileCount; i++) {
      const px = -len / 2 + (i / (pileCount - 1)) * len
      for (const sz of [-1, 1]) {
        d.column(px, (deckY - 0.56) * 0.5, sz * (width * 0.42), 0.055, deckY + 0.54, PAL.woodPile, 8)
      }
    }
    // Crisp double-rail wooden balustrades + square posts on both sides
    for (const sz of [-1, 1]) {
      const rz = sz * (width * 0.46)
      // Top handrail & mid knee rail
      d.box(0, deckY + 0.40, rz, len + 0.08, 0.055, 0.06, PAL.woodRail)
      d.box(0, deckY + 0.22, rz, len + 0.04, 0.036, 0.04, PAL.woodRail)
      const postCount = Math.max(2, Math.round(len / 0.65) + 1)
      for (let i = 0; i < postCount; i++) {
        const px = -len / 2 + (i / (postCount - 1)) * len
        d.box(px, deckY + 0.22, rz, 0.072, 0.44, 0.072, PAL.woodPile)
      }
    }
  })
}

// Layer 3: Central mossy island mound, stone staircase, Nine-Turn Wooden Zigzag Bridge & Yixin Pavilion (一心亭)
function buildIslandBridgePavilion() {
  const group = new T.Group()
  group.name = 'islandBridgePavilion'

  // Organic stepped mossy central island mound centered near (-1.2, -1.2)
  const layers = [
    { rx: 3.75, rz: 3.35, y0: -0.50, y1: 0.22, top: PAL.islandMoss, side: PAL.islandSoil },
    { rx: 3.15, rz: 2.75, y0: 0.22, y1: 0.56, top: PAL.islandGrass, side: PAL.islandMoss },
    { rx: 2.45, rz: 2.15, y0: 0.56, y1: 0.90, top: PAL.islandGrass, side: PAL.islandMoss },
    { rx: 1.85, rz: 1.65, y0: 0.90, y1: 1.18, top: PAL.islandGrass, side: PAL.islandMoss }
  ]
  for (const [li, l] of layers.entries()) {
    const pts = []
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * TAU
      const wob = 1 + 0.14 * Math.sin(a * 3 + li * 0.7) + 0.08 * Math.cos(a * 5 - li)
      pts.push([-1.25 + Math.cos(a) * l.rx * wob, -1.15 + Math.sin(a) * l.rz * wob])
    }
    group.add(extrudeFlat(shapeFromXZ(pts), l.y0, l.y1, l.top, l.side, null, true))
  }

  const d = new Drawing()

  // Nine-Turn Wooden Zigzag Bridge (九曲木桥) — two scenic legs meeting at the central island landing!
  // Front leg: from front white promenade deck -> zigzag across front cove -> island plaza
  const frontLeg = [[4.35, 5.10], [2.75, 4.15], [2.55, 2.55], [0.95, 1.85], [0.25, 1.15]]
  for (let i = 0; i < frontLeg.length - 1; i++) addBridgeSpan(d, frontLeg[i], frontLeg[i + 1], 0.28, 0.80)

  // Left leg: from left white shore steps -> zigzag around front-left cove -> meets front leg
  const leftLeg = [[-4.85, 4.45], [-3.25, 3.25], [-2.55, 3.95], [-1.05, 2.95], [0.25, 1.15]]
  for (let i = 0; i < leftLeg.length - 1; i++) addBridgeSpan(d, leftLeg[i], leftLeg[i + 1], 0.28, 0.76)

  // Neatly tiled timber junction deck where both legs meet before the stone stairs
  d.box(0.25, 0.28, 1.15, 1.18, 0.10, 1.18, PAL.woodDeck, 0, Math.PI / 4, 0)

  // Stone staircase climbing clearly up the front-right grassy slope to Yixin Pavilion!
  const stairs = 10
  for (let i = 0; i < stairs; i++) {
    const t = i / (stairs - 1)
    const sx = 0.34 - t * 0.64
    const sz = 1.06 - t * 1.48
    const sy = 0.36 + t * 0.90
    d.box(sx, sy - 0.12, sz, 1.02, 0.26, 0.34, i % 2 === 0 ? PAL.pavilionStone : PAL.pavilionRoof, 0, 0.42, 0)
  }

  // 一心亭 (Yixin Pavilion) perched prominently on the island crown at (-0.62, -1.22), facing front-right!
  const px = -0.62, pz = -1.22, pBaseY = 1.18
  d.frame(px, pBaseY, pz, 0, 0.62, 0, () => {
    // Hexagonal raised stone plinth + base step
    d.column(0, 0.14, 0, 1.38, 0.28, PAL.pavilionStone, 6)
    d.column(0, 0.04, 0, 1.54, 0.10, PAL.pavilionRoof, 6)
    // 6 slender cream-stone columns + carved stone bench railings on 5 bays (front entry open!)
    const colR = 1.10
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + Math.PI / 6
      const cx = Math.cos(a) * colR, cz = Math.sin(a) * colR
      d.column(cx, 0.88, cz, 0.075, 1.24, PAL.pavilionStone, 10)
      d.box(cx, 0.29, cz, 0.20, 0.08, 0.20, PAL.pavilionShade)
      // Connect stone bench railing between adjacent columns except front entry bay (i=1)
      if (i !== 1) {
        const a2 = ((i + 1) / 6) * TAU + Math.PI / 6
        const mx = (cx + Math.cos(a2) * colR) / 2, mz = (cz + Math.sin(a2) * colR) / 2
        const rY = -Math.atan2(Math.sin(a2) * colR - cz, Math.cos(a2) * colR - cx)
        d.box(mx, 0.50, mz, 1.04, 0.14, 0.22, PAL.pavilionRoof, 0, rY, 0)
        d.box(mx, 0.72, mz, 1.02, 0.06, 0.08, PAL.pavilionStone, 0, rY, 0)
      }
    }
    // Hexagonal eave fascia beam ring
    d.column(0, 1.54, 0, 1.48, 0.16, PAL.pavilionShade, 6)
    // Raised plaque backing board mounted proudly outside the front roof fascia for "一 心 亭"
    d.box(0, 1.48, 1.44, 1.18, 0.36, 0.08, PAL.pavilionStone)
    // Gently sloped hexagonal overhanging roof canopy + finial knob!
    d.column(0, 1.72, 0, 1.76, 0.16, PAL.pavilionRoof, 6)
    d.column(0, 2.02, 0, 1.66, 0.48, PAL.pavilionStone, 6, 0.14)
    d.column(0, 2.34, 0, 0.16, 0.18, PAL.pavilionShade, 12, 0.42)
  })

  group.add(d.finish({ shade: true, cast: true, ink: 0.24 }))

  // Flush "一心亭" CanvasTexture plaque mounted proudly on the front backing board facing hero camera!
  const pavGeo = new T.PlaneGeometry(1.10, 0.32)
  const pavPlaqueMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.62,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  })
  const pavMesh = new T.Mesh(pavGeo, pavPlaqueMat)
  // Transform local (0, 1.48, 1.488) by rotY = 0.62
  const lx = 0, ly = 1.48, lz = 1.488
  const ca = Math.cos(0.62), sa = Math.sin(0.62)
  pavMesh.position.set(px + lx * ca + lz * sa, pBaseY + ly, pz - lx * sa + lz * ca)
  pavMesh.rotation.y = 0.62
  pavMesh.name = 'pavilionPlaque'
  group.add(pavMesh)

  return { group, pavPlaqueMat }
}

// Iconic tall feathery Bald Cypress standing directly in lake water (水中树!)
function addWaterCypress(d, x, z, height = 4.2, seed = 1) {
  const r = rand(seed)
  // Flared wet buttress base rooted deep to the lakebed
  d.column(x, -0.18, z, 0.28, 0.68, PAL.barkWet, 10, 0.46)
  // Straight slender tapering trunk rising through canopy
  d.column(x, height * 0.46, z, 0.13, height * 0.92, PAL.bark, 9, 0.26)
  // Layered feathery cypress branch whorls tapering cleanly to a soft spire
  const tiers = 11
  const tones = [PAL.cypressA, PAL.cypressB, PAL.cypressC]
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1)
    const ty = 1.05 + t * (height - 1.15)
    const spread = (1.08 - t * 0.88) * (0.9 + r() * 0.22)
    const count = Math.max(3, Math.round(7 - t * 4))
    for (let j = 0; j < count; j++) {
      const a = (j / count) * TAU + i * 0.7 + r() * 0.35
      const rad = (0.28 + (1 - t) * 0.26) * (0.85 + r() * 0.3)
      tmpQ.setFromEuler(tmpE.set(r() * 0.4, a, r() * 0.4))
      tmpS.set(rad * 1.15, rad * 0.48, rad * 0.92)
      tmpM.compose(tmpP.set(x + Math.cos(a) * spread * 0.48, ty + (r() - 0.5) * 0.12, z + Math.sin(a) * spread * 0.48), tmpQ, tmpS)
      d.geometry(puffGeo, tmpM, tones[(i + j) % 3])
    }
  }
}

// Graceful shoreline Weeping Willow with drooping hanging frond strands!
function addWeepingWillow(d, x, z, yBase, scale = 1, seed = 1) {
  const r = rand(seed)
  d.column(x, yBase + 0.65 * scale, z, 0.11 * scale, 1.3 * scale, PAL.bark, 8, 0.58)
  // Soft arching upper canopy
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + r() * 0.4
    const rad = (0.34 + r() * 0.18) * scale
    tmpQ.setFromEuler(tmpE.set(r() * TAU, r() * TAU, r() * TAU))
    tmpS.set(rad, rad * 0.72, rad)
    tmpM.compose(tmpP.set(x + Math.cos(a) * 0.52 * scale, yBase + (1.58 + r() * 0.38) * scale, z + Math.sin(a) * 0.52 * scale), tmpQ, tmpS)
    d.geometry(puffGeo, tmpM, i % 2 === 0 ? PAL.willowLight : PAL.willowMid)
  }
  // Slender drooping willow frond curtains cascading delicately toward the water!
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU + r() * 0.25
    const dist = (0.60 + r() * 0.28) * scale
    const fx = x + Math.cos(a) * dist
    const fz = z + Math.sin(a) * dist
    const len = (0.85 + r() * 0.52) * scale
    d.beam([fx, yBase + 1.62 * scale, fz], [fx + Math.cos(a) * 0.10, yBase + 1.62 * scale - len, fz + Math.sin(a) * 0.10], 0.032 * scale, i % 2 === 0 ? PAL.willowLight : PAL.willowMid, 0.032 * scale)
  }
}

// Lush architectural broadleaf tree (irregular multi-puff crown)
function addBroadleafTree(d, x, z, yBase, scale = 1, seed = 1) {
  const r = rand(seed)
  d.column(x, yBase + 0.62 * scale, z, 0.095 * scale, 1.24 * scale, PAL.bark, 8, 0.55)
  const tones = [PAL.leafA, PAL.leafB, PAL.leafC]
  for (let i = 0; i < 16; i++) {
    const a = r() * TAU
    const tier = i / 16
    const dist = (tier < 0.25 ? 0.22 : 0.62) * scale * (0.45 + r() * 0.72) * (1 - tier * 0.28)
    const rad = (0.30 + r() * 0.24) * scale * (1 - tier * 0.16)
    tmpQ.setFromEuler(tmpE.set(r() * TAU, r() * TAU, r() * TAU))
    tmpS.set(rad * (0.9 + r() * 0.28), rad * (0.76 + r() * 0.24), rad * (0.9 + r() * 0.28))
    tmpM.compose(tmpP.set(x + Math.cos(a) * dist, yBase + (1.36 + tier * 1.28 + (r() - 0.5) * 0.2) * scale, z + Math.sin(a) * dist), tmpQ, tmpS)
    d.geometry(puffGeo, tmpM, tones[i % 3])
  }
}

// Layer 4: Iconic water bald cypresses, lush island canopy grove & shoreline weeping willows
function buildTreesAndCypresses() {
  const group = new T.Group()
  group.name = 'treesAndCypresses'
  const d = new Drawing()

  // 4 Iconic Water Bald Cypresses standing directly inside the right-front lake cove! (matching photo!)
  addWaterCypress(d, 2.25, -0.55, 4.45, 501)
  addWaterCypress(d, 3.05, -2.05, 4.05, 502)
  addWaterCypress(d, 1.55, -2.95, 4.70, 503)
  addWaterCypress(d, 3.95, -1.25, 3.45, 504)

  // Lush island canopy grove framing Yixin Pavilion (sightline from +X/+Z left OPEN to pavilion & plaque!)
  addBroadleafTree(d, -2.95, 0.25, 0.36, 1.38, 601)
  addBroadleafTree(d, -2.55, -1.85, 0.85, 1.24, 602)
  addWaterCypress(d, -1.85, -3.35, 4.85, 603)
  addBroadleafTree(d, 0.05, -3.30, 0.65, 1.18, 604)
  addBroadleafTree(d, -3.55, -1.15, 0.42, 1.12, 605)
  addWaterCypress(d, -0.55, -3.85, 4.25, 606)
  addBroadleafTree(d, -2.15, -0.55, 0.88, 0.96, 607)

  // Left white shore bank trees + weeping willow leaning over the water
  addWeepingWillow(d, -4.95, 5.45, 0.56, 1.05, 701)
  addBroadleafTree(d, -6.25, 6.45, 0.72, 1.16, 702)
  addBroadleafTree(d, -6.75, 4.85, 0.52, 0.92, 703)

  // Right white shore bank weeping willows & broadleaf grove
  addWeepingWillow(d, 4.85, -4.85, 0.50, 1.08, 801)
  addWeepingWillow(d, 5.95, -4.05, 0.46, 0.96, 802)
  addBroadleafTree(d, 6.45, -5.85, 0.68, 1.22, 803)
  addBroadleafTree(d, 5.25, -6.65, 0.64, 0.98, 804)

  group.add(d.finish({ shade: true, cast: true, ink: 0.08, ground: true }))
  return group
}

// Compact 3D voxel contact AO baker (explicitly excludes translucent water & animated swans!)
function bakeContactAO(root, excludeSet) {
  const size = 96
  const step = size * size
  const texels = new Uint8Array(size * step)
  const bx = 0, by = 1.6, bz = 0, invSpan = 1 / 20.0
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
    float contactTint = w * min(.44, max(0., lip - .05) * .40 + max(0., niche - .05) * .56 + max(0., bed - .35) * .20);
    reflectedLight.indirectDiffuse *= vec3(1.) - vec3(1.02, 1.0, .97) * contactTint;
    reflectedLight.indirectSpecular *= 1. - contactTint * .52;
    reflectedLight.directDiffuse *= 1. - contactTint * .22;
  `
  const used = new Set()
  root.traverse(obj => {
    const m = obj.material
    if (!m?.isMeshStandardMaterial || m.transparent || used.has(m)) return
    used.add(m)
    const prior = m.onBeforeCompile
    const key = m.customProgramCacheKey?.() || 'yx'
    m.customProgramCacheKey = () => key + '-yx-ao'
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

export function buildYexihuScene() {
  const { group: cutawayPlinthAndBed, lakePlaqueMat } = buildCutawayPlinth()
  const { group: waterAndSwans, swans } = buildWaterAndSwans()
  const { group: islandBridgePavilion, pavPlaqueMat } = buildIslandBridgePavilion()
  const treesAndCypresses = buildTreesAndCypresses()

  const layers = [cutawayPlinthAndBed, waterAndSwans, islandBridgePavilion, treesAndCypresses]
  const group = new T.Group()
  group.add(...layers)

  const shadowField = bakeContactAO(group, new Set([waterAndSwans]))

  let texturesReady = false
  const allocated = []
  function mkTex(src) {
    const t = new T.CanvasTexture(src)
    t.colorSpace = T.SRGBColorSpace
    t.anisotropy = 8
    t.needsUpdate = true
    allocated.push(t)
    return t
  }

  function setTextures({ lakePlaque, pavilionPlaque }) {
    while (allocated.length) allocated.pop().dispose()
    if (lakePlaque) { lakePlaqueMat.map = mkTex(lakePlaque); lakePlaqueMat.needsUpdate = true }
    if (pavilionPlaque) { pavPlaqueMat.map = mkTex(pavilionPlaque); pavPlaqueMat.needsUpdate = true }
    texturesReady = !!(lakePlaque && pavilionPlaque)
  }

  function update(elapsed, dt, reduced = false) {
    if (reduced) return false
    for (const s of swans) {
      const a = s.phase + elapsed * s.speed
      const x = s.cx + Math.cos(a) * s.rx
      const z = s.cz + Math.sin(a) * s.rz
      s.mesh.position.set(x, 0.015 + Math.sin(elapsed * 1.8 + s.phase) * 0.008, z)
      // Tangent heading along elliptical orbit
      const vx = -Math.sin(a) * s.rx
      const vz = Math.cos(a) * s.rz
      s.mesh.rotation.y = -Math.atan2(vz, vx)
      // Subtle breathing ripple pulse
      if (s.mesh.userData.ripple) {
        const sc = 0.96 + 0.14 * Math.sin(elapsed * 2.2 + s.phase)
        s.mesh.userData.ripple.scale.setScalar(sc)
      }
    }
    return true
  }

  const anchors = [
    [-0.62, 2.7, -1.22], // Yixin Pavilion
    [1.8, 0.3, 2.2],     // Nine-turn bridge
    [2.6, 2.4, -1.6],    // Water bald cypress
    [4.4, 0.1, 0.8]      // Black swans cove
  ]

  return {
    layers,
    group,
    anchors,
    update,
    setTextures,
    get texturesReady() { return texturesReady },
    get swansCount() { return swans.length },
    shadowField
  }
}

// Normalized elevation profile (0..1) for live A—A' cross-section canvas
export function yexihuElevation(nx, nz) {
  const x = nx * 8.1
  const z = nz * 8.1
  const dIsland = Math.hypot(x + 1.25, z + 1.15)
  if (dIsland < 1.2) return 0.92
  if (dIsland < 3.6) return 0.32 + (1 - dIsland / 3.6) * 0.45
  if (x < -4.5 && z > 4.5) return 0.44
  if (x > 4.5 && z < -4.5) return 0.44
  if (x > 4.5 && z > 4.5) return 0.36
  return 0.18
}
