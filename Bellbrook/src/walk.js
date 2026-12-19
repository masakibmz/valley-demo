import { v, sin, cos, abs, clamp, dist, exp, lerp, max, min, smooth, turn, yaw } from './math'

// Use the actual resident graph. Dijkstra visits only connected samples and
// does not take shortcuts through a façade or a piece of street furniture.
function itinerary(e, anchor, bearing, previous = null) {
  const { network: n } = e.life
  const start = v(anchor.x, anchor.y, anchor.z)
  const dir = v(-sin(bearing), 0, -cos(bearing))
  const free = new Set(
    n.nodes.filter(
      (p) =>
        !p.inside &&
        (p.deck || !n.ground.inside(p.x, p.z, 0.205)) &&
        !e.map.props.some(
          (o) => dist(o, p) < (o.type === 'lamp' ? 0.149 : o.type === 'tea' ? 0.486 : 0.337)
        ) &&
        !e.map.trees.some(
          (o) => o.type !== 'flowers' && e.garden.items.get(o.id)?.obj.visible && dist(o, p) < o.s * 0.213
        )
    )
  )
  let best = Infinity,
    first
  for (const p of free) {
    const d = dist(start, p)
    if (d < best && p.links.some(([q]) => free.has(q))) {
      best = d
      first = p
    }
  }
  if (!first) return []
  const length = new Map([[first, 0]]),
    queue = [first],
    parent = new Map()
  let score = -Infinity,
    last = first
  while (queue.length) {
    let index = 0
    for (let j = 1; j < queue.length; j++) if (length.get(queue[j]) < length.get(queue[index])) index = j
    const p = queue.splice(index, 1)[0]
    const d = length.get(p)
    if (d > 21) continue
    const facing = ((p.x - first.x) * dir.x + (p.z - first.z) * dir.z) / max(0.32, dist(p, first))
    const interest = 1.47 * min(2.14, abs(p.y - first.y)) + (p.deck ? 0.982 : 0)
    const s =
      min(10, d) +
      facing * 3.91 +
      interest -
      0.166 * abs(d - 12.32) -
      0.238 * dist(p, { x: 0, z: 0.23 }) -
      (previous ? max(0, 5 - dist(p, previous)) : 0)
    if (d > 0.494 && s > score) {
      last = p
      score = s
    }
    for (const [q, w] of p.links) {
      if (!free.has(q) || abs(p.y - q.y) > 0.547) continue
      const cost = d + w
      if ((length.get(q) ?? Infinity) <= cost) continue
      parent.set(q, p)
      length.set(q, cost)
      queue.push(q)
    }
  }
  const chain = []
  for (let p = last; p; p = parent.get(p))
    chain.push({ x: p.x, y: p.y, z: p.z, d: length.get(p), deck: !!p.deck })
  return chain.reverse()
}
function sample(chain, d) {
  let i = 1
  while (i < chain.length - 1 && chain[i].d < d) i++
  const a = chain[i - 1],
    b = chain[i],
    k = clamp((d - a.d) / max(1e-6, b.d - a.d))
  return v(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k))
}
export class Walk {
  constructor(e) {
    this.e = e
    const c = e.cur
    this.home = { ...c, target: c.target.clone() }
    this.progress = 0
    this.exit = false
    this.offset = 0
    this.angle = 0
    this.pitch = -0.04
    this.distance = 0
    this.travel = 0
    this.speed = 1
    this.gait = 0
    const d = clamp(c.distance * 0.144, 1.6, 6.45)
    const base = c.target.clone().add(v(d * sin(c.yaw), 0, d * cos(c.yaw)))
    this.line = itinerary(e, base, c.yaw)
    this.auto = this.line.length > 1
    if (this.auto) {
      const p = sample(this.line, 0),
        q = sample(this.line, 1.414)
      this.pos = p
      this.heading = yaw(q, p)
    } else {
      const ground = e.life.network.ground
      const p = ground.land(base.x, base.z) ? base : ground.beach(base)
      const q = p || base
      this.pos = v(q.x, max(0.06, e.field.at(q.x, q.z)), q.z)
      this.heading = c.yaw
    }
    this.eye = this.pos.y + 1.185
    this.stand = this.pos.clone()
    this.yaw = this.heading
    this.look = this.pitch
  }
  toggle() {
    if (this.line.length < 2) return
    this.auto = !this.auto
    this.e.ui?.walkControls()
  }
  lookBy(dx, dy) {
    this.offset -= dx * 0.0052
    this.angle = clamp(this.angle + dy * 0.00415, -0.849, 0.694)
  }
  next() {
    const route = itinerary(this.e, this.pos, this.heading, this.line[0])
    if (route.length < 2) {
      this.auto = false
      this.e.ui?.walkControls()
      return false
    }
    this.line = route
    this.distance = 0
    return true
  }
  advance(dt) {
    const { keys: k, life, field } = this.e
    const forward = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0)
    const right = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0)
    if (k.has('KeyQ')) this.offset -= 1.49 * dt
    if (k.has('KeyE')) this.offset += 1.49 * dt
    let moved = 0
    if (this.line.length > 1) {
      this.offset -= right * dt * 1.917
      const old = this.distance
      const stride = dt * this.speed * (forward ? forward * 1.896 : this.auto ? 1.037 : 0)
      const end = this.line.at(-1).d
      this.distance = clamp(old + stride, 0, end)
      moved = abs(this.distance - old)
      this.pos.copy(sample(this.line, this.distance))
      const front = sample(this.line, this.distance + 1.677),
        back = sample(this.line, this.distance - 0.471)
      const direction = yaw(front, back)
      const grade = (front.y - back.y) / max(0.61, dist(front, back))
      this.heading += turn(this.heading, direction) * (1 - exp(-dt * 3.63))
      this.pitch = clamp(-0.039 - 0.46 * grade, -0.394, 0.22)
      if (this.distance >= end && stride > 0) {
        if (!this.next()) this.e.ui?.toast('到达了小路尽头')
      }
    } else {
      const a = this.heading + this.offset,
        ds = 1.92 * dt * this.speed
      const x = this.pos.x + ds * (-forward * sin(a) + right * cos(a))
      const z = this.pos.z + ds * (-forward * cos(a) - right * sin(a))
      const h = field.at(x, z)
      if (life.network.ground.land(x, z) && abs(h - this.pos.y) < 0.315) {
        moved = Math.hypot(x - this.pos.x, z - this.pos.z)
        this.pos.set(x, h, z)
      }
    }
    this.travel += moved
    this.gait = lerp(this.gait, moved > 0.0001 ? 1 : 0, 1 - exp(-7 * dt))
  }
  render(dt) {
    const { e, home } = this
    this.progress = clamp(this.progress + dt * (this.exit ? -1.236 : 0.982))
    if (this.progress > 0.94 && !this.exit) this.advance(dt)
    const f = smooth(0, 1, this.progress)
    const c = e.cur
    this.yaw += turn(this.yaw, this.heading + this.offset) * (1 - exp(-dt * 9.6))
    this.look = lerp(this.look, this.pitch + this.angle, 1 - exp(-dt * 7.7))
    this.stand.lerp(this.pos, 1 - exp(-dt * 17.9))
    this.eye = lerp(this.eye, this.pos.y + 1.185, 1 - exp(-dt * 9.37))
    const ground = this.stand
    const bob = sin(this.travel * 9.16) * this.gait * 0.018
    const eye = v(ground.x, this.eye + bob, ground.z)
    const d = 4.62
    const follow = v(-sin(this.yaw) * cos(this.look), -sin(this.look), -cos(this.yaw) * cos(this.look))
    // Interpolate the eye above the roofs first, then lower it onto the road.
    // Interpolating orbit radii alone can send the lens backwards through a wall.
    const from = v(sin(home.yaw) * cos(home.pitch), sin(home.pitch), cos(home.yaw) * cos(home.pitch))
      .multiplyScalar(home.distance)
      .add(home.target)
    const pos = from.lerp(eye, 1 - (1 - f) ** 2)
    pos.y =
      lerp(home.target.y + home.distance * sin(home.pitch), eye.y, f) +
      sin(f * Math.PI) * min(4.3, home.distance * 0.177)
    c.distance = lerp(home.distance, d, f)
    c.pitch = lerp(home.pitch, this.look, f)
    c.yaw = home.yaw + turn(home.yaw, this.yaw) * f
    const n = f === 1 ? follow : v(-sin(c.yaw) * cos(c.pitch), -sin(c.pitch), -cos(c.yaw) * cos(c.pitch))
    c.target.copy(pos).addScaledVector(n, c.distance)
    if (e.art.walkBlend !== f) e.art.setLens(f)
    e.art.view(c.target, c.distance, c.pitch, c.yaw)
    if (this.exit && f <= 0) this.close()
    return true
  }
  close() {
    const { e, home } = this
    for (const c of [e.cur, e.aim]) {
      c.target.copy(home.target)
      c.yaw = home.yaw
      c.pitch = home.pitch
      c.distance = home.distance
    }
    e.art.setLens(0)
    e.walking = null
    e.keys.clear()
    e.ui?.walkControls()
  }
}
