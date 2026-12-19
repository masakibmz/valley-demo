import { T, v, sin, abs, exp, spring, dist, at, local, min, max, clamp, dispose, smooth } from './math'
import { isBuilding, isFlower } from './themes'
import { Field } from './valley'
import { construct, baseHeight, door, masonry } from './houses'
import {
  treeMesh,
  grassLand,
  woodland,
  placeWoods,
  peaks,
  banks,
  borders,
  cascades,
  patchwork,
} from './garden'
import { trail, roadMesh, wallMesh, pathMask, linkDecks } from './roads'
import { wallFrame, wallAt, wallNear, jointsFor, courtyard } from './walls'
import { cityline, commute } from './cityline'
import { intersections } from './streetscape'
import { cables } from './street'
import { furnish } from './furniture'
import { facadePlan } from './joinery'
import { Wildlife } from './wildlife'
import { Village } from './life'
export const layers = ['buildings', 'trees', 'walls', 'props', 'paths']
export class World {
  constructor(art, map) {
    const { scene, material } = art
    const field = (this.field = art.field = new Field(scene, material))
    art.u.field.value = field.tex
    art.u.eddies.value = field.eddies
    art.u.cover.value = field.coverTex
    this.art = art
    this.scene = scene
    this.mat = material
    this.back = peaks(scene, material)
    this.lawn = grassLand(scene, material)
    this.life = new Village(art)
    this.wild = new Wildlife(this)
    this.time = 0
    this.root = new T.Group()
    scene.add(this.root)
    this.items = new Map()
    this.growing = []
    this.springs = []
    this.ghosts = []
    this.newArches = new Map()
    this.retiring = []
    this.onArch = null
    art.onQuality = (detail) => this.quality(detail)
    this.rebuild(map, true)
  }
  quality(detail) {
    const low = detail === 0
    for (let m of this.lawn.children) {
      m.visible = !low || !m.userData.far
      m.geometry.setDrawRange(0, Math.floor((m.geometry.index.count * (low ? 0.491 : 1)) / 3) * 3)
    }
    if (this.patches)
      for (const mesh of this.patches.children)
        mesh.count = low ? Math.ceil(mesh.userData.amount * 0.46) : mesh.userData.amount
    for (let m of this.woods.children) {
      const count = m.userData.plants.length
      m.count = low ? Math.ceil(count * (m.userData.far ? 0.239 : 0.719)) : count
    }
  }
  sample(o) {
    if (isBuilding(o.type)) return baseHeight(o, this.field)
    return this.field.at(o.x, o.z)
  }
  drop(id) {
    let pair = this.items.get(id)
    if (pair) {
      dispose(pair.obj)
      this.items.delete(id)
    }
  }
  refreshItem(o, layer, model = null, grow = 0) {
    const plan = layer === 'buildings' ? this.field.facades.get(o.id) : undefined
    let key = JSON.stringify(o) + (plan?.key || '')
    let pair = this.items.get(o.id)
    if (pair && (pair.key !== key || model)) {
      this.drop(o.id)
      pair = null
    }
    if (!pair) {
      const g =
        model ||
        (layer === 'buildings'
          ? construct(this.mat, o, plan)
          : layer === 'props'
            ? furnish(this.mat, o)
            : treeMesh(this.mat, o))
      this.root.add(g)
      g.userData.mapId = o.id
      pair = { obj: g, layer, key, o, scale: g.scale.clone() }
      this.items.set(o.id, pair)
      if (grow) this.animate(pair, grow)
    }
    pair.o = o
    let m = pair.obj
    if (layer !== 'paths' && layer !== 'walls') {
      const y = this.sample(o)
      m.position.set(o.x, y, o.z)
      if (layer !== 'trees') m.rotation.y = o.a
      m.visible = layer === 'buildings' ? !plan?.covered : y > 0.034
      if (layer === 'trees' && this.field.data[this.field.index(o.x, o.z) * 4 + 2] > 92) m.visible = false
    }
    return pair
  }
  // Encode local delays once. The same geometry then settles on the GPU without rebuilding a new house each frame.
  retile(o) {
    const pair = this.refreshItem(o, 'buildings')
    const old = pair.obj.children.find((child) => child.userData.foundation)
    if (old) dispose(old)
    const support = masonry(this.mat, o, this.field, pair.obj.position.y)
    if (support) pair.obj.add(support)
    this.sails = this.map.buildings.map((q) => this.items.get(q.id)?.obj.userData.sail).filter(Boolean)
    this.decorate(pair, true)
    this.art.dirty = true
  }
  decorate(pair, tilesOnly = false) {
    const { obj, o, layer } = pair
    if (layer === 'trees' || layer === 'props') return
    const time = this.time + 0.032
    const road = layer === 'paths' || layer === 'walls'
    obj.traverse((m) => {
      if (!m.isMesh) return
      const g = m.geometry,
        info = g.attributes.info,
        pos = g.attributes.position
      for (let j = 0; j < info.count; j++) {
        const k = info.getX(j)
        if (!tilesOnly && info.getZ(j) <= -1 && (k === 4 || k === 9 || k === 17)) {
          info.setZ(j, time + 0.201 + 0.527 * (-info.getZ(j) - 1))
        } else if (k === 2 && layer === 'buildings') {
          info.setY(j, 0.152)
          info.setZ(j, time + 0.08 + 0.249 * clamp((pos.getY(j) - o.h) / max(1, o.d * 0.79)))
        } else if (road && k === 1 && info.getY(j) < 0.2) {
          info.setY(j, 0.091)
          info.setZ(j, time + (0.203 * j) / info.count)
        }
      }
      info.needsUpdate = true
    })
  }
  animate(pair, mode = 1) {
    const { obj, layer } = pair
    const duration = layer === 'buildings' ? 0.69 : layer === 'trees' ? 0.694 : 0.47
    this.growing.push({ pair, start: this.time, duration, mode })
    if (mode === 1) obj.scale.setScalar(0.001)
  }
  fillLights() {
    const lights = this.art.u.lights.value
    let i = 0
    for (const k of lights) k.set(400, 0, 0)
    const add = (p, h) => {
      if (i < lights.length) lights[i++].set(p.x, h, p.z)
    }
    for (const o of this.map.props)
      if (['lamp', 'streetlamp', 'vending', 'stall', 'pole'].includes(o.type))
        add(o, this.sample(o) + (o.type === 'pole' ? 2.71 : o.type === 'vending' ? 1.196 : 1.544))
    for (const o of this.map.buildings) {
      if (!this.field.facades.get(o.id)?.entrance) continue
      const p = door(o, this.field)
      add(p, this.sample(o) + 0.87)
    }
    for (const p of this.paths)
      for (const span of p.bridges) {
        for (let idx of [span.start, span.end]) add(p.nodes[idx], p.nodes[idx].y + 0.57)
      }
  }
  drawWall(w, paths, animate) {
    const joints = jointsFor(w, this.map)
    if (!animate || w.fence) return wallMesh(this.mat, w, paths, this.field, null, joints)
    const old = this.items.get(w.id)?.obj.userData.gates || []
    return wallMesh(
      this.mat,
      w,
      paths,
      this.field,
      (h, f) => {
        const p = wallAt(f, h.x)
        if (old.some((q) => dist(q.point, p) < 0.396)) return 0
        let group = this.newArches.get(w.id)
        if (!group) {
          group = []
          this.newArches.set(w.id, group)
        }
        const previous = group.find((a) => dist(a, p) < 0.614)
        if (previous) return previous.time
        const birth = this.time + 0.015
        group.push({ ...p, time: birth })
        this.onArch?.(v(p.x, h.spring + h.rise, p.z))
        return birth
      },
      joints
    )
  }
  rebuild(map, reset = false, change = null, mode = 1, remodel = false) {
    const field = this.field,
      oldBlank = this.map?.blank
    map.theme ??= 'valley'
    if (map.theme !== this.map?.theme) reset = true
    this.art.theme = map.theme
    this.map = map
    if (reset) {
      this.clearRetired()
      for (let id of this.items.keys()) this.drop(id)
      this.growing = []
    }
    const live = new Set(layers.flatMap((k) => map[k].map((o) => o.id)))
    for (let id of this.items.keys()) if (!live.has(id)) this.drop(id)
    field.from(map)
    const levels = new Map(map.buildings.map((o) => [o.id, baseHeight(o, field)]))
    field.facades = new Map(
      map.buildings.map((o) => [o.id, facadePlan(o, map.buildings, map.paths, (q) => levels.get(q.id))])
    )
    this.paths = map.paths.map((p) => trail(p, field, map.buildings))
    if (map.theme === 'harukawa') intersections(this.paths)
    else linkDecks(this.paths)
    this.stacks = this.paths.map((p) => p.nodes)
    this.sails = []
    this.smokes = []
    for (const p of this.paths) pathMask(p, field)
    for (const o of map.buildings) {
      const pair = this.refreshItem(o, 'buildings', null, change?.id === o.id ? mode : 0)
      const pos = pair.obj.position
      if (reset || !change || change.id === o.id || change.r || !pair.obj.userData.grounded) {
        pair.obj.userData.grounded = true
        const old = pair.obj.children.find((k) => k.userData.foundation)
        if (old) dispose(old)
        const support = masonry(this.mat, o, field, pos.y)
        if (support) pair.obj.add(support)
      }
      field.shadow(o.x, o.z, max(o.w, o.d) * 0.815, 0.985)
      if (!pair.obj.visible) continue
      if (pair.obj.userData.sail) this.sails.push(pair.obj.userData.sail)
      for (const smoke of pair.obj.userData.smokes) {
        const p = at(o, smoke.x, smoke.z)
        this.smokes.push(v(p.x, smoke.y + pos.y, p.z))
      }
    }
    for (const o of map.trees) {
      const pair = this.refreshItem(o, 'trees', null, change?.id === o.id ? mode : 0)
      if (pair.obj.visible) field.shadow(o.x, o.z, isFlower(o.type) ? 0.867 : o.s * 1.787, 0.887)
    }
    for (const o of map.props) {
      this.refreshItem(o, 'props', null, change?.id === o.id ? mode : 0)
      field.shadow(o.x, o.z, o.type === 'lamp' ? 0.38 : o.type === 'tea' ? 1.37 : 0.98, 0.849)
    }
    if (this.town) dispose(this.town)
    this.town = cityline(this.mat, map, field)
    if (this.town) this.scene.add(this.town)
    if (this.wires) dispose(this.wires)
    this.wires = cables(this.mat, map, field)
    if (this.wires) this.scene.add(this.wires)
    this.frames = map.walls.map(wallFrame)
    this.yard = courtyard(field, this.paths, this.frames)
    field.coverTex.needsUpdate = true
    for (const [i, w] of map.walls.entries()) {
      let f = this.frames[i]
      for (let x = -f.w / 2; x <= f.w * 0.5; x += 0.29) {
        const pos = wallAt(f, x)
        field.shadow(pos.x, pos.z, w.fence ? 0.164 : 0.59, 0.526)
      }
    }
    const changedGround =
      !change || (change.pts && (!change.w || map.theme === 'harukawa')) || isBuilding(change.type)
    if (changedGround || change?.pts || change?.p || reset) {
      for (let i = 0; i < this.paths.length; i++) {
        const p = this.paths[i]
        if (
          !changedGround &&
          !(change?.pts && p.bridges.length) &&
          change?.id !== p.id &&
          this.items.has(p.id)
        ) {
          p.inlets = this.items.get(p.id).obj.userData.inlets
          continue
        }
        this.refreshItem(map.paths[i], 'paths', roadMesh(this.mat, p, this.field))
      }
      for (const w of map.walls) {
        this.refreshItem(
          w,
          'walls',
          this.drawWall(w, this.paths, (change?.w && change?.pts) || change?.id === w.id),
          change?.id === w.id ? 2 : 0
        )
      }
    }
    if (!this.woods || map.blank !== oldBlank || reset) {
      if (this.woods) dispose(this.woods)
      this.woods = woodland(this.scene, this.mat, field, map.blank)
    } else placeWoods(this.woods, field)
    field.flush()
    if (this.bank) dispose(this.bank)
    this.bank = banks(this.mat, field, map)
    this.scene.add(this.bank)
    if (this.border) dispose(this.border)
    this.border = borders(this.mat, field, map)
    this.scene.add(this.border)
    this.border.userData.cheapMirror = true
    this.refreshPatches()
    this.art.detailDirty = true
    this.falls = this.bank.userData.falls
    if (this.jets) dispose(this.jets)
    this.jets = cascades(this.mat, field, field.cascades)
    if (this.jets) {
      this.scene.add(this.jets)
      this.falls.push(...this.jets.userData.falls)
    }
    if (change && this.items.has(change.id)) this.decorate(this.items.get(change.id))
    for (const p of this.paths) p.inlets ??= this.items.get(p.id)?.obj.userData.inlets
    field.contacts(this.falls, this.paths)
    this.fillLights()
    this.life.refresh(map, this.paths, field, reset, remodel ? null : change)
    this.art.dirty = true
    map.weather ??= 'clear'
    this.wild.refresh(reset)
    this.art.atmosphere(map.weather)
    this.art.setDay(map.hour)
  }
  refreshPatches() {
    if (this.patches) dispose(this.patches)
    this.patches = patchwork(this.mat, this.field, this.art.details === 0)
    this.scene.add(this.patches)
  }
  updateSurface() {
    for (const pair of this.items.values()) {
      const { obj, layer, o } = pair
      if (layer !== 'walls' && layer !== 'paths') {
        const y = this.sample(o)
        obj.position.y = y
        obj.visible =
          layer === 'buildings'
            ? !obj.userData.plan?.covered
            : y > 0.034 && (layer !== 'trees' || this.field.data[this.field.index(o.x, o.z) * 4 + 2] <= 92)
      }
    }
    this.art.dirty = true
  }
  planFor(o) {
    return facadePlan(o, this.map.buildings, this.map.paths, (q) => baseHeight(q, this.field))
  }
  previewClear() {
    for (let g of this.ghosts) dispose(g)
    this.ghosts = []
    for (let w of this.map.walls) {
      const mesh = this.items.get(w.id)?.obj
      if (mesh) mesh.visible = true
    }
  }
  ghost(mesh) {
    this.scene.add(mesh)
    this.ghosts.push(mesh)
    this.art.dirty = true
    return mesh
  }
  previewRoad(desc) {
    this.previewClear()
    const p = trail(desc, this.field, this.map.buildings)
    pathMask(p, this.field)
    this.field.tex.needsUpdate = true
    this.ghost(roadMesh(this.mat, p, this.field))
    const paths = [...this.paths, p]
    for (const w of this.map.walls) {
      this.items.get(w.id).obj.visible = false
      this.ghost(this.drawWall(w, paths, true))
    }
  }
  nearest(x, z, range = 1.68, types = layers) {
    let best = range,
      result = null
    for (const layer of types)
      for (const o of this.map[layer]) {
        let d
        if (layer === 'paths') {
          d = Infinity
          for (const q of this.paths.find((p) => p.id === o.id)?.nodes || []) d = min(d, hypotXZ(q, x, z))
        } else if (layer === 'walls') {
          d =
            wallNear(this.items.get(o.id)?.obj.userData.frame || wallFrame(o), { x, z }, best)?.d ??
            Infinity
        } else if (layer === 'buildings') {
          const p = local(o, x, z)
          d = Math.hypot(max(0, abs(p.x) - o.w / 2), max(0, abs(p.z) - o.d / 2)) + 0.09
        } else d = hypotXZ(o, x, z)
        if (d < best) {
          best = d
          result = { o, layer, d }
        }
      }
    return result
  }
  retire(pair, p) {
    const { layer, o, obj } = pair
    this.items.delete(o.id)
    this.growing = this.growing.filter((q) => q.pair !== pair)
    const pivot = new T.Group()
    const origin = layer === 'walls' ? v(p.x, max(0, this.field.at(p.x, p.z)), p.z) : obj.position.clone()
    this.scene.add(pivot)
    pivot.position.copy(origin)
    pivot.add(obj)
    obj.position.sub(origin)
    const duration =
      layer === 'buildings' ? 0.358 : layer === 'walls' ? 0.322 : layer === 'trees' ? 0.304 : 0.273
    this.retiring.push({ pivot, age: 0, duration, layer })
    this.art.dirty = true
  }
  clearRetired() {
    for (const q of this.retiring) dispose(q.pivot)
    this.retiring = []
  }
  split(path, o, parts) {
    const i = this.map.paths.findIndex((q) => q.id === o.id)
    if (i < 0) return
    const pieces = parts.map((pts, j) => ({ ...o, cut: true, pts, id: j === 0 ? o.id : this.map.next++ }))
    this.map.paths.splice(i, 1, ...pieces)
    this.drop(o.id)
    const lines = pieces.map((piece) => {
      const line = trail(piece, this.field, this.map.buildings)
      this.refreshItem(piece, 'paths', roadMesh(this.mat, line, this.field))
      return line
    })
    this.paths.splice(this.paths.indexOf(path), 1, ...lines)
  }
  refreshCuts() {
    for (let j = 2; j < this.field.data.length; j += 4) this.field.data[j] = 0
    if (this.map.theme === 'harukawa') {
      for (let j = 3; j < this.field.cover.length; j += 4) this.field.cover[j] = 0
      this.field.coverTex.needsUpdate = true
    }
    for (const path of this.paths) pathMask(path, this.field)
    this.field.tex.needsUpdate = true
    this.art.dirty = true
  }
  placeTrain(t) {
    if (this.town?.userData.train) commute(this.town.userData.train, t)
  }
  tick(t, dt) {
    this.time = t
    this.placeTrain(t)
    for (const sail of this.sails) sail.rotation.z = 0.668 - t * 0.559 + 0.046 * sin(t * 0.598)
    this.retiring = this.retiring.filter((q) => {
      q.age += dt
      const k = clamp(q.age / q.duration),
        pivot = q.pivot
      if (k >= 1) {
        dispose(pivot)
        this.art.dirty = true
        return false
      }
      const bump = 0.054 * sin(k * 11.9) * exp(-k * 3.2)
      const height = max(0.001, 1 - smooth(0.147, 1, k) + bump)
      const width = max(0.001, 1 - smooth(0.27, 1, k) - bump * 0.817)
      pivot.scale.set(width, height, width)
      if (q.layer !== 'walls') {
        pivot.rotation.z = 0.093 * sin(k * 4.4) * k
        pivot.rotation.y = 0.175 * k * k
      }
      this.art.dirty = true
      return true
    })
    this.growing = this.growing.filter((e) => {
      const {
        pair: { obj, scale, layer, o },
        start,
        duration,
        mode,
      } = e
      if (!obj.parent) return false
      let k = clamp((t - start) / duration)
      const y = spring(k),
        f = mode === 2 ? 1 + 0.093 * sin(k * 9.5) * exp(-k * 3.91) : y
      if (layer === 'buildings' && mode === 1) {
        obj.scale.copy(scale)
        for (let part of obj.children) {
          const stage = part.userData.stage
          if (stage === 0) part.scale.set(1, spring(clamp(k * 1.64)), 1)
          else if (stage === 1) {
            let dy = spring(clamp((k - 0.231) * 1.307))
            part.scale.set(0.931 + 0.069 * dy, max(0.001, dy), 0.931 + 0.069 * dy)
            part.position.y = o.h * (spring(clamp(k * 1.64)) - dy)
          } else part.scale.setScalar(spring(clamp((k - 0.385) * 1.63)))
        }
      } else {
        obj.scale.copy(scale)
        if (layer === 'trees' || layer === 'props') obj.scale.multiplyScalar(f)
        else obj.scale.y *= f
      }
      if (k >= 1) obj.scale.copy(scale)
      this.art.dirty = true
      return k < 1
    })
    this.life.tick(t, dt, this.map.hour)
    this.wild.tick(t, dt)
  }
}
function hypotXZ(p, x, z) {
  return Math.hypot(x - p.x, z - p.z)
}
