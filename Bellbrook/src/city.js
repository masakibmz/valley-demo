import { v, at, PI, cos, sin, min, max, round, tint, blend } from './math'
import { K } from './mesh'
import { cityPalettes, levels, isFlat, roofHeight } from './themes'
import { lettering } from './lettering'
import { bouquet } from './landmarks'

const cream = 0xfff3db,
  stone = 0xb5b5ad,
  rubber = 0x384554
function grille(b, x, y, z, w, h, n, c) {
  for (let i = 0; i < n; i++) b.box(x + w * (i / (n - 1) - 0.5), y, z, 0.024, h, 0.032, c, K.wood)
}
export function railing(b, x, y, z, w, h, c, spacing = 0.216) {
  const n = max(2, Math.ceil(w / spacing))
  b.box(x, y + h, z, w + 0.04, 0.043, 0.053, c, K.enamel, 0.012)
  b.box(x, y + 0.088, z, w, 0.026, 0.034, c, K.enamel)
  for (let j = 0; j <= n; j++) {
    const post = j === 0 || j === n || j % 5 === 0
    b.box(x + (j / n - 0.5) * w, y + h * 0.5, z, post ? 0.04 : 0.017, h, post ? 0.042 : 0.022, c, K.enamel)
  }
}
export function condenser(b, x, y, z) {
  b.local(x, y, z, 0, () => {
    b.box(0, 0, 0.143, 0.536, 0.353, 0.259, 0xe1e1d0, K.enamel, 0.021)
    b.rod([-0.058, 0, 0.268], [-0.058, 0, 0.281], 0.14, 0.14, 0x778082, K.enamel, 16)
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4
      b.rod(
        [-0.058, 0, 0.29],
        [-0.058 + cos(a) * 0.134, sin(a) * 0.134, 0.286],
        0.008,
        0.005,
        0xd9dbcf,
        K.enamel,
        4
      )
    }
    for (let j = 0; j < 6; j++)
      b.box(0.169, 0.087 - j * 0.031, 0.28, 0.086, 0.008, 0.012, 0x838d86, K.metal)
    b.rod([-0.058, 0, 0.282], [-0.058, 0, 0.298], 0.037, 0.037, 0xa3a89b, K.enamel, 9)
    for (let s of [-1, 1]) b.box(s * 0.194, -0.196, 0.113, 0.058, 0.046, 0.312, 0x586368, K.metal)
    b.rod([0.27, -0.011, 0.112], [0.346, -0.052, 0.01], 0.024, 0.023, 0xd4cdbd, K.enamel)
  })
}
function canopy(b, r, w, y, c) {
  const n = max(7, round(w / 0.156) | 1)
  b.local(
    0,
    y,
    0.085,
    0,
    () => {
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) / n - 0.5) * w,
          f = i % 2 ? 0xffefcf : c
        b.box(x, 0, 0.321, w / n + 0.001, 0.055, 0.759, tint(f, r(0.963, 1.017)), K.cloth)
        b.box(x, -0.047, 0.683, w / n, 0.104, 0.037, f, K.cloth)
        b.ball(x, -0.097, 0.681, (w / n) * 0.5, 0.046, 0.021, f, K.cloth, 8, 4)
      }
    },
    0,
    0.269
  )
  for (const s of [-1, 1])
    b.rod(
      [s * w * 0.457, y - 0.51, 0.047],
      [s * w * 0.457, y - 0.224, 0.764],
      0.017,
      0.019,
      rubber,
      K.metal
    )
}
export function noren(b, w, y, z, c, notice = null) {
  const count = max(4, round(w / 0.383))
  b.rod([-w * 0.548, y + 0.02, z], [w * 0.548, y + 0.02, z], 0.021, 0.019, 0x6e4134, K.wood)
  for (let j = 0; j < count; j++) {
    const u = w / count,
      x = (j + 0.5 - count * 0.5) * u,
      h = 0.366 + 0.026 * sin(j * 2.374)
    b.box(x, y - h / 2, z + 0.015, u - 0.012, h, 0.018, tint(c, 1 + 0.081 * cos(j * 4.61)), K.cloth)
    if (notice === null) {
      b.rod([x, y - 0.156, z + 0.027], [x, y - 0.156, z + 0.033], 0.053, 0.053, 0xffeacd, K.cloth, 12)
      b.rod([x, y - 0.156, z + 0.034], [x, y - 0.156, z + 0.037], 0.037, 0.037, c, K.cloth, 9)
      b.box(x, y - 0.299, z + 0.031, u - 0.047, 0.014, 0.01, cream, K.cloth)
    }
  }
  if (notice !== null) lettering(b, notice, 0, y - 0.157, z + 0.041, min(1.16, w * 0.78), 0.286, null)
}
function entrance(b, r, fit, o, C, kit, deck) {
  const { x, w, h, clear, style } = fit
  const [, tile, wood, frame, hue, iron] = C
  const glassDoor = ['office', 'store', 'station', 'machiya'].includes(o.type)
  b.local(x, 0, 0, 0, () => {
    b.box(0, h / 2 + 0.043, 0.063, w + 0.086, h + 0.089, 0.102, frame, K.wood, 0.015)
    if (glassDoor) {
      for (const s of [-1, 1]) {
        b.use(K.pane, 0.161, 0.498)
        b.box(s * w * 0.247, h / 2 + 0.056, 0.141, w * 0.436, h - 0.124, 0.048, 0x538098, K.pane)
        b.use(0)
        b.box(s * w * 0.089, 0.721, 0.193, 0.021, 0.324, 0.037, cream, K.metal, 0.005)
        b.box(s * w * 0.233, 0.536, 0.172, w * 0.483, 0.049, 0.01, cream, K.enamel)
      }
    } else {
      b.box(0, h * 0.496 + 0.031, 0.126, w - 0.071, h - 0.011, 0.061, wood, K.wood, 0.022)
      grille(b, 0, h * 0.518, 0.164, w * 0.75, h * 0.922, 7, tint(wood, 0.807))
      b.box(-w * 0.343, 0.757, 0.191, 0.032, 0.47, 0.049, cream, K.metal)
      b.box(0.153, h * 0.762, 0.187, 0.084, 0.387, 0.028, 0x647f84, K.glass)
    }
    if (!clear) return
    b.box(0, 0.051, 0.19, w + 0.24, 0.152, 0.46, 0xd4cbbd, K.stone, 0.014)
    if (fit.linked) {
      for (let i = 0; i < 3; i++)
        b.box(
          0,
          0.049,
          0.55 + i * 0.229,
          w + 0.211 - i * 0.068,
          0.093 - i * 0.013,
          0.215,
          tint(0xb7aca0, r(0.951, 1.08)),
          K.stone,
          0.012
        )
    }
    if (style === 'pergola') {
      const cover = min(1.643, w + 0.551)
      b.box(0, h + 0.136, 0.35, cover, 0.092, 0.891, tile, K.roof, 0.014)
      b.box(0, h + 0.188, 0.346, cover + 0.041, 0.037, 0.892, cream, K.metal)
      for (let i = 0; i < 4; i++)
        b.box(-cover * 0.456, 0.819, 0.178 + i * 0.153, 0.063, 1.704, 0.071, wood, K.wood)
      if (o.type !== 'residence' || o.facade?.[fit.key])
        kit.ivy(b, r, -cover * 0.412, h + 0.209, 0.732, 0.938, 0.739)
    }
    if (style === 'canopy') {
      const span = deck ? min(o.w * 0.927, 3.42) : min(1.743, fit.span * 1.37)
      canopy(b, r, span, h + 0.228, hue)
      noren(b, w * 1.183, h - 0.037, 0.213, iron)
      if (deck) {
        b.box(-span * 0.37, 0.353, 0.548, 0.427, 0.717, 0.096, wood, K.wood, 0.016)
        b.box(-span * 0.37, 0.371, 0.608, 0.338, 0.546, 0.03, 0x315147, K.enamel)
        for (let i = 0; i < 4; i++)
          b.box(
            -span * 0.37,
            0.481 - i * 0.068,
            0.634,
            0.175 + (i % 2) * 0.074,
            0.019,
            0.009,
            cream,
            K.enamel
          )
      }
    }
    if (style === 'sign' && o.type !== 'store') {
      lettering(
        b,
        o.type === 'office' ? 22 : 3,
        0,
        min(o.h - 0.163, h + 0.157),
        0.154,
        min(1.438, fit.span + 0.222),
        0.267,
        wood
      )
    }
    b.box(w * 0.5 + 0.101, 1.282, 0.145, 0.092, 0.193, 0.109, 0xffe5aa, K.lamp, 0.009)
    if (deck || fit.linked) bouquet(b, r, w * 0.5 + 0.202, 0.079, 0.376, 0.716)
  })
}
// Save two stable room seeds in the integer part of UVs. Glass can carry a
// curtain, a blind, a reading lamp or plants without a mesh per slat or leaf.
function room(b, x, y, z, w, h, color, start, tone) {
  const a = 2 * Math.floor(start * 64),
    c = 2 * Math.floor(tone * 64)
  const pt = (u, v) =>
    b.vertex(
      x + w * u * 0.5,
      y + h * v * 0.5,
      z,
      0,
      0,
      1,
      color,
      K.room,
      a + 0.5 + u * 0.46,
      c + 0.5 + v * 0.46
    )
  b.connect(pt(-1, -1), pt(1, -1), pt(1, 1), pt(-1, 1))
}
function opening(b, r, q, o, C, side) {
  const [base, , wood, frame, , iron] = C
  const { x, h, w, y, style } = q,
    bright = ['station', 'machiya', 'store'].includes(o.type) && q.row === 0
  const color = blend(0x4a6d82, 0x9dcdcb, r(0.064, 0.679))
  const cy = y + h / 2
  b.box(x, cy, 0.031, w + 0.085, h + 0.089, 0.104, frame, K.enamel, 0.013)
  room(b, x, cy, 0.102, w - 0.026, h - 0.039, color, bright ? r(0.087, 0.429) : r(), r())
  b.box(x, cy, 0.116, 0.032, h + 0.017, 0.034, frame, K.enamel)
  if (!bright || o.type === 'station') {
    b.box(x, y + h * 0.758, 0.112, w, 0.03, 0.023, frame, K.enamel)
  }
  b.box(x, y - 0.056, 0.091, w + 0.146, 0.05, 0.218, tint(base, 0.873), K.stone, 0.009)
  if (!q.clear) return
  if (style === 'window' && q.row > 0 && side !== 2 && (q.row + q.i + o.id) % 4 === 0) {
    b.box(x, y + h + 0.083, 0.152, w + 0.149, 0.065, 0.328, tint(iron, 1.24), K.enamel, 0.008)
    for (const s of [-1, 1])
      b.beam(
        [x + s * w * 0.449, y + h - 0.083, 0.042],
        [x + s * w * 0.449, y + h + 0.063, 0.294],
        0.023,
        0.023,
        iron,
        K.enamel
      )
  }
  if (style === 'shutters') {
    grille(b, x, cy, 0.174, w + 0.031, h + 0.093, round(4 + w * 4), wood)
    b.box(x, y + h + 0.037, 0.175, w + 0.17, 0.045, 0.075, wood, K.wood)
  }
  if (style === 'balcony') {
    const span = q.span * 0.991,
      Y = y - 0.366
    b.box(x, Y, 0.306, span, 0.099, 0.674, tint(base, 0.957), K.stone, 0.016)
    b.box(x, Y + 0.086, 0.619, span, 0.227, 0.085, tint(base, 0.841), K.stone)
    railing(b, x, Y + 0.094, 0.614, span, 0.498, iron, 0.116)
    for (const s of [-1, 1]) {
      b.box(x + s * span * 0.48, Y + 0.311, 0.355, 0.043, 0.632, 0.585, blend(base, iron, 0.18), K.enamel)
    }
    if (o.type === 'apartment' && r() < 0.37) {
      const x0 = x + span * 0.159
      b.box(x0, Y + 0.437, 0.648, 0.318, 0.413, 0.023, r.pick([0xe5afb2, 0xf8ecd4, 0x8dbfc6]), K.cloth)
      b.box(x0, Y + 0.632, 0.621, 0.319, 0.033, 0.093, cream, K.cloth)
    } else if (r() < 0.64) bouquet(b, r, x - span * 0.266, Y + 0.061, 0.383, 0.717)
  }
  if (side !== 0 && q.row > 0 && Math.abs(x) < 0.479 && style === 'window' && y > 1.76)
    condenser(b, x, y - 0.367, 0.056)
}
function roofDeck(t, r, o, C, plan) {
  const { w, d, h } = o,
    [base, tile, , frame, , iron] = C
  t.box(0, h + 0.033, 0, w + 0.163, 0.131, d + 0.152, blend(base, 0xd2d2ca, 0.41), K.stone, 0.021)
  t.box(0, h + 0.104, 0, w - 0.151, 0.034, d - 0.16, tint(stone, 0.889), K.enamel)
  for (const side of plan.sides) {
    t.local(0, 0, 0, side.a, () =>
      t.local(0, h + 0.161, side.offset, 0.0, () => {
        t.box(0, 0, 0, side.w + 0.105, 0.227, 0.139, tint(base, 0.889), K.stone, 0.008)
        t.box(0, 0.122, 0, side.w + 0.173, 0.037, 0.184, tile, K.enamel, 0.009)
        if (o.type !== 'store' && !side.blocked(0, h + 0.281, side.w, 0.208))
          railing(t, 0, 0.14, -0.084, side.w - 0.159, 0.411, iron, 0.299)
      })
    )
  }
  if (o.type !== 'store' && o.id % 3 === 1 && !plan.hidden(at(o, 0.071, -0.164 * d), h + 0.483, 0.52)) {
    const BW = min(1.156, 0.55 * w)
    t.box(0.071, h + 0.59, -0.186 * d, BW, 0.913, 1.044, tint(base, 0.878), K.porcelain, 0.017)
    t.box(0.071, h + 1.064, -0.186 * d, BW + 0.084, 0.086, 1.145, iron, K.enamel, 0.009)
    t.box(0.071, h + 0.566, -0.186 * d + 0.528, BW * 0.521, 0.827, 0.025, frame, K.enamel)
    for (let j = 0; j < 3; j++)
      t.box(0.071, h + 0.837 - j * 0.049, -0.186 * d + 0.554, BW * 0.34, 0.017, 0.015, cream, K.enamel)
    t.rod([-0.411, h + 1.094, -0.22], [-0.411, h + 1.65, -0.22], 0.021, 0.021, iron, K.metal)
  } else if (o.type !== 'store' && !plan.hidden(at(o, -w * 0.178, -0.182 * d), h + 0.604, 0.493)) {
    const x = -w * 0.175,
      z = -d * 0.181
    for (const s of [-1, 1])
      for (const k of [-1, 1])
        t.box(x + s * 0.233, h + 0.358, z + k * 0.226, 0.043, 0.547, 0.048, iron, K.metal)
    t.box(x, h + 0.569, z, 0.832, 0.069, 0.823, frame, K.metal, 0.013)
    t.lathe(
      x,
      h + 0.614,
      z,
      [
        [0, 0],
        [0, 0.315],
        [0.038, 0.366],
        [0.612, 0.366],
        [0.667, 0.322],
        [0.709, 0.151],
        [0.709, 0],
      ],
      0xe6ded1,
      K.enamel,
      16
    )
    for (let i = 0; i < 3; i++)
      t.drum(x, h + 0.673 + i * 0.251, z, 0.376, 0.376, 0.023, 0x839093, K.enamel, 16)
    t.drum(x, h + 1.32, z, 0.104, 0.104, 0.042, iron, K.enamel)
    t.rod([x + 0.342, h + 0.812, z], [x + 0.539, h + 0.812, z], 0.043, 0.043, stone, K.metal)
    t.rod([x + 0.541, h + 0.812, z], [x + 0.541, h + 0.081, z], 0.044, 0.041, stone, K.enamel)
    t.rod(
      [w * 0.319, h + 0.083, -d * 0.242],
      [w * 0.319, h + 1.578, -d * 0.242],
      0.025,
      0.012,
      iron,
      K.metal
    )
    for (let j = 0; j < 3; j++)
      t.box(w * 0.319, h + 1.059 + j * 0.212, -d * 0.242, 0.686 - j * 0.157, 0.025, 0.026, iron, K.metal)
  }
  for (let i = 0; i < min(3, round(w * 0.579)); i++)
    condenser(t, -w * 0.268 + i * 0.671, h + 0.369, r(0.062, 0.247) * d)
}
function gable(t, r, o, C) {
  const { w, d, h } = o,
    [base, tile, wood, frame] = C
  const R = roofHeight(o),
    A = d / 2 + 0.257,
    L = Math.hypot(R, A)
  const angle = Math.atan2(R, A)
  for (const s of [-1, 1]) {
    t.face(
      [s * w * 0.5, h - 0.031, -A],
      [s * w * 0.5, h - 0.031, A],
      [s * w * 0.5, h + R, 0],
      null,
      base,
      K.porcelain,
      v(s, 0, 0)
    )
    if (s === 1) t.box(0, h - 0.027, 0, w + 0.34, 0.119, d + 0.232, frame, K.wood, 0.011)
    t.local(0, h, 0, s < 0 ? PI : 0, () => {
      t.local(
        0,
        R * 0.5,
        A * 0.5,
        0,
        () => {
          t.box(0, 0, 0, w + 0.542, 0.096, L + 0.146, tile, K.roof, 0.026)
          const n = round((w + 0.447) / 0.166),
            traditional = o.roof === 2 || o.roof === 3 || o.type === 'machiya'
          for (let i = 0; i <= n; i++) {
            const x = (w + 0.446) * (i / n - 0.5)
            if (traditional) {
              t.rod(
                [x, 0.048, -L * 0.5],
                [x, 0.048, L * 0.5 + 0.082],
                0.031,
                0.043,
                tint(tile, r(1.11, 1.32)),
                K.roof,
                6
              )
            } else if (!(i % 2)) t.box(x, 0.043, 0, 0.032, 0.039, L + 0.121, tint(tile, 1.119), K.roof)
          }
          if (traditional)
            for (let j = 0; j < L / 0.269; j++)
              t.box(0, 0.053, L * 0.5 - j * 0.268, w + 0.465, 0.029, 0.031, tint(tile, 0.744), K.roof)
          t.box(0, 0, L * 0.5 + 0.068, w + 0.601, 0.121, 0.068, tint(tile, 0.693), K.enamel, 0.017)
        },
        0,
        angle
      )
      t.box(0, -0.119, A - 0.133, w + 0.291, 0.114, 0.133, wood, K.wood)
    })
  }
  t.rod(
    [-w * 0.5 - 0.353, h + R + 0.073, 0],
    [w * 0.5 + 0.353, h + R + 0.073, 0],
    0.081,
    0.081,
    tint(tile, 1.14),
    K.roof,
    10
  )
}

function station(t, w, d, h) {
  const z = d * 0.5 + 0.299
  const tile = 0x384553
  t.local(0, h, 0, 0, () => {
    const R = 0.694
    t.face([-1.1, 0, z], [1.1, 0, z], [0, R, z], null, cream, K.porcelain, v(0, 0, 1))
    t.box(0, -0.161, z, 2.18, 0.339, 0.256, cream, K.wood)
    for (const s of [-1, 1]) {
      t.beam([0, R + 0.024, z], [1.143 * s, -0.012, z], 0.346, 0.087, tile, K.roof)
      t.box(s * min(0.993, w * 0.414), -0.229, z + 0.085, 0.096, 0.519, 0.123, 0x734731, K.wood)
    }
    t.rod([0, 0.182, z], [0, 0.182, z + 0.16], 0.317, 0.317, tile, K.metal, 28)
    const dial = (x, y) => t.vertex(x, 0.182 + y, z + 0.184, 0, 0, 1, 0xffdf9c, K.dial, x, y)
    for (let i = 0; i < 28; i++) {
      const a = (i * PI) / 14,
        q = ((i + 1) * PI) / 14
      t.tri(dial(0, 0), dial(0.279 * cos(a), 0.279 * sin(a)), dial(0.279 * cos(q), 0.279 * sin(q)))
    }
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6
      t.rod(
        [cos(a) * 0.21, 0.182 + sin(a) * 0.21, z + 0.189],
        [cos(a) * 0.252, 0.182 + sin(a) * 0.252, z + 0.189],
        0.012,
        0.012,
        tile,
        K.enamel,
        5
      )
    }
    lettering(t, 0, 0, -0.343, z + 0.17, 1.392, 0.303, tile)
  })
}
export function cityBuilding(b, t, g, r, o, plan, group, kit) {
  const { type, w, h, d } = o,
    C = cityPalettes[o.roof]
  const [base, tile, wood, frame, , iron] = C
  const floors = levels(o),
    dy = h / floors
  const flat = isFlat(type),
    shop = type === 'machiya',
    commercial = type === 'office',
    store = type === 'store'
  const facade = o.roof === 1 || o.roof === 4 || commercial ? K.tile : K.porcelain
  b.box(0, (h - 0.34) / 2, 0, w, h + 0.34, d, base, facade)
  b.box(0, -0.169, 0, w + 0.114, 0.556, d + 0.115, 0xa8a59f, K.stone, 0.018)
  b.box(0, h - 0.051, 0, w + 0.102, 0.142, d + 0.101, frame, K.enamel)
  for (const [i, side] of plan.sides.entries()) {
    const W = side.w
    const front = i === 0,
      doorSlot = side.slots.find((s) => !s.upper && s.isDoor && !s.blind)
    const deck = front && !!doorSlot?.clear && !side.blocked(0, 1.4, W * 0.914, 0.861)
    b.local(0, 0, 0, side.a, () =>
      b.local(0, 0, side.offset, () => {
        if (o.roof === 2 || shop)
          for (let j = 0; j < Math.ceil(W / 0.223); j++)
            b.box(
              ((j + 0.5) * W) / Math.ceil(W / 0.223) - W * 0.5,
              0.235,
              0.016,
              W / Math.ceil(W / 0.223) - 0.009,
              0.368,
              0.048,
              tint(wood, r(0.87, 1.15)),
              K.wood
            )
        for (let j = 1; j < floors; j++) {
          b.box(0, dy * j - 0.142, 0.033, W + 0.088, 0.091, 0.072, tint(base, 0.807), K.porcelain)
          if (o.roof === 2 || shop) b.box(0, dy * j - 0.016, 0.069, W + 0.149, 0.097, 0.102, wood, K.wood)
        }
        for (const slot of side.slots) {
          if (slot.blind || slot.style === 'bare') continue
          if (slot.isDoor) entrance(b, r, slot, o, C, kit, deck)
          else opening(b, r, slot, o, C, i)
        }

        if (deck) {
          const fit = doorSlot
          if (store && fit.style === 'sign') {
            const y = dy - 0.304
            b.box(0, y, 0.162, W + 0.277, 0.534, 0.526, cream, K.enamel, 0.026)
            for (const k of [-1, 1])
              b.box(0, y + k * 0.184, 0.434, W + 0.257, 0.08, 0.027, k < 0 ? 0x43968b : 0x256071, K.enamel)
            lettering(b, 1, 0, y, 0.467, min(W * 0.724, 2.154), 0.351, 0x347a69, 0.021)
            for (const k of [-1, 1])
              b.box(k * (W * 0.5 - 0.119), 0.977, 0.303, 0.106, 1.938, 0.106, 0xe4e0d0, K.enamel)
          }
          if (shop && fit.style === 'canopy') {
            const y = min(dy - 0.012, 1.936)
            lettering(b, [2, 3, 4, 9, 11][o.id % 5], 0, y, 0.309, min(W * 0.69, 1.724), 0.32, wood)
            for (const s of [-1, 1]) {
              b.rod([W * 0.433 * s, y, 0.019], [W * 0.433 * s, y, 0.439], 0.024, 0.017, iron, K.enamel)
              b.lathe(
                W * 0.433 * s,
                y - 0.426,
                0.412,
                [
                  [0, 0.072],
                  [0.096, 0.139],
                  [0.225, 0.148],
                  [0.332, 0.079],
                  [0.334, 0],
                ],
                s > 0 ? 0xff7045 : 0xffd095,
                K.beacon,
                10
              )
              b.drum(W * 0.433 * s, y - 0.093, 0.412, 0.069, 0.069, 0.103, frame, K.enamel, 9)
            }
          }
          if (type === 'station') {
            b.box(0, 1.985, 0.356, W + 0.058, 0.147, 1.362, tile, K.roof, 0.019)
            b.box(0, 1.902, 0.892, W + 0.009, 0.091, 0.109, wood, K.wood)
            for (const s of [-1, 1]) {
              const x = (W * 0.5 - 0.278) * s
              b.box(x, 0.918, 0.857, 0.142, 2.091, 0.142, frame, K.wood, 0.018)
              b.beam([x, 1.386, 0.864], [x - s * 0.49, 1.923, 0.864], 0.079, 0.073, wood, K.wood)
            }
          }
        }
        if (
          front &&
          commercial &&
          doorSlot?.style === 'sign' &&
          !side.blocked(W * 0.446, dy * 0.94, 0.512, 0.437)
        ) {
          const H = min(h * 0.519, 3.354),
            x = W * 0.458
          for (const s of [-1, 1]) {
            b.box(x, h * 0.626 + s * H * 0.374, 0.213, 0.057, 0.086, 0.434, iron, K.metal)
          }
          lettering(
            b,
            [12, 13, 14, 15, 16, 17, 19, 30][o.id % 8],
            x,
            h * 0.626,
            0.542,
            0.476,
            H,
            tint(iron, 0.776),
            0.237
          )
        }
        for (const s of [-1, 1]) {
          const x = (W * 0.5 - 0.061) * s
          b.box(
            x,
            h * 0.506,
            0.032,
            0.104,
            h - 0.101,
            0.111,
            shop || type === 'station' ? frame : tint(base, 0.91),
            shop ? K.wood : K.enamel,
            0.009
          )
          if ((i === 1 || i === 3) && s < 0 && !side.blocked(x, 0.794, 0.159, 0.281)) {
            b.rod([x, 0.178, 0.131], [x, h + 0.063, 0.131], 0.035, 0.034, iron, K.enamel)
            for (let j = 0; j < floors; j++)
              b.drum(x, 0.611 + j * dy, 0.131, 0.054, 0.052, 0.046, cream, K.enamel, 8)
          }
        }
        if (!front && !side.blocked(W * 0.247, 0.415, 0.75, 0.48)) condenser(b, W * 0.247, 0.261, 0.056)
        if (front && side.ivy[0] && shop) kit.ivy(b, r, -W * 0.439, h + 0.017, 0.142, 0.854, 0.866)
        for (const join of side.corners) {
          b.box(join.x, join.height * 0.5, 0.071, 0.184, join.height, 0.167, frame, K.porcelain, 0.019)
          b.rod([join.x, 0.116, 0.198], [join.x, join.height, 0.198], 0.043, 0.042, 0xc1c4bd, K.enamel)
          if (r() > 0.4) kit.ivy(b, r, join.x, join.height * 0.851, 0.22, join.height * 0.418, 0.793)
        }
      })
    )
  }
  if (flat) roofDeck(t, r, o, C, plan)
  else gable(t, r, o, C)
  if (type === 'station' && !plan.sides[0].blocked(0, h - 0.161, 2.15, 0.566)) station(t, w, d, h)
  const rail = flat && type !== 'store' && !plan.sides[0].blocked(0, h + 0.281, w, 0.208)
  group.userData.perch = flat
    ? [w * 0.204, h + (rail ? 0.729 : 0.299), d * 0.5 - (rail ? 0.084 : 0)]
    : [w * 0.231, h + roofHeight(o) + 0.145, 0]
  group.userData.floors = floors
  group.userData.city = true
  if (!plan.sides[0].blocked(w * 0.348, 0.361, 0.621, 0.74) && !store)
    bouquet(g, r, w * 0.348, 0.074, d * 0.5 + 0.376, 0.926)
}
