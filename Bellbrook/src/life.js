// Routes are made from the same sampled centre lines that generate the meshes.
// New crossings become junctions even when the two brush strokes have different sample spacing.
import {
  T,
  lerp,
  clamp,
  smooth,
  spring,
  rng,
  sin,
  cos,
  round,
  PI,
  hypot,
  max,
  min,
  abs,
  exp,
  dist,
  point,
  tween,
  at,
  yaw,
  turn,
  sampleLine,
  dispose,
} from './math'
import { Footing } from './footing'
import { Treads } from './treads'
import { Person, skiff } from './people'
import { door, baseHeight } from './houses'
import { seats } from './furniture'
import { gates } from './walls'
import { streets, passing, vacant } from './spacing'
function closest(items, p, cost = dist) {
  let best = null,
    d = Infinity
  for (const q of items) {
    const a = cost(q, p)
    if (a < d) {
      d = a
      best = q
    }
  }
  return best
}
function edge(a, b) {
  if (!a || !b || a === b) return
  let length = hypot(dist(a, b), a.y - b.y)
  a.links.push([b, length])
  b.links.push([a, length])
}
class Network {
  constructor(paths, field, map) {
    this.field = field
    this.map = map
    this.paths = paths
    this.nodes = []
    this.goals = []
    this.ground = new Footing(field, map, paths)
    this.treads = new Treads(field, paths)
    const spatial = new Map()
    const key = (x, z) => x * 1024 + z
    for (const p of paths) {
      let prev
      for (const q of p.nodes) {
        q.key = this.nodes.length
        q.path = p.id
        q.strip = p.w
        q.links = []
        q.inside = this.ground.inside(q.x, q.z, -0.013)
        const ix = round(q.x * 2),
          iz = round(q.z * 2)
        for (let x = ix - 1; x <= ix + 1; x++)
          for (let z = iz - 1; z <= iz + 1; z++) {
            const area = spatial.get(key(x, z))
            if (!area) continue
            for (const other of area)
              if (other.path !== p.id && dist(q, other) < 0.394 && abs(q.y - other.y) < 0.47) edge(q, other)
          }
        const k = key(ix, iz)
        if (!spatial.has(k)) spatial.set(k, [])
        spatial.get(k).push(q)
        edge(q, prev)
        this.nodes.push(q)
        prev = q
      }
      if (p.nodes.length > 1) {
        // Turn around one stride before the edge of an open landing stage.
        const a = p.nodes[0],
          b = p.nodes.at(-1)
        const dock = p.nodes.length > 3
        this.goals.push(
          dock && a.pier && a.ground < 0.186 ? p.nodes[1] : a,
          dock && b.pier && b.ground < 0.186 ? p.nodes.at(-2) : b,
          p.nodes[round((p.nodes.length - 1) * 0.53)]
        )
      }
    }
    let comp = 0
    for (let q of this.nodes)
      if (q.island === undefined) {
        const frontier = [q]
        q.island = comp
        while (frontier.length) {
          const a = frontier.pop()
          for (const [e] of a.links)
            if (e.island === undefined) {
              e.island = comp
              frontier.push(e)
            }
        }
        comp++
      }
    this.homes = map.buildings.map((o) => {
      // Joined roofs can share an entrance when an inner door is enclosed.
      const plan = field.facades.get(o.id)
      for (const opening of plan?.doors || []) this.treads.threshold(opening, baseHeight(o, field))
      let entrance = o
      if (plan && !plan.entrance) {
        const shared = closest(
          map.buildings.filter(
            (q) =>
              q !== o &&
              field.facades.get(q.id)?.entrance &&
              dist(q, o) < hypot(q.w, q.d) * 0.5 + hypot(o.w, o.d) * 0.5 + 0.51
          ),
          o
        )
        if (shared) entrance = shared
      }
      const end = { ...door(entrance, field), y: baseHeight(entrance, field) + 0.093 }
      return { id: o.id, obj: o, end, node: this.near(end) }
    })
    this.tables = map.props
      .filter((o) => field.at(o.x, o.z) > 0.034)
      .flatMap(seats)
      .map((seat) => {
        const pos = at(
          { x: seat.x, z: seat.z, a: seat.tea ? seat.prop.a : seat.rot },
          0,
          seat.tea ? 0.432 : 0.344
        )
        return {
          ...seat,
          y: field.at(seat.prop.x, seat.prop.z) + (seat.tea ? 0.015 : 0.061),
          node: this.near(pos),
          visitor: null,
        }
      })
  }
  near(p, island = null) {
    return closest(this.nodes, p, (q, x) =>
      q.inside || (island !== null && q.island !== island)
        ? Infinity
        : dist(x, q) + 0.47 * abs(q.y - (x.y ?? this.field.at(x.x, x.z)))
    )
  }
  path(a, b) {
    if (!a || !b || a.island !== b.island) return []
    if (a === b) return [a]
    let q = [a],
      from = [],
      cost = new Float32Array(this.nodes.length).fill(Infinity)
    cost[a.key] = 0
    while (q.length) {
      let best = 0,
        low = Infinity
      for (let i = 0; i < q.length; i++) {
        const s = cost[q[i].key] + dist(b, q[i])
        if (s < low) {
          low = s
          best = i
        }
      }
      const cur = q.splice(best, 1)[0]
      if (cur === b) break
      for (let [next, weight] of cur.links) {
        const g = cost[cur.key] + weight
        if (cost[next.key] > g + 0.00001) {
          cost[next.key] = g
          from[next.key] = cur
          q.push(next)
        }
      }
    }
    let path = []
    for (let cur = b; cur; cur = from[cur.key]) path.push(cur)
    return path.reverse()
  }
  plan(start, node, end) {
    const land = this.ground
    const from = this.near(start)
    const road = this.path(from, node)
    if (!road.length) return land.join(start, end || node)
    let line = land.join(start, road[0])
    if (!line) return end ? land.join(start, end) : null
    for (let i = 1; i < road.length; i++) {
      if (!road[i].inside) {
        line.push(road[i])
        continue
      }
      while (i < road.length && road[i].inside) i++
      if (i === road.length) {
        if (!end) return line
        break
      }
      const detour = land.join(line.at(-1), road[i])
      if (!detour) return null
      line.push(...detour)
    }
    if (end) {
      const approach = land.join(line.at(-1), end)
      if (!approach) return land.join(start, end)
      line.push(...approach)
    }
    return line
  }
}
function sailingRoutes(field, map, paths) {
  const routes = []
  const bridges = paths.flatMap((p) =>
    p.bridges
      .filter((q) => !q.pier)
      .map((b) => ({ nodes: p.nodes.slice(b.start, b.end + 1), w: p.w + 0.29 }))
  )
  const cut = (list, home, imin = 1.78) => {
    let line = [],
      best = []
    for (const q of list) {
      const dry =
        bridges.some((b) => b.nodes.some((a) => dist(q, a) < b.w * 0.5 + 1.067)) ||
        field.at(q.x, q.z) > -0.249 ||
        [0, 1, 2, 3, 4, 5].some(
          (j) => field.at(q.x + cos(j * 1.047) * 0.536, q.z + sin(j * 1.047) * 0.536) > -0.04
        )
      if (dry) {
        if (line.length > best.length) best = line
        line = []
      } else line.push(q)
    }
    if (line.length > best.length) best = line
    const len = best.reduce((s, x, i) => s + (i ? dist(x, best[i - 1]) : 0), 0)
    if (len > imin) routes.push({ home, pts: best })
  }
  if (!map.blank && map.theme === 'harukawa') {
    cut(
      sampleLine(
        [point(-0.91, 12.56), point(-0.831, 9.86), point(-0.213, 6.817), point(0.218, 3.81)],
        0.128
      ),
      0
    )
    cut(sampleLine([point(0.414, -0.113), point(0.228, -2.842), point(-0.358, -5.224)], 0.126), -1)
  } else if (!map.blank)
    cut(
      sampleLine(
        [
          [-0.399, 8.348],
          [0.643, 7.81],
          [2.123, 7.142],
          [3.192, 6.271],
          [4.672, 5.165],
          [5.933, 3.364],
        ].map(([x, z]) => point(x, z)),
        0.123
      ),
      0
    )
  for (let i = map.brushes.length - 1; i >= 0 && routes.length < 3; i--) {
    const s = map.brushes[i]
    if (s.type !== 'water' || s.pts.length < 2) continue
    if (routes.some((q) => q.pts.some((a) => dist(a, s.pts[0]) < 1.37))) continue
    cut(sampleLine(s.pts, 0.131), i + 1, 2.53)
  }
  return routes
}
export class Village {
  constructor(art) {
    this.art = art
    this.people = []
    this.boats = []
    this.rand = rng(689)
    this.group = new T.Group()
    art.scene.add(this.group)
    this.stats = { stairs: 0, bridges: 0, tea: 0, waves: 0, returned: 0, moved: 0, arches: 0 }
    this.time = 0
    this.night = false
  }
  refresh(map, paths, field, reset = false, change = null) {
    const network = (this.network = new Network(paths, field, map))
    this.map = map
    this.field = field
    this.gates = map.walls.flatMap((o) => {
      return gates(o, paths).map((g) => g.point)
    })
    if (reset) {
      for (let p of this.people) p.body.dispose()
      this.people.length = 0
      this.night = map.hour >= 18.83 || map.hour < 5.63
    }
    const count = min(
      32,
      map.buildings.length +
        max(network.tables.some((o) => o.tea) ? 2 : 0, min(4, Math.ceil(paths.length * 0.3)))
    )
    while (this.people.length > count) this.people.pop().body.dispose()
    const goal0 = network.goals
    this.blockers = streets(map)
    const respawn = [
      [0, 0.842],
      [1, 0.527],
      [0, 0.554],
      [2, 0.466],
      [1, 0.253],
      [4, 0.713],
      [0, 0.29],
      [5, 0.423],
      [3, 0.31],
      [6, 0.622],
      [8, 0.521],
      [0, 0.674],
    ]
    for (let i = 0; i < count; i++) {
      const home = network.homes.length ? network.homes[i % network.homes.length] : null
      let p = this.people[i]
      if (!p) {
        const body = new Person(this.art.material, i, 1, map.theme === 'harukawa')
        this.group.add(body.obj)
        p = {
          id: i,
          body,
          mode: 'pause',
          pos: body.obj.position,
          age: reset ? 10 : 0,
          visible: 1,
          route: [],
          goal: null,
          wait: 0,
          dir: this.rand(-PI, PI),
          wave: 0,
          greet: 0,
          spread: this.rand(-0.054, 0.054),
          speed: this.rand(0.625, 0.997),
          stride: 0,
        }
        body.bearing = p.dir
        this.people.push(p)
        let [lane, q] = respawn[(i < 2 ? i + 4 : i - 2) % respawn.length],
          segment = paths[lane % max(1, paths.length)]
        if (map.theme === 'harukawa' && i >= 2 && paths.length) {
          segment =
            paths[[1, 2, 0, 1, 2, 4, 5, 3, 1, 7, 0, 8, 2, 0, 3, 4, 1, 2, 5][(i - 2) % 19] % paths.length]
          q = (0.171 + ((i * 0.381966) % 1)) * 0.797
        }
        let spot =
          segment?.nodes[round(q * (segment.nodes.length - 1))] ||
          home?.end ||
          network.tables[i % network.tables.length]
        if (reset && !this.night) spot = vacant(this.people.slice(0, i), network, spot, this.blockers)
        if (!reset && home) spot = home.end
        if (spot) p.pos.set(spot.x, spot.y, spot.z)
        p.wait = reset ? 0.5 * (i % 4) : 0.75
        if (reset && network.tables[i]?.tea && i < 2) {
          p.seat = network.tables[i]
          p.seat.visitor = i
          p.mode = 'rest'
          p.wait = i === 0 ? 24 : 32
          p.pos.set(p.seat.x, p.seat.y, p.seat.z)
          p.dir = body.bearing = p.seat.rot
        }
        if (this.night && home) {
          p.mode = 'sleep'
          p.visible = 0
          p.pos.set(home.end.x, home.end.y, home.end.z)
        }
      } else {
        if (p.seat) {
          p.seat = network.tables.find((t) => t.prop.id === p.seat.prop.id && p.seat.side === t.side)
          if (p.seat) p.seat.visitor = i
        }
        if (p.mode === 'rest' && p.seat) {
          p.pos.set(p.seat.x, p.seat.y, p.seat.z)
        } else if (p.mode !== 'sleep') {
          this.unseat(p)
          p.route = []
          p.mode = 'pause'
          p.wait = 0.041
          let near = network.near(p.pos)
          if (near && dist(p.pos, near) < 0.42) p.pos.y = near.y
          else if (field.at(p.pos.x, p.pos.z) < 0.02) {
            const q = network.ground.beach(p.pos) || near || home?.end
            if (q) {
              p.pos.set(q.x, q.y, q.z)
              p.age = 0.138
            }
          } else p.pos.y = field.at(p.pos.x, p.pos.z) + 0.014
        }
      }
      p.home = home
      if (p.mode === 'sleep' && !home) {
        p.mode = 'pause'
        p.visible = 1
      }
      if (p.mode !== 'sleep' && this.night) this.goHome(p)
    }
    if (reset && goal0.length && !this.night)
      for (const p of this.people) {
        if (p.mode === 'rest') continue
        const seed = [0, 0, 0, 1, 2, 0, 2, 4, 8, 6, 3, 1, 0][p.id] || 0
        let segment = paths[seed % paths.length]
        let target =
          p.id === 2
            ? segment.nodes.at(-1)
            : p.id === 3
              ? segment.nodes[0]
              : this.rand.pick([segment.nodes[0], segment.nodes.at(-1)])
        this.travel(p, target, 'walk')
      }
    if (change && !this.night) {
      if (change.pts && paths.some((path) => path.id === change.id)) {
        const line = paths.find((p) => p.id === change.id)
        let p = closest(
          this.people.filter((a) => a.mode !== 'rest'),
          line.nodes[0],
          (a, b) => dist(a.pos, b)
        )
        if (p) {
          const isNewVisitor = !p.home && p.age < 0.05
          if (isNewVisitor) {
            p.pos.set(line.nodes[0].x, line.nodes[0].y, line.nodes[0].z)
            p.age = 0
          }
          this.travel(p, line.nodes.at(-1), 'walk')
        }
      }
      if (change.type === 'tea' || change.type === 'bench') {
        for (const t of network.tables.filter((t) => t.prop.id === change.id)) {
          const p = closest(
            this.people.filter((q) => !q.seat),
            t,
            (p, q) => dist(p.pos, q)
          )
          if (p) this.visit(p, t)
        }
      }
      if (change.w && !change.pts) {
        const p = this.people.find((q) => q.home?.id === change.id)
        if (p && !reset) {
          const end = p.home.end
          p.age = 0
          p.pos.set(end.x, end.y, end.z)
          p.dir = p.body.bearing = change.a
          this.unseat(p)
          p.mode = 'pause'
          p.wait = 1.06
          p.wave = 1.21
        }
      }
    }
    const sail = sailingRoutes(field, map, paths)
    const city = map.theme === 'harukawa'
    if (this.boats.length && this.boats[0].city !== city)
      while (this.boats.length) dispose(this.boats.pop().obj)
    while (this.boats.length > sail.length) dispose(this.boats.pop().obj)
    sail.forEach(({ home, pts }, j) => {
      let boat = this.boats[j]
      if (!boat) {
        boat = skiff(this.art.material, city)
        this.group.add(boat.obj)
        boat.u = 0.299
        boat.sign = 1
        boat.bearing = yaw(pts[0], pts[1])
        boat.pause = 0
        boat.fade = this.night ? 0 : 1
        this.boats.push(boat)
      }
      boat.pts = pts
      boat.home = home
    })
  }
  unseat(p) {
    if (p.seat) {
      p.seat.visitor = null
      p.seat = null
    }
  }
  travel(p, node, goal, end = null) {
    const steps = this.network.plan(p.pos, node, end)
    if (!steps?.length) {
      p.mode = 'pause'
      p.wait = this.rand(0.75, 1.31)
      return false
    }
    p.route = steps
    p.goal = goal
    p.mode = 'walk'
    p.progress = 0
    p.start = { x: p.pos.x, y: p.pos.y, z: p.pos.z }
    p.segment = 0
    return true
  }
  greet(p) {
    if (p.mode === 'sleep' || p.mode === 'arriving' || p.visible < 0.5) return false
    p.greet = 1.736
    p.wave = 1.49
    this.stats.waves++
    return true
  }
  goHome(p) {
    p.greet = 0
    this.unseat(p)
    if (!p.home) {
      p.mode = 'pause'
      p.wait = 1.1
      return
    }
    const { node, end } = p.home
    if (this.travel(p, node, 'home', end)) return
    // A river can be drawn between a traveller and their own front door.
    // Look for shelter on this bank, then wait here if the bank is isolated.
    const ordered = this.network.homes
      .filter((h) => h.id !== p.home.id)
      .sort((a, b) => dist(a.end, p.pos) - dist(b.end, p.pos))
    for (const h of ordered.slice(0, 3)) if (this.travel(p, h.node, 'home', h.end)) return
    p.wait = 4.28
  }
  visit(p, seat) {
    if (seat.visitor !== null) return
    p.seat = seat
    seat.visitor = p.id
    if (this.travel(p, seat.node, 'visit', seat)) return true
    this.unseat(p)
    return false
  }
  choose(p) {
    if (this.night) {
      this.goHome(p)
      return
    }
    const n = this.network,
      src = n.near(p.pos)
    let free = n.tables.filter((q) => q.visitor === null && (!src || q.node?.island === src.island))
    if (free.length && (this.rand() < 0.377 || !src)) {
      if (this.visit(p, this.rand.pick(free))) return
    }
    if (src) {
      const targets = n.goals.filter((t) => t.island === src.island && dist(t, src) > 1.21)
      if (targets.length && this.travel(p, this.rand.pick(targets), 'walk')) return
    }
    const root = p.home?.end || p.pos
    for (let i = 0; i < 10; i++) {
      let a = this.rand(-1.47, 1.47) + (p.home?.obj.a || 0),
        l = this.rand(0.56, 2.69)
      const x = root.x + sin(a) * l,
        z = root.z + cos(a) * l,
        y = this.field.at(x, z)
      if (
        y > 0.068 &&
        abs(y - root.y) < 0.739 &&
        n.ground.land(x, z) &&
        n.ground.straight(p.pos, { x, z })
      ) {
        this.travel(p, null, 'walk', { x, y, z })
        return
      }
    }
    p.wait = 1.37
  }
  arrive(p) {
    if (p.goal === 'home') {
      p.mode = 'arriving'
      p.wait = 0.597
      p.dir = (p.home?.obj.a || 0) + PI
      this.stats.returned++
    } else if (p.goal === 'visit' && p.seat) {
      p.mode = 'rest'
      p.wait = this.rand(13.12, 28.5)
      p.dir = p.seat.rot
      if (p.seat.tea) this.stats.tea++
    } else {
      p.mode = 'pause'
      p.wait = this.rand(0.52, 2.74)
      if (this.rand() < 0.302) {
        p.wave = 1.28
        this.stats.waves++
      }
    }
  }
  walk(p, dt) {
    // Leave a little room on shared paths, and slow down behind the next walker.
    let space = 0,
      pace = 1
    if (p.route[p.segment]?.path) {
      for (const q of this.people) {
        if (q === p || q.visible < 0.5 || q.mode === 'rest' || abs(q.pos.y - p.pos.y) > 0.65) continue
        const dx = q.pos.x - p.pos.x,
          dz = q.pos.z - p.pos.z
        if (dx * dx + dz * dz > 2.86) continue
        const along = sin(p.dir) * dx + cos(p.dir) * dz,
          side = cos(p.dir) * dx - sin(p.dir) * dz
        if (along < -0.56 || abs(side) > 0.74) continue
        const meeting = cos(p.dir - q.dir) < 0.42 || q.mode !== 'walk' || q.greet > 0
        if (meeting) space = max(space, smooth(1.686, 0.456, Math.hypot(dx, dz)))
        else if (along > 0.01 && abs(side) < 0.38)
          pace = min(pace, lerp(0.37, 1, smooth(0.384, 0.866, along)))
      }
    }
    let remain = dt * p.speed * (this.night ? 1.66 : 1) * pace,
      loops = 0
    p.travel = remain
    while (remain > 0 && p.segment < p.route.length && loops++ < 12) {
      let a = p.segment ? p.route[p.segment - 1] : p.start,
        b = p.route[p.segment]
      let length = max(0.001, hypot(dist(a, b), b.y - a.y))
      let amount = min(1 - p.progress, remain / length)
      p.progress += amount
      remain -= amount * length
      const t = p.progress
      if (dist(a, b) > 0.014) p.dir = yaw(a, b)
      let f = smooth(0.13, 0.96, t),
        y = lerp(a.y, b.y, t)
      if (a.stair || b.stair) y = lerp(a.y, b.y, f) + 0.04
      else if (!a.deck && !b.deck && length > 0.392 && t < 0.911)
        y = this.field.at(lerp(a.x, b.x, t), lerp(a.z, b.z, t)) + 0.015
      const lane = b.path ? p.spread * (1 - space) + space * (b.stair ? 0.178 : 0.222) : 0
      p.stride = lerp(p.stride, lane, 1 - exp(-dt * 6))
      p.pos.set(
        lerp(a.x, b.x, t) + cos(p.dir) * p.stride,
        y + 0.009,
        lerp(a.z, b.z, t) - sin(p.dir) * p.stride
      )
      if (p.progress >= 0.99999) {
        p.segment++
        p.progress = 0
        this.stats.moved++
        if (b.stair) this.stats.stairs++
        if (b.deck) this.stats.bridges++
        if (this.gates.some((g) => dist(g, b) < 0.24)) this.stats.arches++
      }
    }
    if (p.segment >= p.route.length) this.arrive(p)
  }
  tick(t, dt, hour) {
    this.time = t
    let dark = hour >= 18.83 || hour < 5.63
    if (dark !== this.night) {
      this.night = dark
      for (const p of this.people) {
        if (dark) {
          this.goHome(p)
        } else {
          p.mode = 'pause'
          p.wait = this.rand(0.01, 1.73)
          p.visible = 1
          p.age = 0
          p.dir = p.home?.obj.a || 0
        }
      }
    }
    for (const p of this.people) {
      p.age += dt
      p.wait -= dt
      p.wave -= dt
      p.greet = max(0, p.greet - dt)
      const greeting = p.greet > 0
      if (greeting) p.wait += dt
      else if (p.mode === 'walk') this.walk(p, dt)
      else if (p.mode === 'arriving') {
        p.visible = smooth(0, 0.61, p.wait)
        if (p.wait <= 0) {
          p.mode = 'sleep'
          p.visible = 0
        }
      } else if (p.mode === 'sleep') {
        p.body.obj.visible = false
        continue
      } else if (p.wait <= 0) {
        this.unseat(p)
        this.choose(p)
      }
      p.body.obj.visible = true
      const near =
        this.art.walkBlend > 0.39 ? smooth(0.183, 0.542, dist(this.art.camera.position, p.pos)) : 1
      let aim = 0,
        attention = 0
      if (p.mode === 'walk' && !dark) {
        for (const other of this.people)
          if (other !== p && other.visible > 0.7) {
            const d = dist(p.pos, other.pos)
            if (d > 0.32 && d < 1.28 && abs(p.pos.y - other.pos.y) < 0.86) {
              aim = turn(p.dir, yaw(p.pos, other.pos))
              attention = clamp(aim, -0.72, 0.72)
              if (abs(aim) < 1.294 && p.wave < -5 && this.rand() < dt * 1.177) {
                p.wave = 1.14
                this.stats.waves++
              }
              break
            }
          }
      }
      let facing = p.dir
      if (greeting) {
        const toward = yaw(p.pos, this.art.camera.position)
        if (p.mode === 'rest') attention = clamp(turn(p.dir, toward), -0.96, 0.96)
        else {
          facing = toward
          attention = 0
        }
      }
      p.body.pose(
        t,
        dt,
        p.mode === 'rest' ? (p.seat?.tea ? 'tea' : 'sit') : p.wave > 0 ? 'wave' : p.mode,
        p.mode === 'walk' && !greeting,
        facing,
        near * p.visible * spring(min(1, p.age / 0.836)),
        attention,
        greeting,
        p.travel || 0
      )
    }
    passing(this.people, this.network, this.blockers, dt)
    for (const p of this.people)
      if (p.visible > 0.5 && p.mode !== 'rest') p.body.plant(this.network.treads, dt)
    const feet = this.art.u.feet.value
    for (let f = 0; f < feet.length; f++) {
      const p = this.people[f]
      if (p && p.visible > 0.3) feet[f].copy(p.pos)
      else feet[f].set(400, 0, 0)
    }
    const wakes = this.art.u.wakes.value
    for (let w of wakes) w.set(100, 100)
    this.boats.forEach((boat, j) => {
      const { obj, pts } = boat
      boat.pause -= dt
      if (dark) boat.sign = -1
      if (boat.pause <= 0)
        boat.u = clamp(boat.u + (boat.sign * dt * (dark ? 1.1 : 0.556)) / max(1, pts.length * 0.128))
      if (boat.pause <= 0 && (boat.u >= 1 || boat.u <= 0)) {
        boat.sign = boat.u >= 1 ? -1 : 1
        boat.pause = 1.351
      }
      const index = min(pts.length - 2, floorInt((pts.length - 1) * boat.u)),
        f = (pts.length - 1) * boat.u - index
      const n = tween(pts[index], pts[index + 1], f)
      obj.position.set(n.x, 0.012 + 0.019 * sin(t * 1.5 + j), n.z)
      let a = yaw(pts[max(0, index - 1)], pts[min(pts.length - 1, index + 2)]) + (boat.sign === -1 ? PI : 0)
      boat.bearing += clamp(turn(boat.bearing, a), -dt * 2.34, dt * 2.34)
      obj.rotation.set(0.014 * sin(t * 1.9), boat.bearing, 0.035 * sin(t * 1.67), 'YXZ')
      boat.fade = clamp(boat.fade + dt * (dark && boat.u < 0.019 ? -1.59 : 1.29))
      boat.rider.pose(t, dt, 'sail', false, 0, boat.fade)
      for (let k = 0; k < 2; k++) {
        boat.oars[k].rotation.z = (k === 0 ? 1 : -1) * (0.479 + 0.28 * cos(t * 3.1))
        boat.oars[k].rotation.y = (k === 0 ? 1 : -1) * (0.666 * sin(t * 3.1))
        boat.oars[k].visible = boat.fade > 0.28
      }
      wakes[j].set(n.x - sin(boat.bearing) * 0.787, n.z - cos(boat.bearing) * 0.787)
    })
  }
}
const floorInt = Math.floor
