// High-resolution crimson calligraphy "中国科学技术大学" CanvasTexture generator for USTC Old North Gate
export function renderGateSignCanvas() {
  const c = document.createElement('canvas')
  c.width = 2048
  c.height = 256
  const ctx = c.getContext('2d')
  ctx.clearRect(0, 0, c.width, c.height)

  const text = '中国科学技术大学'
  const chars = [...text]
  ctx.font = 'bold 148px "STXingkai", "华文行楷", "FZShuTi", "STKaiti", "KaiTi", serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  const startX = 190
  const endX = 1858
  const stepX = (endX - startX) / (chars.length - 1)
  const midY = 136

  // Subtle architectural wall drop-shadow giving realistic raised-plaque depth from a pure CanvasTexture
  ctx.save()
  ctx.shadowColor = 'rgba(58, 12, 14, 0.42)'
  ctx.shadowOffsetX = 3
  ctx.shadowOffsetY = 6
  ctx.shadowBlur = 7
  ctx.fillStyle = '#8e1218'
  chars.forEach((ch, i) => ctx.fillText(ch, startX + i * stepX, midY))
  ctx.restore()

  // Rich crimson lacquer gradient face
  const grad = ctx.createLinearGradient(0, 56, 0, 206)
  grad.addColorStop(0, '#d92830')
  grad.addColorStop(0.45, '#be1a22')
  grad.addColorStop(1, '#8c1016')
  ctx.fillStyle = grad
  chars.forEach((ch, i) => ctx.fillText(ch, startX + i * stepX, midY))

  // Razor-thin upper stroke thickness/gloss edge
  ctx.lineWidth = 1.6
  ctx.strokeStyle = 'rgba(255, 196, 190, 0.34)'
  chars.forEach((ch, i) => ctx.strokeText(ch, startX + i * stepX, midY - 1))

  return c
}
