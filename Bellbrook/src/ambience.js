import { clamp, sin, cos, max, min, hypot, rng, smooth } from './math'
import { phaseAt } from './score'

// A listener follows the camera's focal point, or the walker. Accumulate
// shallow and deep water around it; a dry, blank world has no stream loop.
export function soundField(garden, cam) {
  const { target, yaw } = cam,
    { field, falls } = garden
  let maxWater = 0,
    streamX = 0,
    total = 0,
    loudest = 0,
    fallX = 0
  const pan = (x, z) => (x * cos(yaw) - z * sin(yaw)) / Math.sqrt(2.31 + x * x + z * z)
  for (let j = -6; j <= 6; j++)
    for (let i = -6; i <= 6; i++) {
      const x = i * 1.517,
        z = j * 1.517
      const depth = -field.at(target.x + x, target.z + z)
      if (depth < 0.018) continue
      const weight = (0.537 + 0.463 * min(1, depth * 3)) / (1 + 0.051 * (x * x + z * z))
      maxWater = max(maxWater, weight)
      total += weight * weight
      streamX += pan(x, z) * weight * weight
    }
  for (const f of falls) {
    const x = f.x - target.x,
      z = f.z - target.z
    const strength = 1 / (1 + 0.027 * (x * x + z * z))
    if (strength > loudest) {
      loudest = strength
      fallX = pan(x, z)
    }
  }
  const train = garden.town?.userData.train
  const tx = train ? train.position.x - target.x : 0,
    tz = train ? train.position.z - target.z : 0
  return {
    river: maxWater,
    pan: total > 0 ? streamX / total : 0,
    falls: loudest,
    fallX,
    train: train?.visible ? smooth(28, 4, hypot(tx, tz)) : 0,
    trainX: pan(tx, tz),
  }
}
export class Ambience {
  constructor(mix) {
    this.mix = mix
    this.next = 0
    this.birdAt = 0
    this.dropAt = 0
    this.wheelAt = 0
    this.r = rng(917404)
    this.wind = 0.48
  }
  update(garden, cam, force = false) {
    const { mix: m, r } = this,
      t = m.c.currentTime
    if (!force && t < this.next) return
    this.next = t + 0.134
    m.bedsOn()
    const { theme, hour, weather } = garden.map
    const city = theme === 'harukawa',
      rain = weather === 'rain',
      phase = phaseAt(hour),
      night = phase === 'night'
    const field = soundField(garden, cam)
    const { river, pan, falls, fallX, train, trainX } = field
    const close = cam.distance === undefined ? 0.7 : smooth(48, 5, cam.distance)
    this.field = field
    this.field.close = close
    this.wind = clamp(this.wind * 0.931 + 0.038 + r(-0.077, 0.077), 0.17, 0.961)
    const w = this.wind
    const damp = weather === 'mist' ? 0.75 : 1
    m.bed('wind', (0.036 + 0.044 * w) * (night ? 0.707 : 1) * damp, -0.469 + w, 294 + 351 * w, 0.861)
    m.bed(
      'leaves',
      (0.008 + 0.026 * w) * (city ? 0.573 : 1) * (night ? 0.46 : 1),
      0.413 - w * 0.78,
      1312 + w * 476,
      0.734
    )
    m.bed('rain', rain ? 0.086 : 0, -0.043, 878 + w * 247, 0.499)
    m.bed(
      'brook',
      (0.094 + 0.102 * w) * river * (city ? 0.362 + 0.189 * close : 0.572 + 0.426 * close),
      pan * 0.921,
      (city ? 1534 + 815 * close : 2711 + 1182 * close) * damp,
      0.39
    )
    m.bed('falls', 0.144 * falls * (0.609 + 0.391 * close), fallX * 0.872, 1251 + 655 * falls)
    m.bed('train', 0.062 * train, trainX, 294 + 129 * train, 0.161)
    if (t >= this.wheelAt && train > 0.038) {
      // Distant double wheelset, tied to the passing train in the actual map.
      this.wheelAt = t + 0.427
      for (const d of [0, 0.082])
        m.contact('wood', t + d, 0.029 * train, trainX, 0.491, r.int(0, 3), 'ambience')
    }
    if (t >= this.dropAt) {
      const amp = rain ? 0.022 : 0.054 * max(river, falls) * (0.498 + 0.502 * close)
      if (amp > 0.004)
        m.contact(
          'drip',
          t + 0.032,
          amp * r(0.43, 1),
          rain ? r(-0.915, 0.915) : clamp(pan + r(-0.364, 0.364), -0.87, 0.87),
          r(0.734, 1.443),
          r.int(0, 6),
          'ambience'
        )
      this.dropAt = t + (rain ? r(0.168, 0.699) : r(1.773, 5.729))
    }
    if (this.period !== theme + phase) {
      this.period = theme + phase
      this.birdAt = t + r(2.26, 4.69)
      m.fade('ambience')
    }
    if (t < this.birdAt || !m.samples.buffers.size) return
    const side = r(-0.879, 0.879)
    const summer = city && phase === 'day' && r() < 0.431
    if (night || summer) {
      m.contact(
        night ? 'insect' : 'cicada',
        t + 0.023,
        (night ? 0.016 : 0.028) * (rain ? 0.331 : 1),
        side,
        r(0.826, 1.134),
        r.int(0, 4),
        'ambience'
      )
      this.birdAt = t + (night ? r(8.3, 19.2) : r(7.64, 14.17))
    } else {
      const name = r() < (city ? 0.787 : 0.256) ? 'summer' : 'thrush'
      const call = m.samples.buffers.get(name)
      if (call) {
        const clip = name === 'summer' ? r(2.21, 5.729) : r.pick([1.649, 2.883, 3.942])
        const offset =
          name === 'summer' ? r(0, max(0, call.duration - clip)) : clip < 2 && r() < 0.5 ? 1.568 : 0
        const gain = r(0.054, 0.082) * (rain ? 0.294 : phase === 'dusk' ? 0.714 : 1)
        m.play('ambience', call, t + 0.04, gain, side, r(0.887, 1.026), {
          offset,
          length: clip,
          attack: 0.119,
          tail: 0.421,
          cut: 6568,
          close: 5626,
        })
      }
      this.birdAt = t + r(13.26, 29.412)
    }
  }
}
