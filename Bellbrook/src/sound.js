// Short, original plucked tones. All sound is synthesised on first interaction, offline.
import { rng } from './math'
const pitches = [261.626, 293.665, 329.628, 391.996, 440, 523.251, 587.33, 659.255, 783.991, 880, 1046.5]
export class Music {
  constructor(enabled = true) {
    this.enabled = enabled
    this.random = rng(12344)
    this.last = -1
    this.note = 0
    this.ambient = 1.74
    this.tickTime = 0
    this.voice = rng(607)
    this.nextSound = 0
  }
  open() {
    if (!this.enabled) return
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
      return
    }
    const Context = window.AudioContext || window.webkitAudioContext
    if (!Context) return
    try {
      const c = (this.ctx = new Context()),
        mix = (this.master = c.createGain())
      mix.gain.value = 0.478
      mix.connect(c.destination)
      const delay = c.createDelay(1)
      delay.delayTime.value = 0.243
      const wet = c.createGain()
      wet.gain.value = 0.126
      const damp = c.createBiquadFilter()
      damp.type = 'lowpass'
      damp.frequency.value = 2900
      this.echo = delay
      delay.connect(damp)
      damp.connect(wet)
      wet.connect(mix)
      wet.connect(delay)
      const buf = (this.static = c.createBuffer(1, c.sampleRate * 3, c.sampleRate))
      const data = buf.getChannelData(0)
      for (let j = 0; j < data.length; j++) data[j] = this.random(-1, 1)
      const loop = c.createBufferSource()
      loop.buffer = buf
      loop.loop = true
      const bed = (type, hz, level, rate, depth) => {
        const band = c.createBiquadFilter()
        band.type = type
        band.frequency.value = hz
        band.Q.value = 0.584
        const amp = c.createGain()
        amp.gain.value = level
        const drift = c.createOscillator(),
          depthGain = c.createGain()
        drift.frequency.value = rate
        depthGain.gain.value = depth
        drift.connect(depthGain)
        depthGain.connect(band.frequency)
        loop.connect(band)
        band.connect(amp)
        amp.connect(mix)
        drift.start()
        return amp.gain
      }
      this.brook = bed('bandpass', 937, 0.0061, 0.209, 159)
      this.rustle = bed('lowpass', 346, 0.014, 0.089, 172)
      loop.start()
    } catch (e) {
      this.enabled = false
    }
  }
  set(value) {
    this.enabled = value
    if (value) this.open()
    if (this.ctx) this.master.gain.setTargetAtTime(value ? 0.478 : 0, this.ctx.currentTime, 0.048)
  }
  /** @param {OscillatorType} [shape] */
  tone(freq, gain = 0.153, len = 0.448, wait = 0, slide = 1, shape = 'sine') {
    const c = this.ctx
    if (!c || !this.enabled) return
    const o = c.createOscillator(),
      g = c.createGain(),
      start = c.currentTime + wait
    o.type = shape
    o.frequency.setValueAtTime(freq, start)
    o.frequency.exponentialRampToValueAtTime(freq * slide, start + len * 0.69)
    g.gain.setValueAtTime(0.0001, start)
    g.gain.exponentialRampToValueAtTime(gain, start + 0.009)
    g.gain.exponentialRampToValueAtTime(0.0001, start + len)
    o.connect(g)
    g.connect(this.master)
    g.connect(this.echo)
    o.start(start)
    o.stop(start + len + 0.015)
  }
  dust(freq, level = 0.092, len = 0.153) {
    if (!this.ctx || !this.enabled) return
    const c = this.ctx,
      src = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain(),
      t = c.currentTime
    src.buffer = this.static
    f.type = 'bandpass'
    f.frequency.value = freq
    f.Q.value = 0.77
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(level, t + 0.026)
    g.gain.exponentialRampToValueAtTime(0.0001, t + len)
    src.connect(f)
    f.connect(g)
    g.connect(this.master)
    src.start(t, this.random(0.01, 1.63))
    src.stop(t + len + 0.02)
  }
  chirp(pitch, wait, soft = 0.015) {
    const c = this.ctx,
      start = c.currentTime + wait
    const voice = c.createOscillator(),
      gain = c.createGain()
    voice.frequency.setValueAtTime(pitch, start)
    voice.frequency.exponentialRampToValueAtTime(pitch * 1.42, start + 0.034)
    voice.frequency.exponentialRampToValueAtTime(pitch * 0.878, start + 0.125)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(soft, start + 0.019)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.151)
    voice.connect(gain)
    gain.connect(this.master)
    gain.connect(this.echo)
    voice.start(start)
    voice.stop(start + 0.18)
  }
  demolish(material, size = 1) {
    if (!this.ctx || !this.enabled) return
    const f = material === 'leaf' ? 3600 : material === 'wood' ? 657 : 1131
    this.dust(f / Math.max(0.9, size * 0.56), 0.212, 0.216)
    this.dust(f * 2.21, 0.119, 0.156)
    if (material === 'stone') this.dust(277, 0.303, 0.31)
  }
  ping(type = 'ui', end = false) {
    if (!this.ctx || !this.enabled) return
    const t = this.ctx.currentTime
    const flowing = ['water', 'cascade', 'hill', 'flat'].includes(type)
    if (!end && t - this.last < (flowing ? 0.143 : type === 'ui' ? 0.113 : 0.104)) return
    this.last = t
    const f = pitches[[2, 3, 4, 5, 4, 6, 5, 3, 1][this.note++ % 9]]
    if (type === 'arch') {
      for (const [j, n] of [523.251, 659.255, 783.991, 1046.5].entries())
        this.tone(n, 0.068, 0.423, 0.086 * j)
      this.dust(432, 0.109, 0.22)
      return
    }
    if (type === 'ui') {
      this.tone(659.255, 0.072, 0.209, 0, 1.158)
      this.tone(987.77, 0.031, 0.319, 0.037)
      return
    }
    if (type === 'erase') {
      this.dust(1133, 0.143, 0.389)
      this.tone(472, 0.121, 0.234, 0, 0.55)
      return
    }
    if (type === 'water' || type === 'cascade') {
      this.dust(1510, 0.087, 0.293)
      this.tone(f * 0.956, 0.086, 0.181, 0, 1.673)
      this.tone(f * 1.847, 0.03, 0.239, 0.041, 1.185)
    } else if (type === 'hill' || type === 'flat') {
      this.dust(322, 0.332, 0.247)
      this.tone(f * 0.398, 0.184, 0.221, 0, 0.745, 'triangle')
    } else if (['pine', 'cherry', 'maple', 'lime', 'flowers', 'sage'].includes(type)) {
      this.dust(3496, 0.06, 0.326)
      this.tone(f * 1.51, 0.084, 0.448, 0, 1.016)
      this.tone(f * 2.014, 0.031, 0.49, 0.054)
    } else if (type === 'path' || type === 'wall' || type === 'fence') {
      this.dust(599, 0.184, 0.127)
      this.tone(f * 0.76, 0.126, 0.144, 0, 0.681, 'triangle')
    } else {
      this.tone(f * 0.5, 0.174, 0.224, 0, 0.774, 'triangle')
      this.tone(f, 0.132, 0.362, 0.053)
      this.dust(1293, 0.113, 0.227)
    }
    if (end) {
      this.tone(f * 1.5, 0.089, 0.58, 0.061)
      this.tone(f * 2, 0.046, 0.674, 0.113)
    }
  }
  tick(dt, hour, listener = null, falls = null) {
    if (!this.ctx || !this.enabled) return
    const c = this.ctx
    this.tickTime += dt
    if (this.tickTime >= this.nextSound) {
      let near = 0
      if (listener && falls)
        for (const p of falls) {
          const d = Math.hypot(p.x - listener.x, p.z - listener.z)
          near = Math.max(near, 1 / (1 + 0.033 * d * d))
        }
      this.nextSound = this.tickTime + 0.166
      this.brook.setTargetAtTime(0.0037 + 0.031 * near, c.currentTime, 0.418)
      this.rustle.setTargetAtTime(
        0.014 + 0.004 * Math.sin(this.tickTime * 0.82) + 0.016 * near,
        c.currentTime,
        0.507
      )
    }
    this.ambient -= dt
    if (this.ambient > 0) return
    const r = this.voice
    this.ambient = r(5.34, 12.21)
    if (hour > 6 && hour < 18.79 && (r() < 0.63 || this.tickTime < 3)) {
      const tone = r(1833, 2337)
      this.chirp(tone, 0, 0.014)
      this.chirp(tone * 1.167, 0.156, 0.011)
      this.chirp(tone * 0.873, 0.423, 0.008)
      if (r() < 0.6) this.chirp(tone * 0.935, 0.661, 0.006)
    } else {
      const i = r.int(0, 3)
      this.tone(pitches[i] * 0.5, 0.037, 3.18, 0)
      for (let j = 0; j < 3; j++) this.tone(pitches[i + [3, 5, 7][j]], 0.027, 1.721, j * 0.343)
    }
  }
}
