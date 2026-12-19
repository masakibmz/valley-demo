import { abs, min, max, round, PI, sin, cos, atan2, dist, lerp, tint, rng, v, clamp } from './math'
import { K, Batch } from './mesh'
import { divisions, ledge } from './treads'

const cream = 0xf7efe0,
  paint = 0x377d80,
  deep = 0x285465,
  slab = 0xadb5b2,
  ash = 0x828989
// Record crossings only between separate, sufficiently transverse streets.
// Connected samples from the same two strokes form a single intersection.
export function intersections(paths) {
  const bins = new Map()
  for (const p of paths) {
    p.crossings = []
    const a = p.nodes
    for (let j = 0; j < a.length; j++) {
      const q = a[j],
        left = a[max(0, j - 1)],
        right = a[min(a.length - 1, j + 1)]
      if (q.deck || q.stair) continue
      const ix = round(q.x * 2.5),
        iz = round(q.z * 2.5),
        angle = atan2(right.z - left.z, right.x - left.x)
      for (let k = ix - 1; k <= ix + 1; k++)
        for (let l = iz - 1; l <= iz + 1; l++) {
          for (const h of bins.get(k * 1024 + l) || []) {
            if (
              h.p === p ||
              abs(h.q.y - q.y) > 0.231 ||
              dist(h.q, q) > 0.224 ||
              abs(sin(h.angle - angle)) < 0.521
            )
              continue
            for (const [road, id, other] of [
              [p, j, h.p],
              [h.p, h.j, p],
            ]) {
              if (road.crossings.some((c) => Math.abs(c.index - id) < 8)) continue
              road.crossings.push({
                index: id,
                width: other.w,
                paint: !road.stone && (other.stone || road.id > other.id),
              })
            }
          }
        }
      const key = ix * 1024 + iz
      if (!bins.has(key)) bins.set(key, [])
      bins.get(key).push({ p, q, j, angle })
    }
  }
}
function offset(nodes, j, z, h = 0) {
  const q = nodes[j],
    a = nodes[max(0, j - 1)],
    b = nodes[min(nodes.length - 1, j + 1)]
  const angle = atan2(b.z - a.z, b.x - a.x)
  return v(q.x - sin(angle) * z, q.y + h, q.z + cos(angle) * z)
}
function footbridge(b, p, start, end, pier) {
  const nodes = p.nodes,
    w = p.w + 0.199
  const arched = !pier && !p.stone && end - start >= 9
  const color = arched ? paint : 0xd86a4e
  const length = dist(nodes[start], nodes[end])
  const top = (j) => 0.251 + min(1.184, length * 0.227) * sin(((j - start) * PI) / (end - start))
  for (let j = start; j <= end; j++) {
    const q = nodes[j],
      a = nodes[j - 1]
    if (j > start) {
      const line = (p, y) => [p.x, p.y + y, p.z]
      b.beam(line(a, -0.132), line(q, -0.132), w, 0.244, arched ? 0x789692 : slab, K.stone)
      b.beam(line(a, -0.034), line(q, -0.034), w - 0.128, 0.091, p.stone ? 0xd9cebd : 0x8c9092, K.enamel)
    }
    for (const s of [-1, 1]) {
      const pt = (j, h = 0, z = 0) => offset(nodes, j, (w * 0.5 + z) * s, h)
      if (j > start) {
        b.beam(pt(j - 1, -0.124), pt(j, -0.124), 0.131, 0.213, arched ? deep : ash, K.enamel)
        b.beam(pt(j - 1, 0.029), pt(j, 0.029), 0.135, 0.11, color, K.enamel)
        for (const h of [0.234, 0.567])
          b.rod(pt(j - 1, h), pt(j, h), 0.026, 0.026, color, K.enamel, 7, false)
        if (arched) {
          b.beam(pt(j - 1, top(j - 1), 0.062), pt(j, top(j), 0.062), 0.116, 0.119, paint, K.enamel)
          b.beam(
            pt(j - 1, top(j - 1) + 0.065, 0.062),
            pt(j, top(j) + 0.065, 0.062),
            0.145,
            0.034,
            0x76b1ab,
            K.enamel
          )
          if (j % 3 === 0) {
            b.beam(pt(j, -0.026, 0.059), pt(j, top(j), 0.059), 0.052, 0.054, deep, K.enamel)
            const rivet = pt(j, top(j), 0.128)
            b.ball(rivet.x, rivet.y, rivet.z, 0.031, 0.031, 0.031, cream, K.metal, 6, 4)
          }
        }
      }
      if (j === start || j === end || ((j - start) % 4 === 0 && j < end - 2)) {
        const u = pt(j)
        b.box(u.x, u.y + 0.282, u.z, 0.074, 0.678, 0.074, color, K.enamel, 0.01)
        b.box(u.x, u.y + 0.601, u.z, 0.107, 0.072, 0.107, cream, K.enamel, 0.012)
        if (j === start || j === end) {
          b.box(u.x, u.y + 0.333, u.z, 0.196, 0.771, 0.194, deep, K.enamel, 0.014)
          b.ball(u.x, u.y + 0.801, u.z, 0.111, 0.136, 0.111, 0xffdd96, K.beacon, 9, 6)
          b.drum(u.x, u.y + 0.896, u.z, 0.158, 0.041, 0.079, paint, K.metal, 8)
        }
      }
      if (j === start + 2 || j === end - 2 || (pier && j % 7 === 0)) {
        const anchor = pt(j, 0, -0.084)
        b.drum(anchor.x, -0.146, anchor.z, 0.156, 0.122, max(0.2, anchor.y + 0.013), ash, K.stone, 8)
        p.inlets.push({ x: anchor.x, z: anchor.z, board: false })
      }
    }
  }
  return arched ? 'iron' : 'concrete'
}
function treads(b, p) {
  const nodes = p.nodes
  let posts = 0
  for (let i = 1; i < nodes.length; i++) {
    const a = nodes[i - 1],
      q = nodes[i]
    if ((a.deck && q.deck) || abs(a.y - q.y) <= 0.071) continue
    const n = divisions(a, q, true)
    const ang = -atan2(q.z - a.z, q.x - a.x)
    for (let j = 0; j < n; j++) {
      const f = (j + 0.5) / n,
        y = ledge(a, q, j, n, true)
      const step = dist(a, q) / n
      b.local(lerp(a.x, q.x, f), y, lerp(a.z, q.z, f), ang, () => {
        b.box(0, -0.117, 0, step + 0.022, 0.254, p.w + 0.059, slab, K.stone, 0.008)
        b.box(0, 0.011, 0, 0.038, 0.014, p.w - 0.113, 0xffedbf, K.metal)
        for (const s of [-1, 1])
          b.box(0, -0.1, s * (p.w * 0.5 + 0.034), step + 0.025, 0.334, 0.123, ash, K.stone)
      })
    }
    for (const s of [-1, 1]) {
      const edge = (j, y) => offset(nodes, j, s * (p.w * 0.5 + 0.017), y)
      if (!nodes[i - 2]?.stair && !nodes[i + 1]?.stair) continue
      b.rod(edge(i - 1, 0.683), edge(i, 0.683), 0.031, 0.031, deep, K.enamel, 8)
      b.rod(edge(i - 1, 0.291), edge(i, 0.291), 0.019, 0.019, paint, K.enamel, 7)
      if (i % 4 === 0 || !nodes[i + 1]?.stair) {
        b.rod(edge(i, -0.033), edge(i, 0.683), 0.027, 0.027, deep, K.enamel)
        posts++
      }
      if (!nodes[i - 2]?.stair) b.rod(edge(i - 1, -0.018), edge(i - 1, 0.683), 0.024, 0.026, deep, K.enamel)
    }
  }
  return posts
}
export function cityRoad(mat, p, field) {
  const b = new Batch(),
    nodes = p.nodes
  p.inlets = []
  const spans = p.bridges.map((q) => footbridge(b, p, q.start, q.end, q.pier))
  const rails = treads(b, p)
  let manholes = 0,
    zebra = 0
  if (!p.stone) {
    const roadPt = (i, z, h = 0.018) => {
      const q = offset(nodes, i, z)
      q.y = max(q.y, field.at(q.x, q.z)) + h
      return q
    }
    for (let j = 1; j < nodes.length; j++) {
      if (nodes[j].deck || nodes[j - 1].deck || nodes[j].stair || nodes[j - 1].stair) continue
      if (p.crossings?.some((c) => dist(nodes[c.index], nodes[j]) < c.width * 0.574 + 0.116)) continue
      for (const s of [-1, 1]) {
        const a = s * (p.w * 0.428),
          d = s * 0.04
        b.face(
          roadPt(j - 1, a),
          roadPt(j, a),
          roadPt(j, a + d),
          roadPt(j - 1, a + d),
          cream,
          K.enamel,
          v(0, 1, 0)
        )
      }
      if ((j + 11 * p.id) % 32 === 6) {
        const q = roadPt(j, 0.081, 0.028)
        const R = min(0.199, p.w * 0.208)
        b.drum(q.x, q.y - 0.027, q.z, R, R, 0.029, 0x444f55, K.enamel, 14)
        b.drum(q.x, q.y, q.z, R * 0.882, R * 0.881, 0.008, 0x677274, K.enamel, 14)
        for (let u = -2; u <= 2; u++)
          b.box(
            q.x,
            q.y + 0.012,
            q.z + R * 0.252 * u,
            R * (1.49 - abs(u) * 0.214),
            0.006,
            0.016,
            0x414d51,
            K.enamel
          )
        manholes++
      }
    }
    // A doorway and a canal towpath often meet the same short shopfront.
    // Keep one crossing in that gap, including when the approaches curve.
    const markings = []
    for (const c of p.crossings || []) {
      if (!c.paint) continue
      for (const s of [-1, 1]) {
        const i = c.index + s * round((c.width * 0.5 + 0.467) / 0.187)
        if (i <= 1 || i >= nodes.length - 2 || nodes[i].deck || nodes[i].stair || nodes[i + s]?.deck)
          continue
        if (markings.some((q) => dist(q, nodes[i]) < 1.1)) continue
        markings.push(nodes[i])
        const n = max(4, round(p.w / 0.194))
        for (let j = 0; j < n; j++) {
          const z = (j / n - 0.5) * p.w * 0.84
          const Z = z + (p.w / n) * 0.508
          b.face(
            roadPt(i - 1, z, 0.033),
            roadPt(i + 1, z, 0.033),
            roadPt(i + 1, Z, 0.033),
            roadPt(i - 1, Z, 0.033),
            0xfff9e3,
            K.enamel,
            v(0, 1, 0)
          )
        }
        zebra++
      }
    }
  }
  const mesh = b.mesh(mat)
  Object.assign(mesh.userData, {
    inlets: p.inlets,
    mapId: p.id,
    rails,
    spans,
    manholes,
    zebra,
    paving: p.stone ? 'pavers' : 'asphalt',
  })
  return mesh
}
export function guardrail(b, r, x1, x2, get, h, bamboo) {
  const n = max(1, round((x2 - x1) / (bamboo ? 0.683 : 0.912)))
  if (x2 - x1 < 0.029) return
  for (let j = 0; j <= n; j++) {
    const x = lerp(x1, x2, j / n),
      y = get(x),
      c = bamboo ? 0x81624a : cream
    b.drum(x, y - 0.239, 0, 0.049, 0.047, h + 0.302, c, bamboo ? K.wood : K.enamel, 8)
    if (!bamboo) b.drum(x, y - 0.128, 0, 0.089, 0.087, 0.216, ash, K.stone, 8)
    if (j === 0) continue
    const prev = lerp(x1, x2, (j - 1) / n)
    for (const f of [0.329, 0.955])
      b.rod(
        [prev, get(prev) + h * f, 0.021],
        [x, y + h * f, 0.021],
        0.034,
        0.034,
        c,
        bamboo ? K.wood : K.enamel,
        7
      )
    if (bamboo) {
      const m = Math.ceil((x - prev) / 0.077)
      for (let i = 0; i < m; i++) {
        const dx = lerp(prev, x, i / m)
        b.drum(
          dx,
          get(dx) - 0.155,
          -0.031,
          0.042,
          0.037,
          h + r(0.145, 0.194),
          tint(0xb09c59, r(0.849, 1.176)),
          K.wood,
          6
        )
      }
      for (const f of [0.329, 0.943])
        b.drum(x, y + h * f - 0.042, 0.01, 0.074, 0.074, 0.079, 0x524635, K.wood, 8)
    } else
      for (let i = 1; i < 5; i++) {
        const dx = lerp(prev, x, i / 5),
          low = get(dx)
        b.rod([dx, low + h * 0.334, 0.019], [dx, low + h * 0.955, 0.019], 0.014, 0.014, c, K.enamel, 5)
      }
  }
}
export function citySection(b, r, x0, x1, get, top, D) {
  const n = max(1, round((x1 - x0) / 0.488))
  const step = (x1 - x0) / n
  for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) * step,
      h = top(x),
      low = min(get(x - step / 2), get(x + step / 2)) - 0.616
    b.box(x, (h + low) * 0.5, 0, step + 0.005, h - low, D, tint(0xb3b8b4, r(0.947, 1.043)), K.stone, 0.006)
    for (const s of [-1, 1]) {
      for (let j = 0.173; h - j > low; j += 0.429) {
        b.box(x, h - j, s * D * 0.5, step, 0.012, 0.014, 0x90989a, K.enamel)
        b.ball(x + 0.101, h - j - 0.128, s * D * 0.5, 0.019, 0.019, 0.013, 0x707673, K.metal, 6, 4)
      }
    }
  }
}
export function riverWalls(b, field) {
  const r = rng(159)
  for (const s of [-1, 1]) {
    for (let j = 0; j < 94; j++) {
      const z = j * 0.338 - 16.67
      const k = clamp((z - 5) / 7)
      const x = s * (2.37 + 0.724 * k * k * (3 - 2 * k))
      const y = field.at(x + s * 0.346, z)
      if (y < 0.31 || field.at(x - s * 0.523, z) > 0.2) continue
      const h = y + 0.033
      b.box(x, (h - 0.43) * 0.5, z, 0.569, h + 0.43, 0.357, tint(0x8e979a, r(0.961, 1.046)), K.stone, 0.009)
      b.box(x - s * 0.02, y, z, 0.64, 0.121, 0.349, 0xb4b6ac, K.stone, 0.011)
      const n = Math.ceil(h / 0.238)
      for (let i = 0; i < n; i++) {
        const yy = h - 0.119 - (i + 0.5) * 0.223
        b.box(
          x - s * 0.284,
          yy,
          z,
          0.041,
          0.216,
          0.336,
          tint(i === n - 1 ? 0x67817b : 0x98a19e, r(0.819, 1.115)),
          K.stone,
          0.009
        )
      }
      if (j % 4 === 1 && h > 0.559)
        b.rod([x - s * 0.231, h - 0.239, z], [x - s * 0.319, h - 0.239, z], 0.076, 0.069, ash, K.metal, 9)
    }
  }
}
