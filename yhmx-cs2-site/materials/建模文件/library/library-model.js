// USTC West Campus Library & Yexi Lake — procedural architectural model (YHMX white-model style)
// Main tower is mathematically 4-way symmetric (front-back & left-right identical).
import * as T from 'three'
import { Drawing, rand, TAU } from '../../src/architecture/drawing.js'
import { pigment } from '../../src/architecture/pigment.js'

const PAL = {
  brownMain: 0xb37e5d,
  brownStep: 0xbf8b69,
  brownMid: 0xa87353,
  brownDark: 0x915e41,
  brownDeep: 0x774b32,
  whitePure: 0xf6f5f1,
  whiteWall: 0xefeee9,
  whiteTrim: 0xe4e3dc,
  whiteRoof: 0xf7f6f2,
  glassDark: 0x223342,
  glassSoft: 0x3b5266,
  glassAtrium: 0x5c7f99,
  plinthTop: 0xecebe6,
  plinthStep: 0xe3e2dc,
  plinthSide: 0xc9c7be,
  plinthBase: 0xb8b6ad,
  contourInk: 0x7b8188,
  roadBlue: 0x1e6feb,
  roadBlueSoft: 0x4b87db,
  lakeRim: 0xd8dcd9,
  lakeStep1: 0xc9d7df,
  lakeStep2: 0xadc4d1,
  lakeBed: 0x88a9bc,
  lakeWater: 0x8ab5cb,
  treeWhite: 0xf4f3ef,
  treeShade: 0xe1e0da
}

// Organic 2-lobed kidney/gourd contour for Yexi Lake (centered near x=-1.55, z=+5.45)
function lakePoint(t, scale = 1) {
  const ang = t * TAU
  // Wider lobe on left (-X), narrower curving bay wrapping right (+X) toward the brown drum
  const baseRx = 3.15
  const baseRz = 1.42
  let lx = Math.cos(ang) * baseRx
  let lz = Math.sin(ang) * baseRz
  // Pinch waist slightly near the middle and bend right lobe upward gently
  const pinch = 1 - 0.36 * Math.exp(-Math.pow((lx + 0.15) / 1.15, 2))
  lz *= pinch
  // Slight left lobe fullness + right lobe wrap
  lz += 0.32 * Math.sin(ang * 2 - 0.4) - 0.28 * Math.exp(-Math.pow((lx - 2.1) / 1.2, 2))
  lx += 0.18 * Math.sin(ang * 3 + 0.3)
  // Scale outward/inward from lake center
  return [-1.35 + lx * scale, 5.45 + lz * scale]
}

function makeLakeContour(segments = 64, scale = 1) {
  const pts = []
  for (let i = 0; i < segments; i++) {
    pts.push(lakePoint(i / segments, scale))
  }
  return pts
}

// Convert 2D [x, z] points into a THREE.Shape lying in XZ plane after rotateX(-PI/2):
// After rotateX(-PI/2), shape (sx, sy) -> world (sx, 0, -sy). So sy = -z!
function shapeFromXZ(pts, reverse = false) {
  const s = new T.Shape()
  const list = reverse ? [...pts].reverse() : pts
  list.forEach(([x, z], i) => {
    if (i === 0) s.moveTo(x, -z)
    else s.lineTo(x, -z)
  })
  s.closePath()
  return s
}

function pathFromXZ(pts, reverse = false) {
  const p = new T.Path()
  const list = reverse ? [...pts].reverse() : pts
  list.forEach(([x, z], i) => {
    if (i === 0) p.moveTo(x, -z)
    else p.lineTo(x, -z)
  })
  p.closePath()
  return p
}

// Helper: solid extruded flat contour slab from yBottom to yTop
function extrudeSlab(shape, yBottom, yTop, topHex, sideHex, lineHex = PAL.contourInk, bevel = false) {
  const h = yTop - yBottom
  const geo = new T.ExtrudeGeometry(shape, {
    depth: h,
    bevelEnabled: bevel,
    bevelThickness: bevel ? 0.012 : 0,
    bevelSize: bevel ? 0.012 : 0,
    bevelSegments: 1,
    curveSegments: 24
  })
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, yBottom, 0)
  // Paint vertex colors by normal Y so top faces are lighter than vertical risers
  const pos = geo.attributes.position
  const norm = geo.attributes.normal
  const colors = new Float32Array(pos.count * 3)
  const cTop = new T.Color(topHex)
  const cSide = new T.Color(sideHex)
  for (let i = 0; i < pos.count; i++) {
    const c = norm.getY(i) > 0.65 ? cTop : cSide
    colors[i * 3] = c.r
    colors[i * 3 + 1] = c.g
    colors[i * 3 + 2] = c.b
  }
  geo.setAttribute('color', new T.BufferAttribute(colors, 3))
  const mesh = new T.Mesh(geo, pigment(true))
  mesh.castShadow = true
  mesh.receiveShadow = true
  const group = new T.Group()
  group.add(mesh)
  if (lineHex !== null) {
    const edges = new T.EdgesGeometry(geo, 32)
    const lineMat = new T.LineBasicMaterial({ color: lineHex, transparent: true, opacity: 0.42 })
    group.add(new T.LineSegments(edges, lineMat))
  }
  return group
}

// Recessed architectural window with crisp white frame & cross mullions on current +Z face
function framedWindow(d, x, y, z, w, h, cols = 2, rows = 2, glass = PAL.glassDark) {
  // Subtle white recessed backing surround
  d.box(x, y, z + 0.012, w + 0.068, h + 0.068, 0.032, PAL.whitePure)
  // Dark glazing pane slightly proud of backing
  d.box(x, y, z + 0.022, w, h, 0.022, glass)
  // Vertical mullions
  for (let i = 1; i < cols; i++) {
    const mx = x - w / 2 + (w * i) / cols
    d.box(mx, y, z + 0.034, 0.028, h + 0.01, 0.018, PAL.whitePure)
  }
  // Horizontal mullions
  for (let j = 1; j < rows; j++) {
    const my = y - h / 2 + (h * j) / rows
    d.box(x, my, z + 0.034, w + 0.01, 0.026, 0.018, PAL.whitePure)
  }
  // Crisp sill lip
  d.box(x, y - h / 2 - 0.034, z + 0.036, w + 0.095, 0.032, 0.044, PAL.whitePure)
}

// Semicircular arched window on current +Z face for the pure-white 5-arch crown band
function archedWindow(d, x, yCenter, z, w, rectH, glass = PAL.glassDark) {
  const r = w / 2
  const rectY = yCenter - r * 0.32
  const archY = rectY + rectH / 2
  // Rectangular lower glazing
  d.box(x, rectY, z + 0.015, w, rectH, 0.03, glass)
  // Semicircular arch glazing (approximated cleanly with 10-segment fan)
  const segs = 12
  const frontPts = [[x, archY, z + 0.03]]
  for (let i = 0; i <= segs; i++) {
    const a = (Math.PI * i) / segs
    frontPts.push([x + Math.cos(a) * r, archY + Math.sin(a) * r, z + 0.03])
  }
  d.face(frontPts, glass)
  // White cross mullions inside the arched pane
  d.box(x, rectY + r * 0.42, z + 0.042, 0.032, rectH + r * 0.96, 0.022, PAL.whitePure)
  d.box(x, archY - 0.01, z + 0.042, w + 0.02, 0.032, 0.022, PAL.whitePure)
  // Crisp semicircular white arch molding around the top
  d.ring(x, archY, z + 0.034, r + 0.026, 0.034, PAL.whitePure, 0, 0, 0, Math.PI, 20)
  // Side jambs & sill
  d.box(x - r - 0.025, rectY, z + 0.03, 0.048, rectH + 0.02, 0.04, PAL.whitePure)
  d.box(x + r + 0.025, rectY, z + 0.03, 0.048, rectH + 0.02, 0.04, PAL.whitePure)
  d.box(x, rectY - rectH / 2 - 0.02, z + 0.042, w + 0.14, 0.04, 0.056, PAL.whitePure)
}

// Iconic open-frame pure-white sculptural arch-gable rooftop crown ("双白造型")
// Built centered in local XY plane (width ~1.72, height ~1.52 above seat)
function sculpturalWhiteCrown(d, baseY) {
  const halfW = 0.86
  const topY = baseY + 1.56
  const shoulderY = baseY + 0.56
  const thick = 0.15
  const depth = 0.19

  // Lower curved cradle arch seated neatly in the penthouse semicircular cutout
  const segs = 16
  const rInner = 0.62
  const rOuter = 0.77
  for (let i = 0; i < segs; i++) {
    const a0 = Math.PI + (Math.PI * i) / segs
    const a1 = Math.PI + (Math.PI * (i + 1)) / segs
    const p0 = [Math.cos(a0) * rInner, baseY + 0.52 + Math.sin(a0) * 0.42, 0]
    const p1 = [Math.cos(a1) * rInner, baseY + 0.52 + Math.sin(a1) * 0.42, 0]
    d.beam(p0, p1, 0.11, PAL.whitePure, depth)
  }
  // Curved outer arch ring soaring across the mid-section
  for (let i = 0; i < segs; i++) {
    const a0 = (Math.PI * i) / segs
    const a1 = (Math.PI * (i + 1)) / segs
    const p0 = [Math.cos(a0) * (rOuter * 0.82), baseY + 0.46 + Math.sin(a0) * 0.54, 0]
    const p1 = [Math.cos(a1) * (rOuter * 0.82), baseY + 0.46 + Math.sin(a1) * 0.54, 0]
    d.beam(p0, p1, 0.085, PAL.whitePure, depth * 0.78)
  }

  // Symmetrical left & right outer vertical piers rising to angled A-frame gable legs
  for (const s of [-1, 1]) {
    d.box(s * halfW, baseY + 0.42, 0, thick, 0.88, depth, PAL.whitePure)
    // Angled gable leg up to peak shoulder
    d.beam([s * halfW, shoulderY + 0.06, 0], [s * 0.25, topY - 0.14, 0], 0.13, PAL.whitePure, depth)
    // Subtle secondary inner diagonal rib matching the photo
    d.beam([s * 0.68, baseY + 0.34, 0], [s * 0.34, topY - 0.46, 0], 0.072, PAL.whitePure, depth * 0.7)
    // Twin vertical rooftop finial ears/horns at the crown peak!
    d.box(s * 0.22, topY + 0.04, 0, 0.105, 0.34, depth * 0.96, PAL.whitePure)
    d.box(s * 0.22, topY + 0.22, 0, 0.075, 0.08, depth * 0.88, PAL.whiteRoof)
    // Outer low corner finial tab
    d.box(s * halfW, baseY + 0.89, 0, 0.13, 0.11, depth, PAL.whitePure)
  }

  // Flat-topped bridge bar uniting the twin ears
  d.box(0, topY - 0.14, 0, 0.56, 0.13, depth, PAL.whitePure)
  // Upper horizontal tie bar inside the A-frame
  d.box(0, baseY + 1.06, 0, 1.02, 0.085, depth * 0.78, PAL.whitePure)
  // Mid horizontal white band across the lower cradle
  d.box(0, baseY + 0.32, 0, 1.66, 0.11, depth * 0.82, PAL.whitePure)
}

// Build Layer 4: STRICTLY 4-way symmetrical terracotta-brown main tower + 5-arch white bands + twin white crowns
function buildSymmetricalTower() {
  const d = new Drawing()

  // Solid inner core preventing any light leak across 12 floors (y = 0..9.10)
  d.box(0, 4.55, 0, 3.92, 9.10, 3.92, PAL.brownMain)

  // Slight recessed ground base plinth band (y = 0..0.14)
  d.box(0, 0.07, 0, 4.18, 0.14, 4.18, PAL.brownDark)

  const floorCount = 10
  const fStart = 0.52
  const fStep = 0.715

  // 4-WAY SYMMETRICAL LOOP: ±Z and ±X faces & all 4 corners are mathematically identical
  for (let k = 0; k < 4; k++) {
    d.frame(0, 0, 0, 0, (k * Math.PI) / 2, 0, () => {
      // 1. Cardinal outer bay wall (y = 0..8.66)
      d.box(0, 4.33, 2.02, 3.16, 8.66, 0.36, PAL.brownMain)
      // Upper flanking terraced brown parapet wings (above the 5-arch band)
      for (const s of [-1, 1]) {
        d.box(s * 1.16, 8.95, 2.02, 0.88, 0.62, 0.38, PAL.brownStep)
        // Thin white coping lip on top of wing parapet
        d.box(s * 1.16, 9.27, 2.02, 0.90, 0.045, 0.41, PAL.whiteTrim)
        // Small upper parapet recessed window
        framedWindow(d, s * 1.16, 8.93, 2.21, 0.28, 0.26, 2, 1)
      }
      // Recessed upper brown parapet apron right behind the 5-arch band
      d.box(0, 8.76, 1.96, 1.56, 0.30, 0.24, PAL.brownDark)

      // 2. Stepped 3-tier vertical projecting pilaster bays (creates the signature rhythm in the photos)
      // Mid stepped tier (±1 bays flanking center)
      d.box(0, 3.86, 2.30, 2.12, 7.72, 0.34, PAL.brownStep)
      // Crisp vertical shadow groove bevels
      for (const s of [-1, 1]) {
        d.box(s * 0.72, 3.86, 2.48, 0.48, 7.72, 0.14, PAL.brownMid)
      }
      // Center proud vertical bay spine
      d.box(0, 3.86, 2.57, 0.72, 7.72, 0.26, PAL.brownStep)

      // Subtle white coping band underneath the 5-arch fascia
      d.box(0, 7.71, 2.32, 3.24, 0.055, 0.56, PAL.whiteTrim)

      // 3. Rhythmic 10 floors of recessed dark-glazed windows across ALL 5 vertical bays
      for (let f = 0; f < floorCount; f++) {
        const wy = fStart + f * fStep
        // Center protruding bay window
        framedWindow(d, 0, wy, 2.70, 0.36, 0.38, 2, 1)
        // Flanking ±1 stepped bays
        for (const s of [-1, 1]) {
          framedWindow(d, s * 0.72, wy, 2.55, 0.34, 0.38, 2, 1)
          // Flanking ±2 outer bays
          framedWindow(d, s * 1.28, wy, 2.20, 0.31, 0.38, 2, 1)
        }
      }

      // 4. SIGNATURE PURE-WHITE 5-ARCH CROWN BAND ("白色拱窗带", y = 7.73..8.62)
      const bandY = 8.17
      const bandH = 0.88
      const bandZ = 2.41
      // Solid pure-white fascia block spanning cleanly across the stepped bays
      d.box(0, bandY, bandZ, 3.26, bandH, 0.52, PAL.whitePure)
      // Crisp protruding top cornice & lower drip lip
      d.box(0, bandY + bandH / 2 + 0.035, bandZ + 0.03, 3.36, 0.075, 0.58, PAL.whiteRoof)
      d.box(0, bandY - bandH / 2 - 0.025, bandZ + 0.02, 3.32, 0.055, 0.56, PAL.whiteTrim)
      // 5 rhythmic semicircular arched windows on every cardinal face
      const archPositions = [-1.18, -0.59, 0, 0.59, 1.18]
      for (const ax of archPositions) {
        archedWindow(d, ax, bandY + 0.02, bandZ + 0.26, 0.41, 0.34)
      }

      // 5. Symmetrical chamfered CORNER stair-core pier (at 45° diagonal) with 12 stacked strip windows!
      // Solid square connector block uniting cardinal walls seamlessly
      d.box(1.74, 4.62, 1.74, 0.88, 9.24, 0.88, PAL.brownDark)
      d.frame(1.88, 0, 1.88, 0, Math.PI / 4, 0, () => {
        // Outer chamfered stair-core pier proud of the main facade
        d.box(0, 4.64, 0.14, 1.24, 9.28, 0.96, PAL.brownMain)
        // Top crisp coping cap
        d.box(0, 9.30, 0.14, 1.30, 0.06, 1.02, PAL.whiteTrim)
        // 12 stacked horizontal multi-pane strip windows (iconic feature in both photos!)
        for (let f = 0; f < 12; f++) {
          const sy = 0.48 + f * 0.725
          // White inset strip frame
          d.box(0, sy, 0.625, 0.96, 0.35, 0.035, PAL.whitePure)
          // Dark glazed horizontal band
          d.box(0, sy, 0.638, 0.89, 0.255, 0.025, PAL.glassDark)
          // 5 crisp vertical white mullion bars
          for (let m = -2; m <= 2; m++) {
            d.box(m * 0.155, sy, 0.652, 0.026, 0.275, 0.02, PAL.whitePure)
          }
          // Subtle brown spandrel shadow line between strips
          d.box(0, sy - 0.195, 0.63, 0.98, 0.024, 0.025, PAL.brownDark)
        }
      })

      // 6. Symmetrical setback penthouse wall (y = 9.0..10.62) — all 4 faces clean & finished
      d.box(0, 9.81, 1.24, 2.58, 1.62, 0.34, PAL.brownStep)
      // Wide horizontal clerestory strip window near penthouse base
      framedWindow(d, 0, 9.32, 1.42, 1.42, 0.42, 6, 2, PAL.glassDark)
      // Subtle vertical blind brick relief channels across upper penthouse face
      for (let r = -3; r <= 3; r++) {
        d.box(r * 0.24, 9.96, 1.415, 0.055, 0.54, 0.025, PAL.brownDark)
      }
      // Subtle top penthouse coping trim
      d.box(0, 10.63, 1.24, 2.64, 0.06, 0.40, PAL.brownDark)
    })
  }

  // Penthouse inner solid core & roof deck (dark recessed courtyard feel)
  d.box(0, 9.75, 0, 2.24, 1.50, 2.24, PAL.brownMain)
  d.box(0, 10.52, 0, 2.18, 0.08, 2.18, PAL.brownDark)
  // Upper white recessed inner parapet ring
  for (let k = 0; k < 4; k++) {
    d.frame(0, 0, 0, 0, (k * Math.PI) / 2, 0, () => {
      d.box(0, 10.58, 1.06, 1.72, 0.09, 0.08, PAL.whiteRoof)
    })
  }

  // 7. DOUBLE WHITE SCULPTURAL ROOFTOP CROWNS ("双白造型")
  // Placed symmetrically at x = ±1.18 (facing ±X):
  // - Mathematically symmetric across BOTH X=0 (left-right) AND Z=0 (front-back)!
  // - Seen from Reference View 1 (yaw ~0.44) and Front View 2 (yaw ~0.11), forms the exact twin-peak skyline!
  for (const sx of [-1, 1]) {
    d.frame(sx * 1.22, 0, 0, 0, (sx * Math.PI) / 2, 0, () => {
      sculpturalWhiteCrown(d, 10.30)
    })
  }
  // Slender white structural tie ribs bridging the twin crowns symmetrically across the roof deck
  for (const sz of [-0.42, 0.42]) {
    d.beam([-1.22, 10.98, sz], [1.22, 10.98, sz], 0.056, PAL.whitePure, 0.056)
    d.beam([-1.08, 11.24, sz * 0.56], [1.08, 11.24, sz * 0.56], 0.042, PAL.whiteRoof, 0.042)
  }
  // Central low rooftop service dome/beacon accent inside the penthouse
  d.column(0, 10.66, 0, 0.34, 0.22, PAL.whiteRoof, 24)
  d.column(0, 10.80, 0, 0.24, 0.09, PAL.whiteTrim, 20)

  const group = d.finish({ shade: true, cast: true, ink: 0.36 })
  group.name = 'symmetricalTower'
  return group
}

// Helper: curved vertical wall ribbon built from outer/inner arcs for the sweeping white podium
function buildCurvedWhiteWing() {
  const outer = []
  const inner = []
  // Sweep smoothly from right edge of the open glass atrium (x=3.26, z=2.92) around right bow (x=5.65) to rear (x=2.0, z=-2.02)
  const addArc = (pts, count, fn) => {
    for (let i = 0; i <= count; i++) pts.push(fn(i / count))
  }
  // Outer sweeping semicircular/elliptical curve starting cleanly at the atrium right cheek (leaves entrance wide open!)
  outer.push([3.26, 2.95])
  addArc(outer, 24, t => {
    const a = Math.PI * 0.5 - t * Math.PI * 1.02
    return [3.35 + Math.cos(a) * 2.25, 0.52 + Math.sin(a) * 2.43]
  })
  // Rear closing flank returning straight to tower
  outer.push([1.95, -2.02])
  // Inner U-shaped courtyard cutout facing tower & atrium
  inner.push([2.05, -0.78])
  addArc(inner, 14, t => {
    const a = -Math.PI * 0.5 + t * Math.PI * 0.85
    return [3.15 + Math.cos(a) * 0.92, 0.35 + Math.sin(a) * 1.15]
  })
  inner.push([3.26, 1.82])

  const contour = [...outer, ...inner]
  const wingShape = shapeFromXZ(contour)
  const wingSlab = extrudeSlab(wingShape, 0, 1.88, PAL.whiteRoof, PAL.whitePure, PAL.contourInk, true)

  // Recessed parapet coping lip + window slots + ground colonnade shadow
  const d = new Drawing()
  // Raised pure-white parapet rim along the outer curved arc
  for (let i = 0; i < outer.length - 1; i++) {
    const [x0, z0] = outer[i]
    const [x1, z1] = outer[i + 1]
    const dx = x1 - x0
    const dz = z1 - z0
    const len = Math.hypot(dx, dz)
    if (len < 0.05) continue
    const nx = -dz / len
    const nz = dx / len
    d.beam([x0 - nx * 0.06, 1.94, z0 - nz * 0.06], [x1 - nx * 0.06, 1.94, z1 - nz * 0.06], 0.14, PAL.whiteRoof, 0.12)
  }

  // 13 rhythmic vertical slot windows along the curved outer facade (starting cleanly past the atrium cheek!)
  for (let i = 0; i < 13; i++) {
    const t = 0.04 + (i / 12) * 0.72
    const a = Math.PI * 0.5 - t * Math.PI * 1.02
    const wx = 3.35 + Math.cos(a) * 2.275
    const wz = 0.52 + Math.sin(a) * 2.455
    const rotY = Math.atan2(Math.cos(a) * 2.455, Math.sin(a) * 2.275)
    d.frame(wx, 0, wz, 0, rotY, 0, () => {
      // Upper vertical window slot
      d.box(0, 1.18, 0, 0.21, 0.74, 0.05, PAL.glassDark)
      d.box(0, 1.18, 0.022, 0.21, 0.03, 0.025, PAL.whitePure)
      // Lower ground-floor recessed window / arcade bay
      if (i >= 1 && i <= 10) {
        d.box(0, 0.36, -0.02, 0.28, 0.62, 0.06, PAL.glassSoft)
        d.box(0, 0.68, 0.025, 0.32, 0.04, 0.06, PAL.whiteTrim)
      }
    })
  }

  // Ground-floor recessed plaza walkway step at right bow
  d.box(4.25, 0.04, 2.75, 1.25, 0.08, 0.22, PAL.plinthStep)

  const detail = d.finish({ shade: true, cast: true, ink: 0.35 })
  const group = new T.Group()
  group.add(wingSlab, detail)
  return group
}

// Build Layer 3: Asymmetric podium wings (front brown rotunda + right curved white wing + glass atrium & canopy + left white annex)
function buildPodiumWings() {
  const group = new T.Group()
  group.name = 'podiumWings'
  const d = new Drawing()

  // 1. Front-Center-Right Curved Brown Rotunda Drum (x=0.52, z=2.76)
  const rx = 0.52
  const rz = 2.76
  d.column(rx, 1.24, rz, 1.06, 2.48, PAL.brownMain, 32)
  // Crisp white circular parapet coping ring & floor belt courses
  d.ring(rx, 2.48, rz, 1.06, 0.075, PAL.whitePure, Math.PI / 2, 0, 0, TAU, 36)
  d.column(rx, 2.44, rz, 0.96, 0.14, PAL.brownDark, 28)
  d.ring(rx, 1.72, rz, 1.065, 0.032, PAL.whiteTrim, Math.PI / 2, 0, 0, TAU, 32)
  d.ring(rx, 0.92, rz, 1.065, 0.032, PAL.whiteTrim, Math.PI / 2, 0, 0, TAU, 32)

  // Curved bay windows projecting on the front arc of the brown drum
  for (const ang of [-0.52, -0.10, 0.34, 0.78]) {
    const wx = rx + Math.sin(ang) * 1.06
    const wz = rz + Math.cos(ang) * 1.06
    d.frame(wx, 0, wz, 0, ang, 0, () => {
      framedWindow(d, 0, 1.32, 0.02, 0.34, 0.38, 2, 1)
      framedWindow(d, 0, 2.04, 0.02, 0.34, 0.38, 2, 1)
      // Lower recessed glass bay
      framedWindow(d, 0, 0.44, 0.02, 0.34, 0.52, 2, 2, PAL.glassSoft)
    })
  }
  // Slender white cylindrical support column at the front-left toe of the brown drum (visible in both photos!)
  d.column(rx - 0.55, 0.62, rz + 0.92, 0.068, 1.24, PAL.whitePure, 14)
  d.box(rx - 0.55, 0.05, rz + 0.92, 0.22, 0.10, 0.22, PAL.whiteRoof)

  // Connecting brown rectangular stair vestibule between drum and atrium
  d.box(1.55, 1.32, 2.22, 0.85, 2.64, 1.15, PAL.brownStep)
  d.box(1.55, 2.66, 2.22, 0.90, 0.05, 1.20, PAL.whiteTrim)

  // 2. Recessed Glass Curtain-Wall Atrium (connecting brown vestibule to curved white wing — now fully open!)
  d.box(2.60, 0.96, 2.26, 1.72, 1.92, 0.18, PAL.glassAtrium)
  // Crisp white cheek wall returning cleanly into the curved white wing
  d.box(3.38, 0.96, 2.42, 0.24, 1.92, 1.18, PAL.whitePure)
  // Crisp white structural frame & mullion grid across the atrium glass wall
  d.box(2.60, 1.90, 2.34, 1.88, 0.14, 0.36, PAL.whitePure)
  for (let i = 0; i <= 5; i++) {
    const mx = 1.82 + (i * 1.56) / 5
    d.box(mx, 0.94, 2.36, 0.038, 1.88, 0.045, PAL.whitePure)
  }
  for (let j = 1; j <= 3; j++) {
    const my = j * 0.46
    d.box(2.60, my, 2.36, 1.68, 0.032, 0.045, PAL.whitePure)
  }
  // Entrance doors & 3-step entrance plinth
  d.box(2.60, 0.30, 2.39, 0.72, 0.56, 0.06, PAL.glassDark)
  d.box(2.60, 0.04, 2.84, 1.88, 0.08, 0.65, PAL.plinthStep)
  d.box(2.60, 0.10, 2.66, 1.84, 0.06, 0.40, PAL.plinthTop)

  // White steel radial ribs supporting the curved entrance glass canopy
  const canopyX = 2.60
  const canopyY = 0.88
  const canopyZ = 2.40
  for (let i = 0; i <= 6; i++) {
    const a = -0.95 + (i / 6) * 1.9
    const ex = canopyX + Math.sin(a) * 0.95
    const ez = canopyZ + Math.cos(a) * 0.85
    d.beam([canopyX, canopyY + 0.04, canopyZ], [ex, canopyY - 0.03, ez], 0.028, PAL.whitePure, 0.028)
  }
  d.ring(canopyX, canopyY - 0.02, canopyZ, 0.88, 0.026, PAL.whitePure, Math.PI / 2, 0, -Math.PI / 2 + 0.95, 1.9, 24)

  // 3. Left Pure-White Rectangular Annex (x=-3.55, z=1.22)
  const lx = -3.55
  const lz = 1.22
  // Main upper body
  d.box(lx, 0.98, lz, 2.32, 0.96, 2.15, PAL.whitePure)
  // Roof slab + crisp raised parapet rim
  d.box(lx, 1.49, lz, 2.38, 0.06, 2.21, PAL.whiteRoof)
  d.box(lx, 1.54, lz - 1.04, 2.38, 0.08, 0.12, PAL.whitePure)
  d.box(lx, 1.54, lz + 1.04, 2.38, 0.08, 0.12, PAL.whitePure)
  d.box(lx - 1.13, 1.54, lz, 0.12, 0.08, 2.21, PAL.whitePure)
  d.box(lx + 1.13, 1.54, lz, 0.12, 0.08, 2.21, PAL.whitePure)
  // Recessed dark ground colonnade core
  d.box(lx, 0.25, lz - 0.18, 2.04, 0.50, 1.62, PAL.glassDark)
  // 4 slender white front colonnade pillars + crisp white side cheek wall
  d.box(lx - 1.04, 0.25, lz + 0.52, 0.24, 0.50, 1.08, PAL.whitePure)
  d.box(lx + 1.04, 0.25, lz + 0.52, 0.24, 0.50, 1.08, PAL.whitePure)
  for (let i = 0; i < 3; i++) {
    d.box(lx - 0.52 + i * 0.52, 0.25, lz + 0.96, 0.11, 0.50, 0.11, PAL.whitePure)
  }
  // 6 crisp vertical slot windows along the upper front facade (matching photo)
  for (let i = 0; i < 6; i++) {
    d.box(lx - 0.72 + i * 0.285, 0.98, lz + 1.085, 0.13, 0.48, 0.04, PAL.glassDark)
  }
  // Subtle steps leading down to plaza & lake edge
  for (let s = 0; s < 3; s++) {
    d.box(lx - 1.24 - s * 0.14, 0.08 - s * 0.028, lz + 0.65, 0.20, 0.06, 0.85, PAL.plinthStep)
  }
  // Small bridge block linking left annex cleanly to main tower
  d.box(-2.15, 0.62, 0.92, 0.85, 1.24, 1.15, PAL.whiteWall)

  group.add(d.finish({ shade: true, cast: true, ink: 0.36 }))
  group.add(buildCurvedWhiteWing())

  // Translucent curved glass canopy sheet above the main entrance atrium
  const canopyShape = new T.Shape()
  canopyShape.moveTo(0, 0)
  canopyShape.absarc(0, 0, 0.90, Math.PI * 0.5 - 0.96, Math.PI * 0.5 + 0.96, false)
  canopyShape.closePath()
  const canopyGeo = new T.ShapeGeometry(canopyShape, 24)
  canopyGeo.rotateX(Math.PI / 2)
  const canopyMat = new T.MeshStandardMaterial({
    color: 0xaad0e6,
    transparent: true,
    opacity: 0.44,
    roughness: 0.14,
    metalness: 0.18,
    side: T.DoubleSide
  })
  const canopy = new T.Mesh(canopyGeo, canopyMat)
  canopy.position.set(canopyX, canopyY, canopyZ)
  group.add(canopy)

  return group
}

// Build low-poly minimalist white paper-model tree
function addPaperTree(d, x, z, yBase, scale = 1, seed = 1) {
  const r = rand(seed)
  // Slender white trunk
  d.column(x, yBase + 0.24 * scale, z, 0.036 * scale, 0.48 * scale, PAL.whiteTrim, 8)
  // Stacked faceted white foliage cones/clusters
  const tiers = 3
  for (let i = 0; i < tiers; i++) {
    const h = (0.34 - i * 0.06) * scale
    const rad = (0.27 - i * 0.06) * scale
    const ty = yBase + (0.44 + i * 0.21) * scale
    const ox = (r() - 0.5) * 0.04 * scale
    const oz = (r() - 0.5) * 0.04 * scale
    d.column(x + ox, ty, z + oz, rad, h, i === 0 ? PAL.treeShade : PAL.treeWhite, 6, 0.18)
  }
}

// Build Layer 2: Central flat campus plaza with physical Yexi Lake cutout, concentric contour basin rings, blue roads & white trees
function buildPlazaAndLake() {
  const group = new T.Group()
  group.name = 'plazaAndLake'

  // Plaza rectangle [-10.0, 10.0] x [-8.8, 9.8] with organic Yexi Lake hole punched straight through
  const plazaPts = [[-10.0, -8.8], [10.0, -8.8], [10.0, 9.8], [-10.0, 9.8]]
  const plazaShape = shapeFromXZ(plazaPts)
  const lakeOuter = makeLakeContour(64, 1.0)
  plazaShape.holes.push(pathFromXZ(lakeOuter, true))
  const plazaSlab = extrudeSlab(plazaShape, -0.52, 0, PAL.plinthTop, PAL.lakeRim, PAL.contourInk, false)
  group.add(plazaSlab)

  // Concentric stepped contour shoreline terraces stepping down into Yexi Lake basin (clear tiered boardwalk)
  const ringConfigs = [
    { outer: 1.0, inner: 0.91, y0: -0.52, y1: -0.04, top: PAL.lakeRim, side: PAL.plinthSide },
    { outer: 0.91, inner: 0.81, y0: -0.52, y1: -0.10, top: PAL.lakeStep1, side: PAL.lakeRim },
    { outer: 0.81, inner: 0.70, y0: -0.52, y1: -0.22, top: PAL.lakeStep2, side: PAL.lakeStep1 },
    { outer: 0.70, inner: 0.58, y0: -0.52, y1: -0.35, top: PAL.lakeBed, side: PAL.lakeStep2 }
  ]
  for (const rc of ringConfigs) {
    const s = shapeFromXZ(makeLakeContour(56, rc.outer))
    s.holes.push(pathFromXZ(makeLakeContour(56, rc.inner), true))
    group.add(extrudeSlab(s, rc.y0, rc.y1, rc.top, rc.side, PAL.contourInk, false))
  }
  // Solid lake basin floor
  const bedShape = shapeFromXZ(makeLakeContour(48, 0.66))
  group.add(extrudeSlab(bedShape, -0.56, -0.48, PAL.lakeBed, PAL.lakeBed, null, false))

  // Translucent glossy water plane inside Yexi Lake
  const waterShape = shapeFromXZ(makeLakeContour(60, 0.92))
  const waterGeo = new T.ShapeGeometry(waterShape, 24)
  waterGeo.rotateX(-Math.PI / 2)
  const waterMat = new T.MeshStandardMaterial({
    color: PAL.lakeWater,
    roughness: 0.14,
    metalness: 0.12,
    transparent: true,
    opacity: 0.78,
    side: T.DoubleSide
  })
  const water = new T.Mesh(waterGeo, waterMat)
  water.position.y = -0.12
  water.receiveShadow = true
  water.name = 'yexiWater'
  group.add(water)

  // USTC-blue architectural campus road lines, dashed centerlines & zebra crosswalks (y = +0.014)
  const d = new Drawing()
  const ry = 0.014
  const roadLine = (a, b, w = 0.032, col = PAL.roadBlue) => d.beam([a[0], ry, a[1]], [b[0], ry, b[1]], w, col, 0.008)
  const dashedRoad = (pts, col = PAL.roadBlueSoft) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1]
      const dist = Math.hypot(x1 - x0, z1 - z0)
      const count = Math.max(2, Math.floor(dist / 0.36))
      for (let k = 0; k < count; k++) {
        const t0 = k / count
        const t1 = Math.min(1, t0 + 0.45 / count)
        roadLine([x0 + (x1 - x0) * t0, z0 + (z1 - z0) * t0], [x0 + (x1 - x0) * t1, z0 + (z1 - z0) * t1], 0.022, col)
      }
    }
  }
  const zebra = (cx, cz, dirX, dirZ, count = 6, len = 0.34, span = 0.62) => {
    const px = -dirZ, pz = dirX
    for (let i = 0; i < count; i++) {
      const u = ((i / (count - 1)) - 0.5) * span
      roadLine([cx + px * u - dirX * len * 0.5, cz + pz * u - dirZ * len * 0.5], [cx + px * u + dirX * len * 0.5, cz + pz * u + dirZ * len * 0.5], 0.048, PAL.roadBlue)
    }
  }

  // West campus avenue (left flank)
  roadLine([-6.85, -8.5], [-6.85, 9.4], 0.036)
  roadLine([-5.85, -8.5], [-5.85, 9.4], 0.036)
  dashedRoad([[-6.35, -8.4], [-6.35, 9.3]])
  zebra(-6.35, 2.55, 0, 1)
  zebra(-6.35, 6.25, 0, 1)

  // East campus avenue (right flank past curved podium)
  roadLine([6.45, -8.5], [6.45, 9.4], 0.036)
  roadLine([7.45, -8.5], [7.45, 9.4], 0.036)
  dashedRoad([[6.95, -8.4], [6.95, 9.3]])
  zebra(6.95, 2.45, 0, 1)
  zebra(6.95, 6.15, 0, 1)

  // Front promenade road (below Yexi Lake)
  roadLine([-9.8, 7.65], [9.8, 7.65], 0.036)
  roadLine([-9.8, 8.55], [9.8, 8.55], 0.036)
  dashedRoad([[-9.6, 8.10], [9.6, 8.10]])
  zebra(-3.8, 8.10, 1, 0)
  zebra(3.2, 8.10, 1, 0)

  // Subtle curved plaza apron path hugging the front of Yexi Lake & atrium entrance
  const pathArc = []
  for (let i = 0; i <= 20; i++) {
    const t = i / 20
    pathArc.push([-5.2 + t * 11.4, 3.35 + Math.sin(t * Math.PI) * 0.55])
  }
  for (let i = 0; i < pathArc.length - 1; i++) {
    roadLine(pathArc[i], pathArc[i + 1], 0.022, PAL.roadBlueSoft)
  }

  // Minimalist white architectural paper-model trees (matching Reference Images 1 & 2)
  addPaperTree(d, -5.25, 2.55, 0, 1.15, 11)
  addPaperTree(d, -4.65, 2.95, 0, 0.88, 22)
  addPaperTree(d, 4.72, 3.45, 0, 1.05, 33)
  addPaperTree(d, 5.42, 3.15, 0, 0.86, 44)
  addPaperTree(d, 5.85, -3.35, 0, 1.12, 55)
  addPaperTree(d, -5.45, -2.95, 0, 1.02, 66)
  addPaperTree(d, -8.35, -3.8, 0.36, 1.05, 77)
  addPaperTree(d, 8.45, 4.15, 0.36, 0.96, 88)

  group.add(d.finish({ shade: true, cast: true, ink: 0.3, ground: true }))
  return { group, water }
}

// Build Layer 1: Outer architectural cardboard plinth + stacked horizontal contour corner hills
function buildBaseContours() {
  const group = new T.Group()
  group.name = 'baseContours'

  // Main bottom plinth slab (y = -0.84 to -0.52) supporting the entire site + lamination edge grooves
  const baseShape = shapeFromXZ([[-10.0, -8.8], [10.0, -8.8], [10.0, 9.8], [-10.0, 9.8]])
  group.add(extrudeSlab(baseShape, -0.84, -0.50, PAL.plinthBase, PAL.plinthBase, PAL.contourInk, false))

  // Horizontal cardboard lamination lines wrapping all 4 edges of the plinth
  const edgeD = new Drawing()
  for (const ly of [-0.14, -0.28, -0.42, -0.56, -0.70]) {
    const corners = [[-10.02, ly, -8.82], [10.02, ly, -8.82], [10.02, ly, 9.82], [-10.02, ly, 9.82]]
    for (let i = 0; i < 4; i++) {
      edgeD.line(corners[i], corners[(i + 1) % 4], PAL.contourInk)
    }
  }
  group.add(edgeD.finish({ shade: false, cast: false, ink: 0.45 }))

  // Organic stepped contour hill clusters framing the left, right, and rear corners (just like Reference Photos 1 & 2)
  const hillDefs = [
    // Left flank stepped ridge
    { cx: -9.85, cz: -2.4, rx: 3.1, rz: 4.9, levels: 5 },
    // Left-rear corner hill
    { cx: -8.9, cz: -8.6, rx: 4.4, rz: 3.4, levels: 4 },
    // Right flank stepped ridge
    { cx: 9.85, cz: -1.8, rx: 2.9, rz: 4.7, levels: 5 },
    // Right-front corner gentle contour
    { cx: 9.5, cz: 5.4, rx: 2.4, rz: 2.7, levels: 3 },
    // Right-rear corner hill
    { cx: 8.8, cz: -8.5, rx: 4.1, rz: 3.2, levels: 4 },
    // Left-front small contour lip
    { cx: -9.6, cz: 4.6, rx: 2.1, rz: 2.6, levels: 3 }
  ]

  const clampXZ = (x, z) => [Math.max(-10.0, Math.min(10.0, x)), Math.max(-8.8, Math.min(9.8, z))]
  const stepH = 0.165
  for (const [hi, h] of hillDefs.entries()) {
    for (let l = 0; l < h.levels; l++) {
      const shrink = 1 - l * 0.175
      const pts = []
      const segs = 28
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * TAU
        const wobble = 1 + 0.11 * Math.sin(a * 3 + hi * 1.7 + l * 0.6) + 0.06 * Math.cos(a * 5 - hi)
        const px = h.cx + Math.cos(a) * h.rx * shrink * wobble
        const pz = h.cz + Math.sin(a) * h.rz * shrink * wobble
        pts.push(clampXZ(px, pz))
      }
      const s = shapeFromXZ(pts)
      const y0 = l * stepH
      const y1 = (l + 1) * stepH
      group.add(extrudeSlab(s, y0, y1, PAL.plinthTop, PAL.plinthSide, PAL.contourInk, false))
    }
  }

  return group
}

// Bake compact 3D voxel ambient occlusion into static architectural materials (YHMX look!)
function bakeContactAO(root) {
  const size = 96
  const step = size * size
  const texels = new Uint8Array(size * step)
  const bx = 0, by = 4.6, bz = 0.4, invSpan = 1 / 24.5
  const origin = new T.Matrix4().makeScale(size * invSpan, size * invSpan, size * invSpan)
  origin.setPosition(size * (0.5 - bx * invSpan), size * (0.5 - by * invSpan), size * (0.5 - bz * invSpan))
  const toGrid = new T.Matrix4()
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3()

  root.updateMatrixWorld(true)
  root.traverse(node => {
    if (!node.isMesh || !node.material?.isMeshStandardMaterial || node.material.transparent) return
    const pos = node.geometry.attributes.position
    const index = node.geometry.index?.array
    toGrid.multiplyMatrices(origin, node.matrixWorld)
    const m = index ? index.length : pos.count
    // Sample every triangle (cap super dense extrusion if needed by skipping tiny steps safely)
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
  })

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
    float lip = texture(shadeField, atWorld + voxel * 1.45).r;
    float niche = texture(shadeField, atWorld + voxel * 2.95).r;
    vec3 seat = atWorld + voxel * 2.2;
    float bed = texture(shadeField, seat + lat * 2.5).r +
                texture(shadeField, seat - lat * 2.5).r +
                texture(shadeField, seat + acr * 2.5).r +
                texture(shadeField, seat - acr * 2.5).r;
    vec3 insetEdge = abs(atWorld - .5);
    float w = 1. - smoothstep(.38, .48, max(insetEdge.x, max(insetEdge.y, insetEdge.z)));
    float contactTint = w * min(.52, max(0., lip - .05) * .48 + max(0., niche - .05) * .68 + max(0., bed - .35) * .26);
    reflectedLight.indirectDiffuse *= vec3(1.) - vec3(1.04, 1.0, .95) * contactTint;
    reflectedLight.indirectSpecular *= 1. - contactTint * .65;
    reflectedLight.directDiffuse *= 1. - contactTint * .28;
  `
  const used = new Set()
  root.traverse(obj => {
    const m = obj.material
    if (!m?.isMeshStandardMaterial || m.transparent || used.has(m)) return
    used.add(m)
    const prior = m.onBeforeCompile
    const key = m.customProgramCacheKey?.() || 'lib'
    m.customProgramCacheKey = () => key + '-lib-ao'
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

export function buildLibraryScene() {
  const baseContours = buildBaseContours()
  const { group: plazaAndLake, water } = buildPlazaAndLake()
  const podiumWings = buildPodiumWings()
  const symmetricalTower = buildSymmetricalTower()

  const layers = [baseContours, plazaAndLake, podiumWings, symmetricalTower]
  const group = new T.Group()
  group.add(...layers)

  const shadowField = bakeContactAO(group)

  const anchors = [
    [0, 11.4, 0],     // twin white crowns
    [0, 8.2, 2.6],    // 5-arch white crown band
    [3.8, 1.8, 2.0],  // curved white podium
    [-1.4, 0.0, 5.4]  // Yexi Lake
  ]

  function update(elapsed) {
    if (water) {
      water.position.y = -0.12 + Math.sin(elapsed * 1.15) * 0.008
    }
    return false
  }

  return { layers, group, anchors, update, shadowField }
}

// Normalized elevation heightfield (0..1) for the live A—A' cross-section canvas
export function libraryElevation(nx, nz) {
  const x = nx * 10.0
  const z = nz * 9.5
  let h = 0.24
  // Central symmetrical tower silhouette
  const ad = Math.max(Math.abs(x), Math.abs(z))
  if (ad < 2.2) h = 0.94
  else if (ad < 2.8) h = 0.78
  else if (x > 1.5 && x < 5.6 && z > -2.0 && z < 2.9) h = 0.42
  else if (x < -2.3 && x > -4.8 && z > 0.2 && z < 2.4) h = 0.38
  // Sunken Yexi Lake basin
  const lx = (x + 1.35) / 3.2
  const lz = (z - 5.45) / 1.45
  const ld = lx * lx + lz * lz
  if (ld < 1.0) h = 0.06 + ld * 0.14
  // Outer stepped contour ridges
  const edge = Math.max(Math.abs(x) / 10.0, Math.abs(z) / 9.5)
  if (edge > 0.68 && z < 6.0) {
    h = Math.max(h, 0.24 + (edge - 0.68) * 1.35)
  }
  return Math.max(0.02, Math.min(0.98, h))
}
