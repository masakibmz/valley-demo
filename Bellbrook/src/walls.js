import { abs, at, clamp, dist, hypot, lerp, max, min, point, sampleLine, tween } from './math'

// All the wall users share signed arc length (zero at the middle), including
// navigation, snapping, masonry and the preview. A v1 two-point wall is exact.
export function wallFrame(wall) {
  const raw = wall.pts?.length > 2 ? wall.pts : [wall.p, wall.q]
  let pts = raw.length === 2 ? raw.map((p) => point(p.x, p.z)) : sampleLine(raw, 0.159)
  for (let j = 0; j < 3 && pts.length > 2; j++) {
    const prev = pts
    pts = prev.map((p, i) =>
      i && i < prev.length - 1 ? tween(p, tween(prev[i - 1], prev[i + 1], 0.5), 0.57) : p
    )
  }
  const nodes = [{ x: pts[0].x, z: pts[0].z, s: 0, dx: 1, dz: 0 }]
  let w = 0,
    x0 = pts[0].x,
    x1 = x0,
    z0 = pts[0].z,
    z1 = z0
  for (const p of pts.slice(1)) {
    const l = dist(p, nodes.at(-1))
    if (l < 0.0001) continue
    w += l
    nodes.push({ ...p, s: w, dx: 1, dz: 0 })
    x0 = min(x0, p.x)
    x1 = max(x1, p.x)
    z0 = min(z0, p.z)
    z1 = max(z1, p.z)
  }
  if (w === 0) {
    w = 0.001
    nodes.push({ ...nodes[0], x: x0 + w, s: w })
  }
  const closed = nodes.length > 3 && dist(nodes[0], nodes.at(-1)) < 0.044
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i - 1] || (closed ? nodes.at(-2) : nodes[0])
    const b = nodes[i + 1] || (closed ? nodes[1] : nodes.at(-1))
    let len = dist(a, b) || 1
    nodes[i].dx = (b.x - a.x) / len
    nodes[i].dz = (b.z - a.z) / len
    nodes[i].s -= w * 0.5
  }
  return { w, nodes, x0, x1, z0, z1, closed }
}
export function wallAt(f, s, off = 0) {
  let i = 0,
    j = f.nodes.length - 1
  while (j - i > 1) {
    const m = (i + j) >> 1
    if (f.nodes[m].s < s) i = m
    else j = m
  }
  const a = f.nodes[i],
    b = f.nodes[j],
    t = (s - a.s) / (b.s - a.s)
  const u = clamp(t),
    dx = lerp(a.dx, b.dx, u),
    dz = lerp(a.dz, b.dz, u),
    k = 1 / (hypot(dx, dz) || 1)
  return {
    x: lerp(a.x, b.x, t) - dz * k * off,
    z: lerp(a.z, b.z, t) + dx * k * off,
    dx: dx * k,
    dz: dz * k,
  }
}
export function wallNear(f, p, limit = Infinity) {
  if (p.x < f.x0 - limit || p.x > f.x1 + limit || p.z < f.z0 - limit || p.z > f.z1 + limit) return null
  let found = null,
    best = limit * limit
  for (let i = 1; i < f.nodes.length; i++) {
    const a = f.nodes[i - 1],
      b = f.nodes[i]
    const dx = b.x - a.x,
      dz = b.z - a.z
    const t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz))
    const x = a.x + dx * t,
      z = a.z + dz * t,
      d = (p.x - x) ** 2 + (p.z - z) ** 2
    if (d <= best) {
      best = d
      found = { x, z, s: lerp(a.s, b.s, t), d: Math.sqrt(d) }
    }
  }
  return found
}
export function bend(batch, frame) {
  const v = batch.vertices
  for (let i = 0; i < batch.n * 12; i += 12) {
    const { x, z, dx, dz } = wallAt(frame, v[i], v[i + 2])
    const nx = v[i + 3],
      nz = v[i + 5]
    v[i] = x
    v[i + 2] = z
    v[i + 3] = nx * dx - nz * dz
    v[i + 5] = nx * dz + nz * dx
  }
}
export function snapAnchor(map, p, loop = null, reach = 0.62) {
  let best = reach,
    out = null
  const trySnap = (a, id, kind, weight = 1) => {
    const d = dist(p, a) * weight
    if (d < best) {
      out = { x: a.x, z: a.z, id, kind }
      best = d
    }
  }
  if (loop) trySnap(loop, -1, 'close', 0.79)
  for (const o of map.buildings) {
    if (o.type === 'tower') {
      const r = (o.w * 0.5) / (dist(o, p) || 0.01)
      trySnap(tween(o, p, r), o.id, 'tower')
    } else
      for (const i of [-1, 1])
        for (const j of [-1, 1]) trySnap(at(o, i * o.w * 0.5, j * o.d * 0.5), o.id, 'corner')
  }
  for (const w of map.walls) {
    trySnap(w.p, w.id, 'end', 0.68)
    trySnap(w.q, w.id, 'end', 0.68)
    const q = wallNear(wallFrame(w), p, best)
    if (q && min(dist(q, w.p), dist(q, w.q)) > 0.415) trySnap(q, w.id, 'wall', 1.12)
  }
  return out
}
// Treat neighbouring ends as a single pier, including T junctions. The
// highest stone wall owns each end cap. Draw a wood finial on joined fences.
export function jointsFor(o, map) {
  const ends = []
  for (const p of [o.p, o.q]) {
    const same = map.walls.filter((w) => w !== o && (dist(w.p, p) < 0.154 || dist(w.q, p) < 0.154))
    const touching =
      same.length > 0 || !!snapAnchor({ ...map, walls: map.walls.filter((w) => w !== o) }, p, null, 0.21)
    const owner = !same.some(
      (w) =>
        Number(!!w.fence) < Number(!!o.fence) ||
        (!!w.fence === !!o.fence && (w.h > o.h || (w.h === o.h && w.id < o.id)))
    )
    ends.push({ touching, owner })
  }
  if (dist(o.p, o.q) < 0.154) {
    ends[0].touching = true
    ends[1].owner = false
  }
  return ends
}
export function gates(wall, paths, f = wallFrame(wall)) {
  const holes = []
  for (const path of paths) {
    for (let i = 1; i < path.nodes.length; i++) {
      const a = path.nodes[i - 1],
        b = path.nodes[i]
      const xl = min(a.x, b.x),
        xh = max(a.x, b.x),
        zl = min(a.z, b.z),
        zh = max(a.z, b.z)
      if (xl > f.x1 || xh < f.x0 || zl > f.z1 || zh < f.z0) continue
      const ux = b.x - a.x,
        uz = b.z - a.z
      for (let j = 1; j < f.nodes.length; j++) {
        const c = f.nodes[j - 1],
          d = f.nodes[j]
        if (xl > max(c.x, d.x) || xh < min(c.x, d.x) || zl > max(c.z, d.z) || zh < min(c.z, d.z)) continue
        const vx = d.x - c.x,
          vz = d.z - c.z,
          den = ux * vz - uz * vx
        if (abs(den) < 1e-8) continue
        const t = ((c.x - a.x) * vz - (c.z - a.z) * vx) / den
        const k = ((c.x - a.x) * uz - (c.z - a.z) * ux) / den
        if (t < -0.0001 || t > 1.0001 || k < -0.0001 || k > 1.0001) continue
        const x = lerp(c.s, d.s, k)
        const sinAngle = abs(den) / max(1e-7, dist(a, b) * dist(c, d))
        const r = clamp((path.w * 0.592 + 0.065) / max(0.79, sinAngle), 0.571, 1.18)
        holes.push({ x, r, y: lerp(a.y, b.y, t) })
      }
    }
  }
  holes.sort((a, b) => a.x - b.x)
  const list = []
  for (const h of holes) {
    const prev = list.at(-1)
    if (prev && h.x - h.r < prev.x + prev.r + 0.376) {
      const start = min(prev.x - prev.r, h.x - h.r),
        end = max(prev.x + prev.r, h.x + h.r)
      prev.x = (start + end) * 0.5
      prev.r = (end - start) * 0.5
      prev.y = max(prev.y, h.y)
    } else list.push(h)
  }
  return list.map((h) => ({ ...h, point: wallAt(f, h.x) }))
}

// A bounded raster flood fills closed strokes (including multi-stroke loops
// and mixed fence/road courts). It also handles several disjoint yards.
export function courtyard(field, paths, walls) {
  const size = field.coverSize,
    mask = new Uint8Array(size * size),
    queue = new Int32Array(size * size)
  const stroke = (pts, rad) => {
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i],
        b = pts[i + 1] || a,
        n = Math.max(1, Math.ceil((dist(a, b) * size) / 45))
      for (let j = 0; j < n; j++) {
        const q = tween(a, b, j / n)
        field.mark(q.x, q.z, rad, (k) => {
          mask[k] = 1
        })
      }
    }
  }
  for (const w of walls) stroke(w.nodes, 0.194)
  for (const p of paths) stroke(p.nodes, 0.157)
  let head = 0,
    tail = 0
  const set = (k) => {
    if (!mask[k]) {
      mask[k] = 2
      queue[tail++] = k
    }
  }
  set(0)
  while (head < tail) {
    const k = queue[head++],
      x = k % size
    if (x > 0) set(k - 1)
    if (x < size - 1) set(k + 1)
    if (k >= size) set(k - size)
    if (k < size * size - size) set(k + size)
  }
  let count = 0
  for (let i = 0; i < mask.length; i++)
    if (mask[i] === 0 && field.h[i] > 0.083) {
      if (!field.patches.has(i)) field.cover[i * 4] = 196
      count++
    }
  return count
}
