// Short mono excitations are calculated at a fixed rate, then cached. The
// browser resamples each one at playback, independently of the render loop.
import { clamp, rng, tau, exp, cos, sin, abs, max, min } from './math'
import { hz } from './samples'
const rate = 32000
const samples = (t) => Math.round(t * rate)
const fresh = (t) => new Float32Array(samples(t))

function buffer(context, data, target = 0.81) {
  let peak = 0.000001,
    mean = 0
  for (const x of data) {
    mean += x
    peak = max(peak, abs(x))
  }
  mean /= data.length
  const buf = context.createBuffer(1, data.length, rate),
    out = buf.getChannelData(0)
  for (let i = 0; i < data.length; i++) {
    const end = clamp((data.length - i) / min(640, data.length * 0.17))
    out[i] = (((data[i] - mean) * target) / peak) * end * min(1, i / 13)
  }
  return buf
}
// Three differently damped random walks approximate pink band energies.
// The much slower branch carries the weight of moving soil and distant air.
function fibres(r) {
  let lo = 0,
    mid = 0,
    top = 0,
    brown = 0
  return () => {
    const n = r(-1, 1)
    lo = 0.99548 * lo + n * 0.064
    mid = 0.9679 * mid + n * 0.197
    top = 0.724 * top + n * 0.596
    brown = 0.9869 * brown + n * 0.119
    return [n, 0.286 * (lo + mid + top + n * 0.31), brown]
  }
}
// Velocity envelope of a shearing surface. Short grains ride on top of a
// slower, correlated noise component, with separate bristle and body bands.
function scrape(data, r, start, length, kind, level) {
  const fibers = fibres(r),
    begin = samples(start),
    n = min(samples(length), data.length - begin)
  const leaves = kind === 'leaf',
    clay = kind === 'earth',
    rain = kind === 'water'
  const cut = (hz) => 1 - exp((-tau * hz) / rate)
  const a = cut(leaves ? r(4700, 7280) : clay ? r(251, 464) : rain ? 3492 : 1916)
  const b = cut(leaves ? r(1149, 2805) : clay ? 43 : rain ? 319 : 279)
  const c = cut(leaves ? 8236 : clay ? 1543 : 3937)
  let top = 0,
    low = 0,
    edge = 0,
    grain = 0,
    strain = 0.24
  for (let i = 0; i < n; i++) {
    const [white, pink, brown] = fibers(),
      p = i / n
    if (r() < 0.021) grain = r(0.038, 0.826)
    if (r() < 0.0026) strain = r(0.29, 1.17)
    grain *= 0.951
    const noise = clay
      ? brown + pink * 0.32
      : leaves
        ? pink * 0.85 + white * 0.29
        : pink * 0.629 + white * 0.162 + brown * 0.11
    top += a * (noise - top)
    low += b * (noise - low)
    edge += c * (noise - edge)
    const rub = top - low + (edge - top) * grain * (clay ? 0.388 : 0.691)
    const envelope = 4 * p * (1 - p) * (0.527 + 0.473 * strain)
    data[begin + i] += rub * level * envelope * envelope
  }
}
// Parallel second order resonators with independently measured decay lengths.
// A single irregular 5–15 ms force impulse excites all modes. T60 determines Q.
function knock(data, r, when, kind, scale, level) {
  const rock = kind === 'stone',
    metal = kind === 'metal',
    bark = kind === 'wood'
  const modes = rock
    ? [
        [298, 0.057, 0.67],
        [824, 0.081, 1],
        [1763, 0.116, 0.739],
        [2593, 0.109, 0.787],
        [4217, 0.064, 0.58],
        [5431, 0.046, 0.24],
      ]
    : metal
      ? [
          [377, 0.09, 0.41],
          [1151, 0.096, 0.78],
          [2127, 0.157, 0.65],
          [3509, 0.186, 0.49],
          [5782, 0.126, 0.21],
        ]
      : bark
        ? [
            [147, 0.12, 1],
            [277, 0.128, 0.83],
            [461, 0.084, 0.81],
            [884, 0.077, 0.6],
            [1565, 0.057, 0.457],
            [2943, 0.067, 0.214],
          ]
        : [
            [394, 0.032, 1],
            [829, 0.029, 0.771],
            [1349, 0.042, 0.515],
            [3100, 0.033, 0.342],
          ]
  const begin = samples(when),
    contact = samples(r(0.005, 0.0149))
  const pulse = new Float32Array(contact)
  let movement = 0
  for (let i = 0; i < contact; i++) {
    const p = i / contact
    const pressure = min(1, p * 19) * exp(-p * 5.1) * (1 - p)
    const grain = r(-1, 1)
    movement += (bark ? 0.267 : 0.722) * (grain - movement)
    pulse[i] = pressure * (movement + 0.286 * grain + (i < 14 ? 0.71 : 0))
  }
  for (const [freq, tail, weight] of modes) {
    const hz = min(rate * 0.453, freq * r(0.938, 1.068) * scale),
      w = (tau * hz) / rate
    const decay = tail * r(0.771, 1.027) * (rock ? 0.744 : bark ? 0.847 : 1),
      radius = exp(-6.90776 / (rate * decay))
    const b = 2 * radius * cos(w),
      a = radius * radius,
      amp = sin(w) * level * weight
    const n = min(data.length - begin, contact + samples(decay))
    let p = 0,
      q = 0
    for (let i = 0; i < n; i++) {
      const y = b * p - a * q + (i < contact ? pulse[i] : 0)
      q = p
      p = y
      data[begin + i] += amp * y
    }
  }
}
// A small bubble shrinks on surfacing. Its rising pressure mode damps out in
// 30–50 ms. Secondary bubbles have independent diameters and arrival times.
function droplet(data, r, when, level, scale) {
  const n = samples(r(0.0301, 0.0498)),
    start = samples(when),
    f = r(318, 827) * scale
  const ramp = r(0.357, 1.27),
    radius = exp(-5.61 / n)
  let p = 0,
    q = 0
  for (let i = 0; i < n && start + i < data.length; i++) {
    const age = i / n
    const w = (tau * f * (1 + ramp * age * (1.481 - 0.481 * age))) / rate
    const y = 2 * radius * cos(w) * p - radius * radius * q + (i < 31 ? r(-1, 1) * 0.192 : 0)
    data[start + i] += level * y * sin(w) * min(1, i / 37)
    q = p
    p = y
  }
}
function crickets(r, summer) {
  const data = fresh(summer ? 2.63 : 1.826)
  const teeth = summer ? r.int(42, 67) : r.int(4, 8),
    frequency = r(3118, 4491)
  for (let i = 0; i < teeth; i++) {
    const center = samples((summer ? 0.034 : 0.079) * i + r(0.012, 0.029))
    const n = samples(r(0.017, 0.035)),
      w = (tau * frequency * r(0.984, 1.017)) / rate
    const amp = sin(((i + 0.5) * Math.PI) / teeth)
    let p = 0,
      q = 0
    const a = cos(w) * 1.972
    for (let j = 0; j < n; j++) {
      const y = a * p - 0.972196 * q + r(-1, 1)
      data[center + j] += y * amp * 4 * (j / n) * (1 - j / n)
      q = p
      p = y
    }
  }
  return data
}
export function impact(context, kind, index) {
  const r = rng(41954 + index * 10947 + kind.charCodeAt(0) * 817)
  let data = fresh(0.413)
  if (kind === 'earth' || kind === 'leaf') {
    const leaf = kind === 'leaf'
    for (let j = 0; j < (leaf ? 5 : 3); j++)
      scrape(
        data,
        r,
        j * r(0.018, 0.043),
        r(leaf ? 0.068 : 0.157, leaf ? 0.208 : 0.277),
        kind,
        r(0.63, 1.15)
      )
  } else if (kind === 'water' || kind === 'drip') {
    const drip = kind === 'drip'
    data = fresh(drip ? 0.116 : 0.257)
    scrape(data, r, 0, drip ? 0.083 : 0.173, 'water', drip ? 0.192 : 0.643)
    droplet(data, r, 0.007, 0.639, r(0.661, 1.04))
    for (let i = 0; i < (drip ? 1 : 6); i++)
      droplet(data, r, r(0.018, drip ? 0.064 : 0.187), r(0.106, 0.337), r(0.91, 2.384))
  } else if (kind === 'insect' || kind === 'cicada') data = crickets(r, kind === 'cicada')
  else if (kind === 'dust') {
    scrape(data, r, 0.009, 0.311, 'earth', 0.813)
    scrape(data, r, 0.018, 0.19, 'grit', 0.61)
    for (let j = 0; j < 7; j++) knock(data, r, r(0.061, 0.316), 'cloth', r(0.528, 1.538), r(0.017, 0.059))
  } else {
    const ui = kind === 'cloth'
    knock(data, r, 0.001, kind, 1, 1)
    if (!ui) {
      knock(data, r, r(0.018, 0.054), kind, r(0.941, 1.33), 0.349)
      scrape(data, r, 0.009, r(0.05, 0.119), 'grit', kind === 'stone' ? 0.47 : 0.294)
    }
  }
  return buffer(context, data)
}
// A nylon string is released from a triangular displacement at the pluck
// point. The reflecting delay line has fractional length and frequency dependent loss.
function string(key, r) {
  const f = hz(key),
    delay = rate / f - 0.5,
    N = Math.floor(delay),
    u = delay - N
  const wave = new Float64Array(N),
    pick = r(0.126, 0.237),
    out = fresh(3.627)
  let x = 0
  for (let i = 0; i < N; i++) {
    x = x * 0.689 + r(-0.019, 0.019)
    const t = i / N
    wave[i] = (t < pick ? t / pick : (1 - t) / (1 - pick)) - 0.5 + x
  }
  let last = 0,
    old = 0,
    prev = 0
  const a = (1 - u) / (1 + u),
    loss = exp(-3.6 / (f * 3.27))
  for (let i = 0; i < out.length; i++) {
    const k = i % N,
      s = wave[k],
      low = (s + last) * 0.5
    const next = a * low + old - a * prev
    wave[k] = next * loss
    last = s
    old = low
    prev = next
    out[i] = s * min(1, i / 72)
  }
  for (const [form, bw, gain] of [
    [103, 37, 0.196],
    [207, 44, 0.163],
    [391, 83, 0.137],
    [712, 132, 0.075],
  ]) {
    let p = 0,
      q = 0,
      prev = 0
    const decay = exp((-Math.PI * bw) / rate),
      a = 2 * cos((tau * form) / rate) * decay
    for (let i = 0; i < out.length; i++) {
      const input = out[i],
        y = (input - prev) * (1 - decay) + a * p - decay * decay * q
      q = p
      p = y
      prev = input
      out[i] += y * gain
    }
  }
  scrape(out, r, 0, 0.047, 'leaf', 0.051)
  return out
}
// Tine and tone bar struck together, with a weak, detuned sympathetic mode.
// The asymmetrical pickup is soft-saturated before the moving felt filter.
function tine(key, r) {
  const f = hz(key),
    out = fresh(4.914),
    force = fresh(0.0063)
  for (let i = 1; i < force.length; i++) {
    const t = i / force.length
    force[i] = (1 + 0.071 * r(-1, 1)) * exp(-t * 13.77) * min(1, t * 53)
  }
  for (const [ratio, strength, t60] of [
    [1, 1, 6.7],
    [1.00188, 0.34, 8.7],
    [2.003, 0.163, 2.167],
    [2.992, 0.065, 1.083],
    [4.013, 0.046, 0.673],
    [5.946, 0.119, 0.24],
    [10.618, 0.049, 0.158],
  ]) {
    if (f * ratio > rate * 0.434) continue
    const w = (tau * f * ratio) / rate,
      radius = exp(-6.908 / (t60 * rate))
    const a = 2 * radius * cos(w),
      b = radius * radius
    const amp = sin(w) * strength * (1 + 0.156 * ratio)
    let y = 0,
      z = 0
    for (let i = 0; i < min(out.length, samples(t60)); i++) {
      const x = a * y - b * z + (i < force.length ? force[i] : 0)
      z = y
      y = x
      out[i] += x * amp
    }
  }
  let peak = 1,
    last = 0,
    ac = 0
  for (let i = 0; i < rate; i++) peak = max(peak, abs(out[i]))
  for (let i = 0; i < out.length; i++) {
    const input = out[i] / peak
    const y = Math.tanh(0.94 * input + 0.117 * input * input)
    ac = y - last + 0.997 * ac
    last = y
    out[i] = ac * min(1, i / 228)
  }
  scrape(out, r, 0.001, 0.062, 'earth', 0.069)
  return out
}
export function instrument(c, voice, key) {
  const r = rng(67 * key + 21)
  return buffer(c, voice === 'electric' ? tine(key, r) : string(key, r), 0.696)
}
// Stereo coloured noise and a circular overlap. Shared by independently
// filtered sources at unequal speeds; channels never reuse the same seed.
export function airBed(c, kind) {
  const rate = 22050,
    length = Math.round((kind === 'pink' ? 5.433 : 6.761) * rate),
    cross = 3771
  const buf = c.createBuffer(2, length, rate)
  for (let ch = 0; ch < 2; ch++) {
    const r = rng(942345 + 3819 * ch + (kind === 'pink' ? 0 : 17681))
    const fibresAt = fibres(r),
      data = buf.getChannelData(ch)
    for (let i = 0; i < length + cross; i++) {
      const [, pink, brown] = fibresAt()
      const v = kind === 'pink' ? pink * 0.595 : brown * 0.537
      if (i < length) data[i] = v
      else {
        const t = i - length,
          k = (t * Math.PI) / (2 * cross)
        data[t] = data[t] * sin(k) + v * cos(k)
      }
    }
  }
  return buf
}
// Six early reflections and a decaying, increasingly absorptive diffuse tail.
export function room(c) {
  const n = Math.ceil(c.sampleRate * 1.106)
  const ir = c.createBuffer(2, n, c.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const r = rng(8180 + ch * 711),
      data = ir.getChannelData(ch)
    let energy = 0,
      low = 0
    for (let i = Math.floor(c.sampleRate * 0.019); i < n; i++) {
      const t = i / c.sampleRate
      low += (r(-1, 1) - low) * (0.52 * exp(-3 * t) + 0.121)
      data[i] = low * exp(-6.572 * t) * min(1, 21 * (t - 0.019))
      energy += data[i] * data[i]
    }
    for (let i = 0; i < n; i++) data[i] *= 0.793 / Math.sqrt(energy)
    for (const [i, t] of [0.011, 0.0173, 0.0271, 0.0314, 0.0496, 0.0723].entries()) {
      data[Math.floor((t + r(-0.0016, 0.0016)) * c.sampleRate)] += (i % 2 ? -1 : 1) * (0.38 - 0.046 * i)
    }
  }
  return ir
}
