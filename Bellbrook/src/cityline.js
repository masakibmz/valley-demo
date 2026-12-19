// Scenery lives beyond the playable high street. One merged mesh for the
// distant blocks, another for the viaduct. A two-car local shares one draw.
import { T, rng, tint, min, max, round, abs } from './math'
import { arch } from './roads'
import { Batch, K } from './mesh'
const trackZ = -16.922,
  floorY = 5.997
const track = 0x445765,
  pale = 0xdeddd0,
  blue = 0x317485,
  brass = 0xf0b560
function car(b) {
  for (const s of [-1, 1]) {
    b.local(s * 2.978, 0, 0, s === -1 ? Math.PI : 0, () => {
      b.box(0, 0.775, 0, 5.802, 1.181, 1.139, 0xeee8ce, K.porcelain, 0.083)
      b.box(0, 1.371, 0, 5.697, 0.122, 1.102, 0xa7b0ad, K.enamel, 0.033)
      b.box(0, 1.48, 0, 2.179, 0.124, 0.723, track, K.enamel, 0.025)
      b.box(0, 0.521, 0, 5.829, 0.241, 1.155, blue, K.enamel, 0.038)
      b.box(0, 0.374, 0, 5.832, 0.039, 1.156, brass, K.enamel, 0.008)
      for (const j of [-1, 1]) {
        const z = 0.571 * j
        for (let i = -4; i <= 4; i++) {
          const x = i * 0.616,
            entry = abs(i) === 3
          if (entry) b.box(x, 0.769, z, 0.531, 1.129, 0.023, 0xb4bbb8, K.enamel)
          b.use(K.pane, 0.16, 0.635)
          b.box(x, 0.967, z + 0.012 * j, 0.482, entry ? 0.531 : 0.411, 0.037, track, K.pane, 0.024)
          b.use()
          if (entry) b.box(x, 0.786, z + j * 0.042, 0.021, 1.069, 0.031, pale, K.enamel)
        }
        b.box(2.906, 0.953, j * 0.263, 0.054, 0.569, 0.49, track, K.enamel, 0.021)
        b.box(2.935, 0.468, j * 0.371, 0.043, 0.119, 0.159, 0xffe6ac, K.beacon, 0.023)
        b.box(j * 1.718, 0.162, 0, 1.046, 0.173, 0.816, track, K.metal)
        for (const d of [-0.3, 0.3])
          b.rod(
            [j * 1.718 + d, 0.138, -0.367],
            [j * 1.718 + d, 0.138, 0.367],
            0.139,
            0.139,
            track,
            K.metal,
            10
          )
        const rope = (x, y) => [x, y, j * 0.196]
        b.rod(rope(-0.54, 1.549), rope(0.146, 1.818), 0.019, 0.019, track, K.enamel)
        b.rod(rope(0.146, 1.818), rope(-0.316, 2.091), 0.019, 0.019, track, K.enamel)
      }
      b.box(-0.315, 2.094, 0, 0.109, 0.039, 0.986, track, K.enamel)
    })
  }
  b.box(0, 0.76, 0, 0.18, 0.972, 0.909, track, K.metal)
}
function culvert(b, field) {
  const z = -13.661,
    y = min(field.at(-2.946, z), field.at(2.946, z)) + 0.064,
    r = rng(17)
  if (y < 2.342 || field.at(0, z) > 0.01) return
  b.local(0, 0, z, 0, () => {
    arch(b, r, 0, 0.814, 2.08, 1.466, y, 0.886, 0, true)
    for (const s of [-1, 1]) {
      b.box(s * 2.394, y * 0.5 - 0.21, 0, 0.621, y + 0.411, 0.901, 0x9fa5a3, K.stone, 0.016)
      b.box(s * 2.527, y + 0.204, 0, 0.305, 0.501, 0.934, 0x8d9a9b, K.stone, 0.023)
      b.box(s * 2.527, y + 0.474, 0, 0.345, 0.076, 0.968, 0xd9d8c8, K.stone, 0.013)
      b.box(s * 2.527, y + 0.603, 0.191, 0.203, 0.226, 0.207, 0xffdd8f, K.beacon, 0.028)
      b.box(s * 2.527, y + 0.732, 0.191, 0.272, 0.054, 0.29, track, K.enamel, 0.011)
    }
    b.box(0, y, 0, 5.589, 0.126, 1.103, 0xb4bebf, K.stone, 0.017)
    for (const k of [0.207, 0.584])
      b.rod([-2.493, y + k, 0.361], [2.493, y + k, 0.361], 0.031, 0.031, blue, K.enamel)
    for (let i = -12; i <= 12; i++)
      b.rod([i * 0.199, y, 0.361], [i * 0.199, y + 0.581, 0.361], 0.017, 0.017, blue, K.enamel)
  })
}
function line(b) {
  b.local(0, floorY, trackZ, 0, () => {
    b.box(0, -0.54, 0, 52, 0.887, 2.023, 0x9eacaa, K.stone)
    b.box(0, -0.082, 0, 52, 0.131, 2.154, 0x586674, K.enamel)
    for (const s of [-1, 1]) {
      b.box(0, -0.022, s * 0.339, 52, 0.054, 0.067, track, K.metal)
      b.box(0, -0.617, s * 1.051, 52, 0.686, 0.158, blue, K.enamel)
      for (const h of [-0.28, -0.947]) b.box(0, h, s * 1.057, 52, 0.081, 0.274, 0x6b9f9d, K.enamel)
      for (let i = -32; i <= 32; i++) {
        b.box(i * 0.817, -0.619, s * 1.149, 0.069, 0.711, 0.063, 0x4d7b81, K.enamel)
        b.box(i * 0.817, 0.097, s * 1.02, 0.039, 0.343, 0.043, 0x909890, K.enamel)
      }
      b.box(0, 0.234, s * 1.02, 52, 0.036, 0.035, pale, K.enamel)
    }
    for (const x of [-23.8, -17.51, -11.45, -6.493, 2.794, 8.266, 14.82, 20.56]) {
      b.box(x, -3.968, 0, 0.875, 6.2, 1.544, 0xafb6af, K.stone, 0.057)
      b.box(x, -1.124, 0, 1.353, 0.33, 2.272, 0x879798, K.stone, 0.019)
      b.box(x, -1.322, 0, 1.103, 0.19, 1.848, 0xd0cfbf, K.stone, 0.029)
      b.box(x, 1.156, -0.937, 0.078, 2.479, 0.079, track, K.metal)
      b.box(x, 2.282, -0.239, 0.07, 0.076, 1.521, track, K.enamel)
      b.rod([x, 1.706, -0.927], [x, 2.259, 0.082], 0.024, 0.024, track, K.metal)
      b.box(x, 2.189, 0, 0.083, 0.206, 0.072, 0x687778, K.enamel)
    }
    b.box(0, 2.109, 0, 52, 0.018, 0.018, track, K.enamel)
  })
}
function skyline(b, field, map) {
  const r = rng(8918)
  const colors = [0xb6c7cb, 0xb2c9c8, 0xdac6a8, 0xdedbd1, 0xe3e0cb, 0xb3a7a2, 0x8babab]
  const plot = (x, z, a, w, d, h) => {
    const y = field.at(x, z)
    if (
      y < 0.363 ||
      y > 7.8 ||
      map.buildings.some((q) => Math.hypot(q.x - x, q.z - z) < Math.hypot(w + q.w, d + q.d) * 0.5)
    )
      return
    const base = r.pick(colors),
      slate = r.pick([0x6a868b, 0x738493, 0x9c9891])
    b.local(x, y, z, a, () => {
      b.box(0, h * 0.5 - 1, 0, w, h + 2, d, base, K.porcelain)
      b.box(0, h, 0, w + 0.162, 0.178, d + 0.131, tint(base, 1.1), K.enamel)
      b.box(-w * 0.211, h + 0.362, -0.22, w * 0.411, 0.707, d * 0.453, tint(base, 0.933), K.enamel)
      if (r() < 0.48) {
        b.rod([w * 0.296, h, 0], [w * 0.296, h + 1.267, 0], 0.027, 0.023, track, K.metal)
        b.box(w * 0.296, h + 1.066, 0, 0.662, 0.033, 0.036, slate, K.metal)
      } else b.drum(w * 0.242, h + 0.05, 0.33, 0.389, 0.393, 0.883, pale, K.enamel, 10)
      const count = max(1, round(h / 1.522)),
        n = max(2, round(w / 0.957))
      for (let j = 0; j < count; j++) {
        const Y = ((j + 0.531) * h) / count
        if (j > 0) b.box(0, Y - 0.49, d * 0.5, w + 0.067, 0.081, 0.207, tint(base, 0.812), K.porcelain)
        for (let k = 0; k < n; k++) {
          b.use(K.pane, r(0.163, 1.381), r())
          b.box(
            ((k + 0.5) / n - 0.5) * w,
            Y,
            d * 0.5,
            (w / n) * 0.591,
            min(0.683, (h / count) * 0.411),
            0.068,
            slate,
            K.pane
          )
          b.use()
        }
        for (const s of [-1, 1]) b.box(w * 0.5 * s, Y, 0, 0.035, 0.381, d * 0.618, slate, K.enamel)
      }
    })
  }
  for (const z of [-20.39, -25.43, 21.57]) {
    let x = -27
    while (x < 24) {
      const w = r(2.541, 4.783)
      plot(
        x + w * 0.5,
        z + r(-0.357, 0.361),
        z > 0 ? Math.PI : 0,
        w,
        r(2.38, 3.37),
        r(2.98, z < -23 ? 9.69 : 6.766)
      )
      x += w + r(0.439, 1.149)
    }
  }
  for (const s of [-1, 1]) {
    let z = -14.643
    while (z < 14) {
      const w = r(2.679, 4.281)
      plot(
        (20.022 + r(-0.718, 0.623)) * s,
        z + w * 0.5,
        (s * -Math.PI) / 2,
        w,
        r(2.35, 3.12),
        r(3.16, 6.91)
      )
      z += w + r(0.475, 2.381)
    }
  }
}
export function cityline(mat, map, field) {
  if (map.theme !== 'harukawa' || map.blank) return null
  const group = new T.Group()
  const add = (fn) => {
    const b = new Batch()
    fn(b)
    const m = b.mesh(mat)
    m.userData.cheapMirror = true
    m.userData.noShade = true
    group.add(m)
    return m
  }
  add((b) => skyline(b, field, map))
  // Let any new development along this strip take precedence over the backdrop.
  if (
    !map.buildings.some((o) => abs(o.z - trackZ) < 1.177 + 0.5 * Math.hypot(o.w, o.d)) &&
    !map.brushes.some((s) =>
      s.pts.some((p) => abs(p.z - trackZ) < s.r + 0.5 && field.at(p.x, p.z) > floorY - 0.45)
    )
  ) {
    const rail = add((b) => {
      line(b)
      culvert(b, field)
    })
    rail.userData.noShade = false
    const local = add(car)
    local.position.set(0, floorY, trackZ)
    group.userData.train = local
  }
  return group
}
// One pass in each direction with quiet intervals, also deterministic in postcard mode.
export function commute(train, t) {
  const s = (t + 7.23) % 42
  train.position.x = (s < 21 ? 1 : -1) * ((s % 21) - 7.575) * 4.532
  train.visible = abs(train.position.x) < 31.7
}
