import { Painter } from './render'
import { Editor, loadSetting } from './editor'
import { Interface } from './ui'
const boot = document.getElementById('boot')
const canvas = document.querySelector('canvas')
if (!canvas.getContext('webgl2', { powerPreference: 'high-performance', alpha: false, antialias: false })) {
  boot.querySelector('p').textContent =
    '当前窗口无法启动 WebGL 2。请在 Chrome 或 Edge 中启用图形加速，重启浏览器后再打开铃溪谷。'
} else {
  start()
}
function start() {
  const art = new Painter(canvas)
  const eco = /Intel|AMD Radeon\(TM\) Graphics|SwiftShader|llvmpipe/i.test(
    (() => {
      const gl = art.renderer.getContext(),
        ext = gl.getExtension('WEBGL_debug_renderer_info')
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ''
    })()
  )
  let detail = loadSetting('quality', eco ? 0 : 2)
  function resize(quality = detail) {
    detail = quality
    const ratio = Math.min(
      devicePixelRatio || 1,
      [1100, 1860, 2800][quality] / innerWidth,
      [750, 1190, 1720][quality] / innerHeight
    )
    art.resize(innerWidth * ratio, innerHeight * ratio, quality)
  }
  resize()
  const editor = new Editor(art, canvas)
  new Interface(editor, detail, resize)
  art.u.bokeh.value = loadSetting('bokeh', 1.23)
  window.addEventListener('resize', () => resize())
  let last = performance.now()
  function tick() {
    const now = performance.now(),
      dt = Math.min(0.089, (now - last) / 1000)
    last = now
    if (!editor.capture) editor.tick(dt)
    requestAnimationFrame(tick)
  }
  tick()
  window.bell = editor
  boot.remove()
}
