import { v, at, sin, cos, tau, max, clamp } from './math'
import { roofRise, baseHeight } from './houses'
import { wallFrame } from './walls'
import { dimensions, isBuilding } from './themes'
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
    this.grips = []
    this.arc = []
    this.controls = document.createElementNS(NS, 'g')
    this.controls.setAttribute('class', 'controls')
    overlay.append(this.controls)
  }
  reset() {
    this.target = null
    this.last = -1
    this.pinned = null
    this.px = this.py = null
    this.hide()
  }
  hit(x, y, ring = true) {
    if (this.editor.mode !== 'adjust' || this.overlay.style.display === 'none') return null
    let best = 18.5,
      item = null
    for (const g of this.grips) {
      const d = Math.hypot(x - g.x, y - g.y)
      if (g.kind === 'remove' ? Math.abs(x - g.x) < 29 && Math.abs(y - g.y) < 14 : d < best) {
        best = d
        item = g
      }
    }
    if (item || !ring) return item
    for (const q of this.arc)
      if (Math.hypot(q.x - x, q.y - y) < 7.5) return this.grips.find((g) => g.kind === 'rotate')
    return null
  }
  controlsFor(o, pt, top, tower) {
    const e = this.editor,
      p = e.pointer,
      cam = e.cur
    const origin = e.project(pt(0, 0, 0.088))
    const front = Math.cos(o.a - cam.yaw) > 0 ? 1 : -1
    const directions = {
      height: '高度',
      width: tower ? '直径' : '宽度',
      depth: '进深',
      move: '搬动',
      rotate: '旋转',
    }
    let stems = ''
    const to = (kind, start, tip, len = 27) => {
      const a = e.project(start),
        b = e.project(tip)
      const dx = b.x - a.x,
        dy = b.y - a.y,
        d = Math.hypot(dx, dy) || 1
      let x = a.x + (dx / d) * len,
        y = a.y + (dy / d) * len
      // Keep the active handles within reach at the edges of the viewport.
      x = clamp(x, 18, innerWidth - 18)
      y = clamp(y, 77, innerHeight - 194)
      for (const other of this.grips)
        if (Math.hypot(x - other.x, y - other.y) < 31) y += y > other.y ? 34 : -34
      this.grips.push({ kind, x, y, dx: dx / d, dy: dy / d, d: max(14, d), id: o.id, origin })
      if (len > 0) stems += 'M' + a.x + ' ' + a.y + ' L' + x + ' ' + y
    }
    to('height', pt(0, 0, top + 0.139), pt(0, 0, top + 1.139), 31)
    for (const sign of [-1, 1]) {
      const L = sign * o.w * 0.5
      to('width', pt(L, 0, o.h * 0.563), pt(L + sign, 0, o.h * 0.563))
    }
    if (!tower) {
      const off = o.w * 0.275 * (sin(cam.yaw - o.a) > 0.36 ? -1 : 1)
      to(
        'depth',
        pt(off, front * o.d * 0.5, o.h * 0.286),
        pt(off, front * (o.d * 0.5 + 1), o.h * 0.286),
        29
      )
    }
    const rad = Math.hypot(o.w, tower ? 0 : o.d) * 0.5 + clamp(cam.distance * 0.015, 0.235, 0.68)
    const ring = (a) => pt(rad * sin(a + cam.yaw - o.a), rad * cos(a + cam.yaw - o.a), 0.093)
    for (let i = 0; i <= 102; i++) this.arc.push(e.project(ring((i / 102 - 0.5) * 3.86)))
    const move = ring(0)
    to('move', move, move, 0)
    to('rotate', ring(1.073), ring(1.073), 0)
    const cap = this.grips[0]
    const flip = cap.x > innerWidth - 132 ? -1 : 1
    const remove = { kind: 'remove', id: o.id, x: cap.x + flip * 101, y: Math.max(88, cap.y - 36) }
    this.grips.push(remove)
    const active = e.gesture?.grip || this.hit(p.x, p.y)
    const hovered = this.grips.find((h) => h.kind === active?.kind && Math.hypot(h.x - p.x, h.y - p.y) < 19)
    let markup =
      '<path class="leaders" d="' +
      stems +
      '"/><path class="orbit" d="' +
      this.arc.map((pt, i) => (i ? 'L' : 'M') + pt.x + ' ' + pt.y).join('') +
      '"/>'
    for (const h of this.grips) {
      if (h.kind === 'remove') {
        markup +=
          '<g data-grip="remove" class="remove ' +
          (active === h ? 'hot' : '') +
          '" transform="translate(' +
          h.x +
          ' ' +
          h.y +
          ')"><rect x="-28" y="-13" width="56" height="26" rx="13"/><text y="4.3" text-anchor="middle">拆除</text></g>'
        continue
      }
      const hot = hovered === h || e.gesture?.grip?.kind === h.kind
      const angle = (Math.atan2(h.dy, h.dx) * 180) / Math.PI
      const glyph =
        h.kind === 'move'
          ? 'M-8 0H8M0 -8V8M-5 -3L-8 0L-5 3M5 -3L8 0L5 3M-3 -5L0 -8L3 -5M-3 5L0 8L3 5'
          : h.kind === 'rotate'
            ? 'M6 -2a6.3 6.3 0 1 0 0 5M6 -7V-2H1'
            : 'M-7 0H7M-3 -4L-7 0L-3 4M3 -4L7 0L3 4'
      markup +=
        '<g data-grip="' +
        h.kind +
        '" transform="translate(' +
        h.x +
        ' ' +
        h.y +
        ')" class="knob ' +
        h.kind +
        (hot ? ' hot' : '') +
        '"><circle r="' +
        (hot ? 15 : 12.7) +
        '"/><path d="' +
        glyph +
        '" transform="rotate(' +
        (h.kind === 'rotate' || h.kind === 'move' ? 0 : angle) +
        ')"/></g>'
    }
    if (this.previous !== markup) {
      this.previous = markup
      this.controls.innerHTML = markup
    }
    const hint = active ? directions[active.kind] : ''
    if (!e.gesture) e.canvas.style.cursor = active ? 'grab' : ''
    const text =
      active?.kind === 'remove'
        ? '点击拆除'
        : active?.kind === 'rotate'
          ? '旋转 ' + (Math.round((o.a * 180) / Math.PI) % 360) + '°'
          : active?.kind === 'move'
            ? '拖动底座'
            : active
              ? hint +
                '  ' +
                (active.kind === 'height' ? o.h : active.kind === 'width' ? o.w : o.d).toFixed(2)
              : (tower ? '径 ' : '宽 ') + o.w.toFixed(1) + '　高 ' + o.h.toFixed(1)
    return { tag: this.grips[0], text }
  }
  previewRemoval(hit) {
    const e = this.editor,
      q = e.pointer
    this.grips = []
    this.arc = []
    this.controls.style.display = 'none'
    if (!hit) {
      this.hide()
      return
    }
    this.overlay.classList.add('erasing')
    this.overlay.style.display = 'block'
    this.tag.style.display = ''
    this.tag.lastElementChild.textContent =
      (e.label(
        hit.type === 'path' && hit.pair.o.stone
          ? 'paving'
          : hit.type === 'fence' && hit.pair.o.bamboo
            ? 'bamboo'
            : hit.type
      ) || '摆件') + (hit.hard ? ' · 点拆' : hit.radius ? ' · 局部擦除' : ' · 拖擦')
    this.tag.setAttribute(
      'transform',
      'translate(' +
        clamp(q.x + 53, 61, innerWidth - 62) +
        ' ' +
        clamp(q.y - 36, 79, innerHeight - 176) +
        ')'
    )
    this.arrows.setAttribute('d', '')
    // The shader outlines visible pixels, even leaves in front of a house.
    // For dirt paths the affected geometry is a patch of the terrain.
    e.art.picker.selected = hit
    let scope = ''
    if (hit.radius) {
      const p = hit.point
      const raised = p.y - e.field.at(p.x, p.z) > 0.128
      for (let i = 0; i < 48; i++) {
        const a = (tau * i) / 48,
          x = p.x + cos(a) * hit.radius,
          z = p.z + sin(a) * hit.radius
        const b = e.project(v(x, raised ? p.y : max(0, e.field.at(x, z)) + 0.021, z))
        scope += (i ? 'L' : 'M') + b.x.toFixed(1) + ' ' + b.y.toFixed(1)
      }
      scope += 'Z'
    }
    this.shape.setAttribute('d', scope)
  }
  update() {
    const e = this.editor,
      g = e.gesture,
      p = e.pointer
    if (e.mode === 'erase' && !this.ui.hidden && !e.capture) {
      this.previewRemoval(e.eraser.hover)
      return
    }
    this.overlay.classList.remove('erasing')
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
      building = isBuilding(e.mode)
    const iswall = ['wall', 'fence', 'bamboo'].includes(e.mode)
    if (!building && !adjusting && !iswall) {
      this.hide()
      return
    }
    let house = g?.o,
      a = e.cur.yaw + e.rotation
    if (!g && adjusting) {
      if (
        e.simTime - this.last > 0.053 &&
        !this.hit(p.x, p.y) &&
        !this.pinned &&
        (this.px !== p.x || this.py !== p.y || e.moved)
      ) {
        this.px = p.x
        this.py = p.y
        const b = e.pick(p.x, p.y, ['buildings'])
        if (b) this.target = b.o
        else if (
          !this.grips.length ||
          this.grips.every((h) => Math.hypot(h.x - p.x, h.y - p.y) > Math.max(112, innerHeight * 0.16))
        )
          this.target = null
        this.last = e.simTime
      }
      house = e.garden.items.get(this.pinned || this.target?.id)?.o
      if (!house) {
        this.hide()
        return
      }
    }
    this.grips = []
    this.arc = []
    this.controls.style.display = adjusting ? '' : 'none'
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

        house = {
          x: pos.x,
          z: pos.z,
          a,
          ...dimensions(e.mode),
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
      if (adjusting) {
        const set = this.controlsFor(o, pt, height, tower)
        tag = set.tag
        label = set.text
      } else if (g) {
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
          clamp(tag.y - (adjusting ? 36 : 24), 28, innerHeight - 30) +
          ')'
      )
      this.tag.lastElementChild.textContent = label
    }
    this.overlay.style.display = 'block'
  }
  hide() {
    this.grips = []
    this.arc = []
    if (!this.editor.gesture && this.editor.canvas.style.cursor === 'grab')
      this.editor.canvas.style.cursor = ''
    this.overlay.style.display = 'none'
  }
}
