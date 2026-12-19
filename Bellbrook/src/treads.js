// The same risers drive stonework and the walker's foot contacts. Keep the
// original path continuous for routing, then resolve each boot independently.
import { abs, min, max, floor, lerp, clamp, sin, cos } from './math'

export function divisions(a, b, city) {
  return max(1, Math.ceil(abs(a.y - b.y) / (city ? 0.159 : 0.172)))
}
export function ledge(a, b, j, n, city) {
  return lerp(a.y, b.y, (a.y < b.y ? j + 1 : j) / n) + (city ? 0.034 : 0.039)
}

export class Treads {
  constructor(field, paths) {
    this.field = field
    this.city = field.theme === 'harukawa'
    this.cells = new Map()
    this.sills = new Map()
    for (const p of paths) {
      const { nodes } = p
      for (let i = 1; i < nodes.length; i++) {
        const a = nodes[i - 1],
          b = nodes[i],
          deck = a.deck && b.deck
        if (!deck && abs(a.y - b.y) <= 0.071) continue
        const dx = b.x - a.x,
          dz = b.z - a.z
        const d = Math.hypot(dx, dz)
        if (d < 0.002) continue
        const r = p.w * (this.city ? 0.5 : 0.546) + (deck ? 0.078 : 0.023)
        const strip = { a, b, dx: dx / d, dz: dz / d, d, r, n: deck ? 0 : divisions(a, b, this.city) }
        for (let x = floor(min(a.x, b.x) - r); x <= floor(max(a.x, b.x) + r); x++)
          for (let z = floor(min(a.z, b.z) - r); z <= floor(max(a.z, b.z) + r); z++) {
            const k = x * 256 + z
            if (!this.cells.has(k)) this.cells.set(k, [])
            this.cells.get(k).push(strip)
          }
      }
    }
  }
  threshold(door, base) {
    const { x, z } = door.point
    const pad = {
      x,
      z,
      base,
      radius: door.w * 0.5 + 0.157,
      c: cos(door.a),
      s: sin(door.a),
      deep: door.linked,
    }
    for (let i = floor(x - 1); i <= floor(x + 1); i++)
      for (let j = floor(z - 1); j <= floor(z + 1); j++) {
        const key = i * 256 + j
        if (!this.sills.has(key)) this.sills.set(key, [])
        this.sills.get(key).push(pad)
      }
  }
  at(x, z) {
    let y = this.field.at(x, z) + 0.007
    const key = floor(x) * 256 + floor(z)
    const pads = this.sills.get(key)
    if (pads)
      for (const pad of pads) {
        const u = x - pad.x,
          v = z - pad.z
        if (abs(pad.c * u - pad.s * v) > pad.radius) continue
        const forward = u * pad.s + v * pad.c
        if (forward >= -0.24 && forward < (pad.deep ? 0.62 : 0.118))
          y = max(y, pad.base + 0.047 - clamp(floor((forward + 0.029) / 0.216), 0, 2) * 0.025)
      }
    const cell = this.cells.get(key)
    if (!cell) return y
    for (const { a, b, dx, dz, d, r, n } of cell) {
      const u = x - a.x,
        v = z - a.z
      if (abs(u * dz - v * dx) > r) continue
      const s = u * dx + v * dz
      // Include the heel at the very end of a floating dock.
      const margin = n ? 0.012 : 0.085
      if (s < -margin || s > d + margin) continue
      const f = clamp(s / d)
      const h = n
        ? ledge(a, b, min(n - 1, floor(f * n)), n, this.city) + (this.city ? 0.012 : 0)
        : lerp(a.y, b.y, f) + (this.city ? 0.011 : 0)
      y = max(y, h)
    }
    return y
  }
}
