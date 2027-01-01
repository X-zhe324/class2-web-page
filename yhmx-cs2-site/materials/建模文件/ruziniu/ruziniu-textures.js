// Procedural CanvasTexture generators for USTC Ruziniu Sculpture:
// 1. Chiseled concrete inscription plaques: front "孺 子 牛" / rear "七八级同学献"
// 2. High-res 2048x1024 relief-engraved Earth globe color + bump maps

function addConcreteGrain(ctx, w, h, alpha = 0.035, seed = 42) {
  let s = seed >>> 0
  const rnd = () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296 }
  ctx.save()
  for (let i = 0; i < 2400; i++) {
    const x = rnd() * w
    const y = rnd() * h
    const r = 0.8 + rnd() * 2.4
    const bright = rnd() > 0.5
    ctx.fillStyle = bright ? `rgba(255,255,255,${alpha * 0.8})` : `rgba(110,122,135,${alpha})`
    ctx.fillRect(x, y, r, r)
  }
  ctx.restore()
}

// Render weathered cast-concrete chiseled calligraphy plaque
export function renderPlaqueCanvas(text, opts = {}) {
  const w = 1024, h = 320
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')

  // Matte weathered white-concrete stone base
  const bg = ctx.createLinearGradient(0, 0, 0, h)
  bg.addColorStop(0, '#eef0f2')
  bg.addColorStop(0.5, '#e5e8ec')
  bg.addColorStop(1, '#d8dde3')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  // Subtle recessed architectural border frame (USTC-blue hairline + dark stone reveal)
  ctx.strokeStyle = 'rgba(120, 132, 146, 0.45)'
  ctx.lineWidth = 4
  ctx.strokeRect(20, 20, w - 40, h - 40)
  ctx.strokeStyle = 'rgba(30, 111, 235, 0.48)'
  ctx.lineWidth = 2.5
  ctx.strokeRect(32, 32, w - 64, h - 64)

  addConcreteGrain(ctx, w, h, 0.048, opts.seed || 7)

  // Carved stone calligraphy lettering (crisp single-weight STXingkai — avoids faux-bold stroke bleeding!)
  const chars = [...text]
  const fontSize = chars.length <= 3 ? 148 : 100
  ctx.font = `${fontSize}px "STXingkai", "华文行楷", "STKaiti", "KaiTi", "Noto Serif SC", serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  const padX = chars.length <= 3 ? 215 : 112
  const stepX = chars.length > 1 ? (w - padX * 2) / (chars.length - 1) : 0
  const cy = h * 0.51

  // Subtle lower-right carved bevel light edge
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)'
  chars.forEach((ch, i) => ctx.fillText(ch, padX + i * stepX + 1.5, cy + 1.8))

  // Crisp deeply chiseled USTC slate-blue enamel inlay
  ctx.fillStyle = '#1b3b68'
  chars.forEach((ch, i) => ctx.fillText(ch, padX + i * stepX, cy))

  return c
}

// Simplified accurate equirectangular [lon, lat] continent polygons (degrees: lon -180..180, lat -90..90)
const CONTINENTS = [
  // Eurasia (simplified recognizable silhouette)
  [[-10,36],[-9,43],[-2,43],[2,51],[9,55],[11,59],[18,65],[28,70],[45,67],[65,69],[95,74],[130,72],[165,67],[175,62],[158,52],[140,46],[132,42],[127,36],[122,38],[122,31],[118,24],[109,20],[105,10],[100,14],[97,18],[91,22],[83,16],[77,8],[72,20],[62,25],[50,30],[44,12],[36,20],[32,31],[36,36],[26,38],[22,38],[16,40],[12,44],[5,43],[-2,36]],
  // Africa
  [[-17,15],[-15,24],[-8,33],[4,37],[11,36],[20,33],[32,31],[39,20],[44,12],[51,11],[43,1],[40,-10],[35,-24],[28,-33],[18,-34],[14,-22],[11,-8],[6,4],[-5,5],[-14,10]],
  // Madagascar
  [[44,-25],[48,-24],[50,-14],[47,-13],[44,-18]],
  // North America
  [[-168,65],[-160,70],[-130,70],[-105,68],[-82,63],[-66,58],[-55,51],[-64,45],[-70,42],[-75,35],[-81,25],[-85,30],[-92,29],[-97,22],[-92,18],[-86,15],[-83,9],[-79,8],[-84,12],[-94,16],[-105,21],[-114,32],[-120,35],[-124,42],[-126,50],[-137,59],[-152,60],[-165,55]],
  // Greenland
  [[-55,60],[-40,65],[-22,74],[-20,82],[-42,83],[-60,78],[-56,69]],
  // South America
  [[-79,9],[-72,11],[-61,9],[-50,0],[-35,-6],[-38,-14],[-42,-22],[-52,-32],[-63,-42],[-67,-54],[-73,-52],[-75,-42],[-72,-30],[-72,-18],[-80,-4],[-78,2]],
  // Australia
  [[114,-22],[122,-16],[132,-12],[142,-11],[148,-20],[153,-28],[149,-37],[138,-35],[128,-33],[116,-34],[113,-27]],
  // Japan (stylized)
  [[130,31],[134,34],[140,36],[142,41],[145,44],[140,42],[136,36],[131,33]],
  // UK & Ireland
  [[-6,50],[2,51],[1,55],[-4,58],[-7,55]],
  // Indonesia / SE Asia islands
  [[96,5],[104,-5],[106,-6],[99,0]],
  [[109,1],[117,6],[118,-2],[112,-3]],
  // Antarctica rim
  [[-180,-70],[-120,-73],[-60,-66],[-10,-72],[40,-69],[95,-67],[150,-70],[180,-70],[180,-90],[-180,-90]]
]

function lonLatToXY(lon, lat, w, h) {
  return [((lon + 180) / 360) * w, ((90 - lat) / 180) * h]
}

export function renderGlobeCanvases() {
  const w = 2048, h = 1024
  const cCol = document.createElement('canvas')
  cCol.width = w; cCol.height = h
  const ctx = cCol.getContext('2d')

  const cBmp = document.createElement('canvas')
  cBmp.width = w; cBmp.height = h
  const btx = cBmp.getContext('2d')

  // Base ocean concrete (slightly cooler & recessed)
  ctx.fillStyle = '#d9dfe6'
  ctx.fillRect(0, 0, w, h)
  btx.fillStyle = 'rgb(138,138,138)'
  btx.fillRect(0, 0, w, h)

  // Engraved latitude & longitude panel grooves (every 30 deg + equator!)
  const drawGrid = (target, stroke, lw, eqLw) => {
    target.strokeStyle = stroke
    for (let lon = -180; lon <= 180; lon += 30) {
      const [x] = lonLatToXY(lon, 0, w, h)
      target.lineWidth = lw
      target.beginPath(); target.moveTo(x, 0); target.lineTo(x, h); target.stroke()
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      const [, y] = lonLatToXY(0, lat, w, h)
      target.lineWidth = lat === 0 ? eqLw : lw
      target.beginPath(); target.moveTo(0, y); target.lineTo(w, y); target.stroke()
    }
  }
  drawGrid(ctx, 'rgba(105, 118, 134, 0.58)', 2.4, 4.6)
  drawGrid(btx, 'rgb(52,52,52)', 3.2, 6.0)

  // Draw raised white-concrete continents with crisp carved coastlines
  for (const poly of CONTINENTS) {
    const trace = target => {
      target.beginPath()
      poly.forEach(([lon, lat], i) => {
        const [x, y] = lonLatToXY(lon, lat, w, h)
        if (i === 0) target.moveTo(x, y)
        else target.lineTo(x, y)
      })
      target.closePath()
    }

    // Color map: raised matte white-concrete landmass + crisp recessed coastline stroke
    trace(ctx)
    ctx.fillStyle = '#f2f4f6'
    ctx.fill()
    ctx.lineWidth = 4.2
    ctx.strokeStyle = '#6c7988'
    ctx.stroke()

    // Subtle interior topographic hatch contour on larger continents
    if (poly.length > 8) {
      trace(ctx)
      ctx.save()
      ctx.clip()
      ctx.strokeStyle = 'rgba(110, 125, 142, 0.28)'
      ctx.lineWidth = 1.8
      for (let lat = -60; lat <= 75; lat += 15) {
        const [, y] = lonLatToXY(0, lat, w, h)
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke()
      }
      ctx.restore()
    }

    // Bump map: bright raised continent + deep carved coastline ditch
    trace(btx)
    btx.fillStyle = 'rgb(248,248,248)'
    btx.fill()
    btx.lineWidth = 5.5
    btx.strokeStyle = 'rgb(44,44,44)'
    btx.stroke()
  }

  // Subtle cast-concrete mineral grain across color & bump
  addConcreteGrain(ctx, w, h, 0.042, 19)
  addConcreteGrain(btx, w, h, 0.06, 23)

  return { globeColor: cCol, globeBump: cBmp }
}
