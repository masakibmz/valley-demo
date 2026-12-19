import {
  T,
  v,
  point,
  clamp,
  lerp,
  exp,
  cos,
  sin,
  PI,
  abs,
  max,
  min,
  rng,
  dist,
  at,
  col,
  dispose,
  tween,
  round,
} from './math'
import {
  themes,
  props,
  trees,
  cityLabels,
  themeLabels,
  dimensions,
  isPath,
  isBuilding,
  isFlower,
  modeList,
} from './themes'
import { district } from './harukawa'
import { demo, surfaces } from './valley'
import { World, layers } from './world'
import { construct, masonry, roofRise } from './houses'

import { cascades } from './garden'
import { furnish } from './furniture'
import { Air } from './air'
import { Music } from './sound'
import { Walk } from './walk'
import { weatherNames } from './weather'
import { Eraser } from './eraser'
import { snapAnchor } from './walls'
import { fittingNames, hitFitting, nextFitting } from './joinery'
export const modes = {
  land: ['hill', 'terrace', 'water', 'cascade', 'flat', 'plaza'],
  forest: ['cherry', 'lime', 'maple', 'pine', 'flowers', 'meadow', 'shore'],
  build: ['house', 'tower', 'tea', 'bench', 'lamp', 'adjust'],
  road: ['path', 'wall', 'fence'],
  time: ['sun'],
  erase: ['erase'],
}
export const tools = Object.keys(modes)
export const labels = {
  ...themeLabels,
  land: '山水',
  forest: '林木',
  build: '营造',
  road: '小径',
  time: '日光',
  erase: '橡皮',
  hill: '抬山',
  terrace: '台地',
  meadow: '野花草甸',
  plaza: '石板广场',
  shore: '芦苇浅滩',
  water: '挖水',
  cascade: '瀑布',
  flat: '抚平',
  cherry: '樱花',
  lime: '绿荫',
  maple: '红枫',
  pine: '云杉',
  flowers: '花丛',
  house: '花屋',
  tower: '圆塔',
  tea: '茶座',
  bench: '长椅',
  lamp: '灯柱',
  adjust: '改造',
  path: '小路',
  wall: '石墙',
  fence: '篱笆',
  sun: '昼夜',
}
const SAVE = 'bellbrook.v1.valley'
export function loadSetting(key, fallback) {
  try {
    const value = localStorage.getItem('bellbrook.' + key)
    return value === null ? fallback : JSON.parse(value)
  } catch {
    return fallback
  }
}
export function setting(key, value) {
  try {
    localStorage.setItem('bellbrook.' + key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
export function validate(data) {
  if (
    data?.version !== 1 ||
    !Number.isFinite(data.hour) ||
    !Number.isSafeInteger(data.next) ||
    data.next < 1 ||
    typeof data.blank !== 'boolean'
  )
    throw Error('map')
  data.theme ??= 'valley'
  if (!Object.hasOwn(themes, data.theme)) throw Error('theme')
  if (data.weather !== undefined && !Object.hasOwn(weatherNames, data.weather)) throw Error('weather')
  const coord = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.z) && abs(p.x) < 40 && abs(p.z) < 40
  const num = (x, max = 20) => Number.isFinite(x) && x > 0 && x <= max
  const ids = new Set()
  for (const l of [...layers, 'brushes']) {
    const list = data[l]
    if (!Array.isArray(list) || list.length > 5000) throw Error(l)
    for (const o of list) {
      if (!Number.isSafeInteger(o.id) || ids.has(o.id) || o.id >= data.next) throw Error('id')
      ids.add(o.id)
      if (l === 'brushes' || l === 'paths') {
        if (!Array.isArray(o.pts) || o.pts.length < 1 || o.pts.length > 60000 || !o.pts.every(coord))
          throw Error('line')
        if (
          l === 'brushes' &&
          ((!modes.land.includes(o.type) && !surfaces.includes(o.type)) ||
            !num(o.r, 8) ||
            !o.pts.every((p) => num(p.f, 4)))
        )
          throw Error('stamp')
        if (o.type === 'terrace' && !num(o.level, 12.8)) throw Error('terrace')
        if (l === 'paths' && !num(o.w, 4)) throw Error('road')
        if (o.type === 'cascade' && o.pts.length !== 2) throw Error('cascade')
      } else if (l === 'walls') {
        if (!coord(o.p) || !coord(o.q) || !num(o.h, 8)) throw Error('wall')
        if (
          o.pts !== undefined &&
          (!Array.isArray(o.pts) || o.pts.length < 2 || o.pts.length > 4096 || !o.pts.every(coord))
        )
          throw Error('wall points')
      } else {
        if (!coord(o)) throw Error('obj')
        if (
          l === 'buildings' &&
          (!isBuilding(o.type) ||
            !num(o.w, 12) ||
            !num(o.d, 12) ||
            !num(o.h, 14) ||
            ![0, 1, 2, 3, 4, 5].includes(o.roof) ||
            (o.plaster !== undefined && ![0, 1, 2, 3, 4, 5].includes(o.plaster)))
        )
          throw Error('home')
        if (l === 'buildings' && o.facade !== undefined) {
          if (
            !o.facade ||
            typeof o.facade !== 'object' ||
            Array.isArray(o.facade) ||
            Object.keys(o.facade).length > 256 ||
            Object.entries(o.facade).some(
              ([k, v]) => !/^\d{1,2}-[01]-\d{1,2}$/.test(k) || !Object.hasOwn(fittingNames, String(v))
            )
          )
            throw Error('facade')
        }
        if (l === 'trees' && (!trees.includes(o.type) || !num(o.s, 4))) throw Error('tree')
        if (l === 'props' && !props.includes(o.type)) throw Error('prop')
        if (l !== 'trees' && !Number.isFinite(o.a)) throw Error('angle')
      }
    }
  }
  return data
}
export function saveText(name, content, type = 'application/json') {
  const blob = content instanceof Blob ? content : new Blob([content], { type })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
export function startupMap() {
  try {
    const state = localStorage.getItem(SAVE)
    if (state) return validate(JSON.parse(state))
  } catch {}
  return demo()
}
export class Editor {
  constructor(art, canvas) {
    this.art = art
    this.canvas = canvas
    this.garden = new World(art, startupMap())
    this.life = this.garden.life
    this.walking = null
    this.eraser = new Eraser(this)
    this.air = new Air(this.garden)
    this.audio = new Music(loadSetting('sound', true), loadSetting('mix', null))
    this.garden.onArch = (p) => {
      this.air.burst(p, 0xffce6d, 18, 0.48)
      this.audio.seal(this.audio.panAt(this.project(p).x, innerWidth))
    }
    this.tool = ''
    this.modes = Object.fromEntries(Object.entries(modes).map(([k, m]) => [k, m[0]]))
    this.sizes = { land: 1.88, forest: 1.14, road: 1.04, erase: 0.824 }
    this.syncTheme()
    this.dye = null
    this.rotation = 0
    this.auto = false
    this.simTime = 0
    this.past = []
    this.future = []
    this.ray = new T.Raycaster()
    this.pointer = { x: -50, y: -50, in: false }
    this.keys = new Set()
    this.random = rng(919)
    this.moved = false
    this.capture = false
    this.lastPreview = -1
    this.ui = null
    this.gesture = null
    this.cur = { target: v() }
    this.aim = { target: v() }
    this.snap(0, false, true)
    this.listen()
  }
  get theme() {
    return themes[this.map.theme]
  }
  options(k) {
    return modeList(this.map.theme, k, modes[k])
  }
  label(k) {
    return (this.map.theme === 'harukawa' && cityLabels[k]) || labels[k]
  }
  syncTheme() {
    if (this.lastTheme !== this.map.theme) {
      this.lastTheme = this.map.theme
      for (const k of tools) this.modes[k] = this.options(k)[0]
      this.palette = 'roof'
      this.roof = 0
      this.plaster = null
      this.dye = null
      this.ui?.syncTheme()
    }
  }
  showWorld(theme, blank = false) {
    this.replace(theme === 'harukawa' ? district(blank) : demo(blank))
  }
  get field() {
    return this.garden.field
  }
  get map() {
    return this.garden.map
  }
  get mode() {
    return this.modes[this.tool] || 'orbit'
  }
  get size() {
    return this.sizes[this.tool] ?? 1
  }
  get night() {
    return this.life.night
  }
  // Bound the user's design in the camera basis. The depth term accounts for
  // parallax so a tower close to the eye keeps its flag inside the frame.
  frameVillage() {
    const { aim: a, map, field } = this
    a.target.set(0, 0.955, 0)
    a.distance = 32.8
    a.pitch = 0.62
    if (
      !map.buildings.length &&
      !map.trees.length &&
      !map.brushes.length &&
      !map.paths.length &&
      !map.props.length &&
      !map.walls.length
    )
      return
    if (map.buildings.length) a.pitch = 0.49
    const right = v(cos(a.yaw), 0, -sin(a.yaw))
    const eye = v(sin(a.yaw) * cos(a.pitch), sin(a.pitch), cos(a.yaw) * cos(a.pitch))
    const up = eye.clone().cross(right)
    const lens = this.art.u.lens.value
    const kx = (this.art.camera.aspect * 0.444) / lens,
      ky = 0.431 / lens,
      kb = 0.377 / lens
    let top = -Infinity,
      base = Infinity,
      left = Infinity,
      end = -Infinity,
      near = -Infinity,
      far = Infinity
    const q = v()
    const include = (x, y, z, r = 0) => {
      q.set(x, y, z)
      const dx = q.dot(right),
        dy = q.dot(up),
        dz = q.dot(eye)
      top = max(top, dy + ky * dz + r)
      base = min(base, dy - kb * dz - r)
      left = min(left, dx - kx * dz - r)
      end = max(end, dx + kx * dz + r)
      near = max(near, dz)
      far = min(far, dz)
    }
    for (const o of map.buildings) {
      const y = this.garden.sample(o)
      const summit = y + o.h + roofRise(o)
      include(o.x, summit + (o.type === 'tower' ? 1.64 : 0.33), o.z, 0.12)
      for (const s of [-1, 1])
        for (const t of [-1, 1]) {
          const p = at(o, s * (o.w * 0.5 + 0.146), t * (o.d * 0.5 + 0.146))
          include(p.x, y, p.z, 0.12)
          include(p.x, y + o.h + 0.186, p.z, 0.14)
          if (o.type !== 'tower') include(p.x, summit + 0.449, p.z, 0.22)
        }
    }
    for (const o of map.trees) {
      const y = field.at(o.x, o.z)
      include(o.x, y, o.z, 0.138)
      include(
        o.x,
        y + o.s * (o.type === 'pine' ? 5.94 : o.type === 'flowers' ? 0.59 : 3.37),
        o.z,
        o.s * (o.type === 'flowers' ? 0.524 : 1.156)
      )
    }
    for (const o of map.props) include(o.x, field.at(o.x, o.z) + 0.84, o.z, 1.18)
    for (const w of map.walls)
      for (const p of w.pts || [w.p, w.q]) include(p.x, field.at(p.x, p.z) + w.h * 0.57, p.z, w.h * 0.69)
    for (const s of [...map.brushes, ...map.paths]) {
      const n = min(26, s.pts.length)
      for (let i = 0; i < n; i++) {
        const p = s.pts[round((i * (s.pts.length - 1)) / max(1, n - 1))]
        include(p.x, max(0, field.at(p.x, p.z)), p.z, (s.r || s.w) * 0.347)
      }
    }
    const middle = (near + far) * 0.5
    a.distance = clamp(max((end - left) / (2 * kx), (top - base) / (ky + kb)) - middle, 32.8, 63.7)
    a.target
      .copy(right)
      .multiplyScalar((left + end) * 0.5)
      .addScaledVector(up, (top * kb + base * ky) / (ky + kb))
      .addScaledVector(eye, middle)
    a.target.y = max(0.77, a.target.y)
  }
  snap(index = 0, hour = true, instant = false) {
    this.walking?.close()
    const [xyz, d, pitch, yaw, time] = this.theme.views[index]
    const { aim, cur } = this
    aim.target.set(...xyz)
    aim.distance = d
    aim.pitch = pitch
    aim.yaw = yaw
    if (this.map.blank && index === 0) this.frameVillage()
    if (instant) {
      cur.target.copy(aim.target)
      cur.distance = aim.distance
      cur.yaw = yaw
      cur.pitch = aim.pitch
      this.view(0)
    }
    if (hour) this.setDay(time)
  }
  setWeather(value) {
    if (!Object.hasOwn(weatherNames, value)) return
    this.map.weather = value
    this.art.atmosphere(value)
    this.art.setDay(this.map.hour)
    this.art.dirty = true
    this.ui?.showClock()
    this.save()
  }
  setDay(h) {
    this.map.hour = clamp(h, 0, 24)
    this.art.setDay(this.map.hour)
    this.ui?.showClock()
  }
  use(tool = '', mode = null) {
    if (tool && tool !== 'time') this.walking?.close()
    if (this.gesture) this.cancel()
    this.ui?.handles.reset()
    this.eraser.clear()
    this.tool = tool
    if (mode) this.modes[tool] = mode
    this.dye = null
    this.art.u.brush.value.z = -1
    this.ui?.renderTools()
    this.audio.ping('ui')
  }
  save() {
    try {
      localStorage.setItem(SAVE, JSON.stringify(this.map))
      return true
    } catch {
      this.ui?.toast('浏览器存储空间不足，请从菜单导出存档')
      return false
    }
  }
  record(before) {
    this.past.push(before)
    if (this.past.length > 56) this.past.shift()
    this.future.length = 0
    this.ui?.history()
    this.save()
  }
  restore(side) {
    this.walking?.close()
    this.finishStroke()
    if (this.gesture) this.cancel()
    const a = side === 'undo' ? this.past : this.future,
      b = side === 'undo' ? this.future : this.past
    if (!a.length) return
    b.push(JSON.stringify(this.map))
    const target = JSON.parse(a.pop())
    this.auto = false
    this.ui?.handles.reset()
    this.eraser.clear()
    const changed = target.theme !== this.map.theme
    this.garden.rebuild(target, true)
    this.syncTheme()
    if (changed) {
      this.use('')
      this.snap(0, false)
    } else this.ui?.renderTools()
    this.audio.ping('erase')
    this.ui?.history()
    this.ui?.showClock()
    this.save()
  }
  replace(map) {
    this.walking?.close()
    this.finishStroke()
    if (this.gesture) this.cancel()
    const before = JSON.stringify(this.map)
    this.garden.rebuild(map, true)
    this.syncTheme()
    this.auto = false
    this.use('')
    this.snap(0, false)
    this.record(before)
    this.ui?.showClock()
  }
  export() {
    saveText(this.theme.name + ' · 我的世界.json', JSON.stringify(this.map, null, 1))
  }
  async import(file) {
    if (!file) return
    try {
      if (file.size > 8000000) throw Error('size')
      const data = validate(JSON.parse(await file.text()))
      this.replace(data)
      this.ui?.toast('已载入' + this.theme.name + '，可以撤销')
    } catch {
      this.ui?.toast('无法读取，请选择从铃溪谷导出的 JSON 存档')
    }
  }
  walk() {
    if (this.capture) return
    if (this.gesture) this.cancel()
    if (this.walking) {
      this.walking.exit = !this.walking.exit
      this.ui?.walkControls()
      return
    }
    this.finishStroke()
    this.use('')
    this.walking = new Walk(this)
    this.ui?.walkControls()
    this.ui?.toast(
      this.walking.auto ? '沿小路漫步　拖动环顾，空格停步' : '拖动环顾　W A S D 自由漫步',
      2414
    )
  }
  view(dt) {
    if (this.walking) return this.walking.render(dt)
    const { cur: c, aim: a } = this
    const f = 1 - exp(-dt * 14.8)
    const lateral = (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0)
    const fore = (this.keys.has('KeyW') ? 1 : 0) - (this.keys.has('KeyS') ? 1 : 0)
    if (lateral || fore) {
      let speed = dt * c.distance * 0.358
      a.target.x += speed * (lateral * cos(c.yaw) - fore * sin(c.yaw))
      a.target.z -= speed * (lateral * sin(c.yaw) + fore * cos(c.yaw))
    }
    if (this.keys.has('KeyQ')) a.yaw -= dt * 1.165
    if (this.keys.has('KeyE')) a.yaw += dt * 1.165
    a.target.x = clamp(a.target.x, -20, 20)
    a.target.z = clamp(a.target.z, -20, 20)
    if (lateral || fore || this.gesture?.kind === 'pan')
      a.target.y = clamp(
        this.field.at(a.target.x, a.target.z) + max(0.629, a.distance * 0.068),
        0.724,
        10.3
      )
    let movement =
      c.target.distanceTo(a.target) +
      abs(a.yaw - c.yaw) * 4 +
      abs(a.pitch - c.pitch) * 4 +
      abs(a.distance - c.distance)
    c.target.lerp(a.target, f)
    c.yaw = lerp(c.yaw, a.yaw, f)
    c.distance = lerp(c.distance, a.distance, f)
    c.pitch = lerp(c.pitch, a.pitch, f)
    this.art.view(c.target, c.distance, c.pitch, c.yaw)
    return movement > 0.003
  }
  project(p) {
    const q = v(p.x, p.y, p.z).project(this.art.camera)
    return { x: (q.x + 1) * innerWidth * 0.5, y: (1 - q.y) * innerHeight * 0.5 }
  }
  raycast(x, y) {
    this.ray.setFromCamera({ x: (2 * x) / innerWidth - 1, y: 1 - (2 * y) / innerHeight }, this.art.camera)
    return this.ray.ray
  }
  ground(x, y, plane = null) {
    const ray = this.raycast(x, y)
    if (plane !== null && ray.direction.y < -0.001) {
      const q = ray.at((plane - ray.origin.y) / ray.direction.y, v())
      if (abs(q.x) > 28.8 || abs(q.z) > 28.8) return null
      q.y = max(0, this.field.at(q.x, q.z))
      return q
    }
    return this.field.ray(ray)
  }
  pick(x, y, types) {
    this.raycast(x, y)
    const objects = []
    for (let pair of this.garden.items.values())
      if (types.includes(pair.layer) && pair.obj.visible) objects.push(pair.obj)
    this.garden.root.updateWorldMatrix(true, true)
    for (let hit of this.ray.intersectObjects(objects, true)) {
      let m = hit.object
      while (m && !m.userData.mapId) m = m.parent
      if (m) return this.garden.items.get(m.userData.mapId)
    }
    return null
  }
  greet(x, y) {
    this.raycast(x, y)
    let target = null,
      best = Infinity
    const camera = this.art.camera
    for (const p of this.life.people) {
      if (p.visible < 0.5 || !p.body.obj.visible) continue
      const chest = p.pos.clone()
      chest.y += 0.54
      const range = chest.distanceTo(camera.position)
      const q = this.project(chest),
        h = Math.max(14, (innerHeight * this.art.u.lens.value * 0.58) / range)
      const d = Math.hypot((x - q.x) / Math.max(h * 0.584, 12), (y - q.y) / h)
      if (d < 1 && d + range * 0.004 < best) {
        best = d + range * 0.004
        target = p
      }
    }
    if (!target) {
      const p = this.ground(x, y)
      if (p && this.field.at(p.x, p.z) < -0.024 && !this.tool) {
        const clicked = this.art.picker.pick(this, x, y)
        if (clicked && clicked.distance < camera.position.distanceTo(p)) return
        this.art.splash(p, this.simTime)
        this.air.burst(p, 0xa4e6f4, 12, 0.137, true)
        this.garden.wild.spook(p, 1.65)
        this.audio.ping('water', true)
      }
      return
    }
    const near = this.pick(x, y, ['buildings', 'walls', 'trees'])
    if (
      near &&
      this.ray.intersectObject(near.obj, true)[0]?.distance < camera.position.distanceTo(target.pos) - 0.51
    )
      return
    if (this.life.greet(target)) {
      this.audio.ping('greet', true)
    }
  }
  focus(x, y) {
    const b = this.pick(x, y, ['buildings', 'trees', 'props']),
      p = this.ground(x, y)
    if (b) {
      const o = b.o
      this.aim.target.set(o.x, this.garden.sample(o) + (o.h ? o.h * 0.78 : o.s ? 1.676 : 0.91), o.z)
      this.aim.distance = clamp((o.h || 2.45) * 4.51, 8.81, 24)
    } else if (p) {
      this.aim.target.copy(p)
      this.aim.target.y += 0.724
      this.aim.distance = clamp(this.aim.distance * 0.54, 6.4, 22)
    }
  }
  listen() {
    const el = this.canvas
    window.addEventListener('pointerdown', () => this.audio.open(), { capture: true })
    window.addEventListener('keydown', () => this.audio.open(), { capture: true })
    el.addEventListener('contextmenu', (e) => e.preventDefault())
    el.addEventListener('pointerdown', (e) => this.down(e))
    el.addEventListener('pointermove', (e) => this.move(e))
    el.addEventListener('pointerup', (e) => this.up(e))
    el.addEventListener('pointercancel', () => this.cancel())
    el.addEventListener('pointerleave', () => {
      this.pointer.in = false
      this.art.u.brush.value.z = -1
    })
    el.addEventListener('dblclick', (e) => {
      if (!this.walking && ['orbit', 'sun'].includes(this.mode) && e.button === 0)
        this.focus(e.clientX, e.clientY)
    })
    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault()
        let d = clamp(e.deltaY * (e.deltaMode === 1 ? 18 : 1), -210, 210)
        if (this.walking) {
          this.walking.speed = clamp(this.walking.speed - d * 0.00126, 0.34, 2.48)
          return
        }
        if (this.gesture?.kind === 'build' && isBuilding(this.gesture.o.type)) {
          this.gesture.extra += -d * 0.00367
          this.gesture.dirty = true
          return
        }
        if (e.shiftKey && this.sizes[this.tool]) {
          this.sizeBy(-Math.sign(d) * 0.133)
          return
        }
        const aim = this.aim,
          f = clamp(aim.distance * exp(d * 0.00131), 4.56, 64)
        if (d < 0) {
          const p = this.ground(e.clientX, e.clientY)
          if (p) {
            p.y += min(1.31, f * 0.055)
            aim.target.lerp(p, clamp(1 - f / aim.distance, 0, 0.321))
          }
        }
        aim.distance = f
      },
      { passive: false }
    )
    window.addEventListener('keydown', (e) => this.key(e))
    window.addEventListener('keyup', (e) => this.keys.delete(e.code))
    window.addEventListener('blur', () => {
      this.keys.clear()
      if (this.gesture) this.cancel()
      this.save()
    })
    window.addEventListener('pagehide', () => this.save())
  }
  sizeBy(d) {
    const t = this.tool
    if (!this.sizes[t]) return
    this.sizes[t] = clamp(
      this.size + d,
      t === 'land' ? 0.81 : 0.63,
      t === 'land' ? 4.39 : t === 'road' ? 1.86 : 1.81
    )
    this.ui?.renderTools()
  }
  key(e) {
    const k = e.code,
      mod = e.ctrlKey || e.metaKey
    if (mod && ['KeyZ', 'KeyY'].includes(k)) {
      e.preventDefault()
      this.restore(k === 'KeyY' || e.shiftKey ? 'redo' : 'undo')
      return
    }
    if (mod && k === 'KeyS') {
      e.preventDefault()
      this.export()
      return
    }
    if (mod || e.altKey) return
    if (k === 'Escape') {
      if (this.walking) {
        this.ui?.close()
        if (this.gesture) this.cancel()
        this.walking.exit = true
        this.ui?.walkControls()
        return
      }
      if (this.gesture) this.cancel()
      else if (!this.ui?.close()) this.use('')
      return
    }
    if (this.ui?.hasModal()) return
    this.keys.add(k)
    if (k === 'Space') e.preventDefault()
    if (e.repeat) return
    if (k === 'KeyV') {
      this.walk()
      return
    }
    if (this.walking && k === 'Space') {
      this.walking.toggle()
      return
    }
    if (k.startsWith('Digit') && Number(e.key) >= 1 && Number(e.key) <= 5)
      this.use(tools[Number(e.key) - 1])
    if ((k === 'Delete' || k === 'Backspace') && this.mode === 'adjust') {
      e.preventDefault()
      const handles = this.ui.handles
      const p = this.pointer
      const id =
        handles.pinned || (p.in && (handles.hit(p.x, p.y)?.id || this.pick(p.x, p.y, ['buildings'])?.o.id))
      if (id && handles.target?.id === id && handles.grips.length) this.eraser.removeBuilding(id)
      return
    }
    if (k === 'KeyX') this.use('erase')
    if (k === 'KeyR' && this.tool === 'build') {
      this.rotation += PI * 0.125
      if (this.gesture?.kind === 'build') this.gesture.dirty = true
      this.ui?.toast('朝向 ' + round(((this.rotation * 180) / PI) % 360) + '°')
    }
    if (k === 'KeyH') this.ui?.hide()
    if (k === 'KeyP') this.ui?.photo()
    if (k === 'KeyF' || k === 'Home') {
      if (this.walking) this.walking.exit = true
      else this.snap(0, false)
    }
    if (k === 'KeyM') this.ui?.sound()
    if (k === 'BracketLeft') this.sizeBy(-0.164)
    if (k === 'BracketRight') this.sizeBy(0.164)
    if (k === 'Tab') {
      e.preventDefault()
      this.use('')
    }
  }
  down(e) {
    if (this.gesture || this.capture || !e.isPrimary) return
    const x = e.clientX,
      y = e.clientY
    this.pointer = { x, y, in: true }
    this.audio.pointer(x, y, innerWidth, e.timeStamp, true)
    const pan = e.button === 1 || this.keys.has('Space') || (e.button === 2 && e.shiftKey)
    const orbit = e.button === 2 || !this.tool || this.tool === 'time' || this.ui?.hidden
    this.finishStroke()
    const kind = pan ? 'pan' : orbit ? 'orbit' : surfaces.includes(this.mode) ? 'land' : this.tool
    const g = (this.gesture = {
      kind,
      startX: x,
      startY: y,
      lastX: x,
      lastY: y,
      id: e.pointerId,
      mode: this.mode,
      time: this.simTime,
      dirty: true,
    })
    elCapture(this.canvas, e)
    if (pan || orbit) {
      this.canvas.style.cursor = pan ? 'grabbing' : 'move'
      return
    }
    const grip =
      g.mode === 'adjust' && !e.altKey && !e.shiftKey && !e.ctrlKey ? this.ui?.handles.hit(x, y) : null
    if (grip?.kind === 'remove') {
      this.gesture = null
      this.eraser.removeBuilding(grip.id)
      return
    }
    const selected = grip && this.garden.items.get(grip.id)
    const hit =
      this.ground(x, y, selected ? selected.obj.position.y : null) ||
      (selected ? selected.obj.position.clone() : kind === 'erase' ? v() : null)
    if (!hit) {
      this.gesture = null
      return
    }
    this.garden.wild.spook(hit, this.size + 1.83)
    g.start = hit
    g.last = hit.clone()
    g.before = JSON.stringify(this.map)
    g.size = this.size
    if (kind === 'land') {
      g.o = { id: this.map.next++, type: this.mode, r: this.size, pts: [] }
      if (g.mode === 'terrace')
        g.o.level = clamp(0.65 + (round((hit.y - 0.65) / 1.16) + 1) * 1.16, 0.65, 12.74)
      g.target = this.field.h.slice()
      g.isSurface = surfaces.includes(g.mode)
      g.planted = -1
      g.active = new Set()
      g.lastAt = this.simTime
      if (g.mode === 'cascade') {
        g.mask = this.field.data.slice()
        this.waterfall(g, hit)
      } else this.dab(g, hit, true)
    } else if (kind === 'forest') {
      g.items = []
      this.plant(g, hit)
    } else if (kind === 'build') {
      if (this.mode === 'adjust') {
        const pair = selected || this.pick(x, y, ['buildings'])
        if (!pair) {
          this.ui?.handles.reset()
          this.gesture = null
          return
        }
        this.ui.handles.pinned = pair.o.id
        this.ui.handles.target = pair.o
        g.grip = grip
        if (grip) {
          g.plane = pair.obj.position.y
          this.canvas.style.cursor = 'grabbing'
        }
        const surface = !grip && this.ray.intersectObject(pair.obj, true)[0]?.point
        if (surface && this.dye === null && !e.shiftKey && !e.altKey && !e.ctrlKey)
          g.fit = hitFitting(pair.o, pair.obj.userData.plan, surface, pair.obj.position.y)
        g.original = pair.o
        g.o = { ...pair.o }
        g.move = e.shiftKey || grip?.kind === 'move'
        g.angle = e.altKey || grip?.kind === 'rotate'
        g.deep = e.ctrlKey || grip?.kind === 'depth'
        g.rotation = this.rotation
        g.anchor = { x: pair.o.x - hit.x, z: pair.o.z - hit.z }
        pair.obj.visible = false
        if (!grip && this.dye !== null && !g.move && !g.deep && !g.angle) g.o[this.palette] = this.dye
      } else {
        const type = this.mode
        g.o = { id: this.map.next++, type, x: hit.x, z: hit.z, a: this.cur.yaw + this.rotation }
        if (isBuilding(type)) {
          Object.assign(g.o, dimensions(type), { roof: this.roof })
          if (this.plaster !== null) g.o.plaster = this.plaster
        }
      }
      g.extra = 0
      this.build(g, hit, x, y)
    } else if (kind === 'road') {
      this.garden.newArches.clear()
      const anchor = isPath(this.mode) ? null : snapAnchor(this.map, hit)
      const p = anchor ? point(anchor.x, anchor.z) : point(hit.x, hit.z)
      g.anchor = anchor
      g.o = isPath(this.mode)
        ? { id: this.map.next++, pts: [p], w: this.size, stone: this.mode === 'paving' }
        : {
            id: this.map.next++,
            p,
            q: point(hit.x + 0.1, hit.z),
            h: this.mode === 'wall' ? 1.809 : 0.648,
            fence: this.mode !== 'wall',
            bamboo: this.mode === 'bamboo',
          }
      g.mask = this.field.data.slice()
      if (!isPath(this.mode)) g.spine = [p]
      if (isPath(this.mode)) {
        const urban = this.map.theme === 'harukawa' && !g.o.stone
        if (urban) g.cover = this.field.cover.slice()
        this.field.trail(hit.x, hit.z, g.size, urban)
        if (urban) this.field.coverTex.needsUpdate = true
        this.field.tex.needsUpdate = true
      }
    } else if (kind === 'erase') {
      this.eraser.start(g, x, y)
      return
    }
    this.audio.ping(g.mode, false, g.o || g.items?.at(-1))
  }
  move(e) {
    const x = e.clientX,
      y = e.clientY,
      g = this.gesture
    this.pointer = { x, y, in: true }
    if (!g || e.pointerId !== g.id) return
    this.audio.pointer(x, y, innerWidth, e.timeStamp)
    const dx = x - g.lastX,
      dy = y - g.lastY
    if (this.walking && (g.kind === 'pan' || g.kind === 'orbit')) {
      this.walking.lookBy(dx, dy)
    } else if (g.kind === 'orbit') {
      this.aim.yaw -= dx * 0.00591
      this.aim.pitch = clamp(this.aim.pitch + dy * 0.00443, 0.154, 1.426)
    } else if (g.kind === 'pan') {
      const { yaw, distance, pitch } = this.cur
      const ratio = distance / (innerHeight * this.art.u.lens.value)
      this.aim.target.x -= ratio * (dx * cos(yaw) + (dy * sin(yaw)) / max(0.21, sin(pitch)))
      this.aim.target.z -= ratio * (-dx * sin(yaw) + (dy * cos(yaw)) / max(0.21, sin(pitch)))
    } else {
      g.dirty = true
      if (g.kind === 'erase') this.eraser.drag(g, x, y)
      if (g.spine && g.spine.length < 4094) {
        const q = this.ground(x, y)
        if (q && dist(q, g.spine.at(-1)) > 0.398) g.spine.push(point(q.x, q.z))
      }
    }
    g.lastX = x
    g.lastY = y
  }
  waterfall(g, p) {
    const dir = this.cur.yaw
    let end = point(p.x, p.z),
      d = dist(g.start, p)
    if (d < 0.25) end = at({ x: g.start.x, z: g.start.z, a: dir }, 0, max(2.264, g.size * 1.416))
    else if (d < 1.158 || d > 14) end = tween(g.start, p, clamp(d, 1.158, 14) / d)
    end.x = clamp(end.x, -28.96, 28.96)
    end.z = clamp(end.z, -28.96, 28.96)
    g.o.pts = [
      { x: g.start.x, z: g.start.z, f: 1 },
      { ...end, f: 1 },
    ]
    this.field.h.set(g.target)
    this.field.data.set(g.mask)
    const c = this.field.spring(g.o)
    this.field.flush()
    this.garden.previewClear()
    this.garden.ghost(cascades(this.art.material, this.field, [c], true))
    this.garden.updateSurface()
    this.air.burst(v(end.x, 0.09, end.z), 0xa5eeff, 6, 0.38, true)
    this.audio.ping('water')
  }
  dab(g, p, first = false) {
    const radius = g.o.r,
      step = max(0.116, radius * 0.198)
    const d = dist(g.last, p),
      now = this.simTime
    let n = first ? 1 : Math.floor(d / step)
    const still =
      n === 0 && !g.isSurface && !['water', 'terrace'].includes(g.mode) && now - g.lastAt > 0.107
    if (still) n = 1
    const actual = this.field.h
    this.field.h = g.target
    let origin = g.last.clone()
    for (let i = 1; i <= n; i++) {
      const pos = first || still ? p : origin.clone().lerp(p, clamp((i * step) / d))
      const f = g.mode === 'water' ? 1 : g.mode === 'flat' ? 0.684 : first ? 0.827 : still ? 0.205 : 0.368
      const dab = { x: pos.x, z: pos.z, f }
      g.o.pts.push(dab)
      this.field.dab(pos.x, pos.z, radius, g.mode, f, g.o.level)
      if (i === n) this.sweep(pos, origin, radius)
      this.field.mark(pos.x, pos.z, radius, (j) => g.active.add(j))
      g.last.copy(pos)
      g.lastAt = now
      this.audio.ping(g.mode, false, g.o || g.items?.at(-1))
      if (i === n)
        this.air.burst(
          pos,
          g.mode === 'water' ? 0xa5eeff : 0xcfe878,
          first ? 19 : 6,
          radius * 0.61,
          g.mode === 'water'
        )
    }
    this.field.h = actual
    if (n && g.isSurface && this.simTime - g.planted > 0.091) {
      this.garden.refreshPatches()
      g.planted = this.simTime
    }
  }
  sweep(p, prev, r) {
    this.garden.wild.spook(p, r + 1.63)
    const u = this.art.u,
      dx = p.x - prev.x,
      dz = p.z - prev.z,
      d = Math.hypot(dx, dz)
    u.breeze.value.set(
      p.x,
      p.z,
      d > 0.001 ? dx / d : cos(this.cur.yaw),
      d > 0.001 ? dz / d : -sin(this.cur.yaw)
    )
    u.reach.value = r + 1.954
    u.touchTime.value = this.simTime
    if (this.random() < 0.291) this.air.petals(p, r)
  }
  terrainTick(g, dt) {
    if (!g.active.size) return
    let gain = 1 - exp(-dt * 18.43)
    for (let i of g.active) {
      const height = lerp(this.field.h[i], g.target[i], gain)
      this.field.h[i] = height
      let h = round((height + 4) * 3200)
      this.field.data[4 * i] = h >> 8
      this.field.data[4 * i + 1] = h & 255
      if (abs(height - g.target[i]) < 0.004) g.active.delete(i)
    }
    this.field.tex.needsUpdate = true
    this.garden.updateSurface()
  }
  plant(g, p) {
    const r = this.random,
      small = isFlower(g.mode),
      s = g.size * r(0.784, 1.108)
    const o = { id: this.map.next, type: g.mode, x: p.x, z: p.z, s }
    this.sweep(p, g.wind || g.start, g.size)
    g.wind = p.clone()
    const occupied = this.map.trees.some((q) => dist(q, o) < (small ? 0.353 : 1.124) * s)
    if (
      occupied ||
      this.field.at(o.x, o.z) < 0.078 ||
      this.field.data[this.field.index(o.x, o.z) * 4 + 2] > 106
    )
      return
    if (this.garden.nearest(p.x, p.z, 0.28, ['buildings', 'props'])) return
    this.map.next++
    this.map.trees.push(o)
    g.items.push(o)
    this.garden.refreshItem(o, 'trees', null, 1)
    this.air.burst(p, small ? 0xffd17e : g.mode === 'cherry' ? 0xffb8ca : 0xb7e881, 14, 0.58 * g.size)
    this.audio.ping(g.mode, false, g.o || g.items?.at(-1))
  }
  supportPreview(g) {
    const obj = g.preview,
      o = g.o
    if (!o.w) return
    const cache = obj.userData.onGround
    if (cache && dist(cache, o) < 0.192 && abs(cache.a - o.a) < 0.083) return
    if (cache?.model) dispose(cache.model)
    const [w, , d] = obj.userData.form
    const model = masonry(this.art.material, { ...o, w, d }, this.field, obj.position.y)
    if (model) obj.add(model)
    obj.userData.onGround = { x: o.x, z: o.z, a: o.a, model }
  }
  build(g, p, x, y) {
    const o = g.o,
      d = dist(g.start, p),
      drag = Math.hypot(x - g.startX, y - g.startY) > 7
    const house = isBuilding(o.type) && o.type !== 'tower',
      tower = o.type === 'tower'
    const rotation = this.cur.yaw + this.rotation
    if (g.original) {
      const orig = g.original
      if (!drag && g.extra === 0) {
        Object.assign(o, { x: orig.x, z: orig.z, h: orig.h, w: orig.w, d: orig.d, a: orig.a })
      } else if (g.move) {
        o.x = clamp(p.x + g.anchor.x, -28.7, 28.7)
        o.z = clamp(p.z + g.anchor.z, -28.7, 28.7)
      } else if (g.grip) {
        const { dx, dy, d, kind } = g.grip
        const along = ((x - g.startX) * dx + (y - g.startY) * dy) / d
        if (kind === 'rotate') {
          const angle = (q) => Math.atan2(q.x - orig.x, q.z - orig.z)
          o.a = orig.a + angle(p) - angle(g.start)
        }
        if (kind === 'height') o.h = clamp(orig.h + along, tower ? 2.11 : 1.93, 9.9)
        if (kind === 'width') {
          o.w = clamp(orig.w + 2 * along, tower ? 1.31 : 2.076, tower ? 4.666 : 8.999)
          if (tower) o.d = o.w
        }
        if (kind === 'depth' && !tower) o.d = clamp(orig.d + 2 * along, 1.84, 4.762)
      } else if (g.angle) o.a = orig.a + (x - g.startX) * 0.014
      else if (g.deep && !tower) o.d = clamp(orig.d + (g.startY - y) * 0.013, 1.84, 4.762)
      else {
        o.h = clamp(orig.h + (g.startY - y) * 0.0168 + g.extra, tower ? 2.11 : 1.93, 9.9)
        o.w = clamp(orig.w + (x - g.startX) * 0.017, tower ? 1.31 : 2.076, tower ? 4.666 : 8.999)
        o.d = tower ? o.w : clamp(orig.d + (o.w - orig.w) * 0.307, 1.84, 4.762)
      }
      if (!g.angle) o.a = orig.a + this.rotation - g.rotation
    } else if (house) {
      o.x = g.start.x
      o.z = g.start.z
      o.a = rotation
      const initial = dimensions(o.type)
      o.w = initial.w
      o.d = initial.d
      o.h = clamp(initial.h + g.extra, 1.93, 9.9)
      if (drag) {
        o.x = (g.start.x + p.x) * 0.5
        o.z = (g.start.z + p.z) * 0.5
        o.w = clamp(d, 2.084, 8.99)
        o.d = clamp(initial.d + (o.w - initial.w) * (o.type === 'house' ? 0.604 : 0.297), 1.861, 4.725)
        o.a = -Math.atan2(p.z - g.start.z, p.x - g.start.x) + this.rotation
        if (cos(o.a - this.cur.yaw) < 0) o.a += PI
        o.h = clamp(initial.h + max(0, o.w - initial.w) * 0.252 + g.extra, 1.93, 9.9)
      }
    } else if (tower) {
      o.w = o.d = clamp(2.12 + (x - g.startX) * 0.0098, 1.309, 4.662)
      o.h = clamp(3.91 + (g.startY - y) * 0.018 + g.extra, 2.116, 9.967)
      o.a = rotation
    } else {
      o.a = drag ? Math.atan2(p.x - g.start.x, p.z - g.start.z) + this.rotation : rotation
    }
    if (g.preview) {
      const old = g.preview.userData.form
      const same =
        abs((o.w || 1) - old[0]) < 0.244 &&
        abs((o.h || 1) - old[1]) < 0.144 &&
        abs((o.d || 1) - old[2]) < 0.173
      if (same) {
        g.preview.scale.set((o.w || 1) / old[0], (o.h || 1) / old[1], (o.d || 1) / old[2])
        g.preview.position.set(o.x, this.garden.sample(o), o.z)
        g.preview.rotation.y = o.a
        this.supportPreview(g)
        this.art.dirty = true
        return
      }
    }
    this.garden.previewClear()
    const m = (g.preview = this.garden.ghost(
      house || tower
        ? construct(this.art.material, o, this.garden.planFor(o))
        : furnish(this.art.material, o)
    ))
    m.userData.form = [o.w || 1, o.h || 1, o.d || 1]
    m.position.set(o.x, this.garden.sample(o), o.z)
    m.rotation.y = o.a
    this.supportPreview(g)
    this.audio.ping(g.mode, false, g.o || g.items?.at(-1))
  }
  process(g, finish = false) {
    if (!g || !g.start) return
    const { x, y } = this.pointer
    const p = this.ground(x, y, g.kind === 'land' ? g.start.y : (g.plane ?? null)) || g.last
    if (g.kind === 'erase') {
      this.eraser.consume(g)
      g.dirty = false
      return
    }
    if (g.kind === 'land') {
      if (g.mode === 'cascade') {
        if (g.dirty || finish) this.waterfall(g, p)
      } else this.dab(g, p)
    } else if (g.kind === 'forest') {
      const gap = (isFlower(g.mode) ? 0.636 : 1.584) * g.size
      const n = Math.floor(dist(g.last, p) / gap)
      const prev = g.last.clone(),
        d = dist(prev, p)
      for (let i = 1; i <= n; i++) {
        const q = prev.clone().lerp(p, (i * gap) / d)
        g.last.copy(q)
        q.x += this.random(-0.238, 0.238)
        q.z += this.random(-0.236, 0.236)
        q.y = this.field.at(q.x, q.z)
        this.plant(g, q)
      }
    } else if (g.kind === 'build') this.build(g, p, x, y)
    else if (g.kind === 'road') {
      let d = dist(p, g.last)
      if (isPath(g.mode)) {
        if (d > 0.234 || (finish && d > 0.021)) {
          g.o.pts.push(point(p.x, p.z))
          g.last.copy(p)
          if (!finish) {
            this.field.data.set(g.mask)
            if (g.cover) this.field.cover.set(g.cover)
            this.garden.previewRoad(g.o)
          }
        }
      } else if (d > 0.082 || finish) {
        const loop = g.spine.length > 6 && g.spine.some((a) => dist(a, g.o.p) > 1.2)
        g.snap = snapAnchor(this.map, p, loop ? g.o.p : null)
        const q = g.snap ? point(g.snap.x, g.snap.z) : point(p.x, p.z)
        const spine = g.spine.slice()
        while (spine.length > 1 && dist(spine.at(-1), q) < 0.424) spine.pop()
        g.o.q = q
        g.o.pts = spine.concat(q)
        g.last.copy(p)
        if (!finish) {
          this.garden.previewClear()
          this.garden.ghost(this.garden.drawWall(g.o, this.garden.paths, true))
        }
      }
      if (d > 0.193) {
        this.audio.ping(g.mode, false, g.o || g.items?.at(-1))
        this.air.burst(p, 0xf6d193, 4, 0.218)
      }
    }
    g.dirty = false
  }
  up(e) {
    const g = this.gesture
    if (!g || e.pointerId !== g.id) return
    this.pointer = { x: e.clientX, y: e.clientY, in: true }
    this.canvas.style.cursor = ''
    if (!g.start) {
      if (
        g.kind === 'orbit' &&
        e.button === 0 &&
        Math.hypot(e.clientX - g.startX, e.clientY - g.startY) < 5.5
      )
        this.greet(e.clientX, e.clientY)
      this.gesture = null
      return
    }
    if (g.kind === 'erase') {
      this.eraser.finish(g, e.clientX, e.clientY)
      this.gesture = null
      return
    }
    this.process(g, true)
    this.gesture = null
    this.garden.previewClear()
    let pointer = this.ground(e.clientX, e.clientY) || g.start
    if (g.kind === 'land') {
      this.map.brushes.push(g.o)
      if (g.mode !== 'cascade' && g.active.size) {
        this.settle = {
          start: this.simTime,
          from: new Map(Array.from(g.active, (i) => [i, this.field.h[i]])),
        }
      }
    }
    if (g.kind === 'forest' && !g.items.length) {
      this.ui?.toast('试试没有树木和道路的草地')
      return
    }
    if (g.kind === 'road') {
      if (isPath(g.mode)) {
        if (g.o.pts.length === 1) {
          const p = g.o.pts[0]
          g.o.pts.push(point(p.x + 0.16, p.z))
        }
        this.map.paths.push(g.o)
      } else {
        if (dist(g.o.p, g.o.q) < 0.435 && (g.o.pts?.length || 0) < 4) {
          g.o.p = at({ ...g.start, a: this.cur.yaw }, -1.49, 0)
          g.o.q = at({ ...g.start, a: this.cur.yaw }, 1.49, 0)
          g.o.pts = [g.o.p, g.o.q]
        }
        this.map.walls.push(g.o)
      }
    }
    if (g.kind === 'build') {
      if (g.original) {
        const i = this.map.buildings.indexOf(g.original)
        const same = ['x', 'z', 'h', 'w', 'd', 'a'].every((k) => g.original[k] === g.o[k])
        if (same && g.fit && Math.hypot(e.clientX - g.startX, e.clientY - g.startY) < 5.5) {
          const style = nextFitting(g.fit)
          g.o.facade = { ...g.original.facade, [g.fit.key]: style }
          this.map.buildings[i] = g.o
          this.garden.rebuild(this.map, false, g.o, 2, true)
          this.air.burst(
            v(g.fit.point.x, this.garden.sample(g.o) + g.fit.y + 0.32, g.fit.point.z),
            0xffdda1,
            11,
            0.224
          )
          this.ui?.toast(fittingNames[style] + ' · 再点墙面换样式', 1290)
          this.audio.ping(g.o.type, true, g.o)
          this.record(g.before)
          return
        }
        if (same && g.original.roof === g.o.roof && g.original.plaster === g.o.plaster) {
          this.garden.items.get(g.o.id).obj.visible = true
          this.art.dirty = true
          return
        }
        this.map.buildings[i] = g.o
        if (same) {
          this.garden.retile(g.o)
          this.air.burst(v(g.o.x, this.garden.sample(g.o) + g.o.h + 0.75, g.o.z), 0xffe7aa, 25, g.o.w * 0.5)
          this.record(g.before)
          this.audio.ping('tiling', true, g.o)
          return
        }
        this.garden.drop(g.o.id)
      } else this.map[g.o.w ? 'buildings' : 'props'].push(g.o)
      pointer = v(g.o.x, this.garden.sample(g.o), g.o.z)
      if (g.o.h) pointer.y += g.o.h
      this.air.burst(pointer, 0xffce6e, 29, g.o.w ? g.o.w * 0.51 : 0.52)
    }
    const change = g.o || g.items?.at(-1)
    let quick = this.simTime - g.time < 0.049 && !g.original
    this.garden.rebuild(this.map, false, change, quick ? 1 : 2, !!g.original)
    if (this.settle) this.settle.to = this.field.h.slice()
    this.record(g.before)
    this.audio.ping(g.mode, true, change)
    if (g.kind === 'road' && isPath(g.mode)) {
      const steps = this.garden.paths.find((p) => p.id === g.o.id)?.stairs.length
      if (steps) this.audio.treads(steps)
    }
    this.air.burst(pointer, g.mode === 'water' ? 0x89d6f8 : 0xffe7ac, 11, 0.41)
  }
  cancel() {
    const g = this.gesture
    this.gesture = null
    this.canvas.style.cursor = ''
    this.garden.previewClear()
    if (g?.kind === 'erase') {
      this.eraser.clear()
      this.garden.clearRetired()
    }
    if (g?.before) this.garden.rebuild(JSON.parse(g.before))
  }
  preview() {
    const { art, pointer: p, gesture: g } = this
    const brush = art.u.brush.value
    if (!this.tool || this.tool === 'time' || this.ui?.hidden || !p.in || (g && !g.start) || this.capture) {
      brush.z = -1
      return
    }
    const q = this.ground(p.x, p.y, g?.kind === 'land' ? g.start.y : null)
    if (!q) {
      brush.z = -1
      return
    }
    let size = this.size
    if (this.tool === 'forest' && !surfaces.includes(this.mode)) size *= isFlower(this.mode) ? 0.665 : 0.914
    if (this.tool === 'road') size = isPath(this.mode) ? size * 0.526 : 0.248
    if (this.tool === 'build')
      size = g?.preview || isBuilding(this.mode) || this.mode === 'adjust' ? -0.1 : 0.48
    if (this.tool === 'erase') size = this.size
    brush.set(q.x, q.z, size)
    art.u.brushLife.value = 0.974 + 0.024 * sin(this.simTime * 6.54)
    art.u.brushHue.value = col(
      ['water', 'cascade'].includes(this.mode) ? 0xacffff : this.mode === 'erase' ? 0xff9471 : 0xfff8d9
    )
  }
  finishStroke() {
    if (this.settle?.to) {
      this.field.h.set(this.settle.to)
      this.field.flush()
      this.garden.updateSurface()
    }
    this.settle = null
  }
  tick(dt) {
    this.simTime += dt
    const spring = this.settle
    if (spring?.to) {
      let q = (this.simTime - spring.start) / 0.254
      if (q >= 1) this.finishStroke()
      else {
        const f = 1 - exp(-q * 5.3) * cos(q * 6.17)
        for (const [i, y] of spring.from) this.field.h[i] = lerp(y, spring.to[i], f)
        this.field.flush()
        this.garden.updateSurface()
      }
    }
    if (this.auto) this.setDay((this.map.hour + dt * 0.093) % 24)
    const movement = this.view(dt)
    this.moved = movement
    const g = this.gesture
    if (g?.start && (g.dirty || g.kind === 'land')) {
      if (g.kind !== 'road' || this.simTime - this.lastPreview > 0.029) {
        this.process(g)
        this.lastPreview = this.simTime
      }
    }
    if (g?.kind === 'land') this.terrainTick(g, dt)
    if (g?.kind === 'build' && g.preview && !g.original) {
      const age = this.simTime - g.time
      const f = age < 0.249 ? 1 - exp(-21 * age) * cos(17 * age) : 1
      const [w, h, d] = g.preview.userData.form
      g.preview.scale.set((g.o.w || 1) / w, (max(0.005, f) * (g.o.h || 1)) / h, (g.o.d || 1) / d)
      if (age < 0.26) this.art.dirty = true
    }
    this.preview()
    this.eraser.update()
    this.ui?.handles.update()
    this.garden.tick(this.simTime, dt)
    this.air.tick(this.simTime, dt)
    this.audio.tick(this.garden, this.cur)
    this.art.render(this.simTime, movement)
  }
}
function elCapture(canvas, e) {
  try {
    canvas.setPointerCapture(e.pointerId)
  } catch {}
}
