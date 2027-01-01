import { rendererFactory } from 'virtual:renderer'

function workerMain(api, key) {
  let engine
  self.onmessage = ({ data }) => {
    try {
      if (data.op === 'init') engine = api[key](data.canvas, m => self.postMessage(m), data.sky)
      else if (engine) engine[data.op](...data.args)
    } catch (err) {
      self.postMessage({ error: err.message })
    }
  }
}

function newCanvas() {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.visibility = 'hidden'
  return canvas
}

let engineModule
function mount(view, key, onLost, onMessage) {
  let canvas = newCanvas(), worker, objectUrl, local, dead = false, ready = false
  const last = new Map()
  function releaseWorker() {
    worker?.terminate()
    worker = null
    if (objectUrl) URL.revokeObjectURL(objectUrl)
    objectUrl = null
  }
  function fail() {
    if (dead) return
    dead = true
    releaseWorker()
    canvas.remove()
    view.dataset.renderer = 'still'
    onLost()
  }
  function report(message) {
    if (dead) return
    if (message === 'lost' || message.lost) { fail(); return }
    if (message.error) { fallbackToMain(); return }
    if (!ready && (message === 'ready' || message.frame)) {
      if (objectUrl) URL.revokeObjectURL(objectUrl)
      objectUrl = null
      ready = true
      canvas.style.visibility = 'visible'
      view.dataset.renderer = worker ? 'worker' : 'main'
    }
    onMessage(message)
  }
  function send(op, ...args) {
    if (dead) return
    if (['resize', 'setState', 'show', 'activate'].includes(op)) last.set(op, args)
    if (worker) {
      const transfer = []
      if (op === 'setTextures' && args[0] && typeof ImageBitmap === 'function') {
        for (const v of Object.values(args[0])) {
          if (v instanceof ImageBitmap) transfer.push(v)
        }
      }
      worker.postMessage({ op, args }, transfer)
    } else if (local) {
      try { local[op](...args) } catch { fail() }
    }
  }
  function fallbackToMain() {
    if (dead) return
    if (local || ready) { fail(); return }
    releaseWorker()
    const previous = canvas
    canvas = newCanvas()
    previous.replaceWith(canvas)
    try {
      engineModule ??= rendererFactory()
      local = engineModule[key](canvas, report)
      for (const op of ['resize', 'setState', 'show', 'activate']) {
        if (last.has(op)) local[op](...last.get(op))
      }
    } catch { fail() }
  }
  view.append(canvas)
  view.dataset.renderer = 'starting'
  if (typeof Worker === 'function' && typeof OffscreenCanvas === 'function' && canvas.transferControlToOffscreen) {
    try {
      const code = ['(', workerMain.toString(), ')((', rendererFactory.toString(), ')(),', JSON.stringify(key), ');']
      objectUrl = URL.createObjectURL(new Blob(code, { type: 'text/javascript' }))
      const thread = new Worker(objectUrl, { name: '孺子牛三维雕塑' })
      worker = thread
      worker.onmessage = e => { if (thread === worker) report(e.data) }
      worker.onerror = e => { e.preventDefault(); if (thread === worker) fallbackToMain() }
      const remote = canvas.transferControlToOffscreen()
      worker.postMessage({ op: 'init', canvas: remote }, [remote])
    } catch { fallbackToMain() }
  } else fallbackToMain()
  return { send, get dead() { return dead } }
}

window.FieldArchitecture = (view, onLost, onFrame) => mount(view, 'createDiorama', onLost, onFrame)
