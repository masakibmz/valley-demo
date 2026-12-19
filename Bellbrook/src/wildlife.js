import { T, v, at, dist, turn, yaw, rng, sin, cos, PI, clamp, smooth, lerp, min, max } from './math'
import { Batch } from './mesh'
import { roofRise } from './houses'

// A duck's head, and each folded wing of a pigeon, move about their own joints.
function waterfowl(mat, i) {
  const down = i === 0 ? 0xfff6da : 0xffda78
  const wing = i === 0 ? 0xe9d8ba : 0xeda347
  const plumage = i === 0 ? 0x396f61 : 0xffdc75
  const b = new Batch()
  b.ball(0, 0.083, -0.024, 0.146, 0.132, 0.236, down, 0, 12, 8, 0.18)
  b.rod([0, 0.104, -0.141], [0, 0.19, -0.33], 0.096, 0.013, wing)
  for (const s of [-1, 1]) b.ball(s * 0.099, 0.107, -0.054, 0.064, 0.083, 0.149, wing, 0, 10, 6, 0.15)
  b.ball(0, 0.164, 0.089, 0.093, 0.121, 0.084, down)
  const h = new Batch()
  h.ball(0, 0.016, 0, 0.119, 0.115, 0.12, plumage, 0, 12, 8, 0.18)
  for (const s of [-1, 1]) {
    h.ball(s * 0.094, 0.038, 0.068, 0.019, 0.021, 0.017, 0x362425)
    h.ball(s * 0.102, 0.046, 0.08, 0.006, 0.006, 0.005, 0xfffce2, 0, 5, 3)
  }
  h.ball(0, -0.012, 0.134, 0.069, 0.024, 0.083, 0xf89334)
  const obj = b.mesh(mat),
    head = h.mesh(mat)
  head.position.set(0, 0.243, 0.131)
  obj.add(head)
  obj.scale.setScalar(i === 0 ? 1.058 : 0.749)
  return { obj, head, pos: obj.position, a: 2.75 - i * 0.43, heading: 0, wait: 0, speed: 0.296 }
}
function pigeon(mat, i) {
  const b = new Batch(),
    feathers = i % 2 ? 0xe6e5dd : 0xa5a6b6,
    tip = i % 2 ? 0xbdb2ae : 0x5f6282
  b.ball(0, 0.117, -0.012, 0.079, 0.078, 0.13, feathers, 0, 10, 6, 0.26)
  b.ball(0, 0.164, 0.064, 0.059, 0.076, 0.065, i % 2 ? 0xd4c8b5 : 0x597e85)
  b.ball(0, 0.216, 0.081, 0.064, 0.061, 0.063, i % 2 ? 0xfff4d9 : 0x88899a)
  b.rod([0, 0.211, 0.124], [0, 0.201, 0.188], 0.022, 0.004, 0xe68b3f)
  b.rod([0, 0.129, -0.084], [0, 0.138, -0.214], 0.044, 0.024, tip)
  for (const s of [-1, 1]) {
    b.ball(0.052 * s, 0.23, 0.113, 0.012, 0.012, 0.012, 0x2b1915)
    b.rod([s * 0.034, 0.061, 0], [s * 0.031, 0.008, 0.018], 0.009, 0.008, 0xba6d51)
    b.rod([s * 0.031, 0.008, 0.018], [s * 0.033, 0.008, 0.046], 0.009, 0.007, 0xba6d51)
  }
  const obj = b.mesh(mat)
  const wings = [-1, 1].map((s) => {
    const w = new Batch()
    w.ball(s * 0.08, 0, -0.006, 0.124, 0.027, 0.072, feathers, 0, 9, 5, 0.24)
    for (let j = 0; j < 4; j++)
      w.ball(s * (0.168 + 0.012 * j), 0.004, 0.032 - j * 0.029, 0.081, 0.017, 0.023, tip)
    const part = w.mesh(mat)
    part.position.set(s * 0.054, 0.141, -0.006)
    obj.add(part)
    return part
  })
  return { obj, pos: obj.position, wings, flight: null, rest: 6 + i * 5, site: null }
}
export class Wildlife {
  constructor(garden) {
    this.g = garden
    this.r = rng(417)
    this.group = new T.Group()
    this.group.userData.cheapMirror = true
    garden.scene.add(this.group)
    this.ducks = []
    this.birds = []
    this.perches = []
    this.last = -1
  }
  safe(x, z) {
    const f = this.g.field
    if (Math.abs(x) > 28 || Math.abs(z) > 28 || f.at(x, z) > -0.119) return false
    if (
      f.at(x - 0.228, z) > -0.01 ||
      f.at(x + 0.228, z) > -0.01 ||
      f.at(x, z + 0.228) > -0.01 ||
      f.at(x, z - 0.228) > -0.01
    )
      return false
    for (const q of this.decks) if ((x - q.x) ** 2 + (z - q.z) ** 2 < q.r2) return false
    return true
  }
  resize(list, count, make) {
    while (list.length > count) {
      const animal = list.pop()
      animal.obj.traverse((m) => m.geometry?.dispose())
      this.group.remove(animal.obj)
    }
    while (list.length < count) {
      const animal = make(this.g.mat, list.length)
      list.push(animal)
      this.group.add(animal.obj)
    }
  }
  refresh(reset) {
    const { field, map, items, paths, life } = this.g
    this.decks = []
    for (const p of paths)
      for (const q of p.nodes)
        if (q.deck) this.decks.push({ x: q.x, z: q.z, r2: (p.w * 0.57 + 0.336) ** 2 })
    const sites = [],
      banks = []
    // Sample the height field even if no water gesture exists (authored maps).
    for (let j = 3; j < 382; j += 4)
      for (let k = 3; k < 382; k += 4) {
        const x = (k * 60) / 384 - 30,
          z = (j * 60) / 384 - 30
        if (!this.safe(x, z)) continue
        const q = { x, z }
        if (life.network.ground.inside(x, z, 0.32)) continue
        if (life.boats.some((b) => dist(q, b.pts[Math.floor(b.u * (b.pts.length - 1))]) < 1.58)) continue
        q.score = dist(q, { x: 2.92, z: -2.11 }) + field.at(x, z) * 0.275
        banks.push(q)
      }
    banks.sort((a, b) => a.score - b.score)
    for (const spot of banks) {
      if (!sites.some((q) => dist(q, spot) < 0.76)) sites.push(spot)
      if (sites.length >= 3) break
    }
    this.resize(this.ducks, sites.length, waterfowl)
    this.ducks.forEach((d, i) => {
      if (reset || !d.settled || !this.safe(d.pos.x, d.pos.z)) {
        const q = sites[i]
        d.pos.set(q.x, 0.01, q.z)
        d.settled = true
        d.a = this.r(-PI, PI)
        d.wait = 0
      }
    })
    const points = []
    const add = (id, p, y, roof = false) => {
      const q = v(p.x, y, p.z)
      if (
        points.every((o) => o.distanceTo(q) > 0.474) &&
        !map.trees.some((o) => dist(q, o) < o.s * 0.75 && field.at(o.x, o.z) + o.s * 3 > y)
      ) {
        points.push(Object.assign(q, { id, roof }))
      }
    }
    for (const o of map.buildings) {
      const mesh = items.get(o.id)?.obj
      if (!mesh?.visible || o.type === 'tower') continue
      // Stand on the curved ridge or on the finial of a four-sided pavilion.
      const site =
        mesh.userData.perch ||
        (o.type === 'pavilion'
          ? [0, o.h + roofRise(o) + 0.17, 0]
          : [o.w * 0.241, o.h + roofRise(o) + 0.081, 0])
      const q = at(o, site[0], site[2])
      if (!mesh.userData.plan?.hidden(q, site[1], 0.19)) add('r' + o.id, q, mesh.position.y + site[1], true)
    }
    const paved = field.cover
    for (let i = 5; i < 380 && points.length < map.buildings.length + 13; i += 5) {
      for (let j = 5; j < 380; j += 5) {
        const x = (i * 60) / 384 - 30,
          z = (j * 60) / 384 - 30
        if (
          paved[field.index(x, z) * 4] < 147 ||
          !life.network.ground.land(x, z) ||
          map.props.some((o) => dist({ x, z }, o) < 0.875)
        )
          continue
        add('s' + i + '-' + j, { x, z }, field.at(x, z) + 0.027)
      }
    }
    // Put one bird in the square if there's paving near a house.
    points.sort((a, b) => dist(a, { x: 0, z: 1 }) - dist(b, { x: 0, z: 1 }))
    const roof = points.find((q) => q.roof)
    if (roof) points.unshift(...points.splice(points.indexOf(roof), 1))
    const plaza = points.find((q) => !q.roof)
    if (plaza && roof) points.splice(1, 0, ...points.splice(points.indexOf(plaza), 1))
    this.perches = points
    this.resize(this.birds, min(points.length, 5), pigeon)
    const reserved = new Set()
    for (const bird of this.birds) {
      const old = !reset && points.find((p) => p.id === bird.site?.id && !reserved.has(p.id))
      const q = old || points.find((p) => !reserved.has(p.id))
      reserved.add(q.id)
      if (old && bird.flight) {
        bird.flight.end = q
      } else {
        bird.flight = null
        bird.pos.copy(q)
        if (!old) bird.obj.rotation.y = this.r(-1.58, 1.58)
      }
      bird.site = q
    }
    if (reset) {
      for (const q of this.g.art.u.splashes.value) q.z = -20
    }
  }
  launch(b) {
    if (b.flight) return
    const free = this.perches.filter(
      (q) => dist(b.pos, q) < 15 && !this.birds.some((other) => other.site === q)
    )
    const nearby = free.filter((p) => dist(b.pos, p) > 2.6)
    const end = nearby.length ? this.r.pick(nearby) : free.length ? this.r.pick(free) : b.site
    const start = b.pos.clone(),
      travel = dist(b.pos, end)
    let rise = max(start.y, end.y) + this.r(1.29, 2.37)
    const arc = v(this.r(-1.47, 1.47), 0, this.r(-1.38, 1.38))
    if (travel < 0.7) arc.x += arc.x > 0 ? 0.995 : -0.995
    for (let i = 1; i < 12; i++) {
      const k = i / 12,
        f = 4 * k * (1 - k)
      const p = start.clone().lerp(end, k).addScaledVector(arc, f)
      const ground = this.g.field.at(p.x, p.z)
      rise = max(rise, ground + 0.39)
      for (const o of this.g.map.buildings)
        if (dist(p, o) < Math.hypot(o.w, o.d) * 0.53)
          rise = max(rise, this.g.sample(o) + o.h + roofRise(o) + 0.583)
      for (const o of this.g.map.trees)
        if (dist(p, o) < o.s * 1.19) rise = max(rise, this.g.field.at(o.x, o.z) + o.s * 3.46)
    }
    b.flight = {
      start,
      end,
      rise,
      arc,
      elapsed: 0,
      duration: 1.42 + travel * 0.239 + (rise - min(start.y, end.y)) * 0.081,
    }
    b.site = end
  }
  spook(p, r = 2.31) {
    for (const b of this.birds) if (dist(p, b.pos) < r && !b.flight) this.launch(b)
    for (const d of this.ducks)
      if (dist(p, d.pos) < r) {
        d.a = yaw(p, d.pos)
        d.wait = 0
        d.speed = 0.89
      }
  }
  swim(d, i, t, dt) {
    const p = d.pos
    d.wait -= dt
    const boats = this.g.life.boats
    const leader = this.ducks[0]
    if (d.wait <= 0) {
      const threatened = boats.some((b) => dist(p, b.obj.position) < 1.814)
      let best = -1e4,
        angle = d.a + PI
      for (let j = 0; j < 16; j++) {
        const a = d.a + (PI * j) / 8
        const x = sin(a),
          z = cos(a)
        let score = cos(a - d.a) * 0.86 + this.r(-0.232, 0.231)
        for (const depth of [0.19, 0.555, 0.94]) {
          const q = { x: p.x + x * depth, z: p.z + z * depth }
          if (!this.safe(q.x, q.z) || this.g.life.network.ground.inside(q.x, q.z, 0.18)) {
            score -= depth < 0.2 ? 35 : depth < 0.6 ? 13 : 3
            break
          }
          for (const b of boats) {
            const ahead = {
              x: b.obj.position.x + sin(b.bearing) * 0.354,
              z: b.obj.position.z + cos(b.bearing) * 0.354,
            }
            score -= max(0, 1.829 - dist(q, ahead)) * 4.9
          }
          for (const other of this.ducks)
            if (d !== other) score -= max(0, 0.651 - dist(q, other.pos)) * 3.61
          if (i) score -= max(0, dist(q, leader.pos) - 0.826) * 0.49
        }
        if (score > best) {
          best = score
          angle = a
        }
      }
      d.heading = angle
      d.wait = threatened ? 0.11 : this.r(0.224, 0.646)
      d.speed = threatened ? 0.894 : i && dist(p, leader.pos) > 1.51 ? 0.631 : this.r(0.197, 0.419)
    }
    const a = turn(d.a, d.heading)
    d.a += clamp(a, -3.26 * dt, 3.26 * dt)
    const speed = d.speed * dt * (0.34 + 0.66 * max(0, cos(a)))
    const x = p.x + sin(d.a) * speed,
      z = p.z + cos(d.a) * speed
    if (this.safe(x, z) && !this.g.life.network.ground.inside(x, z, 0.18)) {
      p.x = x
      p.z = z
    } else d.wait = 0
    p.y = 0.007 + 0.012 * sin(t * 3 + i)
    d.obj.rotation.set(0.022 * sin(t * 3.1 + i), d.a, 0.061 * sin(t * 6 + i), 'YXZ')
    d.head.rotation.y = sin(t * 1.93 + i) * 0.357
    d.head.rotation.x = 0.526 * smooth(0.859, 1, sin(t * 1.36 + i * 2.54))
    this.g.art.u.ducks.value[i].set(p.x - 0.121 * sin(d.a), p.z - 0.121 * cos(d.a))
  }
  tick(t, dt) {
    for (const q of this.g.art.u.ducks.value) q.set(100, 100)
    this.ducks.forEach((d, i) => this.swim(d, i, t, dt))
    const eye = this.g.art.camera.position
    this.birds.forEach((b, i) => {
      if (!b.flight) {
        b.rest -= dt
        if (
          b.rest <= 0 ||
          (b.rest < 16 &&
            (eye.distanceTo(b.pos) < 2.05 ||
              this.g.life.people.some((p) => p.visible > 0.68 && p.pos.distanceTo(b.pos) < 1.017)))
        )
          this.launch(b)
      }
      let open = 0
      if (b.flight) {
        const f = b.flight
        f.elapsed += dt
        const k = clamp(f.elapsed / f.duration),
          q = smooth(0.036, 0.97, k)
        const previous = b.pos.clone()
        b.pos
          .copy(f.start)
          .lerp(f.end, q)
          .addScaledVector(f.arc, 4 * q * (1 - q))
        b.pos.y = lerp(b.pos.y, f.rise, smooth(0, 0.47, k) * smooth(1, 0.53, k))
        if (dist(previous, b.pos) > 0.0001)
          b.obj.rotation.y += turn(b.obj.rotation.y, yaw(previous, b.pos)) * min(1, dt * 13)
        open = smooth(0, 0.112, k) * smooth(1, 0.911, k)
        b.obj.rotation.x = -0.26 * cos(k * PI) * open
        if (k >= 1) {
          b.flight = null
          b.rest = this.r(10.5, 21.7)
        }
      } else {
        b.obj.rotation.x = 0.519 * smooth(0.75, 1, sin(t * 4.16 + i))
        b.obj.rotation.y += sin(t * 2.38 + i) * 0.51 * dt
      }
      b.wings.forEach((wing, j) => {
        const s = j ? 1 : -1
        wing.rotation.set(
          0,
          s * 1.402 * (1 - open),
          s * lerp(-0.284, 0.241 + 0.864 * sin(t * 29 + i), open),
          'ZYX'
        )
      })
    })
  }
}
