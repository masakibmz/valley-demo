import { v, at, rng, PI, tau, sin, cos, tint } from './math'
import { streetside } from './street'
import { cityProps } from './themes'
import { extraProp } from './landmarks'
import { Batch, K } from './mesh'
import { lantern, ivy } from './houses'
const wood = 0x97593e,
  metal = 0x534342,
  gold = 0xd59b4c,
  linen = 0xffedbf
export function cup(b, x, y, z, c = linen) {
  b.lathe(
    x,
    y,
    z,
    [
      [0, 0],
      [0, 0.042],
      [0.077, 0.058],
      [0.079, 0.045],
      [0.068, 0, 0xad5c39],
    ],
    c,
    K.stone,
    9
  )
  b.ball(x + 0.059, y + 0.043, z, 0.029, 0.016, 0.019, c, K.stone, 6, 3)
  b.drum(x, y - 0.008, z, 0.078, 0.084, 0.009, c, K.stone, 10)
}
function tea(b, r) {
  const dark = 0x724a39
  b.lathe(
    0,
    0,
    0,
    [
      [-0.08, 0.188],
      [0.067, 0.141],
      [0.121, 0.064],
      [0.346, 0.063],
      [0.421, 0.155],
      [0.46, 0.341],
    ],
    wood,
    K.wood
  )
  b.drum(0, 0.421, 0, 0.404, 0.392, 0.062, 0xb87449, K.wood, 22)
  b.drum(0, 0.484, 0, 0.308, 0.297, 0.017, linen, K.cloth, 18)
  for (let side of [-1, 1]) {
    b.local(side * 0.637, 0, 0, (-side * PI) / 2, () => {
      b.box(0, 0.263, 0, 0.414, 0.08, 0.374, wood, K.wood, 0.029)
      for (let f of [-1, 1]) {
        b.box(f * 0.139, 0.122, 0.137, 0.051, 0.328, 0.046, dark, K.wood)
        b.box(f * 0.139, 0.29, -0.151, 0.053, 0.71, 0.055, dark, K.wood)
      }
      b.box(0, 0.562, -0.158, 0.393, 0.102, 0.049, wood, K.wood, 0.014)
      b.box(0, 0.466, -0.158, 0.384, 0.036, 0.04, wood, K.wood)
    })
    cup(b, side * 0.232, 0.505, 0.086)
  }
  b.ball(0, 0.574, -0.119, 0.108, 0.093, 0.102, 0x508780, K.stone)
  b.drum(0, 0.642, -0.119, 0.087, 0.066, 0.032, 0xb36e4a, K.stone, 10)
  b.ball(0, 0.689, -0.119, 0.021, 0.024, 0.021, gold, K.metal)
  b.rod([0.039, 0.564, -0.119], [0.151, 0.652, -0.119], 0.055, 0.024, 0x518c85, K.stone)
  b.drum(0, 0.509, 0.134, 0.123, 0.139, 0.021, 0x51949a, K.stone)
  for (let j = 0; j < 5; j++)
    b.ball(
      sin(j * 2.4) * 0.071,
      0.561 + (j % 2) * 0.028,
      0.132 + cos(j * 2.4) * 0.077,
      0.05,
      0.041,
      0.054,
      tint(0xfbaf5b, r(0.89, 1.18)),
      K.bloom,
      6,
      4
    )
  // Linen umbrella, with scalloped valance and visible wooden spokes below.
  b.local(-0.13, 0, -0.484, 0.27, () => {
    const H = 1.854,
      R = 0.99
    b.drum(0, -0.19, 0, 0.037, 0.029, H + 0.461, wood, K.wood, 9)
    for (let j = 0; j < 12; j++) {
      const c = j % 2 === 0 ? 0xf37a57 : linen,
        a = (j * tau) / 12,
        d = ((j + 1) * tau) / 12,
        u = (d + a) * 0.5
      const p = (a, k, y) => [cos(a) * R * k, H + y, sin(a) * R * k]
      const L = p(a, 1, -0.17),
        Q = p(d, 1, -0.17),
        middle = p(u, 1.046, -0.156)
      const normal = v(cos(u) * 0.421, 0.84, sin(u) * 0.421)
      b.face([0, H + 0.337, 0], p(a, 0.68, 0.045), p(d, 0.68, 0.045), null, c, K.cloth, normal)
      b.face(p(a, 0.68, 0.045), L, middle, p(d, 0.68, 0.045), c, K.cloth, normal)
      b.face(p(d, 0.68, 0.045), middle, Q, null, c, K.cloth, normal)
      b.face(L, p(a, 1, -0.239), p(u, 1.046, -0.326), middle, tint(c, 0.943), K.cloth, v(cos(a), 0, sin(a)))
      b.face(middle, p(u, 1.046, -0.326), p(d, 1, -0.239), Q, tint(c, 0.943), K.cloth, v(cos(d), 0, sin(d)))
      b.rod([0, H + 0.278, 0], L, 0.024, 0.016, wood, K.wood, 5)
      b.ball(...L, 0.029, 0.038, 0.029, gold, K.metal, 6, 4)
    }
    b.ball(0, H + 0.352, 0, 0.076, 0.083, 0.076, gold, K.metal)
  })
}
function bench(b, r) {
  for (let x of [-0.543, 0.543]) {
    for (let z of [-0.156, 0.156]) b.box(x, 0.125, z, 0.073, 0.436, 0.073, metal, K.metal)
    b.box(x, 0.286, 0, 0.091, 0.074, 0.452, metal, K.metal)
    b.beam([x, 0.244, -0.152], [x, 0.787, -0.286], 0.061, 0.069, metal, K.metal)
  }
  for (let i = 0; i < 3; i++)
    b.box(0, 0.339, -0.151 + 0.148 * i, 1.464, 0.057, 0.134, tint(wood, 1.13 + 0.082 * i), K.wood, 0.011)
  for (let i = 0; i < 2; i++)
    b.box(
      0,
      0.549 + 0.138 * i,
      -0.202 - i * 0.045,
      1.493,
      0.114,
      0.054,
      tint(wood, 1.241 - 0.084 * i),
      K.wood,
      0.012
    )
  ivy(b, r, -0.646, 0.747, -0.14, 0.603, 0.729)
}
function lamp(b, _r) {
  b.lathe(
    0,
    0,
    0,
    [
      [-0.217, 0.113],
      [0.166, 0.099],
      [0.314, 0.063],
      [1.259, 0.046],
      [1.309, 0.076],
      [1.369, 0.067],
      [1.396, 0.037],
    ],
    0x624541,
    K.wood,
    8
  )
  b.drum(0, -0.21, 0, 0.159, 0.132, 0.463, 0xb39b78, K.stone, 7)
  b.drum(0, 1.31, 0, 0.069, 0.174, 0.193, metal, K.metal, 8)
  lantern(b, 0, 1.717, 0, 1.426)
  b.rod([-0.231, 1.315, 0], [0.231, 1.315, 0], 0.026, 0.026, metal, K.metal, 6)
  b.rod([0, 0.996, 0], [0.186, 1.314, 0], 0.018, 0.018, metal, K.metal, 6)
  b.rod([0, 0.996, 0], [-0.186, 1.314, 0], 0.018, 0.018, metal, K.metal, 6)
  for (let s of [-1, 1]) {
    b.ball(0.225 * s, 1.312, 0, 0.047, 0.058, 0.047, gold, K.metal, 8, 4)
    b.box(s * 0.063, 1.62, 0.092, 0.019, 0.298, 0.024, gold, K.metal)
  }
}
export function furnish(mat, o) {
  const b = new Batch(),
    r = rng(o.id * 92)
  if (o.type === 'tea') tea(b, r)
  else if (o.type === 'lamp') lamp(b, r)
  else if (o.type === 'bench') bench(b, r)
  else if (cityProps.includes(o.type)) streetside(b, r, o)
  else extraProp(b, r, o.type)
  let mesh = b.mesh(mat)
  mesh.userData.mapId = o.id
  return mesh
}
export function seats(prop) {
  const q = []
  if (prop.type === 'tea')
    for (let s of [-1, 1])
      q.push({ ...at(prop, 0.636 * s, 0), side: s, rot: prop.a - PI * 0.5 * s, tea: true, prop })
  if (prop.type === 'stall')
    for (const s of [-1, 1])
      q.push({ ...at(prop, s * 0.489, 0.867), side: s, rot: prop.a + PI, tea: true, prop, stall: true })
  if (prop.type === 'bench' || prop.type === 'bus')
    for (let s of [-1, 1]) q.push({ ...at(prop, 0.33 * s, 0), side: s, rot: prop.a, tea: false, prop })
  return q
}
