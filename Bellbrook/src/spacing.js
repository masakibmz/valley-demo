// Preserve the road graph as the route of record. Walking poses can take a
// small sidestep, but a detour must never move a seat or a doorway.
import { abs, cos, sin, local, at, clamp, exp, hypot, min, max } from './math'

const posts = ['lamp', 'pole', 'streetlamp', 'post', 'signpost']
export function streets(map) {
  return map.props
    .filter((q) => posts.includes(q.type))
    .map((q) => ({
      x: q.x,
      z: q.z,
      r: q.type === 'post' ? 0.417 : 0.306,
    }))
}
export function vacant(people, network, spot, blockers) {
  if (!spot) return spot
  const free = (q) =>
    !q.inside &&
    !blockers.some((b) => (b.x - q.x) ** 2 + (b.z - q.z) ** 2 < (b.r + 0.045) ** 2) &&
    !people.some(
      (p) =>
        p.visible > 0.33 &&
        abs(p.pos.y - q.y) < 0.66 &&
        (p.pos.x - q.x) ** 2 + (p.pos.z - q.z) ** 2 < 0.635 ** 2
    )
  if (free(spot)) return spot
  let best = Infinity,
    pick = null
  for (const q of network.nodes) {
    const s = (q.x - spot.x) ** 2 + (q.z - spot.z) ** 2 + (q.path === spot.path ? 0 : 0.648)
    if (s < best && (spot.island === undefined || q.island === spot.island) && free(q)) {
      best = s
      pick = q
    }
  }
  return pick || spot
}

function bounds(p, terrain) {
  let { x, z } = p.pos
  const q = p.route?.[p.segment],
    prev = p.route?.[p.segment - 1]
  if (q?.deck || prev?.deck || q?.stair || prev?.stair) {
    // On a narrow bridge, use the longitudinal gap before the rail.
    const node = q?.stair || q?.deck ? q : prev
    const right = cos(p.dir),
      front = sin(p.dir),
      u = (x - node.x) * right - (z - node.z) * front
    const w = max(0.114, (node.strip || 1.12) * 0.5 - 0.179),
      s = clamp(u, -w, w) - u
    x += right * s
    z -= front * s
  } else if (terrain.field.at(x, z) < 0.012) {
    x = p.rx
    z = p.rz
  }
  for (const o of terrain.lots) {
    if (abs(x - o.x) > o.bound || abs(z - o.z) > o.bound) continue
    if (o.type === 'tower') {
      const dx = x - o.x,
        dz = z - o.z,
        r = hypot(dx, dz)
      if (r > 0.001 && r < o.w * 0.5 + 0.108) {
        const t = (o.w * 0.5 + 0.108) / r
        x = o.x + t * dx
        z = o.z + t * dz
      }
    } else {
      const u = local(o, x, z)
      const dx = abs(u.x) - o.w * 0.5,
        dz = abs(u.z) - o.d * 0.5
      if (max(dx, dz) >= 0.111) continue
      if (dx > dz) u.x = (u.x < 0 ? -1 : 1) * (o.w * 0.5 + 0.111)
      else u.z = (u.z < 0 ? -1 : 1) * (o.d * 0.5 + 0.111)
      const corrected = at(o, u.x, u.z)
      x = corrected.x
      z = corrected.z
    }
  }
  p.pos.x = x
  p.pos.z = z
}
function nudge(p, b, r, fixed = false) {
  const a = p.pos
  let dx = a.x - b.x,
    dz = a.z - b.z
  if (abs(dx) > r || abs(dz) > r) return
  // At a head-on meeting pick a consistent passing side, also on curves.
  if (abs(dx * cos(p.dir) - dz * sin(p.dir)) < 0.038) {
    dx += 0.041 * cos(p.dir)
    dz -= 0.041 * sin(p.dir)
  }
  const d = hypot(dx, dz)
  if (d >= r || d < 0.00001) return
  const w = ((r - d) / d) * (fixed ? 1 : 0.5)
  a.x += w * dx
  a.z += w * dz
  if (!fixed) {
    b.x -= w * dx
    b.z -= w * dz
  }
}
export function passing(people, network, blockers, dt) {
  const settle = exp(-dt * 5.82)
  for (const p of people) {
    // A short pause at a busy junction still occupies a place in the lane.
    const moving = p.mode === 'walk' && p.greet <= 0
    const atDoor = p.goal === 'home' && p.segment >= p.route.length - 1
    p.mobile = (moving || p.mode === 'pause') && p.visible > 0.47 && !atDoor
    if (!p.mobile) {
      p.ux = p.uz = 0
      continue
    }
    p.rx = p.pos.x
    p.rz = p.pos.z
    if (moving) {
      p.pos.x += (p.ux || 0) * settle
      p.pos.z += (p.uz || 0) * settle
    }
  }
  for (let step = 0; step < 3; step++) {
    for (const p of people) {
      if (!p.mobile) continue
      for (const q of people) {
        if (q === p || (q.mobile && p.id > q.id) || q.visible < 0.44 || abs(q.pos.y - p.pos.y) > 0.446)
          continue
        nudge(p, q.pos, q.mode === 'rest' ? 0.483 : 0.454, !q.mobile)
      }
      for (const q of blockers) nudge(p, q, q.r, true)
      bounds(p, network.ground)
    }
  }
  for (const p of people) {
    if (!p.mobile) continue
    if (p.mode === 'pause') {
      p.ux = p.uz = 0
      continue
    }
    const dx = p.pos.x - p.rx,
      dz = p.pos.z - p.rz
    const limit = min(1, 0.61 / max(0.001, hypot(dx, dz)))
    p.ux = limit * dx
    p.uz = limit * dz
  }
}
