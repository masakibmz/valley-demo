import { v, dist, clamp, nearest, tween, max, min, point } from './math'

// Intersect the displayed sample line with a circular brush. Each surviving
// component gets its own path. Work in the same coordinates as stairs and decks.
export function cutLine(nodes, p, r) {
  const out = []
  let part = []
  const append = (q) => {
    if (!part.length || dist(part.at(-1), q) > 0.003) part.push(point(q.x, q.z))
  }
  const push = () => {
    if (part.length > 1 && part.some((a) => dist(part[0], a) > 0.103)) out.push(part)
    part = []
  }
  let change = false
  for (let i = 1; i < nodes.length; i++) {
    const a = nodes[i - 1],
      b = nodes[i],
      dx = b.x - a.x,
      dz = b.z - a.z
    const l = dx * dx + dz * dz
    if (l < 1e-10) continue
    const ax = a.x - p.x,
      az = a.z - p.z
    const t = -(ax * dx + az * dz) / l
    const delta = t * t - (ax * ax + az * az - r * r) / l
    if (delta <= 0) {
      append(a)
      append(b)
      continue
    }
    const span = Math.sqrt(delta),
      s = clamp(t - span),
      e = clamp(t + span)
    if (e - s < 1e-6) {
      append(a)
      append(b)
      continue
    }
    change = true
    if (s > 0) {
      append(a)
      append(tween(a, b, s))
    }
    push()
    if (e < 1) {
      append(tween(a, b, e))
      append(b)
    }
  }
  push()
  return change ? out : null
}
export class Eraser {
  constructor(e) {
    this.e = e
    this.hover = null
    this.last = -1
    this.x = -1
    this.y = -1
  }
  clear() {
    this.hover = null
    this.last = -1
    this.e.art.picker.selected = null
  }
  aim(x, y) {
    const e = this.e
    const ground = e.ground(x, y)
    let hit = e.art.picker.pick(e, x, y)
    if (hit && ground && hit.distance > ground.distanceTo(e.art.camera.position) + 0.154) hit = null
    if (!hit && ground) {
      let best = Infinity,
        pair
      for (const path of e.garden.paths) {
        for (let i = 1; i < path.nodes.length; i++) {
          const a = path.nodes[i - 1],
            b = path.nodes[i]
          if (a.deck && b.deck) continue
          const d = dist(nearest(ground, a, b), ground)
          if (d < path.w * 0.554 + 0.054 && d < best) {
            pair = e.garden.items.get(path.id)
            best = d
          }
        }
      }
      if (pair) hit = { pair, point: ground, distance: ground.distanceTo(e.art.camera.position) }
    }
    if (!hit) return null
    const { o, layer } = hit.pair
    const hard = layer === 'walls' || layer === 'buildings'
    const type = layer === 'walls' ? (o.fence ? 'fence' : 'wall') : layer === 'paths' ? 'path' : o.type
    const radius = type === 'path' ? max(o.w * 0.57 + 0.045, e.sizes.erase) : null
    return { ...hit, hard, type, radius }
  }
  update() {
    const e = this.e,
      p = e.pointer,
      g = e.gesture
    if (e.mode !== 'erase' || !p.in || e.ui?.hidden || e.capture || (g && g.kind !== 'erase')) {
      if (this.hover) this.clear()
      return
    }
    if (g?.begin?.hard) {
      this.hover = g.dragged ? null : g.begin
    } else if (
      this.last < 0 ||
      (e.simTime - this.last > 0.038 &&
        (e.moved || p.x !== this.x || p.y !== this.y || e.simTime - this.last > 0.241))
    ) {
      const target = this.aim(p.x, p.y)
      this.hover = g && target?.hard ? null : target
      this.last = e.simTime
      this.x = p.x
      this.y = p.y
    }
    e.art.picker.selected = this.hover
    if (this.hover) e.art.u.brush.value.z = -1
  }
  start(g, x, y) {
    const first = this.aim(x, y)
    g.begin = first
    g.dragged = false
    g.changed = false
    g.probe = { x, y }
    g.pending = []
    if (first && !first.hard) this.apply(g, first)
    else this.hover = first
    g.dirty = false
  }
  drag(g, x, y) {
    if (Math.hypot(x - g.startX, y - g.startY) > 6) g.dragged = true
    if (g.begin?.hard) return
    const a = g.probe
    const len = Math.hypot(x - a.x, y - a.y)
    if (len < 3) return
    const n = min(32, Math.ceil(len / 16))
    for (let i = 1; i <= n; i++)
      g.pending.push({ x: a.x + ((x - a.x) * i) / n, y: a.y + ((y - a.y) * i) / n })
    g.probe = { x, y }
  }
  consume(g) {
    if (g.begin?.hard || !g.pending.length) return
    let pathsChanged = false
    for (const q of g.pending) {
      const hit = this.aim(q.x, q.y)
      if (!hit || hit.hard) continue
      if (this.apply(g, hit) && hit.type === 'path') pathsChanged = true
    }
    g.pending.length = 0
    if (pathsChanged) this.e.garden.refreshCuts()
  }
  apply(g, hit) {
    const { pair, point: p, type, radius } = hit,
      { o, layer } = pair,
      e = this.e
    if (!e.garden.items.has(o.id)) return false
    if (type === 'path') {
      const path = e.garden.paths.find((q) => q.id === o.id)
      if (!path) return false
      const parts = cutLine(path.nodes, p, radius)
      if (!parts) return false
      e.garden.split(path, o, parts)
      if (!g.pending.length) e.garden.refreshCuts()
    } else {
      e.map[layer] = e.map[layer].filter((q) => q.id !== o.id)
      e.garden.retire(pair, p)
    }
    const material =
      layer === 'trees'
        ? 'leaf'
        : type === 'wall' || type === 'path' || layer === 'buildings'
          ? 'stone'
          : 'wood'
    const size = o.w || o.s || o.h || 0.79
    const pos = layer === 'walls' || type === 'path' ? p : v(o.x, e.garden.sample(o) + 0.18, o.z)
    e.air.debris(pos, material, min(4.3, size), layer === 'buildings')
    const metal =
      ['vending', 'streetlamp', 'bicycle', 'post'].includes(type) ||
      (type === 'fence' && e.map.theme === 'harukawa' && !o.bamboo)
    const timbers = ['mill', 'pavilion', 'machiya'].includes(type)
    e.audio.demolish(
      metal ? 'metal' : timbers ? 'wood' : material,
      size,
      e.audio.panAt(e.project(pos).x, innerWidth)
    )
    g.changed = true
    this.clear()
    return true
  }
  finish(g, x, y) {
    this.drag(g, x, y)
    this.consume(g)
    if (g.begin?.hard && !g.dragged) {
      const q = this.aim(x, y)
      if (q && q.pair.o.id === g.begin.pair.o.id) this.apply(g, g.begin)
    }
    this.commit(g)
  }
  removeBuilding(id) {
    const e = this.e,
      pair = e.garden.items.get(id)
    if (e.gesture || !pair || !pair.obj.visible || pair.layer !== 'buildings') return
    const g = { before: JSON.stringify(e.map) }
    this.apply(g, { pair, type: pair.o.type, point: pair.obj.position.clone() })
    this.commit(g)
  }
  commit(g) {
    const e = this.e
    this.clear()
    if (!g.changed) return
    e.garden.rebuild(e.map)
    e.ui?.handles.reset()
    e.record(g.before)
  }
}
