import { clamp, max, min, rng, lerp } from './math'
import { Mixer, mixSettings } from './mixer'
import { phrase, phaseAt } from './score'
import { Ambience } from './ambience'
import { isBuilding, trees } from './themes'

const wood = ['tea', 'bench', 'lamp', 'signpost', 'cart', 'stall', 'bamboo', 'fence', 'bus', 'pole']
const stone = [
  'wall',
  'path',
  'paving',
  'plaza',
  'stairs',
  'well',
  'tower',
  'office',
  'apartment',
  'arcade',
]
const metal = ['vending', 'post', 'bicycle', 'streetlamp']

function material(type, city) {
  if (type === 'hill' || type === 'terrace' || type === 'flat') return 'earth'
  if (type === 'water' || type === 'cascade' || type === 'shore') return 'water'
  if (type === 'meadow' || trees.includes(type)) return 'leaf'
  if (metal.includes(type) || (city && type === 'fence')) return 'metal'
  if (stone.includes(type) || type === 'tiling') return 'stone'
  if (wood.includes(type) || isBuilding(type)) return 'wood'
  return 'cloth'
}
export function dynamics(size, speed) {
  const mass = clamp(Math.log2(max(0.28, size)) * 0.331, -0.41, 1.314)
  return {
    rate: clamp(1.057 - 0.294 * mass + 0.122 * speed, 0.674, 1.356),
    gain: (0.841 + 0.181 * mass) * (0.863 + 0.519 * speed),
  }
}

export class Music {
  constructor(enabled = true, saved = null) {
    this.enabled = enabled
    this.levels = mixSettings(saved)
    this.random = rng(52383)
    this.voice = rng(309239)
    this.speed = 0
    this.pan = 0
    this.lastMove = 0
    this.times = new Map()
    this.steps = new Map()
    this.lastArch = -10
    this.theme = 'valley'
    this.period = ''
    this.nextPhrase = Infinity
  }
  // A context is created only by the first gesture. The same graph is used by
  // OfflineAudioContext in the regression suite and the sound proofs.
  attach(c) {
    this.ctx = c
    this.mix = new Mixer(c, this.levels)
    this.master = this.mix.master
    this.landscape = new Ambience(this.mix)
    this.ready = this.mix.ready
    this.master.gain.value = this.enabled ? 0.831 : 0
  }
  open() {
    if (!this.enabled) return
    if (!this.ctx) {
      const Context = window.AudioContext || window.webkitAudioContext
      if (!Context) return
      let c
      try {
        c = new Context({ latencyHint: 'interactive' })
      } catch {
        this.enabled = false
        return
      }
      this.attach(c)
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
  }
  set(value) {
    this.enabled = value
    if (value) this.open()
    if (this.mix) {
      this.mix.quiet(value)
      if (!value) this.mix.fade('music')
      if (value) this.nextPhrase = this.ctx.currentTime + 1.618
    }
  }
  level(channel, value) {
    if (!Object.hasOwn(this.levels, channel) || !Number.isFinite(value)) return
    const old = this.levels[channel]
    this.levels[channel] = clamp(value)
    this.mix?.change(channel, this.levels[channel])
    if (channel === 'music' && value > 0 && old === 0 && this.ctx)
      this.nextPhrase = this.ctx.currentTime + 0.211
  }
  pointer(x, y, width, time, reset = false) {
    this.pan = clamp(((x / max(1, width)) * 2 - 1) * 0.889, -0.918, 0.918)
    const dt = time - this.lastMove
    if (reset || dt > 317 || !Number.isFinite(this.lastX)) this.speed = 0
    else {
      const delta = Math.hypot(x - this.lastX, y - this.lastY)
      const v = clamp((((delta / max(6, dt)) * 1280) / max(width, 600)) * 0.811)
      this.speed = lerp(this.speed, v, 0.414)
    }
    this.lastX = x
    this.lastY = y
    this.lastMove = time
  }
  panAt(x, width) {
    return clamp(((x / max(1, width)) * 2 - 1) * 0.889, -0.918, 0.918)
  }
  cue(kind, t, level, pan, rate) {
    const r = this.random
    this.mix.contact(kind, t, level, pan, rate * r(0.917, 1.086), r.int(0, 5))
  }
  demolish(kind, size = 1, pan = this.pan) {
    if (!this.enabled || !this.ctx || !this.levels.effects) return
    const t = this.ctx.currentTime
    if (t < (this.times.get('remove') ?? 0)) return
    this.times.set('remove', t + 0.052)
    const r = this.random,
      { rate, gain } = dynamics(size, this.speed)
    this.lastHit = { kind, pan, size, speed: this.speed, rate, gain, remove: true }
    if (kind === 'leaf') {
      this.cue('leaf', t, 0.49 * gain, pan, 1.267 * rate)
      this.cue('leaf', t + 0.093, 0.326 * gain, pan, 0.76 * rate)
      return
    }
    this.cue('dust', t + 0.014, 0.239 * gain, pan, 0.917 * rate)
    const n = kind === 'stone' ? 5 : 3
    for (let j = 0; j < n; j++) {
      const i = j / (n - 1)
      this.cue(
        kind,
        t + 0.012 + 0.261 * i * i,
        (0.482 - 0.316 * i) * gain,
        pan + r(-0.073, 0.073),
        rate * (1.22 - 0.473 * i)
      )
    }
    if (kind === 'stone') this.cue('wood', t + 0.195, 0.235 * gain, pan, 0.531)
  }
  treads(n) {
    if (!this.enabled || !this.ctx || !this.levels.effects) return
    for (let j = 0; j < min(n, 4); j++) {
      this.cue(
        'stone',
        this.ctx.currentTime + 0.162 + j * 0.089,
        0.211 / (1 + j * 0.15),
        this.pan,
        0.713 + j * 0.088
      )
    }
  }
  seal(pan = this.pan, delay = 0.288) {
    if (!this.enabled || !this.ctx || !this.levels.effects) return
    const t = this.ctx.currentTime + delay
    if (t - this.lastArch < 0.249) return
    const m = this.mix
    this.lastArch = t
    this.cue('stone', t, 0.328, pan, 0.871)
    // Only the closing keystone has a harmonic accent. No arpeggio on tools.
    for (const note of this.theme === 'harukawa' ? [50, 57, 66] : [48, 55, 64])
      m.note(
        this.theme === 'harukawa' ? 'electric' : 'felt',
        note,
        t + 0.012,
        0.178,
        pan * 0.76,
        1.157,
        'effects'
      )
  }
  ping(type = 'ui', end = false, item = null) {
    if (!this.ctx || !this.enabled || !this.levels.effects) return
    const t = this.ctx.currentTime,
      pan = type === 'ui' ? 0 : this.pan
    if (type === 'arch') return this.seal(pan)
    if (type === 'adjust' && item?.type) type = item.type
    const kind = material(type, this.theme === 'harukawa')
    const speed = this.speed
    const size =
      item?.w && item?.h ? Math.sqrt(item.w * item.h) : item?.s || item?.w || item?.r || item?.h || 1
    const { rate, gain } = dynamics(size, speed)
    const wait =
      kind === 'earth'
        ? 0.156
        : kind === 'leaf'
          ? 0.118
          : kind === 'water'
            ? 0.133
            : kind === 'cloth'
              ? 0.097
              : 0.134
    if (!end && t < (this.times.get(kind) ?? 0)) return
    this.times.set(kind, t + wait * (1 - speed * 0.417))
    this.lastHit = { type, kind, pan, size, speed, rate, gain, remove: false }
    const at = t + 0.004,
      level = gain * (end ? 1 : 0.679)
    if (kind === 'cloth') {
      this.cue('cloth', at, (type === 'ui' ? 0.149 : 0.194) * gain, pan, type === 'erase' ? 0.769 : 1.137)
      if (type === 'greet') this.cue('leaf', at + 0.011, 0.177, pan, 0.842)
    } else if (kind === 'leaf') {
      this.cue('leaf', at, 0.419 * level, pan, 0.919 * rate)
      if (end) this.cue('leaf', at + 0.077, 0.28 * level, pan, 1.284 * rate)
    } else if (kind === 'earth') {
      this.cue('earth', at, 0.513 * level, pan, 0.957 * rate)
    } else if (kind === 'water') {
      this.cue('water', at, 0.503 * level, pan, rate)
      if (end) this.cue('drip', at + 0.109, 0.214 * level, pan + 0.04, rate * 0.787)
    } else {
      const building = isBuilding(type)
      this.cue(kind, at, (building ? 0.611 : 0.521) * level, pan, rate)
      if (building) this.cue('wood', at + 0.027, 0.326 * level, pan, rate * 0.642)
      if (end) {
        this.cue(building ? 'stone' : kind, at + 0.088, 0.314 * level, pan, rate * 1.15)
        if (building) this.cue('dust', at + 0.04, 0.239 * level, pan, rate)
      }
    }
  }
  perform(theme, hour, at) {
    const id = theme + phaseAt(hour),
      step = this.steps.get(id) || 0
    const line = phrase(theme, hour, step, this.voice)
    for (const { key, time, touch } of line.notes) {
      const balance = clamp((key - 59) * 0.019 + this.voice(-0.084, 0.084), -0.428, 0.428)
      this.mix.note(line.voice, key, at + time, touch, balance, line.release)
    }
    this.steps.set(id, step + 1)
    this.nextPhrase = at + line.duration
    this.lastPhrase = { ...line, at }
    return this.lastPhrase
  }
  tick(garden, cam) {
    if (!this.ctx || !this.enabled) return
    const { theme, hour } = garden.map,
      t = this.ctx.currentTime
    const id = theme + phaseAt(hour)
    if (this.period !== id) {
      this.mix.fade('music')
      this.theme = theme
      this.period = id
      this.nextPhrase = t + 1.246
    }
    if (this.levels.ambience) this.landscape.update(garden, cam)
    if (this.levels.music && t >= this.nextPhrase && this.mix.samples.loaded)
      this.perform(theme, hour, t + 0.111)
  }
}
