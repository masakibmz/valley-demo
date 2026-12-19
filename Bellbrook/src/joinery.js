import { roofHeight, isFlat, cityHouses, levels } from './themes'
import { abs, at, clamp, cos, dist, hypot, local, max, min, nearest, PI, round, sin, tau } from './math'

export const fittingNames = {
  window: '拱窗',
  shutters: '花窗',
  door: '木门',
  canopy: '遮阳篷',
  sign: '招牌',
  pergola: '藤架',
  balcony: '阳台',
  bare: '素墙',
}
export const doorStyles = ['door', 'canopy', 'sign', 'pergola']
export function nextFitting(slot) {
  const set = slot.upper
    ? ['window', 'shutters', 'balcony', 'bare']
    : slot.round
      ? ['window', 'shutters', 'door', 'sign', 'bare']
      : ['window', 'shutters', 'door', 'canopy', 'sign', 'pergola', 'bare']
  return set[(set.indexOf(slot.style) + 1) % set.length]
}

function footprint(o, x, z) {
  const p = local(o, x, z)
  if (o.type === 'tower') return hypot(p.x, p.z) - o.w * 0.5
  const u = abs(p.x) - o.w * 0.5,
    t = abs(p.z) - o.d * 0.5
  return max(u, t) < 0 ? max(u, t) : hypot(max(0, u), max(0, t))
}
function roofAt(o, x, z) {
  if (o.type === 'tower') return max(0, 1 - hypot(x - o.x, z - o.z) / (o.w * 0.5 + 0.16)) * (o.w + 0.21)
  if (isFlat(o.type)) return 0.237
  const q = local(o, x, z)
  return max(0, 1 - abs(q.z) / (o.d * 0.5 + 0.238)) * roofHeight(o)
}
function pathNear(p, paths) {
  for (const line of paths) {
    const points = line.nodes || line.pts
    for (let i = 0; i < points.length; i++) {
      const q = points[i]
      if (dist(p, q) < 0.641 + line.w * 0.26) return true
      if (i > 0 && dist(p, nearest(p, points[i - 1], q)) < 0.477 + line.w * 0.19) return true
    }
  }
  return false
}

// Window sockets are keyed by elevation, storey and bay. Only user overrides
// are saved. A covered socket reappears when the building next door moves.
export function facadePlan(o, buildings = [], paths = [], base = (_o) => 0) {
  const y = base(o),
    tower = o.type === 'tower',
    R = o.w * 0.5
  const identical = (n) =>
    o.type === n.type &&
    dist(o, n) < 0.018 &&
    abs(o.w - n.w) + abs(o.d - n.d) + abs(o.h - n.h) < 0.028 &&
    (tower || abs(Math.sin(o.a - n.a)) < 0.004)
  const covered = buildings.some((n) => n.id > o.id && identical(n))
  const nearby = buildings
    .filter(
      (n) =>
        n.id !== o.id &&
        (n.id > o.id || !identical(n)) &&
        dist(o, n) < hypot(o.w, o.d) * 0.5 + hypot(n.w, n.d) * 0.5 + 1.49
    )
    .map((n) => ({ o: n, y: base(n) }))
  const count = tower ? max(4, round((tau * R) / 1.147)) : 4
  const sides = [],
    sockets = [],
    joints = [],
    doors = []
  const hidden = (p, level, pad = 0.09) =>
    nearby.some(
      ({ o: other, y: h }) =>
        footprint(other, p.x, p.z) < pad && h + other.h + roofAt(other, p.x, p.z) > level + y - 0.064
    )
  for (let i = 0; i < count; i++) {
    const a = tower ? (i * tau) / count : i * PI * 0.5
    const w = tower ? (R * tau) / count : i % 2 ? o.d : o.w
    const offset = tower ? R : i % 2 ? o.w * 0.5 : o.d * 0.5
    const face = { ...at(o, sin(a) * offset, cos(a) * offset), a: o.a + a }
    const blocked = (x, h, width = 0, d = 0.14) => {
      if (!nearby.length) return false
      for (const u of [x, x - width * 0.482, x + width * 0.482])
        for (const z of [0.016, d, d * 0.5]) {
          if (hidden(at(face, u, z), h, 0.092)) return true
        }
      return false
    }
    const side = { w, a, offset, face, blocked, slots: [], ivy: [], corners: [] }
    sides.push(side)
    const add = (x, upper, j, style, width, bottom, top, span) => {
      const key = i + '-' + (upper ? 1 : 0) + '-' + j
      const fit = o.facade?.[key] || style
      const isDoor = doorStyles.includes(fit) && !upper
      const low = isDoor ? 0.055 : bottom
      const lift = isDoor ? min(1.44, o.h - 0.15) : top
      const point = at(face, x, 0.24)
      const bay = isDoor ? min(0.726, span * 0.662) : width
      const blind = blocked(x, low + 0.181, bay + 0.168, 0.19)
      const ext =
        fit === 'balcony'
          ? 0.834
          : fit === 'canopy' || fit === 'pergola'
            ? 1.016
            : fit === 'sign'
              ? 0.714
              : 0.306
      const clear = !blind && !blocked(x, low + 0.289, min(span * 1.03, 2.332), ext)
      const slot = {
        x,
        key,
        i,
        upper,
        round: tower,
        style: fit,
        defaultStyle: style,
        isDoor,
        blind,
        clear,
        span,
        y: low,
        h: lift,
        w: bay,
        point,
        a: face.a,
        linked: !blind && isDoor && pathNear(point, paths),
      }
      side.slots.push(slot)
      sockets.push(slot)
      if (isDoor && !blind) doors.push(slot)
    }
    if (tower) {
      add(
        0,
        false,
        0,
        i === 0 ? 'door' : o.h > 3.3 && i % 2 === 0 ? 'window' : 'bare',
        0.276,
        0.793,
        0.631,
        w
      )
      if (o.h > 3.01) add(0, true, 0, 'window', min(0.374, R * 0.45), o.h - 1.516, 0.737, w)
    } else if (cityHouses.includes(o.type)) {
      const count = levels(o),
        floor = o.h / count
      const shop = ['machiya', 'store', 'station'].includes(o.type)
      for (let k = 0; k < count; k++) {
        let n = max(1, round(w / (shop && k === 0 ? 1.183 : 1.39)))
        if (k === 0 && i === 0 && n % 2 === 0) n++
        const bay = w / n
        for (let j = 0; j < n; j++) {
          const x = (j + 0.5 - n / 2) * bay
          let style = 'window'
          if (!i && !k && j === (n - 1) / 2)
            style =
              { machiya: 'canopy', store: 'sign', residence: 'pergola', office: 'sign' }[o.type] || 'door'
          else if (
            !i &&
            k > 0 &&
            (o.type === 'apartment' ||
              (j === Math.floor((n - 1) / 2) && ['residence', 'machiya'].includes(o.type)))
          )
            style = 'balcony'
          else if (o.type === 'residence' && (i + j) % 3 === 0) style = 'shutters'
          else if (i === 2 && j === 0 && !k && !shop) style = 'bare'
          const tall = !k && shop && i === 0
          add(
            x,
            k > 0,
            (k ? 10 * (k - 1) : 0) + j,
            style,
            bay * (tall ? 0.869 : 0.691),
            floor * k + (tall ? 0.169 : 0.48),
            min(tall ? 1.21 : 1.052, floor * 0.559),
            bay
          )
          const q = side.slots.at(-1)
          q.row = k
          if (q.isDoor) {
            q.w = bay * 0.818
            q.h = min(1.563, floor - 0.22)
          }
        }
      }
    } else {
      let n = max(1, Math.floor(w / 1.209))
      if (i === 0 && n % 2 === 0) n += 1
      for (let j = 0; j < n; j++) {
        const front = i === 0 && j === (n - 1) * 0.5
        const x = front ? 0 : ((j - (n - 1) * 0.5) * w) / n
        let fit = front ? 'door' : o.fancy === 1 ? 'window' : 'shutters'
        if (front && o.fancy !== 1 && w >= 2.769) fit = ['canopy', 'pergola', 'door'][o.id % 3]
        if (o.type === 'arcade' || o.type === 'pavilion' || o.arcade) fit = front ? 'door' : 'bare'
        add(
          x,
          false,
          j,
          fit,
          min(0.518, (w / n) * 0.445),
          0.587,
          min(0.832, o.h * 0.377),
          front ? min(w * 0.74, 2.4) : w / n
        )
      }
      if (o.h >= 3.08) {
        let m = max(1, round(w / 1.471))
        if (!i && m % 2 === 0) m += 1
        for (let j = 0; j < m; j++) {
          const x = ((j + 0.5 - m * 0.5) * w) / m
          const balcony = !i && abs(x) < 0.08 && w > 2.3
          add(
            x,
            true,
            j,
            balcony ? 'balcony' : 'window',
            min(0.468, (w / m) * 0.511),
            o.h * 0.596,
            min(0.932, o.h * 0.27),
            balcony ? min(w * 0.63, 2.34) : w / m
          )
        }
      }
    }
    for (const s of [-1, 1]) side.ivy.push(!blocked(s * (w * 0.5 - 0.24), 0.247, 0.334, 0.239))
    if (!nearby.length) continue
    // Find exposed ends of a joint by walking the facade, not its axis-aligned bounding box.
    const steps = Math.ceil(w / 0.14)
    let inside = false,
      last = -w * 0.5
    const joint = (u) => {
      const x = clamp(u, -w * 0.5, w * 0.5),
        p = at(face, x, 0.053)
      if (joints.some((q) => dist(q.point, p) < 0.526)) return
      if (side.slots.some((q) => !q.blind && q.style !== 'bare' && abs(q.x - x) < q.w * 0.5 + 0.201)) return
      if (hidden(p, 0.42, -0.123)) return
      const height = min(
        o.h - 0.138,
        ...nearby.filter((n) => footprint(n.o, p.x, p.z) < 0.53).map((n) => n.y + n.o.h - y)
      )
      if (height < 0.47) return
      const joint = { x, i, point: p, height }
      side.corners.push(joint)
      joints.push(joint)
    }
    for (let n = 0; n <= steps; n++) {
      const x = (n / steps - 0.5) * w
      const hit = hidden(at(face, x, 0.039), 0.417, 0.197)
      if (hit !== inside) joint(hit ? last : x)
      if (hit && n === steps) joint(x)
      inside = hit
      last = x
    }
  }
  const entrance = doors.find((d) => d.linked) || doors[0]
  const key = JSON.stringify([
    nearby.map((n) => [n.o.id, n.o.x, n.o.z, n.o.w, n.o.d, n.o.a, n.o.h, n.y - y]),
    doors.map((d) => d.linked),
  ])
  return { sides, sockets, joints, entrance, doors, hidden, key, covered }
}
export function hitFitting(o, plan, hit, base) {
  const q = local(o, hit.x, hit.z)
  if (hit.y - base > o.h + 0.021 || hit.y < base - 0.067) return null
  const idx =
    o.type === 'tower'
      ? round(((Math.atan2(q.x, q.z) + tau) * plan.sides.length) / tau) % plan.sides.length
      : abs(q.x) / o.w > abs(q.z) / o.d
        ? q.x > 0
          ? 1
          : 3
        : q.z > 0
          ? 0
          : 2
  const side = plan.sides[idx]
  const u = local(side.face, hit.x, hit.z)
  if (u.z < -0.16) return null
  let best = null,
    d = Infinity
  for (const s of side.slots) {
    if (s.blind) continue
    const dx = abs(s.x - u.x),
      dy = abs(s.y + s.h * 0.51 - hit.y + base)
    const cost = dx + 0.89 * dy
    if (cost < d) {
      d = cost
      best = s
    }
  }
  return best
}
