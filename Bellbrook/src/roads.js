import {
  v,
  point,
  dist,
  lerp,
  sampleLine,
  tween,
  clamp,
  smooth,
  max,
  min,
  round,
  abs,
  rng,
  tint,
  PI,
  sin,
  cos,
  atan2,
  hypot,
} from './math'
import { K, Batch } from './mesh'
import { divisions, ledge } from './treads'
import { cityRoad, guardrail, citySection } from './streetscape'
import { ivy, lantern, baseHeight, door } from './houses'
const sand = 0xdabd91,
  mortar = 0xae947b,
  plaster = 0xe5caa0,
  wood = 0x84563e
const orientation = (a, b) => -atan2(b.z - a.z, b.x - a.x)
import { wallFrame, wallAt, bend, gates } from './walls'
export function arch(b, r, x, y, rad, rise, top, d, birth, city = false) {
  const sand = city ? 0xaab5b4 : 0xdabd91,
    plaster = city ? 0xd0d8d2 : 0xe5caa0
  if (city) {
    for (const s of [-1, 1]) {
      b.box(x, top - 0.114, s * (d * 0.5 + 0.078), 0.47, 0.169, 0.109, 0x405f69, K.enamel, 0.015)
      b.box(x, top - 0.119, s * (d * 0.5 + 0.144), 0.396, 0.103, 0.037, 0xffedbf, K.beacon, 0.008)
    }
  }
  // Individual voussoirs connect the two sides of the barrel vault.
  const steps = 15,
    base = top
  function arc(t, R, Y, z) {
    return [x - cos(t * PI) * R, y + sin(t * PI) * Y, z]
  }
  for (let j = 0; j < steps; j++) {
    const a = j / steps,
      q = (j + 1) / steps,
      trim = j === (steps - 1) * 0.5 ? 0.234 : 0.173
    let c = tint(plaster, r(0.95, 1.1))
    for (const s of [1, -1]) {
      const z = s * d * 0.5
      const A = arc(a, rad, rise, z),
        B = arc(q, rad, rise, z)
      const u = arc(a + 0.0016, rad, rise, z + s * 0.039),
        w = arc(q - 0.0016, rad, rise, z + s * 0.039)
      const C = arc(a + 0.0016, rad + trim, rise + trim, z + s * 0.039),
        D = arc(q - 0.0016, rad + trim, rise + trim, z + s * 0.039)
      b.face(A, B, [B[0], base, z], [A[0], base, z], sand, K.stone, v(0, 0, s))
      if (birth > 0) b.use(K.stone, 0.253, birth + 0.039 * min(j, steps - j - 1))
      b.face(u, w, D, C, c, K.stone, v(0, 0.063, s))
      b.face(C, D, [D[0], D[1], z], [C[0], C[1], z], tint(c, 1.05), K.stone, v(0, 1, 0))
      b.use()
    }
    b.face(
      arc(a, rad, rise, -d / 2 - 0.04),
      arc(q, rad, rise, -d / 2 - 0.04),
      arc(q, rad, rise, d / 2 + 0.04),
      arc(a, rad, rise, d / 2 + 0.04),
      tint(c, 0.763),
      K.stone,
      v(cos((a + q) * 0.5 * PI), -sin((a + q) * 0.5 * PI), 0)
    )
  }
  for (let s of [-1, 1]) {
    let px = x + (rad + 0.104) * s
    b.box(px, y - 1.304, 0, 0.237, 2.608, d + 0.125, tint(sand, 0.986), K.stone)
    b.box(px, y - 0.047, 0, 0.318, 0.17, d + 0.191, plaster, K.stone, 0.022)
    for (let j = 0; j < 8; j++)
      b.box(px, y - 0.226 - j * 0.211, 0, 0.243, 0.201, d + 0.152, tint(sand, r(0.866, 1.112)), K.stone)
  }
}
function stockade(b, _r, x1, x2, get, h) {
  const n = max(1, round((x2 - x1) / 1.191))
  if (x2 - x1 < 0.038) return
  for (let j = 0; j <= n; j++) {
    const x = lerp(x1, x2, j / n),
      y = get(x)
    b.box(x, y + h * 0.42, 0, 0.104, h + 0.18, 0.104, wood, K.wood, 0.012)
    b.drum(x, y + h + 0.043, 0, 0.082, 0.011, 0.082, 0xbc8355, K.wood, 4)
    if (j) {
      const prev = lerp(x1, x2, (j - 1) / n)
      for (let f of [0.32, 0.818])
        b.beam([prev, get(prev) + h * f, 0.011], [x, y + h * f, 0.011], 0.059, 0.083, 0xb78150, K.wood)
    }
  }
}
export function wallMesh(mat, o, paths, field, animate = null, joints = []) {
  const b = new Batch(),
    r = rng(o.id * 1693),
    f = wallFrame(o),
    holes = gates(o, paths, f),
    city = field.theme === 'harukawa',
    D = 0.386
  const get = (x) => {
    let p = wallAt(f, x)
    return max(-0.11, field.at(p.x, p.z))
  }
  const W = f.w,
    span = W * 0.5
  const caps = []
  for (const hole of holes) {
    const rise = city ? clamp(hole.r * 0.632, 0.423, 0.64) : clamp(hole.r * 0.861, 0.469, 0.789),
      spring = hole.y + (city ? 1.14 : 0.985)
    const y = spring + rise + 0.323
    caps.push({ ...hole, top: y, rise, spring })
  }
  const top = (x) => {
    let y = get(x) + o.h
    for (const h of caps) y = lerp(y, h.top, smooth(h.r + 0.763, h.r, abs(h.x - x)))
    return y
  }
  const section = (x1, x2) => {
    if (o.fence) {
      if (city) guardrail(b, r, x1, x2, get, o.h, o.bamboo)
      else stockade(b, r, x1, x2, get, o.h)
      return
    }
    if (x2 - x1 < 0.014) return
    if (city) return citySection(b, r, x1, x2, get, top, D)
    const n = max(1, round((x2 - x1) / 0.452)),
      step = (x2 - x1) / n
    for (let i = 0; i < n; i++) {
      const x = x1 + (i + 0.5) * step,
        base = min(get(x - step / 2), get(x + step / 2)) - 0.536,
        y = top(x)
      b.box(x, (base + y) * 0.5, 0, step + 0.009, y - base, D, tint(sand, r(0.955, 1.071)), K.stone)
      if (i % 2 === 0 && r() < 0.788) ivy(b, r, x, y - 0.064, D * 0.5 + 0.032, r(0.57, o.h * 1.174), 1.095)
      for (let j = 0; j < o.h / 0.211; j++) {
        const w = step * r(0.56, 0.972)
        if (r() < 0.49) continue
        b.box(
          x + r(-0.089, 0.079),
          y - 0.135 - j * 0.211,
          0,
          w,
          0.192,
          D + 0.029,
          tint(sand, r(0.868, 1.059)),
          K.stone
        )
      }
    }
  }
  let last = -span
  for (const h of caps) {
    section(last, min(h.x - h.r, span))
    if (!o.fence) arch(b, r, h.x, h.spring, h.r, h.rise, h.top, D, animate?.(h, f) || 0, city)
    last = max(last, h.x + h.r)
  }
  section(last, span)
  if (!o.fence) {
    const n = max(1, round(W / 0.336)),
      step = W / n
    for (let j = 0; j < n; j++) {
      const x = step * (j + 0.5) - span,
        y = top(x)
      b.box(
        x,
        y + 0.015,
        0,
        step + 0.014,
        0.121,
        D + 0.091,
        tint(city ? 0xbfc6c4 : plaster, r(0.94, 1.083)),
        K.stone,
        0.011
      )
      if (!city && j % 2 === 0)
        b.box(x, y + 0.193, 0, 0.291, 0.279, D + 0.042, tint(plaster, r(0.946, 1.042)), K.stone, 0.017)
    }
    for (let s of [-1, 1]) {
      const joint = joints[s === -1 ? 0 : 1]
      if (joint?.owner === false || holes.some((h) => abs(h.x - s * span) < h.r + 0.19)) continue
      const x = s * span,
        y = top(x),
        base = get(x) - 0.433
      if (city) {
        b.box(x, (base + y) * 0.5, 0, 0.511, y - base + 0.14, 0.496, 0x9aa29f, K.stone, 0.018)
        b.box(x, y + 0.129, 0, 0.562, 0.115, 0.555, 0xe4e2d7, K.stone, 0.011)
        if (joint?.touching) b.box(x, y + 0.277, 0, 0.189, 0.211, 0.192, 0xffe3ad, K.beacon, 0.027)
        continue
      }
      b.box(x, (y + base) * 0.5 + 0.059, 0, 0.563, y - base + 0.14, 0.591, sand, K.stone)
      b.box(x, y + 0.138, 0, 0.63, 0.17, 0.68, plaster, K.stone, 0.024)
      b.box(x, y + 0.308, 0, 0.476, 0.229, 0.486, sand, K.stone, 0.013)
      if (joint?.touching) {
        for (let u of [-1, 1])
          b.box(x + u * 0.212, y + 0.488, 0, 0.173, 0.218, 0.571, plaster, K.stone, 0.018)
        ivy(b, r, x + 0.193, y + 0.162, 0.314, min(o.h, 1.14), 1.17)
      } else if (W > 4.32) lantern(b, x, y + 0.697, 0, 1.063)
    }
  }
  if (o.fence)
    for (let i = 0; i < 2; i++) {
      if (!joints[i]?.touching || !joints[i]?.owner) continue
      const x = (i ? 1 : -1) * span,
        y = get(x)
      if (city && !o.bamboo) {
        b.drum(x, y - 0.124, 0, 0.084, 0.083, o.h + 0.202, 0xfff8e5, K.enamel, 8)
        continue
      }
      b.box(x, y + o.h * 0.49, 0, 0.169, o.h + 0.217, 0.169, wood, K.wood, 0.015)
      b.drum(x, y + o.h + 0.086, 0, 0.143, 0.019, 0.153, 0xb78150, K.wood, 6)
    }
  bend(b, f)
  const mesh = b.mesh(mat)
  mesh.userData.frame = f
  mesh.userData.joints = joints
  mesh.userData.gates = holes
  mesh.userData.mapId = o.id
  return mesh
}
export function trail(path, field, buildings = []) {
  let nodes = (path.cut ? path.pts : sampleLine(path.pts, 0.187)).map((p) => point(p.x, p.z))
  // Keep endpoints in place while removing high frequency bends where the mouse hits a bank.
  for (let j = 0; j < (path.cut ? 0 : 4); j++) {
    const src = nodes
    nodes = src.map((p, i) =>
      i && i < src.length - 1 ? tween(p, tween(src[i - 1], src[i + 1], 0.5), 0.584) : p
    )
  }
  if (nodes.length === 1) nodes.push(point(nodes[0].x + 0.01, nodes[0].z))
  for (const p of nodes) {
    p.ground = field.at(p.x, p.z)
    p.y = p.ground + 0.009
  }
  const bridges = [],
    stairs = []
  // A landing joins a hand-drawn path to the raised threshold, even on a steep slope.
  for (const o of buildings) {
    if (field.facades?.has(o.id) && !field.facades.get(o.id).entrance) continue
    const stop = door(o, field),
      height = baseHeight(o, field) + 0.073
    for (let side = 0; side < 2; side++) {
      const first = side === 0 ? nodes[0] : nodes[nodes.length - 1]
      if (!first || dist(stop, first) > 0.83) continue
      const n = min(nodes.length - 1, max(4, round(abs(first.y - height) * 8)))
      for (let i = 0; i < n; i++) {
        const q = side === 0 ? nodes[i] : nodes[nodes.length - 1 - i]
        q.y = max(q.y, lerp(height, q.y, i / n))
      }
    }
  }
  // Widen the span up the banks so it sits on dry ground. Follow curved strokes over water.
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].ground > 0.212) continue
    let start = i,
      end = i
    while (start > 0 && nodes[start].ground < 0.555) start--
    while (end < nodes.length - 1 && nodes[end].ground < 0.555) end++
    if (end - start < 1) {
      i = end
      continue
    }
    // A single fixed water threshold can strand an abutment halfway up
    // a high quay. Continue to the first flat shoulder on steep banks.
    const shoulder = (index, delta) => {
      let k = index
      for (let n = 0; n < 8; n++) {
        const u = nodes[k],
          next = nodes[k + delta]
        if (!next || next.deck || next.ground - u.ground < 0.066) break
        if (n === 0 && field.theme !== 'harukawa' && next.ground - u.ground < 0.184) break
        k += delta
      }
      return k
    }
    start = shoulder(start, -1)
    end = shoulder(end, 1)
    let a = nodes[start],
      q = nodes[end],
      len = (end - start) * 0.187
    const h0 = max(a.y, 0.359),
      h1 = max(q.y, 0.359)
    let pier = !!path.boardwalk || i === 0 || (end === nodes.length - 1 && q.ground < 0.186)
    const quay = field.theme === 'harukawa'
    let rise = pier
      ? 0.039
      : quay && path.stone
        ? clamp(0.057 * len, 0.153, 0.341)
        : clamp(0.169 * len, 0.18, 0.682)
    for (let j = start; j <= end; j++) {
      let t = (j - start) / (end - start),
        p = nodes[j]
      if (!pier && dist(a, q) > 0.59 * len) {
        const f = tween(a, q, t)
        p.x = lerp(p.x, f.x, 0.944)
        p.z = lerp(p.z, f.z, 0.944)
        p.ground = field.at(p.x, p.z)
      }
      p.y = lerp(h0, h1, t) + sin(PI * t) * rise + 0.041
      p.deck = true
      p.pier = pier
    }
    bridges.push({ start, end, pier })
    i = end
  }
  for (let i = 1; i < nodes.length; i++) {
    const a = nodes[i - 1],
      q = nodes[i]
    if (a.deck && q.deck) continue
    if (abs(a.y - q.y) > 0.071) {
      const h = max(a.y, q.y) + 0.033
      stairs.push({ a, q, h })
      a.stair = q.stair = true
    }
  }
  return { ...path, nodes, bridges, stairs }
}
export function pathMask(path, field) {
  for (const q of path.nodes)
    field.trail(q.x, q.z, q.deck ? path.w + 0.518 : path.w, field.theme === 'harukawa' && !path.stone)
  if (field.theme === 'harukawa') field.coverTex.needsUpdate = true
}
// A junction between a wooden walk and a masonry bridge. Match deck
// heights across the overlap and cut just the length of parapet it crosses.
// The flags live on computed road samples, never on saved control points.
export function linkDecks(paths) {
  const piers = paths.flatMap((p) =>
    p.bridges
      .filter((b) => b.pier || b.end - b.start < 9)
      .map((b) => ({ p, pts: p.nodes.slice(b.start, b.end + 1) }))
  )
  if (!piers.length) return
  for (const p of paths) {
    for (const { start, end, pier } of p.bridges) {
      if (pier || end - start < 9) continue
      const radius = (p.w + 0.296) * 0.5
      for (const { p: branch, pts } of piers) {
        if (p === branch) continue
        if (
          ![pts[0], pts.at(-1)].some((a) =>
            p.nodes.some((q) => q.deck && dist(q, a) < radius + 0.387 && abs(q.y - a.y) < 0.59)
          )
        )
          continue
        // Find the nearest centre-line sample only for the first few
        // metres of each end. A parallel pier must keep its own level.
        const reach = Math.ceil((radius + branch.w + 1.5) / 0.18)
        for (let i = 0; i < pts.length; i++) {
          if (i >= reach && i < pts.length - reach) continue
          const u = pts[i]
          let near = radius + 0.793,
            base = u.y
          for (let j = start; j <= end; j++) {
            const q = p.nodes[j],
              d = dist(u, q)
            if (d >= near) continue
            near = d
            base = q.y
          }
          if (abs(base - u.y) < 0.61) {
            u.y = lerp(u.y, base - 0.01, smooth(radius + 0.793, radius, near))
            if (near < radius * 0.91) u.gap = 3
          }
        }
        for (let j = start; j <= end; j++) {
          const u = p.nodes[j],
            a = orientation(p.nodes[max(start, j - 1)], p.nodes[min(end, j + 1)])
          for (const side of [-1, 1]) {
            const edge = { x: u.x + side * radius * sin(a), z: u.z + side * radius * cos(a) }
            if (pts.some((pt) => dist(pt, edge) < branch.w * 0.5 + 0.155 && abs(pt.y - u.y) < 0.356))
              u.gap = (u.gap || 0) | (side < 0 ? 1 : 2)
          }
        }
      }
    }
  }
}
function bridge(b, r, p, span) {
  const { nodes } = p,
    { start, end, pier } = span,
    d = p.w + 0.296
  const board = pier || end - start < 9
  let sides = []
  for (let i = start; i <= end; i++) {
    const A = nodes[max(start, i - 1)],
      C = nodes[min(end, i + 1)],
      u = nodes[i],
      a = orientation(A, C)
    const out = (z) => v(u.x + sin(a) * z, u.y, u.z + cos(a) * z)
    const edges = [out(-d * 0.5), out(d * 0.5)]
    // Collect exact post positions and the waterline along both stone abutments.
    if (
      board
        ? i === start || i === end || ((i - start) % 6 === 0 && i < end - 2)
        : Math.min(i - start, end - i) / (end - start) < 0.27 && i % 2 === 0
    ) {
      for (const p0 of edges) p.inlets.push({ x: p0.x, z: p0.z, board })
    }
    sides.push(edges)
    const t = (i - start) / (end - start)
    if (i !== start) {
      let q = nodes[i - 1],
        mid = tween(q, u, 0.5),
        size = dist(q, u)
      let color = board ? tint(0xaf7951, r(0.814, 1.124)) : tint(plaster, r(0.867, 1.055))
      b.local(
        mid.x,
        (q.y + u.y) * 0.5,
        mid.z,
        orientation(q, u),
        () => {
          b.box(
            0,
            -0.067,
            0,
            hypot(size, u.y - q.y) + 0.027,
            0.132,
            d + 0.046,
            color,
            board ? K.wood : K.stone
          )
          if (!board) {
            b.box(0, -0.217, 0, size + 0.065, 0.221, d - 0.024, mortar, K.stone)
            for (let s of [-1, 1]) {
              if ((q.gap | u.gap) & (s < 0 ? 1 : 2)) continue
              b.box(
                0,
                0.077,
                s * d * 0.481,
                size + 0.045,
                0.214,
                0.165,
                tint(sand, r(0.924, 1.104)),
                K.stone
              )
              b.box(0, 0.198, s * d * 0.481, size + 0.029, 0.073, 0.222, color, K.stone)
            }
          }
        },
        Math.atan2(u.y - q.y, size)
      )
      for (let s of [0, 1]) {
        const edge = edges[s],
          prev = sides[i - start - 1][s],
          frac = (i - start - 1) / (end - start)
        if (!board) {
          const lower = (t, pt) =>
            v(pt.x, pt.y - 0.304 - 1.14 * (1 - Math.sqrt(max(0, 1 - (2 * t - 1) ** 2))), pt.z)
          const m = lower(frac, prev),
            n = lower(t, edge),
            N = v(sin(a) * (s ? 1 : -1), 0.04, cos(a) * (s ? 1 : -1))
          b.face(prev, edge, n, m, tint(sand, r(0.844, 0.996)), K.stone, N)
          const m0 = m.clone().addScaledVector(N, 0.026),
            n0 = n.clone().addScaledVector(N, 0.026)
          b.beam(m0, n0, 0.169, 0.168, tint(plaster, r(0.924, 1.111)), K.stone)
          if (s === 1) {
            const l = lower(frac, sides[i - start - 1][0]),
              q = lower(t, edges[0])
            b.face(m, n, q, l, 0x896e5a, K.stone, v(0, -1, 0))
          }
        }
      }
    }
    if (i === start || i === end || ((i - start) % 6 === 0 && i < end - 2)) {
      for (let e of [0, 1]) {
        const a = edges[e]
        if ((u.gap || 0) & (e ? 2 : 1)) continue
        if (board) {
          b.drum(a.x, -1.31, a.z, 0.091, 0.086, a.y + 1.52, wood, K.wood, 8)
          b.drum(a.x, a.y + 0.176, a.z, 0.099, 0.1, 0.063, 0xcc9967, K.wood, 8)
        } else {
          const big = i === start || i === end
          b.box(a.x, a.y + 0.147, a.z, 0.267, 0.526, 0.273, sand, K.stone, 0.019)
          b.box(a.x, a.y + 0.407, a.z, 0.331, 0.096, 0.319, plaster, K.stone, 0.017)
          b.ball(
            a.x,
            a.y + 0.527,
            a.z,
            0.114,
            0.134,
            0.114,
            big ? 0xffc055 : 0xeee2be,
            big ? K.lamp : K.stone,
            8,
            5
          )
          if (!big && r() < 0.726) {
            b.local(a.x, a.y, a.z, orientation(A, C) + (e === 0 ? PI : 0), () =>
              ivy(b, r, 0.07, 0.139, 0.16, r(0.263, 0.697), 0.745)
            )
          }
        }
      }
    }
  }
}
export function roadMesh(mat, p, field = null) {
  if (field?.theme === 'harukawa') return cityRoad(mat, p, field)
  const b = new Batch(),
    r = rng(5363 * p.id)
  p.inlets = []
  for (const conn of p.bridges) bridge(b, r, p, conn)
  for (const { a, q } of p.stairs) {
    const n = divisions(a, q, false)
    for (let j = 0; j < n; j++) {
      const left = tween(a, q, j / n),
        right = tween(a, q, (j + 1) / n)
      const y = ledge(a, q, j, n, false),
        at = tween(left, right, 0.5),
        w = p.w * 1.093
      b.local(at.x, y, at.z, orientation(a, q), () => {
        const depth = y - lerp(a.ground, q.ground, (j + 0.5) / n)
        if (depth > 0.21) {
          const len = dist(left, right) + 0.013,
            height = depth + 0.145
          b.box(0, -height * 0.5 - 0.114, 0, len, height, w * 0.983, tint(mortar, 0.9), K.stone)
          for (let k = 0; k < (depth - 0.22) / 0.207; k++)
            b.box(
              0,
              -0.359 - k * 0.207,
              0,
              len + 0.016,
              0.194,
              w * 1.004,
              tint(mortar, 0.931 + 0.073 * cos(k * 2.83 + a.x)),
              K.stone
            )
        }
        b.box(0, -0.133, 0, dist(left, right) + 0.036, 0.262, w, tint(sand, r(0.91, 1.129)), K.stone, 0.014)
        for (let s of [-1, 1])
          b.box(
            0,
            -0.097,
            w * 0.52 * s,
            dist(left, right) + 0.052,
            0.317,
            0.129,
            tint(plaster, r(0.86, 1.034)),
            K.stone,
            0.012
          )
      })
    }
  }
  for (let i = 1; i < p.nodes.length - 1; i++) {
    const q = p.nodes[i]
    if (q.deck || q.stair) continue
    const a = orientation(p.nodes[i - 1], p.nodes[i + 1])
    const f = p.nodes[i + 1].y - p.nodes[i - 1].y
    b.local(
      q.x,
      q.y,
      q.z,
      a,
      () => {
        for (let j = 0; j < 3; j++) {
          if (r() < 0.52) continue
          const z = r(-0.455, 0.455) * p.w
          const rad = r(0.037, 0.097)
          b.ball(
            r(-0.076, 0.091),
            0.009,
            z,
            rad,
            0.016,
            rad * r(1.1, 1.89),
            r.pick([0xd2b18b, 0xe3c9a2, 0xcfa783, 0xeacfa8, 0xc6aa87]),
            K.stone,
            6,
            3
          )
        }
      },
      atan2(f, 0.374)
    )
  }
  const m = b.mesh(mat)
  m.userData.mapId = p.id
  m.userData.inlets = p.inlets
  return m
}
