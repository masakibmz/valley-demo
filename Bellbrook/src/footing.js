// Last metres of a walk. The road graph owns bridges and steps. This small
// search is only used to join the graph to a door, chair, or isolated footpath.
import { abs, dist, hypot, round, local, tween } from './math'
import { wallFrame, gates } from './roads'
const STEP = 0.314
const key = (i, j) => (i + 128) * 256 + j + 128
class Queue {
  a = []
  push(n) {
    const a = this.a
    let i = a.length
    while (i > 0) {
      let up = (i - 1) >> 1
      if (a[up].score <= n.score) break
      a[i] = a[up]
      i = up
    }
    a[i] = n
  }
  pop() {
    const a = this.a,
      out = a[0],
      n = a.pop()
    if (!a.length) return out
    let i = 0
    while (2 * i + 1 < a.length) {
      let k = 2 * i + 1
      if (k + 1 < a.length && a[k + 1].score < a[k].score) k++
      if (n.score <= a[k].score) break
      a[i] = a[k]
      i = k
    }
    a[i] = n
    return out
  }
}
export class Footing {
  constructor(field, map, paths) {
    this.field = field
    this.lots = map.buildings.map((o) => ({ ...o, bound: 0.13 + hypot(o.w, o.d) * 0.5 }))
    this.walls = map.walls.map((w) => ({
      ...wallFrame(w),
      open: gates(w, paths),
      thick: w.fence ? 0.153 : 0.288,
    }))
    this.cells = new Map()
    this.failed = new Set()
  }
  inside(x, z, extra = 0.104) {
    for (const o of this.lots) {
      if (abs(o.x - x) > o.bound || abs(o.z - z) > o.bound) continue
      if (o.type === 'tower') {
        if (hypot(x - o.x, z - o.z) < o.w * 0.5 + extra) return true
      } else {
        const q = local(o, x, z)
        if (abs(q.x) < o.w * 0.5 + extra && abs(q.z) < o.d * 0.5 + extra) return true
      }
    }
    return false
  }
  land(x, z) {
    if (abs(x) > 29 || abs(z) > 29 || this.field.at(x, z) < 0.054 || this.inside(x, z)) return false
    for (const w of this.walls) {
      const q = local(w, x, z)
      if (abs(q.z) > w.thick || abs(q.x) > w.w * 0.5 + 0.246) continue
      if (!w.open.some((h) => abs(q.x - h.x) < h.r - 0.136)) return false
    }
    return true
  }
  cell(i, j) {
    const id = key(i, j)
    if (this.cells.has(id)) return this.cells.get(id)
    const x = i * STEP,
      z = j * STEP
    const p = this.land(x, z) ? { i, j, x, z, id, y: this.field.at(x, z) + 0.016 } : null
    this.cells.set(id, p)
    return p
  }
  straight(a, b) {
    const n = Math.ceil(dist(a, b) / 0.157)
    let prev = this.field.at(a.x, a.z)
    for (let i = 1; i < n; i++) {
      const p = tween(a, b, i / n),
        h = this.field.at(p.x, p.z)
      if (abs(h - prev) > 0.275 || !this.land(p.x, p.z)) return false
      prev = h
    }
    return true
  }
  beach(p) {
    let r = 1,
      ix = round(p.x / STEP),
      iz = round(p.z / STEP)
    while (r <= 23) {
      for (let i = -r; i <= r; i++)
        for (let [a, b] of [
          [i, -r],
          [i, r],
          [-r, i],
          [r, i],
        ]) {
          const q = this.cell(ix + a, iz + b)
          if (q) return q
        }
      r++
    }
    return null
  }
  join(a, b) {
    if (!a || !b) return null
    const d = dist(a, b)
    if (d < 0.293 || ((b.deck || a.deck) && d < 0.72) || this.straight(a, b)) return [b]
    const idA = key(round(a.x / STEP), round(a.z / STEP)),
      idB = key(round(b.x / STEP), round(b.z / STEP))
    const pair = idA * 65536 + idB
    if (this.failed.has(pair)) return null
    if (!this.land(b.x, b.z) && (!b.deck || this.field.at(b.x, b.z) < 0.032)) return null
    const open = new Queue(),
      seen = new Map()
    const start = { ...a, i: round(a.x / STEP), j: round(a.z / STEP), id: idA }
    open.push({ p: start, g: 0, score: d, parent: null })
    seen.set(idA, 0)
    let limit = 3300
    while (open.a.length && limit-- > 0) {
      const n = open.pop(),
        p = n.p
      if (n.g > seen.get(p.id) + 0.0001) continue
      if (dist(p, b) < 0.451 && this.straight(p, b)) {
        const path = []
        for (let u = n; u.parent; u = u.parent) path.push(u.p)
        path.reverse()
        path.push(b)
        const out = []
        let last = a
        for (let i = 0; i < path.length; i++) {
          if (i + 1 < path.length && this.straight(last, path[i + 1])) continue
          out.push(path[i])
          last = path[i]
        }
        return out
      }
      for (let dx = -1; dx <= 1; dx++)
        for (let dz = -1; dz <= 1; dz++) {
          if (!dx && !dz) continue
          const q = this.cell(p.i + dx, p.j + dz)
          if (!q || abs(q.y - p.y) > 0.518) continue
          if (dx && dz && n.parent && (!this.cell(p.i + dx, p.j) || !this.cell(p.i, p.j + dz))) continue
          const cost = n.g + dist(p, q) + abs(p.y - q.y) * 0.852
          if (cost >= (seen.get(q.id) ?? Infinity) - 0.0001) continue
          seen.set(q.id, cost)
          open.push({ p: q, g: cost, score: cost + dist(b, q) * 1.035, parent: n })
        }
    }
    this.failed.add(pair)
    return null
  }
}
