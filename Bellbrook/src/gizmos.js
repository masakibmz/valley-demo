import { v, at, sin, cos, tau, max, clamp } from './math'
import { roofRise, baseHeight } from './houses'
import { wallFrame } from './walls'
const NS = 'http://www.w3.org/2000/svg'
// Project the real, editable outline. Strokes stay a constant pixel width at every zoom level.
export class Handles {
  constructor(e, ui) {
    this.editor = e
    this.ui = ui
    let overlay = (this.overlay = document.createElementNS(NS, 'svg'))
    overlay.setAttribute('class', 'handles hud')
    overlay.setAttribute('aria-hidden', 'true')
    overlay.innerHTML = `<path class="outline"/><path class="arrows"/><g><rect x="-55" y="-13" width="110" height="26" rx="13" fill="#493622c9"/><text text-anchor="middle" fill="#fff9e9" y="4.4" font-size="12"/></g>`
    ui.root.prepend(overlay)
    this.shape = overlay.children[0]
    this.arrows = overlay.children[1]
    this.tag = overlay.querySelector('g')
    this.last = -1
  }
  update() {
    const e = this.editor,
      g = e.gesture,
      p = e.pointer
    if (
      e.capture ||
      this.ui.hidden ||
      !p.in ||
      (g && !g.start) ||
      (e.tool !== 'build' && e.tool !== 'road')
    ) {
      this.hide()
      return
    }
    const adjusting = e.mode === 'adjust',
      building = e.mode === 'house' || e.mode === 'tower'
    const iswall = e.mode === 'wall' || e.mode === 'fence'
    if (!building && !adjusting && !iswall) {
      this.hide()
      return
    }
    let house = g?.o,
      a = e.cur.yaw + e.rotation
    if (!g && adjusting) {
      if (e.simTime - this.last > 0.054) {
        this.target = e.pick(p.x, p.y, ['buildings'])?.o
        this.last = e.simTime
      }
      house = this.target
      if (!house) {
        this.hide()
        return
      }
    }
    let floor = 0,
      outline = '',
      arrows = '',
      label = '',
      tag
    const path = (arr, end = false) =>
      arr
        .map((q, i) => {
          const r = e.project(q)
          return (i ? 'L' : 'M') + r.x.toFixed(1) + ' ' + r.y.toFixed(1)
        })
        .join('') + (end ? 'Z' : '')
    const arrow = (a, b) => {
      const A = e.project(a),
        B = e.project(b),
        c = Math.atan2(B.y - A.y, B.x - A.x)
      const P = (q, len) => [B.x - len * cos(c + q), B.y - len * sin(c + q)].join(' ')
      return (
        'M' +
        A.x +
        ' ' +
        A.y +
        'L' +
        B.x +
        ' ' +
        B.y +
        'M' +
        P(0.574, 8.2) +
        'L' +
        B.x +
        ' ' +
        B.y +
        'L' +
        P(-0.574, 8.2)
      )
    }
    if (iswall) {
      if (!g) {
        this.hide()
        return
      }
      const frame = wallFrame(house)
      const line = frame.nodes.map((q) => v(q.x, e.field.at(q.x, q.z) + house.h + 0.301, q.z))
      outline = path(line)
      arrows = arrow(line.at(-2), line.at(-1))
      label = (g.snap ? '已吸附　' : '长度　') + frame.w.toFixed(1)
      tag = e.project(line.at(-1))
    } else {
      if (!house) {
        let pos = e.ground(p.x, p.y)
        if (!pos) {
          this.hide()
          return
        }
        let tower = e.mode === 'tower'
        house = {
          x: pos.x,
          z: pos.z,
          a,
          w: tower ? 2.12 : 3.33,
          d: tower ? 2.12 : 2.44,
          h: tower ? 3.91 : 2.348,
          type: e.mode,
        }
      }
      const o = house,
        tower = o.type === 'tower',
        height = o.h + roofRise(o)
      floor = baseHeight(o, e.field)
      const pt = (x, z, dy) => {
        const q = at(o, x, z)
        return v(q.x, dy === undefined ? max(0, e.field.at(q.x, q.z)) + 0.044 : floor + dy, q.z)
      }
      const box = (dh, margin) => {
        if (tower)
          return Array.from({ length: 38 }, (_, i) =>
            pt((o.w / 2 + margin) * sin((tau * i) / 38), (o.w / 2 + margin) * cos((tau * i) / 38), dh)
          )
        const d = o.d * 0.5 + margin,
          w = o.w * 0.5 + margin
        let arr = []
        for (let i = 0; i < 8; i++) arr.push(pt(-w + i * w * 0.25, -d, dh))
        for (let i = 0; i < 8; i++) arr.push(pt(w, -d + i * d * 0.25, dh))
        for (let i = 0; i < 8; i++) arr.push(pt(w - i * w * 0.25, d, dh))
        for (let i = 0; i < 8; i++) arr.push(pt(-w, d - i * d * 0.25, dh))
        return arr
      }
      outline = path(box(undefined, 0.124), true)
      if (g || adjusting) {
        outline += path(box(o.h, 0.153), true)
        const len = clamp(0.043 * e.cur.distance, 0.431, 1.42)
        arrows += arrow(pt(0, 0, height + 0.292), pt(0, 0, height + 0.292 + len))
        for (let s of [-1, 1])
          arrows += arrow(pt(s * o.w * 0.5, 0, o.h * 0.59), pt(s * (o.w * 0.5 + len), 0, o.h * 0.59))
        tag = e.project(pt(0, 0, height + 0.29 + len))
        label = (tower ? '径 ' : '宽 ') + o.w.toFixed(1) + '　高 ' + o.h.toFixed(1)
      } else arrows += arrow(pt(0, o.d * 0.5), pt(0, o.d * 0.5 + 0.681))
    }
    this.shape.setAttribute('d', outline)
    this.arrows.setAttribute('d', arrows)
    this.tag.style.display = label ? '' : 'none'
    if (label) {
      this.tag.setAttribute(
        'transform',
        'translate(' +
          clamp(tag.x, 62, innerWidth - 62) +
          ',' +
          clamp(tag.y - 24, 24, innerHeight - 30) +
          ')'
      )
      this.tag.lastElementChild.textContent = label
    }
    this.overlay.style.display = 'block'
  }
  hide() {
    this.overlay.style.display = 'none'
  }
}
