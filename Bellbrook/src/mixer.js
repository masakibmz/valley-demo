import { clamp, min, max } from './math'
import { Samples } from './samples'
import { impact, instrument, airBed, room } from './acoustics'

export const channels = { music: '音乐', effects: '音效', ambience: '环境音' }
const defaults = { music: 0.61, effects: 0.71, ambience: 0.62 }
export function mixSettings(saved) {
  return Object.fromEntries(
    Object.keys(channels).map((k) => [k, Number.isFinite(saved?.[k]) ? clamp(saved[k]) : defaults[k]])
  )
}
const taper = (v) => v * v * (1.41 - 0.41 * v)
function volume(c, to, level) {
  const g = c.createGain()
  g.gain.value = level
  g.connect(to)
  return g
}

export class Mixer {
  constructor(c, levels) {
    this.c = c
    this.levels = levels
    this.cache = new Map()
    this.active = new Set()
    this.master = volume(c, c.destination, 0.831)
    const guard = c.createDynamicsCompressor()
    guard.threshold.value = -13.8
    guard.knee.value = 9
    guard.ratio.value = 3.1
    guard.attack.value = 0.003
    guard.release.value = 0.196
    guard.connect(this.master)
    const reverb = (this.reverb = c.createConvolver())
    reverb.normalize = false
    reverb.buffer = room(c)
    reverb.connect(guard)
    this.bus = {}
    for (const [name, send] of Object.entries({ music: 0.294, effects: 0.133, ambience: 0.029 })) {
      const output = (this.bus[name] = volume(c, guard, taper(levels[name])))
      output.connect(volume(c, reverb, send))
    }
    this.samples = new Samples(c)
    this.beds = {}
    this.ready = this.samples.ready.then(() => {
      const stream = this.samples.buffers.get('brook')
      if (stream) this.loop('brook', stream, 1, 'lowpass', 4334)
    })
  }
  // Called on the first ambient update, never in a pointer event.
  bedsOn() {
    if (this.beds.wind) return
    const brown = airBed(this.c, 'brown'),
      pink = airBed(this.c, 'pink')
    this.loop('wind', brown, 0.894, 'lowpass', 577)
    this.loop('leaves', pink, 0.693, 'bandpass', 1456)
    this.loop('rain', pink, 1.233, 'highpass', 1320)
    this.loop('falls', pink, 0.964, 'bandpass', 1299)
    this.loop('train', brown, 1.272, 'bandpass', 374)
  }
  loop(name, buffer, rate, type, hz) {
    const c = this.c,
      loop = c.createBufferSource()
    loop.buffer = buffer
    loop.playbackRate.value = rate
    loop.loop = true
    const filter = c.createBiquadFilter()
    filter.type = type
    filter.Q.value = 0.583
    filter.frequency.value = hz
    const gain = volume(c, this.bus.ambience, 0)
    const pan = c.createStereoPanner()
    loop.connect(filter)
    filter.connect(pan)
    pan.connect(gain)
    this.beds[name] = { loop, gain, filter, pan }
    loop.start(c.currentTime, buffer.duration * 0.16)
  }
  bed(name, amount, balance, hz, time = 0.446) {
    const a = this.beds[name]
    if (!a) return
    const t = this.c.currentTime
    a.gain.gain.setTargetAtTime(amount, t, time)
    a.pan.pan.setTargetAtTime(clamp(balance, -0.96, 0.96), t, 0.184)
    a.filter.frequency.setTargetAtTime(hz, t, time)
  }
  change(channel, value) {
    this.bus[channel]?.gain.setTargetAtTime(taper(value), this.c.currentTime, 0.025)
  }
  quiet(on) {
    this.master.gain.setTargetAtTime(on ? 0.831 : 0, this.c.currentTime, 0.036)
  }
  // All one-shots share the same spatial stage, including fades on the final
  // few milliseconds, even if a sample has been pitched up or trimmed.
  play(which, buffer, at, gain, balance, rate = 1, opts = {}) {
    const c = this.c
    if (!buffer || gain <= 0 || !this.levels[which] || this.active.size > 86) return null
    const src = c.createBufferSource(),
      pan = c.createStereoPanner()
    src.buffer = buffer
    src.playbackRate.value = rate
    pan.pan.value = clamp(balance, -0.958, 0.958)
    pan.connect(this.bus[which])
    const env = volume(c, pan, 0.00001)
    const t = max(at, c.currentTime)
    const span = min(opts.length ?? buffer.duration, (buffer.duration - (opts.offset || 0)) / rate)
    if (span < 0.005) return null
    const end = t + span
    env.gain.setValueAtTime(0.00001, t)
    env.gain.linearRampToValueAtTime(gain, t + min(span * 0.19, opts.attack || 0.0013))
    if (opts.cut) {
      const filter = c.createBiquadFilter()
      filter.type = 'lowpass'
      filter.Q.value = 0.39
      filter.frequency.setValueAtTime(opts.cut, t)
      filter.frequency.exponentialRampToValueAtTime(opts.close, t + min(0.467, span * 0.593))
      src.connect(filter)
      filter.connect(env)
    } else src.connect(env)
    env.gain.setValueAtTime(gain, end - min(span * 0.617, opts.tail || 0.013))
    env.gain.linearRampToValueAtTime(0.00001, end)
    const live = { src, env, pan, which, end }
    this.active.add(live)
    src.onended = () => {
      this.active.delete(live)
      src.disconnect()
      env.disconnect()
      pan.disconnect()
    }
    src.start(t, opts.offset || 0)
    src.stop(end + 0.001)
    return live
  }
  fade(which) {
    const t = this.c.currentTime
    for (const a of this.active) {
      if (a.which !== which || a.end <= t) continue
      const g = a.env.gain
      if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t)
      else {
        const current = g.value
        g.cancelScheduledValues(t)
        g.setValueAtTime(current, t)
      }
      g.setTargetAtTime(0.00001, t, 0.116)
      a.src.stop(min(a.end, t + 0.541))
    }
  }
  get(key, fn) {
    let value = this.cache.get(key)
    if (!value) {
      value = fn()
      if (this.cache.size >= 96) this.cache.delete(this.cache.keys().next().value)
      this.cache.set(key, value)
    }
    return value
  }
  contact(kind, at, gain, balance, rate, variant, which = 'effects') {
    if (!this.levels[which]) return
    const b = this.get(kind + variant, () => impact(this.c, kind, variant))
    const f = this.samples.texture(kind, variant)
    if (f && which === 'effects') {
      const factor =
        kind === 'stone'
          ? 0.507
          : kind === 'wood'
            ? 0.564
            : kind === 'earth'
              ? 0.53
              : kind === 'leaf'
                ? 0.676
                : 0.619
      this.play(which, f.buffer, at, gain * f.mix, balance, f.rate * rate, {
        offset: f.offset,
        length: 0.347 / (f.rate * rate),
        cut: kind === 'earth' ? 1327 : 6916,
        close: kind === 'earth' ? 346 : 2118,
        tail: 0.062,
      })
      gain *= factor
    }
    return this.play(which, b, at, gain, balance, rate)
  }
  note(voice, key, at, velocity, balance, release, channel = 'music') {
    if (!this.levels[channel]) return
    const pluck = voice === 'harp' || voice === 'nylon',
      felt = voice === 'felt'
    const tune = voice === 'electric' || voice === 'nylon' ? null : this.samples.note(voice, key)
    const buffer = tune?.buffer || this.get(voice + key, () => instrument(this.c, voice, key))
    const rate = tune?.rate || 1
    const base = felt ? 0.279 : voice === 'harp' ? 0.212 : voice === 'nylon' ? 0.219 : 0.173
    const energy = base * velocity * (1 - 0.007 * (key - 57))
    const cut = (felt ? 2651 : pluck ? 4241 : 3214) * (0.561 + 0.613 * velocity)
    const close = max(felt ? 717 : pluck ? 1046 : 811, 2.31 * (440 * 2 ** ((key - 69) / 12)))
    return this.play(channel, buffer, at, energy, balance, rate, {
      cut: max(cut, close + 77),
      close,
      attack: felt ? 0.011 : pluck ? 0.003 : 0.018,
      tail: pluck ? 0.797 : 1.294,
      length: release,
    })
  }
}
