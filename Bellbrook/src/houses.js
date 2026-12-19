import {
  T,
  v,
  sin,
  cos,
  PI,
  tau,
  abs,
  round,
  hypot,
  max,
  min,
  smooth,
  rng,
  noise,
  tint,
  blend,
  at,
} from './math'
import { Batch, K } from './mesh'
import { cityBuilding } from './city'
import { gallery, millSails } from './landmarks'
import { walls, roofHeight, cityHouses } from './themes'
import { facadePlan } from './joinery'
const wood = 0x815042,
  dark = 0x593b36,
  stone = 0xd9bd91,
  bone = 0xffe5b3,
  gilt = 0xffbd47
export const roofs = [
  [0xb6543d, 0xd56c48, 0xd18151, 0xc56644, 0xd48855, 0xc66c4b, 0xe09764],
  [0x415173, 0x556580, 0x617397, 0x5d7691, 0x7489a1, 0x557485],
  [0xb97b39, 0xc98542, 0xe29c50, 0xebad5d, 0xdf9657, 0xc48139],
  [0x38787b, 0x458483, 0x4a9392, 0x659f95, 0x52948a],
  [0x884f62, 0x9a5c71, 0xb5697a, 0xc37f89, 0x934e63, 0xab6974],
  [0x5b743d, 0x73804e, 0x819357, 0x899d66, 0x99a975],
]
const shutter = [0x538884, 0xaa4843, 0x647e91, 0x779046, 0x956c57]
function tileHue(r, style, x, y) {
  const pal = roofs[style]
  return tint(
    blend(pal[2], r.pick(pal), 0.82),
    0.845 + 0.22 * noise(x * 1.92 + 11, y * 1.13) + r(-0.044, 0.052)
  )
}
function archpanel(b, x, y, z, w, h, c, k = K.plain, pointed = true) {
  let prev,
    lift = h - w * 0.59
  b.face([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + lift, z], [x - w / 2, y + lift, z], c, k)
  for (let j = 0; j <= 12; j++) {
    const ang = (j * PI) / 12
    const p = [
      x + cos(ang) * w * 0.5,
      y +
        lift +
        w * 0.59 * (pointed ? 1 - (1 - sin(ang)) * 1.01 - 0.21 * abs(cos(ang)) * sin(ang) : sin(ang)),
      z,
    ]
    if (prev) b.face([x, y + lift, z], prev, p, null, c, k, v(0, 0, 1))
    prev = p
  }
}
function surround(b, x, y, z, w, h, wide, c, k = K.stone, depth = 0.11) {
  const lift = h - w * 0.59
  for (let s of [-1, 1]) {
    b.box(x + s * (w * 0.5 + wide * 0.48), y + lift / 2, z, w * 0.02 + wide, lift + 0.015, depth, c, k)
    if (wide > 0.067)
      b.box(
        x + s * (w * 0.5 + wide * 0.48),
        y + lift,
        z,
        wide * 1.3,
        wide * 0.6,
        depth + 0.02,
        tint(c, 1.06),
        k
      )
  }
  let prev = null
  for (let j = 0; j <= 12; j++) {
    let a = (j * PI) / 12,
      dx = cos(a),
      f = sin(a) * (1 - 0.21 * abs(dx)),
      dy = f * w * 0.59
    const q = [x + dx * (w * 0.5 + wide * 0.44), y + lift + dy + f * wide * 0.45, z]
    if (prev) b.beam(prev, q, depth, wide * 1.12, c, k)
    prev = q
  }
}
function smallWindow(b, r, x, y, z, w, h, frame, shutters = false, flowers = false) {
  const lift = h - 0.59 * w
  b.sills.push({ p: b.pos(x, y, z), w: w + 0.204 })
  for (const s of [-1, 1]) {
    b.box(x + s * w * 0.386, y - 0.083, z + 0.05, 0.076, 0.111, 0.114, tint(stone, 0.88), K.stone, 0.013)
  }
  archpanel(b, x, y - 0.015, z + 0.01, w + 0.119, h + 0.087, 0x493d3b)
  archpanel(b, x, y, z + 0.027, w, h, 0x374755, K.glass)
  surround(b, x, y, z + 0.072, w, h, 0.049, frame, K.wood, 0.084)
  b.box(x, y - 0.012, z + 0.087, w + 0.17, 0.075, 0.18, stone, K.stone)
  b.box(x, y + h * 0.466, z + 0.073, 0.031, h * 0.957, 0.046, frame, K.wood)
  b.box(x, y + lift * 0.84, z + 0.063, w, 0.033, 0.043, frame, K.wood)
  if (w > 0.418) {
    for (let side of [-1, 1])
      for (let i = 0; i < 6; i++) {
        let L = i * 0.151 - 0.13,
          x1 = max(-w * 0.5, -L),
          x2 = min(w * 0.5, lift - L)
        if (x2 - x1 < 0.014) continue
        b.rod(
          [x + side * x1, y + L + x1, z + 0.047],
          [x + side * x2, y + L + x2, z + 0.047],
          0.008,
          0.008,
          0x554746,
          K.wood,
          4,
          false
        )
      }
  }
  if (shutters)
    for (let s of [-1, 1]) {
      b.local(x + s * (w * 0.56 + 0.04), y, z + 0.052, -s * 0.28, () => {
        for (let i = 0; i < 3; i++)
          b.box(
            s * (0.5 + i) * w * 0.124,
            lift * 0.5,
            0,
            w * 0.12,
            lift + 0.045,
            0.052,
            tint(frame, r(0.83, 1.18)),
            K.wood
          )
        for (let a of [0.2, 0.83])
          b.box(s * w * 0.174, lift * a, 0.04, w * 0.395, 0.039, 0.028, tint(frame, 0.72), K.wood)
      })
    }
  if (flowers) {
    b.box(x, y - 0.102, z + 0.15, w + 0.15, 0.16, 0.24, 0x8f523c, K.wood)
    b.box(x, y - 0.032, z + 0.16, w + 0.21, 0.045, 0.273, 0xc17a54, K.wood)
    for (let j = 0; j < 15; j++) {
      let px = x + r(-0.49, 0.49) * w,
        py = y + r(-0.065, 0.069),
        pz = z + r(0.136, 0.276)
      b.ball(px, py, pz, 0.077, 0.069, 0.067, r.pick([0x628837, 0x819f45, 0x87a242]), K.leaf, 5, 3)
      if (r() < 0.65)
        b.ball(
          px,
          py + 0.055,
          pz + 0.025,
          0.044,
          0.056,
          0.049,
          r.pick([0xff5174, 0xff9b89, 0xfff1bf, 0xfc6f6b]),
          K.bloom,
          5,
          3
        )
    }
  }
}
function frontDoor(b, r, x, y, z, w, h, paint) {
  archpanel(b, x, y, z + 0.03, w + 0.08, h + 0.02, dark)
  archpanel(b, x, y, z + 0.045, w, h, paint, K.wood)
  surround(b, x, y, z + 0.091, w, h, 0.106, tint(stone, 1.07), K.stone, 0.17)
  const span = h - w * 0.59
  for (let i = -3; i <= 3; i++) {
    const dx = (i * w) / 7.2,
      ht = span + w * 0.54 * sqrtCap(dx / (w * 0.5))
    b.box(x + dx, y + ht * 0.5, z + 0.05, w * 0.129, ht, 0.038, tint(paint, r(0.89, 1.12)), K.wood)
  }
  for (let off of [0.19, 0.76])
    b.box(x - w * 0.19, y + h * off, z + 0.089, w * 0.54, 0.041, 0.024, 0x533e36, K.metal)
  b.ball(x + w * 0.29, y + 0.52, z + 0.12, 0.054, 0.054, 0.049, gilt, K.metal)
  b.box(x, y + 0.014, z + 0.18, w + 0.31, 0.097, 0.38, 0xc8b292, K.stone, 0.026)
  b.box(x, y - 0.084, z + 0.32, w + 0.48, 0.113, 0.49, 0xa5927c, K.stone, 0.025)
}
const sqrtCap = (x) => Math.sqrt(max(0, 1 - x * x))
export function lantern(b, x, y, z, size = 1) {
  const h = 0.29 * size
  b.drum(x, y - h * 0.59, z, h * 0.4, h * 0.43, h * 0.18, dark, K.metal, 6)
  b.drum(x, y - h * 0.41, z, h * 0.27, h * 0.378, h * 0.8, 0xffc25c, K.lamp, 6)
  b.drum(x, y + h * 0.38, z, h * 0.55, h * 0.12, h * 0.36, 0x4a474c, K.metal, 6)
  b.ball(x, y + 0.81 * h, z, 0.083 * h, 0.123 * h, 0.083 * h, gilt, K.metal)
  for (const s of [-1, 1])
    b.rod(
      [x + s * h * 0.24, y - h * 0.41, z + h * 0.14],
      [x + s * h * 0.33, y + h * 0.41, z + h * 0.14],
      0.012,
      0.012,
      dark,
      K.metal,
      4
    )
}
export function ivy(b, r, x, y, z, len, thick = 1, up = -1) {
  const off = r(0, 6),
    n = max(5, round(len * 10)),
    berry = r() < 0.35
  let a = [x, y, z]
  for (let i = 1; i <= n; i++) {
    const first = b.n
    const t = i / n,
      f = x + sin(t * 6 + off) * 0.124 + sin(t * 15 + off) * 0.052,
      p = [f, y + len * t * up, z + r(0, 0.031)]
    b.rod(a, p, 0.016, 0.012, 0x506439, K.bark, 4, false)
    a = p
    for (let j = 0; j < 2; j++) {
      const s = j === 0 ? 1 : -1,
        k = r(0.05, 0.106) * thick * (1 - 0.36 * t),
        nx = f + s * r(0.006, 0.137) * thick,
        ny = p[1] + r(-0.06, 0.049),
        nz = p[2] + r(0.016, 0.074)
      const color = r.pick([0x396143, 0x609244, 0x699543, 0x849c3b, 0x557638, 0x527740])
      const pt = [nx + k * s * 0.67, ny - k * 1.56, nz + k * 0.49]
      b.face(
        [nx, ny + k * 0.41, nz],
        [nx - k, ny - 0.23 * k, nz + 0.014],
        pt,
        [nx + k, ny, nz + 0.02],
        color,
        K.leaf,
        v(s * 0.31, 0.48, 0.85)
      )
      if (berry && r() < 0.115) b.ball(nx, ny, nz + 0.046, 0.042, 0.049, 0.045, 0xfd8590, K.bloom, 5, 3)
    }
    for (let n = first; n < b.n; n++) {
      b.vertices[n * 12 + 10] = y
      b.vertices[n * 12 + 11] = -1 - t
    }
  }
}
function flag(b, x, y, z, hue, size = 1) {
  const h = size
  b.drum(x, y, z, 0.026, 0.016, h, 0x56403a, K.wood, 7)
  b.ball(x, y + h, z, 0.066, 0.09, 0.066, gilt, K.metal, 8, 4)
  for (let j = 0; j < 8; j++) {
    const q = j / 8,
      t = (j + 1) / 8
    const pos = (u, lower) => [
      x + u * 0.97 * h,
      y + h * (0.895 - 0.036 * sin(6 * u) - (lower ? 0.36 * (1 - u * 0.93) : 0)),
      z + 0.127 * h * sin(6 * u),
    ]
    b.use(K.cloth, t, 0)
    b.face(pos(q, 1), pos(t, 1), pos(t, 0), pos(q, 0), j === 0 ? 0xfbe39b : hue, K.cloth, v(0, 0.26, 1))
  }
  b.use()
}
function roofSlope(b, r, width, depth, top, style, small = false) {
  const L = hypot(depth, top),
    angle = Math.atan2(top, depth),
    n = max(3, round(L / (small ? 0.168 : 0.228))),
    step = L / n
  const cols = max(3, round(width / (small ? 0.142 : 0.212))),
    tile = width / cols
  for (const s of [-1, 1])
    b.local(0, 0, 0, s > 0 ? 0 : PI, () => {
      b.local(
        0,
        0,
        depth,
        0,
        () => {
          b.box(0, -0.042, -L * 0.5, width, 0.083, L + 0.02, 0x643d38, K.wood)
          for (let j = 0; j < n; j++) {
            const shift = j % 2 ? -0.5 : 0
            for (let i = 0; i < cols - shift; i++) {
              const x1 = max(0, (i + shift) * tile),
                x2 = min(width, (i + 1 + shift) * tile)
              const x = (x1 + x2 - width) * 0.5,
                hi = -j * step + r(-0.009, 0.012),
                lo = hi - step - 0.036,
                dh = r(-0.007, 0.008) + 0.004 * sin(x * 7.1 + j * 0.52)
              const c = tileHue(r, style, x, j * step)
              const A = x1 - width * 0.5 + 0.003,
                B = x2 - width * 0.5 - 0.003
              // Slightly bowed clay, with a narrow rolled lip catching the light.
              const tilt = 0.004 * sin(13 * x + j * 3.17),
                arch = small ? 0.0048 : 0.009
              const edge = (t) => [
                A + (B - A) * t,
                0.044 + dh + arch * sin(t * PI) + tilt * (2 * t - 1),
                hi + 0.012 * sin(PI * t),
              ]
              const back = (t) => [A + (B - A) * t, 0.01 + dh + tilt * (2 * t - 1), lo]
              for (let u = 0; u < 2; u++) {
                const l = u * 0.5,
                  q = l + 0.5,
                  L = edge(l),
                  Q = edge(q)
                b.face(L, Q, back(q), back(l), tint(c, u === 0 ? 1.03 : 0.985), K.roof)
                b.face([L[0], 0.001, L[2]], [Q[0], 0.001, Q[2]], Q, L, tint(c, 0.706), K.roof)
              }
              if (i === 0 || i + 1 >= cols - shift) {
                const end = i === 0 ? A : B
                b.face(
                  [end, 0, hi],
                  [end, 0.044 + dh, hi],
                  [end, 0.011 + dh, lo],
                  [end, 0, lo],
                  tint(c, 0.74),
                  K.roof
                )
              }
            }
          }
        },
        0,
        angle
      )
    })
  const nR = max(1, round(width / 0.33))
  for (let j = 0; j < nR; j++) {
    const x = (j * width) / nR - width / 2
    b.rod(
      [x, top + 0.016, 0],
      [x + width / nR, top + 0.016, 0],
      small ? 0.05 : 0.079,
      small ? 0.048 : 0.07,
      tint(roofs[style][3], r(0.91, 1.19)),
      K.roof,
      7
    )
  }
}
function dormer(b, r, x, y, z, style, frame, big) {
  const w = big ? 0.91 : 0.665,
    h = big ? 0.558 : 0.392,
    d = big ? 0.875 : 0.676
  b.local(x, y, z, -PI * 0.5, () => {
    b.box(-d / 2, h / 2, 0, d, h, w, 0xf3dbaf, K.stone)
    b.face([0, h, -w * 0.5], [0, h, w * 0.5], [0, h + w * 0.62, 0], null, 0xf3dbaf, K.stone, v(1, 0, 0))
    b.local(-d * 0.39, h, 0, 0, () => roofSlope(b, r, d * 1.2, w * 0.625, w * 0.72, style, true))
    b.local(0, 0, 0, PI * 0.5, () => {
      b.box(0, 0.026, 0.04, w + 0.06, 0.066, 0.1, wood, K.wood)
      for (const s of [-1, 1]) {
        b.box(s * w * 0.435, h * 0.5, 0.042, 0.055, h, 0.082, wood, K.wood)
        b.beam([s * w * 0.59, h - 0.027, 0.053], [0, h + w * 0.681, 0.053], 0.077, 0.077, wood, K.wood)
      }
      smallWindow(b, r, 0, 0.085, 0.013, w * 0.453, h + 0.092, frame)
    })
  })
}
function bricks(b, r, w, h, fancy) {
  const clr = fancy === 1 ? 0xe2cca3 : 0xc6a989
  for (let j = 0; j < 4; j++) {
    const span = 0.36,
      shift = j % 2 ? -0.5 : 0
    for (let i = 0; i < w / span - shift; i++) {
      let a = max(0, (i + shift) * span),
        d = min(w, (i + 1 + shift) * span)
      if (d - a < 0.05 || r() < j * 0.184) continue
      b.box(
        (a + d - w) * 0.5,
        -0.22 + j * 0.198,
        0.018,
        d - a - 0.013,
        0.19,
        r(0.054, 0.079),
        tint(clr, r(0.84, 1.1)),
        K.stone
      )
    }
  }
  const n = round(h / 0.278)
  for (let i = 0; i < n; i++)
    for (let s of [-1, 1]) {
      const span = i % 2 ? 0.18 : 0.31
      b.box(
        s * (w * 0.5 - span * 0.5 + 0.038),
        ((i + 0.5) * h) / n,
        0.003,
        span,
        h / n - 0.011,
        0.126,
        tint(clr, r(0.91, 1.129)),
        K.stone
      )
    }
}
function balcony(b, r, w, y) {
  b.box(0, y, 0.312, w, 0.14, 0.76, 0xad7756, K.wood, 0.021)
  for (let x of [-w * 0.42, w * 0.42]) {
    b.beam([x, y - 0.44, 0.03], [x, y - 0.05, 0.568], 0.072, 0.082, wood, K.wood)
    b.box(x, y + 0.22, 0.631, 0.076, 0.54, 0.076, dark, K.wood)
  }
  b.box(0, y + 0.464, 0.64, w + 0.04, 0.077, 0.091, wood, K.wood)
  const count = round(w / 0.181)
  for (let i = 0; i <= count; i++)
    b.box((i / count - 0.5) * w, y + 0.27, 0.653, 0.04, 0.38, 0.034, wood, K.wood)
  for (let s of [-1, 1]) {
    b.box((s * w) / 2, y + 0.464, 0.32, 0.062, 0.079, 0.653, dark, K.wood)
    ivy(b, r, w * 0.45 * s, y + 0.44, 0.691, r(0.45, 1.27), 0.94)
  }
  b.box(0, y + 0.354, 0.736, w * 0.56, 0.164, 0.218, 0xb06548, K.wood)
  for (let j = 0; j < 21; j++) {
    let x = r(-0.28, 0.28) * w,
      h = y + r(0.407, 0.53)
    b.ball(x, h, 0.734, 0.081, 0.061, 0.068, 0x609442, K.leaf, 6, 3)
    if (r() < 0.72)
      b.ball(x, h + 0.047, 0.789, 0.05, 0.052, 0.058, r.pick([0xff605b, 0xff91a4, 0xffedaf]), K.bloom, 6, 3)
  }
}
function doorGarden(b, r, w, h) {
  const col = 0xbdac93
  for (let i = 0; i < 3; i++) {
    const width = w + 0.347 + i * 0.072
    for (let j = 0; j < 2; j++)
      b.box(
        (j - 0.5) * width * 0.5,
        0.004 - i * 0.025,
        0.32 + i * 0.216,
        width * 0.5 - 0.012,
        0.087,
        0.217,
        tint(col, r(0.91, 1.131)),
        K.stone,
        0.014
      )
  }
  const x = -(w / 2 + 0.237)
  b.lathe(
    x,
    0.0,
    0.335,
    [
      [0, 0.109],
      [0.048, 0.111],
      [0.261, 0.173],
      [0.276, 0.192],
      [0.312, 0.191],
      [0.312, 0.0, 0x674636],
    ],
    0xb66745,
    K.stone,
    12
  )
  for (let i = 0; i < 16; i++) {
    const dx = sin(i * 2.4) * r(0.047, 0.174),
      z = 0.33 + cos(i * 2.4) * 0.108,
      y = 0.33 + r(0.022, 0.152)
    b.ball(x + dx, y, z, 0.08, 0.103, 0.086, r.pick([0x77a053, 0x668449, 0x82a446]), K.leaf, 6, 4)
    if (i % 2 === 0)
      b.ball(
        x + dx,
        y + 0.088,
        z,
        0.061,
        0.063,
        0.059,
        r.pick([0xff655a, 0xffd878, 0xff9d91]),
        K.bloom,
        6,
        4
      )
  }
  if (h > 1.84) b.rod([-0.007, 0.056, 0.728], [0.057, 0.078, 0.654], 0.019, 0.019, col, K.stone)
}
function adorn(b, r, side, h, frame, fancy, roof) {
  for (const fit of side.slots) {
    const { x, y, w, h: rise, isDoor, style, clear, upper, span, round } = fit
    if (fit.blind || style === 'bare') continue
    const z = round ? -0.015 : 0
    b.local(x, 0, z, 0, () => {
      if (isDoor) {
        frontDoor(b, r, 0, y, 0, w, rise, tint(frame, 0.792))
        if (clear) {
          if (fit.linked) doorGarden(b, r, w, h)
          const light = min(0.623, w * 0.5 + 0.177)
          const head = min(h - 0.191, 1.511)
          if (style !== 'sign') {
            lantern(b, light, head - 0.219, 0.206, 0.811)
            b.rod([light, head, 0], [light, head - 0.083, 0.216], 0.026, 0.024, dark, K.metal)
          }
          if (style === 'canopy') canopy(b, r, min(3.18, span * 1.32), h, 0, 1, frame)
          if (style === 'pergola') pergola(b, r, min(3.253, span * 1.325), h, 0)
          if (style === 'sign') shingle(b, min(span * 0.422, 0.578), min(h - 0.162, 1.812), 0.078, roof)
        }
      } else {
        smallWindow(
          b,
          r,
          0,
          y,
          0,
          w,
          rise,
          frame,
          style === 'shutters' && clear && span > 0.92,
          clear && style !== 'balcony' && (style === 'shutters' || fancy === 2 || r() < 0.385)
        )
        if (style === 'balcony' && upper && clear) balcony(b, r, min(2.21, span * 0.934), y - 0.137)
      }
    })
  }
  for (const join of side.corners) {
    const H = join.height
    b.box(join.x, H * 0.5 - 0.072, 0.072, 0.242, H + 0.219, 0.232, 0xc7b291, K.stone, 0.022)
    for (let i = 0; i < H / 0.322; i++)
      b.box(
        join.x,
        i * 0.322 + 0.121,
        0.092,
        i % 2 ? 0.266 : 0.303,
        0.304,
        0.228,
        tint(stone, r(0.918, 1.074)),
        K.stone
      )
    b.box(join.x, H, 0.084, 0.389, 0.142, 0.331, bone, K.stone, 0.027)
    ivy(b, r, join.x - 0.042, H + 0.024, 0.262, H * 0.864, 1.241)
  }
}
function elevation(b, r, w, h, side, frame, fancy, face, roof) {
  const gable = side % 2 === 1,
    front = side === 0,
    upper = h >= 3.08
  bricks(b, r, w, h, fancy)
  if (fancy === 2) {
    for (let i of [-1, 1])
      b.box(i * (w * 0.5 - 0.068), h * 0.55, 0.055, 0.132, h * 0.927, 0.146, wood, K.wood)
    b.box(0, h - 0.11, 0.069, w, 0.129, 0.133, wood, K.wood)
    if (upper) b.box(0, h * 0.511, 0.054, w, 0.15, 0.13, wood, K.wood)
  }
  if (upper)
    b.box(
      0,
      h * 0.51,
      0.02,
      w + 0.085,
      0.09,
      0.13,
      fancy === 1 ? bone : wood,
      fancy === 1 ? K.stone : K.wood
    )
  adorn(b, r, face, h, frame, fancy, roof)
  for (let s of [-1, 1])
    if (face.ivy[s < 0 ? 0 : 1] && (front || r() < 0.77)) {
      let length = r(0.53, 0.924) * h
      ivy(b, r, s * (w / 2 - 0.235), -0.043, 0.102, length, 1.05, 1)
      if (r() < 0.56) ivy(b, r, s * (w / 2 - 0.354), 0.09, 0.109, length * 0.72, 1.32, 1)
    }
  if (gable && fancy === 2)
    for (let s of [-1, 1])
      b.beam([s * w * 0.38, h - 0.18, 0.139], [s * w * 0.445, h - 0.776, 0.139], 0.097, 0.092, wood, K.wood)
}
export function roofRise(o) {
  return roofHeight(o)
}
// Fine plaster strips carry a baked contact wash under every actual sill.
// This keeps the wash stable while zooming, including when screen AO is off.
function plasterWall(b, w, h, color) {
  const cols = Math.ceil(w / 0.125),
    rows = Math.ceil((h + 0.56) / 0.112)
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      const m = b.vertex((i / cols - 0.5) * w, (j / rows) * (h + 0.56) - 0.56, 0, 0, 0, 1, color, K.stone)
      if (i * j > 0) b.connect(m - cols - 2, m - cols - 1, m, m - 1)
    }
}
function wash(b, height) {
  const arr = b.vertices
  for (let i = 0; i < b.n; i++) {
    const a = 12 * i
    if (arr[a + 9] !== K.stone) continue
    const y = arr[a + 1]
    let shade = 0
    for (const { p, w } of b.sills) {
      const gap = p.y - y
      if (gap < 0 || gap > 0.345) continue
      const span = hypot(arr[a] - p.x, arr[a + 2] - p.z)
      shade = max(shade, smooth(w * 0.62, w * 0.35, span) * smooth(0.345, 0.028, gap))
    }
    arr[a + 9] = K.facade
    arr[a + 10] = height - y
    arr[a + 11] = shade
  }
}
function cottage(b, top, green, r, o, smokes, plan) {
  const { w, d, h, roof, fancy } = o
  const plaster = walls[o.plaster] ?? r.pick([0xf1d8b1, 0xffe5be, 0xeed6ad, 0xffeaca]),
    frame = fancy === 1 ? 0x855343 : r.pick(shutter)
  b.box(0, h - 0.052, 0, w, 0.103, d, plaster, K.stone)
  b.box(0, -0.75, 0, w + 0.13, 1.68, d + 0.13, 0xb69c82, K.stone)
  for (let i = 0; i < 4; i++) {
    const width = i % 2 === 1 ? d : w,
      dist = i % 2 === 1 ? w : d
    b.local(0, 0, 0, i * PI * 0.5, () =>
      b.local(0, 0, dist * 0.5, () => {
        plasterWall(b, width, h, plaster)
        elevation(b, r, width, h, i, frame, fancy, plan.sides[i], o.roof)
      })
    )
  }
  if (
    fancy !== 1 &&
    w > 3.21 &&
    !plan.sides[0].blocked(w * 0.448, 1.314, 0.222, 0.747) &&
    !plan.sides[0].slots.some((s) => !s.blind && s.style === 'sign') &&
    !o.facade?.['0-0-' + Math.floor(plan.sides[0].slots.filter((s) => !s.upper).length / 2)]
  ) {
    shingle(green, w * 0.448, min(h - 0.28, 1.834), d * 0.5 + 0.074, o.roof)
  }
  const slope = roofRise(o),
    eave = 0.228,
    dep = d * 0.5 + eave
  top.box(
    0,
    h - 0.037,
    0,
    w + 0.23,
    0.16,
    d + 0.172,
    fancy === 1 ? stone : wood,
    fancy === 1 ? K.stone : K.wood
  )
  for (let s of [-1, 1]) {
    const xx = (s * w) / 2
    top.face(
      [xx, h - 0.037, -dep + 0.032],
      [xx, h - 0.037, dep - 0.032],
      [xx, h + slope, 0],
      null,
      plaster,
      K.stone,
      v(s, 0, 0)
    )
    top.local(xx, h, 0, s * PI * 0.5, () => {
      if (fancy !== 1) {
        top.box(0, 0.125, 0.06, d + 0.082, 0.11, 0.108, wood, K.wood)
        for (let k of [-1, 1]) {
          top.beam([k * d * 0.456, 0.12, 0.059], [0, slope * 0.829, 0.059], 0.082, 0.097, wood, K.wood)
          top.box(d * 0.221 * k, slope * 0.308, 0.036, 0.074, slope * 0.449, 0.078, wood, K.wood)
        }
      }
      if (!plan.sides[s > 0 ? 1 : 3].blocked(0, h + 0.31, 0.65, 0.22))
        smallWindow(top, r, 0, 0.312, 0.02, 0.428, min(0.79, slope * 0.4), frame)
      for (let k of [-1, 1]) {
        let tileCount = round(hypot(dep, slope) / 0.262)
        for (let j = 0; j < tileCount; j++) {
          let f = j / tileCount,
            g = (j + 1) / tileCount
          const c = fancy === 1 ? tint(stone, r(0.925, 1.112)) : tint(wood, r(0.86, 1.104))
          top.beam(
            [k * dep * (1 - f), f * slope, 0.129],
            [k * dep * (1 - g), g * slope, 0.129],
            0.152,
            0.142,
            c,
            fancy === 1 ? K.stone : K.wood
          )
        }
      }
    })
  }
  top.local(0, h, 0, 0, () => roofSlope(top, r, w + 0.363, dep, slope, roof))
  let dormers = w >= 4.3 ? 2 : w >= 2.64 ? 1 : 0
  for (let i = 0; i < dormers; i++) {
    let x = dormers === 1 ? w * 0.1 : (i === 0 ? -0.259 : 0.253) * w
    if (plan.sides[0].blocked(x, h + 0.33, 0.83, 0.124)) continue
    top.local(0, h, 0, 0, () =>
      dormer(top, r, x, slope * 0.18, dep * 0.864, roof, frame, fancy === 1 || w > 3.22)
    )
  }
  const x = -w * 0.326,
    z = -dep * 0.27,
    y = h + slope + 0.514
  if (!plan.hidden(at(o, x, z), y - 0.56, 0.29)) {
    for (let i = 0; i < 7; i++)
      top.box(x, y - 1.274 + 0.184 * i, z, 0.375, 0.181, 0.414, tint(stone, r(0.689, 0.972)), K.stone)
    top.box(x, y - 0.032, z, 0.492, 0.147, 0.531, 0x94563c, K.roof, 0.018)
    top.box(x, y + 0.042, z, 0.35, 0.016, 0.371, 0x503e3b, K.wood)
    top.drum(x, y + 0.014, z, 0.143, 0.122, 0.271, 0x9f5c48, K.roof, 9)
    top.drum(x, y + 0.264, z, 0.161, 0.17, 0.094, 0xba7853, K.roof, 9)
    smokes.push({ x, y: y + 0.33, z })
  }
  if (fancy === 1) {
    for (let s of [-1, 1]) {
      const xx = s * w * 0.383
      if (plan.sides[0].blocked(xx, h - 1.21, 0.34, 0.297)) continue
      top.drum(xx, h - 0.03, d / 2 + 0.21, 0.122, 0.066, 0.31, gilt, K.metal)
      green.local(xx, h - 0.01, d / 2 + 0.22, 0, () => {
        green.rod([0, 0, -0.34], [0, 0, 0.1], 0.029, 0.029, dark, K.metal)
        green.face(
          [-0.168, -0.02, 0.071],
          [-0.173, -1.087, 0.067],
          [0, -1.32, 0.081],
          [0.166, -1.087, 0.071],
          0xcc4941,
          K.cloth,
          v(0, 0, 1)
        )
        green.face(
          [-0.168, -0.02, 0.071],
          [0.166, -1.087, 0.071],
          [0.17, -0.02, 0.071],
          null,
          0xcc4941,
          K.cloth,
          v(0, 0, 1)
        )
        green.face(
          [0, -0.262, 0.086],
          [-0.078, -0.517, 0.084],
          [0, -0.68, 0.093],
          [0.078, -0.517, 0.086],
          0xffd47a,
          K.metal
        )
      })
    }
  }
}
function turretRoof(b, r, w, y, h, style, fancy) {
  const R = w * 0.5 + 0.16,
    N = max(6, round(h / 0.195))
  const radius = (t) => R * (1 - 0.973 * t) * (1 - 0.157 * sin(PI * t))
  const base = 0x583b41
  for (let j = 0; j < N; j++) {
    let p = j / N,
      q = (j + 1) / N,
      r1 = radius(p),
      r2 = radius(q)
    const n = max(7, round((tau * r1) / 0.236))
    b.lathe(
      0,
      y,
      0,
      [
        [p * h, r1],
        [q * h, r2],
      ],
      base,
      K.roof,
      36
    )
    for (let i = 0; i < n; i++) {
      const a = ((i + j * 0.486) * tau) / n + 0.002,
        c = ((i + 1 + j * 0.486) * tau) / n - 0.002
      let off = r(-0.017, 0.012)
      function vertex(t, rad, ang, dy = 0) {
        return [cos(ang) * rad, y + h * t + dy, sin(ang) * rad]
      }
      const A = vertex(p, r1 + 0.046, a, off),
        B = vertex(p, r1 + 0.046, c, off),
        C = vertex(q, r2 + 0.019, c, 0.006),
        D = vertex(q, r2 + 0.019, a, 0.006)
      let color = tileHue(r, style, cos(a) * r1 + sin(a) * r1, p * h)
      b.face(B, A, D, C, color, K.roof)
      b.face(A, B, vertex(p, r1, c, -0.019), vertex(p, r1, a, -0.019), tint(color, 0.714), K.roof)
    }
  }
  b.lathe(
    0,
    y + h - 0.195,
    0,
    [
      [0, 0.131],
      [0.06, 0.136],
      [0.115, 0.076],
      [0.201, 0.062],
      [0.251, 0.096],
      [0.314, 0.06],
      [0.435, 0.01],
    ],
    0xd99c48,
    K.metal,
    10
  )
  if (fancy || w > 1.78)
    flag(b, 0, y + h + 0.232, 0, style === 1 ? 0xe85140 : 0xffad36, w > 2.24 ? 1.09 : 0.79)
}
function tower(b, top, _green, r, o, plan) {
  let { w, h, roof, fancy } = o
  const R = w * 0.5
  b.lathe(
    0,
    0,
    0,
    [
      [-1.78, R + 0.127],
      [0.18, R + 0.073],
      [0.36, R],
      ...Array.from({ length: max(1, round((h - 0.87) / 0.128)) }, (_, i) => [
        0.36 + ((i + 1) * (h - 0.85)) / max(1, round((h - 0.87) / 0.128)),
        R,
      ]),
      [h - 0.22, R + 0.098],
      [h, R + 0.12],
      [h, 0],
    ],
    walls[o.plaster] ?? 0xf2dcb5,
    K.stone,
    36
  )
  for (let j = 0; j < 4; j++) {
    let n = round((tau * R) / 0.36)
    for (let i = 0; i < n; i++) {
      b.local(0, 0, 0, ((i + 0.5 * (j % 2)) * tau) / n, () =>
        b.box(
          0,
          j * 0.19 - 0.141,
          R + 0.03,
          (0.97 * tau * R) / n,
          0.183,
          0.078,
          tint(stone, r(0.82, 1.09)),
          K.stone
        )
      )
    }
  }
  const bands = [0.349, h - 0.451, h - 0.135]
  if (h > 4.35) bands.push(h * 0.51)
  for (let k of bands) {
    const c = k > 0.414 && k > h - 0.25 ? 0.137 : 0.043
    b.lathe(
      0,
      k,
      0,
      [
        [0, R - 0.02],
        [0, R + c],
        [0.112, R + c],
        [0.117, R - 0.02],
      ],
      stone,
      K.stone,
      34
    )
    let n = max(12, round((tau * R) / 0.354))
    for (let j = 0; j < n; j++)
      b.local(0, 0, 0, (j * tau) / n, () =>
        b.box(
          0,
          0.051 + k,
          R + c - 0.012,
          (0.955 * tau * (R + c)) / n,
          0.118,
          0.073,
          tint(stone, r(0.918, 1.11)),
          K.stone
        )
      )
  }
  for (const side of plan.sides) {
    b.local(0, 0, 0, side.a, () => {
      b.local(0, 0, R, 0, () => adorn(b, r, side, h, 0x96705c, 1, roof))
      if (side.ivy[1] && r() < 0.688)
        ivy(b, r, min(R * 0.36, 0.38), 0.126, R + 0.036, min(h - 0.59, r(0.81, 2.65)), 1.21, 1)
    })
  }
  turretRoof(top, r, w, h, roofRise(o), roof, fancy)
  if (w >= 2 && !plan.sides[0].blocked(0.19, h + 0.21, 0.73, 0.19)) {
    const hR = roofRise(o)
    top.local(0, h, 0, 0.24, () => dormer(top, r, 0, hR * 0.173, R * 0.973, roof, 0x8a614a, false))
  }
}
export function construct(mat, o, plan = facadePlan(o)) {
  const group = new T.Group(),
    r = rng(o.id * 719 + 10)
  const body = new Batch(5500),
    top = new Batch(6300),
    vine = new Batch(),
    smokes = []
  if (cityHouses.includes(o.type)) cityBuilding(body, top, vine, r, o, plan, group, { ivy })
  else if (o.type === 'tower') tower(body, top, vine, r, o, plan)
  else if (o.type === 'pavilion' || o.type === 'arcade')
    gallery(body, top, vine, r, o, plan, { ivy, roofs, roofSlope, lantern, adorn })
  else cottage(body, top, vine, r, o, smokes, plan)
  if (o.type === 'mill') millSails(group, mat, o, plan)
  wash(body, o.h)
  for (let [idx, g] of [body, top, vine].entries())
    if (g.n) {
      const mesh = g.mesh(mat)
      mesh.userData.stage = idx
      mesh.userData.houseId = o.id
      group.add(mesh)
    }
  group.userData.plan = plan
  group.userData.smokes = smokes
  group.userData.kind = 'building'
  return group
}
export function baseHeight(o, field) {
  const points = [
    [0, 0],
    [0.4, 0.4],
    [0.4, -0.4],
    [-0.4, 0.4],
    [-0.4, -0.4],
    [0, 0.5],
  ]
  let level = -2
  for (const [x, z] of points) {
    const p = at(o, x * o.w, z * o.d)
    level = max(level, field.at(p.x, p.z))
  }
  return max(0.13, level - 0.067)
}
export function door(o, field = null) {
  return field?.facades?.get(o.id)?.entrance?.point || at(o, 0, o.d * 0.5 + 0.24)
}

// A stepped retaining wall grows under exposed sides of the footprint.
// This is regenerated against the editable height field, including for over-water sites.
export function masonry(mat, o, field, height) {
  const b = new Batch(128),
    r = rng(7641 + o.id),
    tower = o.type === 'tower'
  const count = tower ? max(12, round((PI * o.w) / 0.431)) : 4
  const floor = (x, z) => {
    let p = at(o, x, z)
    return max(-0.25, field.at(p.x, p.z)) - height
  }
  let deepest = 0
  for (let i = 0; i < count; i++) {
    const a = (i * tau) / count
    let depth = tower ? o.w * 0.5 : i % 2 === 0 ? o.d * 0.5 : o.w * 0.5
    const length = tower ? (PI * (o.w + 0.28)) / count : i % 2 === 0 ? o.w + 0.14 : o.d + 0.14
    const n = tower ? 1 : max(1, round(length / 0.448)),
      part = length / n
    for (let j = 0; j < n; j++) {
      const x = (j + 0.5 - n * 0.5) * part
      const z = depth + (tower ? 0.123 : 0.062)
      let get = (q) => floor(q * cos(a) + sin(a) * z, -sin(a) * q + cos(a) * z)
      const low = min(get(x), get(x - part * 0.5), get(x + part * 0.5)) - 0.108
      if (low > -0.232) continue
      deepest = max(deepest, -low)
      b.local(0, 0, 0, a, () => {
        if (low < -1.37)
          b.box(x, (low - 1.16) * 0.5, depth - 0.13, part + 0.089, -low - 1.16, 0.443, 0x978475, K.stone)
        const courses = min(52, Math.ceil(-low / 0.249))
        for (let k = 0; k < courses; k++) {
          let col = tint(0xbeaa8e, r(0.828, 1.092) * (1 - 0.139 * smooth(0.667, 3.26, k * 0.249)))
          b.box(x, -0.079 - 0.25 * k, z - 0.014, part - 0.011, 0.241, r(0.092, 0.135), col, K.stone)
        }
        if (low < -1.068) {
          b.box(x, -0.198, z + 0.021, part + 0.017, 0.106, 0.173, sandstone(r), K.stone)
          if (j % 4 === 0 && (!tower || i % 4 === 0)) {
            let hh = -low + 0.131
            b.box(x, 0.064 - hh / 2, z + 0.06, 0.206, hh, 0.273, 0xb4a184, K.stone)
            b.box(x, -0.133, z + 0.093, 0.268, 0.176, 0.332, sandstone(r), K.stone, 0.012)
          }
        }
        if (low < -0.74 && r() < 0.41 && (i > 0 || abs(x) > 0.73))
          ivy(b, r, x, 0.035, z + 0.093, min(3.8, -low * r(0.478, 0.977)), 1.176)
      })
    }
  }
  if (deepest < 0.24 || !b.n) return null
  if (deepest > 1.46 && !tower)
    b.box(0, -deepest * 0.5 - 0.029, 0, o.w - 0.03, deepest + 0.125, o.d - 0.03, 0xae967c, K.stone)
  if (deepest > 1.46 && tower)
    b.drum(0, -deepest - 0.112, 0, o.w * 0.5 + 0.144, o.w * 0.5 + 0.104, deepest, 0xa99581, K.stone, 32)
  wash(b, o.h)
  let m = b.mesh(mat)
  m.userData.foundation = true
  m.userData.stage = 0
  return m
}
const sandstone = (r) => tint(0xd5c293, r(0.88, 1.054))

// One side of a cottage becomes a small shopfront. Its depth follows the eaves.
function canopy(b, _r, w, h, depth, style, _frame) {
  const col = style === 1 ? 0x5c9781 : style === 2 ? 0xdd9251 : 0xd96b56
  const height = min(h - 0.204, 1.91)
  const W = min(2.09, w * 0.676)
  b.local(0, height, depth * 0.5 + 0.104, 0, () => {
    const n = 9,
      d = W / n
    const y = (z) => -0.342 * z - 0.031 * sin(z * PI),
      len = 0.795
    for (let i = 0; i < n; i++) {
      let x = i * d - W * 0.5,
        swatch = i % 2 ? 0xffedc6 : col
      for (let j = 0; j < 3; j++) {
        const z = (j * len) / 3,
          t = ((j + 1) * len) / 3
        b.face(
          [x, y(z), z],
          [x, y(t), t],
          [x + d, y(t), t],
          [x + d, y(z), z],
          swatch,
          K.cloth,
          v(0, 1, 0.47)
        )
      }
      const low = y(len)
      b.face(
        [x, low, len],
        [x, low - 0.091, len],
        [x + d, low - 0.091, len],
        [x + d, low, len],
        swatch,
        K.cloth,
        v(0, 0.154, 1)
      )
      b.face(
        [x, low - 0.091, len],
        [x + d * 0.5, low - 0.168, len],
        [x + d, low - 0.091, len],
        null,
        swatch,
        K.cloth,
        v(0, 0.1, 1)
      )
    }
    for (let s of [-1, 1]) {
      let x = W * 0.487 * s
      b.rod([x, 0.041, -0.104], [x, -0.296, len + 0.046], 0.031, 0.033, wood, K.wood, 6)
      b.rod([x, -0.674, -0.117], [x, -0.257, len * 0.763], 0.027, 0.027, wood, K.wood, 6)
      b.ball(x, -0.291, len + 0.032, 0.047, 0.057, 0.047, gilt, K.metal)
    }
  })
}
function pergola(b, r, w, h, d) {
  const span = min(2.31, w * 0.671)
  const H = min(h - 0.124, 2.185)
  b.local(0, 0, d * 0.5 + 0.074, 0, () => {
    for (let s of [-1, 1]) {
      const x = s * span * 0.469
      b.box(x, H * 0.5 - 0.196, 0.794, 0.111, H + 0.553, 0.116, wood, K.wood)
      b.beam([x, H - 0.579, 0.792], [x, H - 0.061, 0.295], 0.087, 0.099, wood, K.wood)
      b.beam([x, H - 0.41, 0.79], [x * 0.603, H - 0.015, 0.79], 0.081, 0.087, wood, K.wood)
      b.box(x, 0.141, 0.784, 0.178, 0.468, 0.176, stone, K.stone)
      b.box(x, H + 0.094, 0.786, 0.167, 0.149, 0.168, bone, K.stone)
      ivy(b, r, x, H + 0.035, 0.901, r(1.19, 2.14), 0.948)
    }
    b.box(0, H, 0.793, span + 0.333, 0.12, 0.13, wood, K.wood)
    for (let j = 0; j < 8; j++)
      b.box(span * (j / 7 - 0.5), H + 0.069, 0.397, 0.082, 0.072, 1.089, 0xad6e45, K.wood)
    for (let i = 0; i < 63; i++) {
      const x = r(-0.55, 0.55) * span,
        y = H + r(0.052, 0.197),
        z = r(0.043, 0.952)
      b.ball(
        x,
        y,
        z,
        0.209,
        0.118,
        0.167,
        r.pick([0x62834b, 0x719343, 0x8da34c, 0xa3af5d]),
        K.leaf,
        7,
        4,
        0.242
      )
      if (r() < 0.49) {
        const c = r.pick([0xf1898d, 0xffc2c3, 0xe46c78])
        b.ball(x + 0.081, y + 0.065, z + 0.127, 0.077, 0.089, 0.076, c, K.bloom, 7, 4)
        b.ball(x + 0.022, y + 0.104, z + 0.093, 0.066, 0.068, 0.071, tint(c, 1.147), K.bloom, 6, 4)
      }
    }
    for (let i = 0; i < 6; i++) ivy(b, r, span * r(-0.424, 0.457), H + 0.098, 0.945, r(0.153, 0.517), 0.771)
  })
}
function shingle(b, x, y, z, style) {
  b.local(x, y, z, 0, () => {
    b.rod([0, 0, -0.047], [0, 0, 0.643], 0.026, 0.027, dark, K.metal)
    b.rod([0, 0.214, -0.047], [0, 0, 0.34], 0.018, 0.017, dark, K.metal)
    b.ball(0, 0, 0.65, 0.042, 0.047, 0.041, gilt, K.metal)
    for (let f of [0.248, 0.537]) b.rod([0, 0, f], [0, -0.17, f], 0.012, 0.015, dark, K.metal, 5)
    b.ball(0, -0.296, 0.393, 0.059, 0.241, 0.287, wood, K.wood, 14, 8)
    for (let s of [-1, 1]) {
      b.ball(s * 0.039, -0.29, 0.393, 0.03, 0.194, 0.241, style === 0 ? 0x487d77 : 0xb16048, K.wood, 12, 8)
      b.ball(s * 0.063, -0.303, 0.393, 0.021, 0.087, 0.163, 0xf4b64d, K.plain, 10, 6)
      for (let i = -1; i <= 1; i++)
        b.rod(
          [s * 0.089, -0.29, 0.398 + 0.071 * i],
          [s * 0.087, -0.247, 0.375 + 0.071 * i],
          0.01,
          0.009,
          bone,
          K.plain,
          4
        )
    }
  })
}
