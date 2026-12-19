import { v, PI, cos, sin, round, min, max, tint } from './math'
import { K, Batch } from './mesh'
import { walls, roofHeight } from './themes'

const oak = 0x965d3c,
  walnut = 0x694539,
  sand = 0xe8d5b2,
  brass = 0xefa444
function colonnade(b, r, width, h, count, c) {
  const w = (width - 0.214) / count
  for (let i = 0; i <= count; i++) {
    const x = w * (i - count / 2)
    b.box(x, h * 0.48, 0, 0.174, h, 0.172, c, K.stone, 0.013)
    for (const y of [0.218, 0.341, h - 0.579, h - 0.493]) {
      b.box(x, y, 0, 0.24, 0.08, 0.244, tint(c, y < 0.3 ? 0.79 : 1.021), K.stone, 0.013)
    }
    if (i === count) break
    const rad = (w - 0.173) * 0.5
    const point = (t, k) => [x + w * 0.5 + cos(t) * (rad + k), h - 0.54 + sin(t) * (0.351 + k), 0.015]
    for (let j = 0; j < 12; j++) {
      const a = (j * PI) / 12,
        d = ((j + 1) * PI) / 12,
        z = 0.093
      const p = point(a, 0),
        q = point(d, 0)
      for (const s of [-1, 1])
        b.face(
          [p[0], p[1], z * s],
          [q[0], q[1], z * s],
          [q[0], h, z * s],
          [p[0], h, z * s],
          c,
          K.stone,
          v(0, 0, s)
        )
      b.beam(point(a, 0.042), point(d, 0.042), 0.224, 0.105, tint(c, r(0.823, 1.037)), K.stone)
    }
    b.box(x + w * 0.5, h - 0.15, 0.11, 0.124, 0.218, 0.098, tint(c, 1.08), K.stone, 0.019)
  }
}
export function gallery(b, t, green, r, o, plan, kit) {
  const { w, h, d } = o,
    arcade = o.type === 'arcade'
  const rise = roofHeight(o),
    c = walls[o.plaster ?? 0],
    hues = kit.roofs[o.roof]
  const trim = tint(c, 0.816)
  b.box(0, -0.293, 0, w + 0.227, 0.808, d + 0.226, trim, K.stone, 0.044)
  b.box(0, 0.13, 0, w + 0.124, 0.162, d + 0.136, c, K.stone, 0.04)
  for (let j = 0; j < w / 0.338; j++) {
    const ww = w / Math.ceil(w / 0.338)
    b.box(
      ww * (j + 0.5) - w / 2,
      0.221,
      0,
      ww - 0.012,
      0.047,
      d,
      tint(arcade ? sand : oak, r(0.94, 1.085)),
      arcade ? K.stone : K.wood
    )
  }
  for (const [index, face] of plan.sides.entries()) {
    const W = face.w
    b.local(0, 0, 0, face.a, () =>
      b.local(0, 0, face.offset - 0.059, () => {
        if (arcade) colonnade(b, r, W, h, index % 2 ? max(1, round(W / 1.83)) : max(2, round(W / 1.662)), c)
        else {
          b.box(0, h - 0.083, 0, W, 0.174, 0.19, walnut, K.wood, 0.012)
          for (let s of [-1, 1]) {
            const x = s * (W / 2 - 0.056)
            if (index % 2 === 0) {
              b.drum(x, 0.126, 0, 0.167, 0.167, 0.249, trim, K.stone, 8)
              b.drum(x, 0.318, 0, 0.095, 0.087, h - 0.388, tint(c, 0.973), K.stone, 12)
              b.drum(x, h - 0.331, 0, 0.12, 0.169, 0.251, c, K.stone, 8)
            }
            b.beam([x, h - 0.596, 0], [x - s * 0.516, h - 0.088, 0], 0.079, 0.085, oak, K.wood)
          }
          if (index !== 0) {
            for (const y of [0.391, 0.822]) b.box(0, y, 0, W, 0.065, 0.084, oak, K.wood, 0.012)
            const n = round(W / 0.216)
            for (let j = 1; j < n; j++)
              b.box((j / n - 0.5) * W, 0.574, 0, 0.039, 0.696, 0.046, tint(oak, 1.26), K.wood)
          }
        }
      })
    )
    green.local(0, 0, 0, face.a, () =>
      green.local(0, 0, face.offset + 0.042, () => {
        if (!index) {
          green.box(0, 0.053, 0.236, min(w * 0.638, 1.665), 0.138, 0.513, trim, K.stone, 0.017)
          if (!face.blocked(0, 1.15, 0.309, 0.172)) kit.lantern(green, 0, h - 0.486, -d * 0.374, 1.27)
        }
        if (face.ivy[0]) kit.ivy(green, r, -W * 0.399, h + 0.049, 0.048, min(h * 0.813, 2.1), 1.217)
        for (const fit of face.slots) {
          if (fit.blind || !o.facade?.[fit.key] || fit.style === 'bare') continue
          green.box(
            fit.x,
            (fit.y + fit.h) * 0.5,
            0,
            min(W, fit.w + 0.282),
            fit.y + fit.h + 0.232,
            0.125,
            c,
            K.stone
          )
          green.local(0, 0, 0.079, () =>
            kit.adorn(green, r, { ...face, corners: [], slots: [fit] }, h, oak, 0, o.roof)
          )
        }
      })
    )
  }
  t.box(0, h, 0, w + 0.375, 0.141, d + 0.38, walnut, K.wood, 0.026)
  if (arcade) {
    for (const s of [-1, 1])
      t.face(
        [s * w * 0.5, h, -d * 0.51],
        [s * w * 0.5, h, d * 0.51],
        [s * w * 0.5, h + rise, 0],
        null,
        c,
        K.stone,
        v(s, 0, 0)
      )
    t.local(0, h, 0, 0, () => kit.roofSlope(t, r, w + 0.433, d / 2 + 0.235, rise, o.roof))
  } else {
    // A gently flared hip roof built from tapering courses of coloured tiles.
    for (let j = 0; j < 4; j++)
      t.local(0, h, 0, j * PI * 0.5, () => {
        const width = (j % 2 ? d : w) + 0.568,
          depth = (j % 2 ? w : d) * 0.5 + 0.284
        const pos = (s, k) => [
          width * (1 - k) * s,
          (rise - 0.158) * Math.pow(k, 1.48) + 0.064,
          depth * (1 - k),
        ]
        const n = max(4, round(depth / 0.21))
        for (let i = 0; i < n; i++) {
          const m = max(1, round((width * (1 - i / n)) / 0.234))
          for (let c = 0; c < m; c++) {
            const u = c / m - 0.5,
              a = (c + 1) / m - 0.5,
              y = i / n,
              Y = (i + 1) / n
            const p = pos(u, y),
              q = pos(a, y),
              l = pos(u, Y),
              k = pos(a, Y)
            const tile = tint(r.pick(hues), r(0.929, 1.09))
            t.face(p, q, k, l, tile, K.roof, v(0, depth, rise * (y + 0.32)))
            t.rod(p, q, 0.024, 0.027, tint(tile, 0.838), K.roof, 5)
          }
          t.rod(pos(0.5, i / n), pos(0.5, (i + 1) / n), 0.058, 0.048, hues[2], K.roof, 8)
        }
      })
    t.drum(0, h + rise - 0.233, 0, 0.138, 0.061, 0.286, brass, K.metal, 10)
    t.ball(0, h + rise + 0.045, 0, 0.09, 0.135, 0.09, brass, K.metal)
  }
}
export function millSails(group, mat, o, plan) {
  const R = min(2.14, o.w * 0.536, o.h * 0.52)
  if (plan.sides[0].blocked(0, o.h - R * 0.46, 2 * R, 0.68)) return
  const b = new Batch()
  b.rod([0, 0, -0.916], [0, 0, 0.093], 0.127, 0.135, walnut, K.wood, 12)
  b.ball(0, 0, 0.121, 0.138, 0.138, 0.073, brass, K.metal)
  for (let i = 0; i < 4; i++)
    b.local(
      0,
      0,
      0,
      0,
      () => {
        b.box(0, R * 0.51, 0, 0.072, R, 0.079, walnut, K.wood)
        b.box(0.098 * R, R * 0.657, 0.002, R * 0.191, R * 0.65, 0.027, 0xffefc4, K.cloth)
        for (let k = 0; k < 7; k++) {
          const y = R * (0.336 + k * 0.107)
          b.box(0.092 * R, y, 0.021, 0.216 * R, 0.022, 0.037, oak, K.wood)
        }
        b.box(0.196 * R, R * 0.656, 0.019, 0.026, R * 0.66, 0.022, oak, K.wood)
        b.box(0.103 * R, R * 0.905, 0.032, 0.159 * R, 0.087 * R, 0.019, 0xcc6247, K.cloth)
      },
      (i * PI) / 2
    )
  const sail = b.mesh(mat)
  sail.userData.stage = 2
  sail.position.set(0, o.h - 0.31, o.d * 0.5 + 0.831)
  sail.rotation.z = 0.668
  group.userData.sail = sail
  group.add(sail)
}
export function wheel(b, x, y, z, r, frame, tyre, spokes = 10) {
  const at = (a) => [x + cos(a) * r, y + sin(a) * r, z]
  for (let i = 0; i < spokes * 2; i++) {
    const t = (i * PI) / spokes
    b.rod(at(t), at(t + PI / spokes), tyre, tyre, frame, K.metal, 6, false)
    if (i % 2 === 0) b.rod([x, y, z], at(t), tyre * 0.323, tyre * 0.329, frame, K.metal, 4, false)
  }
  b.rod([x, y, z - 0.033], [x, y, z + 0.033], tyre * 1.55, tyre * 1.55, brass, K.metal)
}
export function bouquet(b, r, x, y, z, s = 1) {
  const color = r.pick([0xe55f6e, 0xffb850, 0x9d87ca, 0xff9056, 0xf499ae])
  b.drum(x, y, z, 0.107 * s, 0.151 * s, 0.196 * s, tint(oak, 1.21), K.wood, 10)
  b.drum(x, y + 0.174 * s, z, 0.161 * s, 0.161 * s, 0.046 * s, 0xdf9967, K.stone, 10)
  for (let j = 0; j < 9; j++) {
    const a = j * 2.399,
      dx = cos(a) * 0.137 * s,
      dz = sin(a) * 0.131 * s
    b.ball(
      x + dx,
      y + s * 0.264,
      z + dz,
      0.112 * s,
      0.064 * s,
      0.077 * s,
      r.pick([0x91b34d, 0x5a8e4c, 0x87a750]),
      K.leaf,
      6,
      4
    )
    const cy = y + r(0.285, 0.486) * s
    b.rod([x, y + 0.123 * s, z], [x + dx, cy, z + dz], 0.009, 0.008, 0x639553, K.leaf, 4)
    for (let i = 0; i < 5; i++)
      b.ball(
        x + dx + 0.044 * cos(i * 1.257) * s,
        cy,
        z + dz + 0.044 * sin(i * 1.257) * s,
        0.038 * s,
        0.042 * s,
        0.046 * s,
        tint(color, r(0.93, 1.16)),
        K.bloom,
        5,
        3
      )
    b.ball(x + dx, cy + 0.027 * s, z + dz, 0.034 * s, 0.029 * s, 0.032 * s, 0xffd685, K.bloom, 5, 3)
  }
}
export function extraProp(b, r, type) {
  if (type === 'cart') {
    for (const s of [-1, 1]) {
      wheel(b, -0.257, 0.33, 0.448 * s, 0.317, walnut, 0.039)
      b.box(0, 0.611, s * 0.363, 1.277, 0.259, 0.051, 0x588776, K.wood, 0.016)
      b.box(0.819, 0.53, s * 0.277, 0.771, 0.069, 0.054, oak, K.wood, 0.013)
      b.box(0.519, 0.272, s * 0.289, 0.061, 0.579, 0.069, oak, K.wood)
    }
    b.box(0, 0.48, 0, 1.261, 0.087, 0.771, oak, K.wood)
    for (let i = 0; i < 6; i++)
      bouquet(b, r, ((i % 3) - 1) * 0.394, 0.545, i < 3 ? 0.174 : -0.168, i < 3 ? 1.045 : 1.316)
    for (let i of [-1, 1]) {
      b.box(0.593 * i, 0.62, 0, 0.061, 0.221, 0.735, tint(oak, 1.289), K.wood)
      b.box(0.567 * i, 1.04, -0.287, 0.064, 1.192, 0.066, walnut, K.wood)
    }
    for (let j = 0; j < 9; j++) {
      const x = (j - 4) * 0.166,
        c = j % 2 ? 0xffe8b8 : 0xe18c64
      b.local(x, 1.63, -0.089, 0, () => b.box(0, 0, 0, 0.168, 0.053, 1.019, c, K.cloth, 0.014), 0, 0.191)
      b.ball(x, 1.516, 0.413, 0.084, 0.093, 0.032, c, K.cloth)
    }
  } else if (type === 'well') {
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 13; i++) {
        b.local(0, 0, 0, ((i + (j % 2) * 0.5) * PI * 2) / 13, () =>
          b.box(
            0,
            0.071 + 0.158 * j,
            0.56,
            0.281,
            0.157,
            0.199,
            tint(sand, r(0.843, 1.068)),
            K.stone,
            0.013
          )
        )
      }
    b.drum(0, 0.349, 0, 0.54, 0.54, 0.066, 0x3e8489, K.glass, 22)
    for (const s of [-1, 1]) {
      b.box(0.549 * s, 1.128, 0, 0.129, 1.196, 0.129, oak, K.wood, 0.012)
      b.beam([0, 1.972, 0], [0, 1.592, s * 0.589], 1.55, 0.113, 0xba5f42, K.roof)
      for (let j = -4; j <= 4; j++)
        b.rod(
          [j * 0.169, 2.038, 0],
          [j * 0.169, 1.626, s * 0.588],
          0.048,
          0.046,
          r.pick([0xba6552, 0xd3784c]),
          K.roof,
          7
        )
    }
    b.rod([-0.749, 1.327, 0], [0.781, 1.327, 0], 0.066, 0.066, walnut, K.wood)
    b.rod([0, 0.651, 0], [0, 1.4, 0], 0.017, 0.017, 0xb8997b, K.wood)
    b.drum(0, 0.589, 0, 0.097, 0.139, 0.21, 0xac6b3c, K.wood)
    bouquet(b, r, -0.54, 0, 0.556, 0.89)
  } else {
    b.box(0, 0.698, 0, 0.094, 1.697, 0.122, walnut, K.wood, 0.016)
    for (const s of [-1, 1])
      b.local(0, 1.17 + s * 0.127, 0.106, s * 0.45, () => {
        b.box(0.091 * s, 0, 0, 0.781, 0.207, 0.08, tint(oak, 1.27), K.wood, 0.012)
        b.face(
          [s * 0.462, -0.126, 0.049],
          [s * 0.612, 0, 0.049],
          [s * 0.462, 0.126, 0.049],
          null,
          0xc99561,
          K.wood
        )
        for (let i = 0; i < 3; i++)
          b.box((i * 0.096 + 0.089) * s, 0, 0.047, 0.062, i === 1 ? 0.061 : 0.087, 0.019, 0xffe3a2, K.plain)
      })
    b.ball(0, 1.57, 0, 0.093, 0.093, 0.093, brass, K.metal)
    bouquet(b, r, 0.14, 0.015, 0.053, 0.74)
  }
}
