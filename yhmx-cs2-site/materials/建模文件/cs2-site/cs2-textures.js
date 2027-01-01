// Aggregates all 7 high-res CanvasTexture generators for the unified CS·2 YHMX site
import { renderGateSignCanvas } from '../gate/gate-textures.js'
import { renderPlaqueCanvas, renderGlobeCanvases } from '../ruziniu/ruziniu-textures.js'
import { renderLakePlaque, renderPavilionPlaque } from '../yexihu/yexihu-textures.js'

export async function buildAllCs2Textures(asBitmaps = true) {
  await document.fonts?.ready
  const { globeColor, globeBump } = renderGlobeCanvases()
  const raw = {
    gateSign: renderGateSignCanvas(),
    ruziniuFront: renderPlaqueCanvas('孺子牛', { seed: 11 }),
    ruziniuBack: renderPlaqueCanvas('七八级同学献', { seed: 29 }),
    globeColor,
    globeBump,
    yexihuLake: renderLakePlaque(),
    yexihuPavilion: renderPavilionPlaque()
  }
  if (!asBitmaps || typeof createImageBitmap !== 'function') return raw
  const entries = await Promise.all(
    Object.entries(raw).map(async ([k, c]) => {
      try {
        return [k, await createImageBitmap(c)]
      } catch {
        return [k, c]
      }
    })
  )
  return Object.fromEntries(entries)
}
