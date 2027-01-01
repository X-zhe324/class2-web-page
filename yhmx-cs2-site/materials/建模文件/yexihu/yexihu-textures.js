// Procedural CanvasTexture sign generators for USTC Yexi Lake (也西湖):
// 1. Front cutaway plinth white stone nameplate: "也 西 湖"
// 2. Yixin Pavilion front eave wood-stone plaque: "一 心 亭"

function addStoneGrain(ctx, w, h, alpha = 0.036, seed = 17) {
  let s = seed >>> 0
  const rnd = () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296 }
  ctx.save()
  for (let i = 0; i < 1600; i++) {
    const x = rnd() * w
    const y = rnd() * h
    const r = 0.8 + rnd() * 2.0
    ctx.fillStyle = rnd() > 0.5 ? `rgba(255,255,255,${alpha * 0.85})` : `rgba(105,120,136,${alpha})`
    ctx.fillRect(x, y, r, r)
  }
  ctx.restore()
}

export function renderLakePlaque() {
  const w = 1024, h = 256
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const ctx = c.getContext('2d')

  const bg = ctx.createLinearGradient(0, 0, 0, h)
  bg.addColorStop(0, '#f4f6f8')
  bg.addColorStop(1, '#e2e7ec')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  ctx.strokeStyle = 'rgba(120, 134, 150, 0.45)'
  ctx.lineWidth = 4
  ctx.strokeRect(16, 16, w - 32, h - 32)
  ctx.strokeStyle = 'rgba(30, 111, 235, 0.65)'
  ctx.lineWidth = 2.5
  ctx.strokeRect(28, 28, w - 56, h - 56)

  addStoneGrain(ctx, w, h, 0.04, 17)

  const chars = ['也', '西', '湖']
  ctx.font = '156px "STXingkai", "华文行楷", "STKaiti", "KaiTi", "Noto Serif SC", serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const padX = 215
  const stepX = (w - padX * 2) / 2
  const cy = h * 0.52

  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  chars.forEach((ch, i) => ctx.fillText(ch, padX + i * stepX + 1.5, cy + 1.8))
  ctx.fillStyle = '#12366b'
  chars.forEach((ch, i) => ctx.fillText(ch, padX + i * stepX, cy))

  return c
}

export function renderPavilionPlaque() {
  const w = 512, h = 160
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const ctx = c.getContext('2d')

  const bg = ctx.createLinearGradient(0, 0, 0, h)
  bg.addColorStop(0, '#f2ede1')
  bg.addColorStop(1, '#dfd6c4')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  ctx.strokeStyle = '#5a4e40'
  ctx.lineWidth = 6
  ctx.strokeRect(10, 10, w - 20, h - 20)
  ctx.strokeStyle = 'rgba(30, 111, 235, 0.35)'
  ctx.lineWidth = 2
  ctx.strokeRect(19, 19, w - 38, h - 38)

  const chars = ['一', '心', '亭']
  ctx.font = '88px "STXingkai", "华文行楷", "STKaiti", "KaiTi", "Noto Serif SC", serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const padX = 115
  const stepX = (w - padX * 2) / 2
  const cy = h * 0.52

  ctx.fillStyle = '#1f2833'
  chars.forEach((ch, i) => ctx.fillText(ch, padX + i * stepX, cy))

  return c
}
