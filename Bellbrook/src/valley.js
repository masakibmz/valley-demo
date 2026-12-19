import {
  T,
  clamp,
  lerp,
  smooth,
  noise,
  sin,
  cos,
  sqrt,
  exp,
  max,
  min,
  abs,
  hypot,
  floor,
  tau,
  v,
  point,
} from './math'
import { cityGround } from './harukawa'
import { Batch, K } from './mesh'
export const surfaces = ['plaza', 'meadow', 'shore']
export const WIDTH = 60,
  N = 384,
  CELLS = N + 1,
  STEP = WIDTH / N,
  HALF = WIDTH / 2
export const stream = (z) =>
  4.9 + 1.13 * cos((z - 1.5) * 0.54) + 0.28 * sin(0.78 * z) - 5.5 * smooth(3, 10.9, z) + 0.1 * z
export const radius = (z) =>
  1.48 + 0.15 * cos(0.89 * z) + smooth(2.7, 8.3, z) * 2.25 + 0.42 * smooth(-3, -8, z)
const bump = (x, z, a, b, w, d) => exp(-(((x - a) * (x - a)) / (w * w) + ((z - b) * (z - b)) / (d * d)))
export function landform(x, z, blank = false) {
  const m = noise(x * 0.16 + 11, z * 0.16 + 34) - 0.5,
    n = noise(x * 0.42, z * 0.42) - 0.5,
    f = noise(x * 1.2, z * 1.2) - 0.5
  const outer =
    smooth(11, 24, hypot(x * 0.88, z)) * (1.7 + 6.8 * noise(x * 0.095 + 7, z * 0.104) + m * 2 + n * 1.2)
  let grass = 0.67 + m * 0.5 + n * 0.14 + f * 0.047 + outer
  if (blank) return grass
  const terrace = smooth(1.13, 0.77, hypot((x + 2.85 + m * 0.5) / 4.68, (z + 4.86 + n * 0.37) / 5.6))
  grass +=
    terrace * 1.56 +
    1.42 * bump(x, z, -11, -5, 3.5, 5) +
    0.58 * bump(x, z, 9.1, -3, 4.7, 4.6) +
    0.36 * bump(x, z, -7, 3, 5, 3)
  grass += (4.1 + m * 1.56 + n * 0.63) * smooth(1.17, 0.64, hypot((x - 2.2) / 9.8, (z + 15) / 6.64))
  grass += 1.5 * smooth(1.5, 0.53, hypot((x - 10) / 4.46, (z + 10) / 5.7))
  // Round a wooded headland before the distant river meets the sky.
  const bend = smooth(13.7, 22.9, z)
  const c = stream(z) - 5.16 * bend,
    w = radius(z) - 1.22 * bend
  let bank = abs(x - c) - w + n * 0.32 + m * 0.38
  let low = 0.96 + outer * 0.96
  grass = lerp(
    -0.81 + 0.17 * m,
    grass,
    smooth(-1.22, 1.34, bank + (low - 1) * 0.19) * smooth(-11, -8.5, z) + smooth(-8.5, -11, z)
  )
  return grass
}
export function demo(blank = false) {
  const b = [],
    p = [],
    trees = [],
    walls = [],
    props = []
  let cur = 10
  const house = (type, x, z, w, d, h, a = 0, roof = 0, fancy = 0) =>
    b.push({ id: cur++, type, x, z, w, d, h, a, roof, fancy })
  const path = (pairs, w = 1.1) => p.push({ id: cur++, pts: pairs.map(([x, z]) => point(x, z)), w })
  const wall = (x, z, X, Z, h = 1.72, fence = false) =>
    walls.push({ id: cur++, p: point(x, z), q: point(X, Z), h, fence })
  const stuff = (type, x, z, a = 0) => props.push({ id: cur++, type, x, z, a })
  const plant = (type, x, z, s = 1) => trees.push({ id: cur++, type, x, z, s })
  if (!blank) {
    house('house', -2.85, -3.79, 5.05, 3.14, 3.64, 0.065, 0, 1)
    house('tower', -1.03, -4.65, 2.55, 2.55, 5.85, 0, 1, 1)
    house('tower', -5.23, -2.75, 2.07, 2.07, 4.05, 0.3, 1, 1)
    house('house', -3.65, -5.85, 3.2, 2.05, 4.27, -0.09, 0, 1)
    house('tower', -0.25, -2.98, 1.35, 1.35, 3.72, 0.18, 0, 1)
    house('house', -8.38, 1.03, 3.5, 2.54, 2.32, 0.43, 0, 2)
    house('house', 10.012, 0.342, 3.6, 2.62, 2.53, -0.48, 0, 2)
    house('house', 7.9, -4.25, 3.43, 2.48, 2.74, -0.26, 1, 2)
    house('house', 12.45, -3.74, 3.27, 2.4, 2.36, -0.83, 2, 0)
    house('house', -10.9, -5.54, 3.51, 2.85, 2.56, 0.92, 2, 2)
    path(
      [
        [-9.8, 13.9],
        [-6.17, 9.85],
        [-4.5, 7.22],
        [-3.5, 5.11],
        [-1.36, 3.28],
        [-1.05, 2.04],
        [-1.58, 0.63],
        [-2.12, -0.89],
        [-2.59, -2.03],
      ],
      1.22
    )
    path(
      [
        [-1.15, 2.67],
        [0.85, 2.31],
        [2.63, 2.38],
        [4.73, 2.23],
        [7.53, 2.11],
        [8.68, 2.08],
        [9.24, 1.73],
      ],
      1.09
    )
    path(
      [
        [-7.71, 2.15],
        [-6.69, 3.42],
        [-5.5, 4.48],
        [-3.65, 4.95],
      ],
      1.0
    )
    path(
      [
        [8.69, 2.08],
        [10.26, 3.55],
        [12.78, 5.37],
        [14.83, 10.25],
      ],
      0.9
    )
    path(
      [
        [8.83, 2.05],
        [7.95, 1.46],
        [7.24, 0.46],
        [6.98, -1.19],
        [7.52, -2.82],
      ],
      0.85
    )
    p.at(-1).boardwalk = true
    path(
      [
        [-3.53, 5.14],
        [-2.1, 5.68],
        [-1.2, 6.62],
        [-0.98, 7.81],
      ],
      0.86
    )
    path(
      [
        [-6.48, 3.646],
        [-6.065, 2.869],
        [-5.02, 2.47],
        [-3.61, 2.177],
        [-2.37, 2.35],
        [-1.15, 2.67],
      ],
      0.73
    )
    path(
      [
        [-7.56, 3.04],
        [-9.35, 3.15],
        [-10.85, 2.61],
        [-11.8, 0.6],
        [-11.38, -2.2],
        [-10.44, -3.118],
        [-9.564, -4.436],
      ],
      0.75
    )
    path(
      [
        [-4.57, 7.31],
        [-6.7, 6.83],
        [-10, 6.18],
        [-12.3, 5.08],
        [-10.8, 2.59],
      ],
      0.84
    )
    path(
      [
        [7.031, -1.432],
        [7.666, -1.438],
        [8.59, -1.868],
        [9.78, -1.964],
        [10.63, -2.315],
        [11.39, -2.77],
      ],
      0.69
    )
    wall(-5.98, -0.75, 0.43, -1.17, 1.82)
    wall(0.43, -1.17, 0.46, -3.12, 1.64)
    wall(-5.98, -0.75, -5.51, -2.63, 1.35)
    wall(-11.22, 3.91, -7.42, 5.58, 0.62, true)
    wall(-6.86, 7.47, -5.64, 9.8, 0.69, true)
    wall(-0.83, 4.15, -2.29, 5.07, 0.61, true)
    wall(9.72, 3.95, 11.7, 5.6, 0.62, true)
    wall(8.77, -2.4, 11.15, -2.16, 1.0)
    stuff('tea', -4.99, 3.55, -0.012)
    stuff('bench', 0.9, 1.34, -0.18)
    stuff('lamp', -3.56, 3.241)
    stuff('lamp', 2.72, 1.62)
    stuff('lamp', 8.74, 2.94)
    stuff('lamp', -6.34, 4.465)
    stuff('lamp', -4.44, 7.71)
    stuff('lamp', -0.311, 0.061)
    stuff('lamp', -9.451, 3.237)
    stuff('bench', -7.47, 6.02, PI180(202))
    stuff('bench', 10.1, 2.23, -1.59)
    for (const [kind, x, z, s] of [
      ['cherry', -5.81, 0.023, 0.964],
      ['cherry', -9.961, 4.571, 0.849],
      ['lime', -11.49, 1.84, 1.26],
      ['cherry', 1.18, -2.59, 0.78],
      ['lime', 1.79, -5, 0.7],
      ['cherry', 9.04, 5.81, 0.84],
      ['cherry', 6.12, -2.83, 0.658],
      ['lime', 10.96, -1.73, 1],
      ['lime', -10, 7.5, 0.99],
      ['cherry', -8.7, 9.32, 1.11],
      ['lime', -6.6, 10.83, 0.71],
      ['pine', -7.54, -2.3, 1.07],
      ['pine', -8.85, -1.8, 1.36],
      ['pine', -0.57, -6.93, 0.86],
      ['pine', 2.13, -6.15, 1.03],
      ['pine', 9.7, -6.54, 1.1],
      ['lime', 12.07, 3.64, 1.3],
      ['lime', 9.49, 8.45, 0.94],
      ['cherry', 9.56, 10.53, 0.91],
      ['lime', -3.68, 11.02, 0.58],
      ['maple', 13.8, -5.3, 0.88],
      ['maple', -8.81, -4.89, 0.94],
      ['maple', -11.5, 6.88, 0.84],
      ['cherry', -5.94, -7.15, 1.1],
    ])
      plant(kind, x, z, Number(s))
  }
  return {
    version: 1,
    theme: 'valley',
    blank,
    buildings: b,
    paths: p,
    walls,
    trees,
    props,
    brushes: [],
    next: 1000,
    hour: 9.2,
  }
}
function PI180(x) {
  return (x * Math.PI) / 180
}

// The packed edit atlas is shared by water, lawns, paths and terrain.
export class Field {
  constructor(scene, mat) {
    // Contact wakes are rasterised once per edit. No per-pixel loop over bridges.
    this.foamSize = 768
    this.foam = new Uint8Array(this.foamSize ** 2 * 4)
    this.eddies = new T.DataTexture(this.foam, this.foamSize, this.foamSize, T.RGBAFormat)
    this.eddies.minFilter = this.eddies.magFilter = T.LinearFilter
    this.facades = new Map()
    this.coverSize = CELLS
    this.cover = new Uint8Array(CELLS * CELLS * 4)
    this.coverTex = new T.DataTexture(this.cover, CELLS, CELLS, T.RGBAFormat)
    this.coverTex.minFilter = this.coverTex.magFilter = T.LinearFilter
    this.h = new Float32Array(CELLS * CELLS)
    this.base = new Float32Array(this.h.length)
    this.data = new Uint8Array(this.h.length * 4)
    this.tex = new T.DataTexture(this.data, CELLS, CELLS, T.RGBAFormat, T.UnsignedByteType)
    this.tex.minFilter = this.tex.magFilter = T.LinearFilter
    this.tex.needsUpdate = true
    const g = new Batch(N * N + 900)
    for (let j = 0; j <= N; j++)
      for (let i = 0; i <= N; i++) {
        let idx = g.vertex(i * STEP - HALF, 0, j * STEP - HALF, 0, 1, 0, 0xb5c973, K.ground)
        if (i && j) g.connect(idx - CELLS - 1, idx - 1, idx, idx - CELLS)
      }
    this.mesh = g.mesh(mat)
    this.mesh.frustumCulled = false
    scene.add(this.mesh)
    const low = []
    for (let j = 0; j < N; j += 2)
      for (let i = 0; i < N; i += 2) {
        const a = j * CELLS + i,
          b = a + 2,
          c = b + 2 * CELLS,
          d = a + 2 * CELLS
        low.push(a, d, c, a, c, b)
      }
    this.fine = this.mesh.geometry
    this.coarse = new T.BufferGeometry()
    for (let [name, attr] of Object.entries(this.fine.attributes)) this.coarse.setAttribute(name, attr)
    this.coarse.setIndex(low)
    const water = new Batch()
    water.face([-30, 0, -30], [-30, 0, 30], [30, 0, 30], [30, 0, -30], 0x65bec8, K.water)
    this.pond = water.mesh(mat)
    scene.add(this.pond)
  }
  contacts(falls, paths) {
    this.foam.fill(0)
    const size = this.foamSize,
      scale = size / WIDTH
    this.inlets = []
    const mark = (p, r, reach, amount) => {
      if (this.at(p.x, p.z) > 0.32) return
      this.inlets.push(p)
      const x = (p.x + HALF) * scale - 0.5,
        z = (p.z + HALF) * scale - 0.5,
        n = (r + reach) * scale
      for (let j = max(0, Math.floor(z - n)); j <= min(size - 1, z + n); j++)
        for (let i = max(0, Math.floor(x - n)); i <= min(size - 1, x + n); i++) {
          const d = hypot(i - x, j - z) / scale,
            k = (j * size + i) * 4
          const foam = amount * smooth(r + reach * 0.26, r * 0.63, d)
          const rings = amount * smooth(r + reach, r, d)
          this.foam[k] = max(this.foam[k], Math.round(255 * foam))
          if (rings * 255 > this.foam[k + 1]) {
            this.foam[k + 1] = Math.round(255 * rings)
            this.foam[k + 2] = Math.round(255 * clamp((d - r * 0.47) / 2.6))
          }
        }
    }
    for (const p of falls) mark(p, 0.558, 1.74, 1)
    for (const path of paths)
      for (const p of path.inlets || [])
        mark(p, p.board ? 0.112 : 0.218, p.board ? 0.61 : 0.87, p.board ? 0.85 : 0.72)
    this.eddies.needsUpdate = true
  }
  from(map) {
    if (this.blank !== map.blank || this.theme !== map.theme) {
      this.theme = map.theme
      const base = this.theme === 'harukawa' ? cityGround : landform
      this.blank = map.blank
      for (let j = 0; j <= N; j++)
        for (let i = 0; i <= N; i++)
          this.base[j * CELLS + i] = base(i * STEP - HALF, j * STEP - HALF, this.blank)
    }
    this.h.set(this.base)
    this.data.fill(0)
    this.cover.fill(0)
    this.patches = new Set()
    this.cascades = []
    for (const s of map.brushes) {
      if (s.type === 'cascade') this.cascades.push(this.spring(s))
      else for (const p of s.pts) this.dab(p.x, p.z, s.r, s.type, p.f, s.level)
    }
    this.flush()
  }
  at(x, z) {
    const u = clamp((x + HALF) / STEP, 0, N - 0.001),
      w = clamp((z + HALF) / STEP, 0, N - 0.001)
    let i = floor(u),
      j = floor(w),
      k = j * CELLS + i,
      h = this.h
    return lerp(lerp(h[k], h[k + 1], u - i), lerp(h[k + CELLS], h[k + CELLS + 1], u - i), w - j)
  }
  index(x, z) {
    return Math.round(clamp((z + HALF) / STEP, 0, N)) * CELLS + Math.round(clamp((x + HALF) / STEP, 0, N))
  }
  mark(x, z, r, cb) {
    const a = (x + HALF) / STEP,
      b = (z + HALF) / STEP,
      w = r / STEP
    for (let j = max(0, floor(b - w)); j <= min(N, b + w); j++)
      for (let i = max(0, floor(a - w)); i <= min(N, a + w); i++) {
        const l = ((a - i) ** 2 + (b - j) ** 2) / (w * w)
        if (l < 1) cb(j * CELLS + i, sqrt(l))
      }
  }
  dab(x, z, r, type, f = 1, level = 1.85) {
    const channel = surfaces.indexOf(type)
    if (channel !== -1) {
      this.mark(x, z, r, (i, l) => {
        const w = smooth(1, 0.615, l)
        const k = i * 4
        if (type === 'shore' && this.h[i] < -0.064)
          this.h[i] = lerp(
            this.h[i],
            -0.039 + 0.036 * noise((i % CELLS) * 0.34, Math.floor(i / CELLS) * 0.43),
            w
          )
        for (let j = 0; j < 3; j++) {
          this.cover[k + j] =
            j === channel
              ? Math.max(this.cover[k + j], Math.round(w * 255))
              : Math.round(this.cover[k + j] * (1 - w))
        }
        this.patches.add(i)
      })
      this.coverTex.needsUpdate = true
      return
    }
    this.mark(x, z, r, (i, l) => {
      let t = smooth(1, 0.07, l),
        h = this.h[i]
      if (type === 'hill') h += t * f
      if (type === 'terrace') {
        // A single held stroke has a fixed elevation. Its last third breaks
        // into a second, softer shelf instead of accumulating a pointed mound.
        const shelf = level - 0.586 * (1 - smooth(0.772, 0.614, l))
        h = lerp(h, shelf, smooth(0.996, 0.829, l))
        if (l > 0.594) h = max(this.h[i], h)
      }
      if (type === 'flat') {
        for (let c = 0; c < 3; c++) this.cover[i * 4 + c] *= 1 - t
        this.coverTex.needsUpdate = true
      }
      if (type === 'water') h = lerp(h, min(h, -0.86), clamp(f * smooth(1, 0.44, l)))
      if (type === 'flat') h = lerp(h, 0.65, clamp(f * t))
      this.h[i] = clamp(h, -1.82, 12.8)
    })
  }
  spring(s) {
    const [a, b] = s.pts
    const length = max(0.05, hypot(b.x - a.x, b.z - a.z))
    const dx = (b.x - a.x) / length,
      dz = (b.z - a.z) / length
    const high = clamp(max(this.at(a.x, a.z), 1.531 + 0.42 * s.r), 0.794, 11.49)
    const width = clamp(s.r * 0.298, 0.287, 1.141)
    const source = { x: a.x, z: a.z, dx, dz, high, length, width }
    const pad = max(0.91, width * 2.453),
      sample = (t) => high * (1 - smooth(0.035, 0.893, t))
    this.mark(a.x, a.z, pad * 1.24, (id, l) => {
      const bed = high * (1 - smooth(0.286, 1, l))
      this.h[id] = max(this.h[id], bed)
    })
    const x0 = floor((min(a.x, b.x) - pad + HALF) / STEP),
      x1 = (max(a.x, b.x) + pad + HALF) / STEP
    const z0 = floor((min(a.z, b.z) - pad + HALF) / STEP),
      z1 = (max(a.z, b.z) + pad + HALF) / STEP
    for (let j = max(0, z0); j <= min(N, z1); j++)
      for (let i = max(0, x0); i <= min(N, x1); i++) {
        const x = i * STEP - HALF - a.x,
          z = j * STEP - HALF - a.z,
          k = j * CELLS + i
        const t = clamp((x * dx + z * dz) / length)
        const side = hypot(x - length * dx * t, z - length * dz * t)
        const w = width * (0.9 + 0.13 * cos(t * tau))
        const c = smooth(pad, w * 0.812, side)
        let h =
          sample(t) - 0.109 + 0.26 * smooth(w * 0.629, w * 1.39, side) + 0.056 * noise(x * 2.5, z * 2.5)
        this.h[k] = lerp(this.h[k], h, c)
        if (side < w * 1.169) this.data[k * 4 + 3] = 255
      }
    this.dab(b.x, b.z, max(0.85, s.r * 0.938), 'water')
    return source
  }
  shadow(x, z, r, strength = 0.55) {
    this.mark(x, z, r, (i, l) => {
      const j = 4 * i + 3
      this.data[j] = max(this.data[j], floor(255 * strength * (1 - l * l) ** 2))
    })
  }
  trail(x, z, w, asphalt = false) {
    this.mark(x, z, w * 0.72 + 0.06, (i, l) => {
      const j = 4 * i + 2
      this.data[j] = max(this.data[j], floor(255 * smooth(1, 0.49, l)))
      if (asphalt) this.cover[j + 1] = max(this.cover[j + 1], floor(255 * smooth(0.962, 0.604, l)))
    })
  }
  flush() {
    for (let j = 0; j < this.h.length; j++) {
      let h = Math.round((this.h[j] + 4) * 3200)
      this.data[4 * j] = h >> 8
      this.data[4 * j + 1] = h & 255
    }
    this.tex.needsUpdate = true
  }
  ray(ray) {
    const o = ray.origin,
      d = ray.direction
    let t = 0,
      prev = 0
    for (let i = 0; i < 600; i++) {
      const x = o.x + d.x * t,
        z = o.z + d.z * t,
        y = o.y + d.y * t
      if (t > 110) break
      let dy = y - max(0, this.at(x, z))
      if (dy <= 0) {
        for (let k = 0; k < 9; k++) {
          let a = (t + prev) * 0.5
          if (o.y + d.y * a < max(0, this.at(o.x + d.x * a, o.z + d.z * a))) t = a
          else prev = a
        }
        const p = ray.at(t, v())
        return abs(p.x) < 28.8 && abs(p.z) < 28.8 ? p : null
      }
      prev = t
      t += max(0.049, min(dy * 0.38, 1.1))
    }
    return null
  }
}
