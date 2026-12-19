import {
  T,
  v,
  lerp,
  smooth,
  rng,
  tint,
  blend,
  sin,
  cos,
  PI,
  max,
  abs,
  exp,
  turn,
  dispose,
  clamp,
} from './math'
import { K, part } from './mesh'
import { cup } from './furniture'
import { lantern } from './houses'
const summer = [
  [0xf3ebd9, 0x46577a, 0x473430, 0xf0b98f],
  [0x54828c, 0xd7ded7, 0x32282b, 0xffce9d],
  [0x476693, 0xedb579, 0x362c2f, 0xf5ad81],
  [0xf1c05f, 0x315268, 0x473537, 0xeeb887],
  [0xe88272, 0xffeacc, 0x613b32, 0xffc796],
  [0xffefdd, 0x517470, 0x342530, 0xe4a47f],
  [0x678f84, 0xf5d077, 0x433037, 0xffbc8c],
  [0x587592, 0xe88451, 0x382b2a, 0xedb581],
]
const outfits = [
  [0xe9503e, 0xffc663, 0x6c4336, 0xf4af7c],
  [0x459496, 0xffdf9a, 0x783d2d, 0xffbe89],
  [0x505990, 0xe9654d, 0x4f3635, 0xedac7d],
  [0xef963a, 0x719b80, 0x7e4534, 0xf9c698],
  [0xd47491, 0xffd785, 0xa45a35, 0xfbc096],
  [0x5d8761, 0xffc05c, 0x503233, 0xbf7a56],
  [0x8e72a2, 0xf7825e, 0xd78b4c, 0xffc68e],
  [0x4684ab, 0xf7a350, 0x95523d, 0xecab76],
]
const gold = 0xffb64a,
  cream = 0xffe8b9,
  leather = 0x784333,
  boot = 0x593631
function cap(b, style, _r, hair, color, accent) {
  if (style === 0 || style === 4) {
    // woven sunhat, green band, daisy
    b.lathe(
      0,
      0.115,
      0,
      [
        [0, 0],
        [0.017, 0.318],
        [0.047, 0.324],
        [0.057, 0.195],
        [0.172, 0.168],
        [0.198, 0.115],
        [0.198, 0],
      ],
      0xf4bc63,
      K.wood,
      22,
      0.938
    )
    b.drum(0, 0.18, 0, 0.194, 0.183, 0.033, color, K.cloth, 19)
    for (let j = 0; j < 5; j++)
      b.ball(
        -0.122 + sin(j * 1.257) * 0.031,
        0.209 + cos(j * 1.257) * 0.033,
        0.143,
        0.021,
        0.021,
        0.018,
        cream,
        K.bloom,
        6,
        4
      )
    b.ball(-0.122, 0.208, 0.158, 0.024, 0.025, 0.021, 0xf08632, K.bloom)
  } else if (style === 1 || style === 6) {
    b.ball(0, 0.135, -0.045, 0.235, 0.153, 0.221, color, K.cloth, 14, 7, 0.121)
    b.ball(0, 0.116, 0.136, 0.186, 0.034, 0.137, tint(color, 0.86), K.cloth, 12, 5)
    b.ball(-0.041, 0.287, -0.043, 0.046, 0.039, 0.045, accent, K.bloom)
  } else if (style === 2 || style === 5) {
    b.ball(0, 0.104, -0.05, 0.217, 0.134, 0.203, hair, K.plain, 13, 7, 0.19)
    b.ball(0.024, 0.23, -0.099, 0.11, 0.121, 0.116, hair, K.plain, 10, 6)
    b.ball(0.026, 0.202, -0.08, 0.124, 0.022, 0.128, accent, K.cloth)
    b.rod([-0.143, 0.184, -0.102], [0.164, 0.25, -0.123], 0.012, 0.015, gold, K.metal, 6)
    b.ball(0.177, 0.251, -0.136, 0.03, 0.03, 0.03, color, K.metal)
  } else {
    b.lathe(
      0,
      0.064,
      0,
      [
        [0, 0.194],
        [0.045, 0.232],
        [0.089, 0.212],
        [0.092, 0.204],
        [0.17, 0.172],
        [0.244, 0.091],
        [0.25, 0],
      ],
      color,
      K.cloth,
      16
    )
    b.lathe(
      0,
      0.064,
      0,
      [
        [0.048, 0.234],
        [0.093, 0.219],
      ],
      accent,
      K.cloth,
      16
    )
    b.ball(0, 0.346, -0.04, 0.069, 0.066, 0.071, cream, K.bloom)
  }
}
export class Person {
  constructor(mat, id, scale = 1, city = false) {
    this.id = id
    const style = id % 8,
      r = rng(2752 * id + 19)
    // Vary the cut, cloth, hat and hair independently for a busy street.
    // Keep the first eight original characters and fixed colours on reload.
    const neighbours = Math.floor(id / 8),
      rack = city ? summer : outfits,
      [base, trim, natural, skin] = rack[style],
      alt = rack[(style + 3 * neighbours) % 8],
      cloth = blend(base, alt[0], neighbours ? 0.803 : 0),
      accent = blend(trim, alt[1], neighbours ? 0.833 : 0),
      hair = blend(natural, alt[2], 0.682),
      dress = style % 2 === 0,
      hat = [style, (style + 2) % 8, (style + 5) % 8, (style + 3) % 8][neighbours % 4]
    this.costume = [hat, cloth, accent].join('-')
    this.scale = scale * (id % 5 === 3 ? 0.905 : 1)
    const group = (this.obj = new T.Group()),
      hips = (this.hips = new T.Group())
    group.add(hips)
    this.body = part(hips, mat, (b) => {
      b.lathe(
        0,
        0,
        0,
        [
          [0.198, 0.113],
          [0.224, dress ? 0.183 : 0.147],
          [0.256, dress ? 0.177 : 0.147],
          [0.34, 0.137],
          [0.439, 0.136],
          [0.497, 0.084],
          [0.525, 0.058],
        ],
        cloth,
        K.plain,
        14,
        0.811
      )
      if (dress)
        b.lathe(
          0,
          0,
          0,
          [
            [0.222, 0.184],
            [0.245, 0.18],
          ],
          cream,
          K.plain,
          14,
          0.819
        )
      if (city) {
        b.lathe(
          0,
          0,
          0,
          [
            [0.201, dress ? 0.185 : 0.151],
            [0.228, dress ? 0.189 : 0.154],
            [0.298, 0.152],
            [0.347, 0.141],
          ],
          accent,
          K.cloth,
          14,
          0.923
        )
        b.rod([0.121, 0.468, 0.069], [-0.123, 0.322, 0.104], 0.014, 0.014, 0x303f54, K.cloth)
        b.box(-0.14, 0.3, 0.061, 0.106, 0.125, 0.143, tint(accent, 0.71), K.cloth, 0.029)
        if (!(id % 3))
          for (const s of [-1, 1])
            b.rod([0, 0.422, 0.113], [s * 0.081, 0.487, 0.096], 0.016, 0.012, 0xfffcf3, K.cloth)
      } else if (style === 0 || style === 1 || style === 5) {
        b.face(
          [-0.084, 0.412, 0.099],
          [-0.103, 0.258, 0.137],
          [0.103, 0.258, 0.137],
          [0.084, 0.412, 0.099],
          cream,
          K.plain,
          v(0, 0.22, 1)
        )
        b.lathe(
          0,
          0,
          0,
          [
            [0.331, 0.144],
            [0.366, 0.143],
          ],
          leather,
          K.wood,
          14,
          0.879
        )
      } else {
        b.rod([0.107, 0.456, 0.083], [-0.131, 0.294, 0.094], 0.021, 0.021, leather, K.wood, 6)
        b.box(-0.141, 0.286, 0.065, 0.116, 0.123, 0.125, 0xb96a39, K.wood, 0.021)
        b.ball(-0.146, 0.312, 0.126, 0.013, 0.018, 0.012, gold, K.metal)
      }
      if (!city) b.ball(0, 0.483, 0, 0.151, 0.054, 0.127, accent, K.plain, 12, 6, 0.19)
      if (!city) b.rod([0.066, 0.479, -0.05], [0.142, 0.353, -0.166], 0.039, 0.026, accent, K.cloth, 7)
      for (let j = 0; j < 2; j++)
        b.ball(0, 0.395 + j * 0.041, 0.117, 0.012, 0.013, 0.014, gold, K.metal, 6, 4)
      if (style === 3 || style === 7) {
        b.box(0, 0.36, -0.14, 0.211, 0.224, 0.128, 0x9b5a3e, K.wood, 0.026)
        b.rod([-0.106, 0.47, -0.17], [0.106, 0.47, -0.17], 0.047, 0.047, accent, K.cloth, 9)
      }
    })
    this.head = part(hips, mat, (b) => {
      b.ball(0, 0.013, 0, 0.205, 0.202, 0.189, skin, K.plain, 16, 10, 0.069)
      b.ball(0, 0.064, -0.061, 0.22, 0.21, 0.188, hair, K.plain, 14, 9, 0.16)
      for (let s of [-1, 1]) {
        b.ball(s * 0.196, 0, 0, 0.044, 0.052, 0.048, skin, K.plain)
        b.ball(s * 0.168, 0.063, 0.079, 0.049, 0.108, 0.046, hair, K.plain)
        b.ball(s * 0.076, 0.004, 0.178, 0.019, 0.031, 0.018, 0x382b32, K.plain, 8, 6)
        b.ball(s * 0.071, 0.016, 0.195, 0.0065, 0.007, 0.005, 0xfffdf5, K.plain, 6, 4)
        b.ball(s * 0.121, -0.041, 0.148, 0.039, 0.018, 0.014, blend(0xf76e64, skin, 0.43), K.bloom)
        if (dress) {
          for (let j = 0; j < 3; j++)
            b.ball(
              s * (0.174 + j * 0.006),
              -0.009 - j * 0.057,
              -0.067,
              0.071 - j * 0.009,
              0.064,
              0.068,
              hair,
              K.plain,
              8,
              5
            )
          b.ball(s * 0.188, -0.147, -0.066, 0.054, 0.021, 0.054, accent, K.cloth, 8, 5)
        }
      }
      for (let i = -3; i <= 3; i++) {
        let x = i * 0.051
        b.ball(
          x,
          0.129 - 0.175 * abs(x) + r(-0.014, 0.008),
          0.119 - 0.284 * abs(x),
          0.059,
          0.061,
          0.043,
          hair,
          K.plain,
          8,
          5
        )
      }
      b.rod([-0.02, -0.039, 0.181], [0, -0.05, 0.181], 0.005, 0.006, 0x8c403c, K.plain, 5)
      b.rod([0.02, -0.039, 0.181], [0, -0.05, 0.181], 0.005, 0.006, 0x8c403c, K.plain, 5)
      if (!city || hat === 0 || hat === 4) cap(b, hat, r, hair, cloth, accent)
      else if (hat % 2) {
        b.ball(0, 0.164, -0.021, 0.231, 0.134, 0.221, accent, K.cloth, 14, 8)
        b.ball(0.034, 0.152, 0.188, 0.181, 0.018, 0.131, accent, K.enamel, 11, 4)
        b.ball(0, 0.294, -0.012, 0.033, 0.022, 0.031, cloth, K.cloth)
      } else b.ball(0.111, 0.212, -0.116, 0.113, 0.119, 0.118, hair, K.plain, 11, 7)
    })
    this.head.position.set(0, 0.676, 0.016)
    this.legs = []
    this.arms = []
    for (let s of [-1, 1]) {
      let leg = part(hips, mat, (b) => {
        b.rod([0, 0, 0], [0, -0.167, 0], 0.055, 0.045, dress ? cream : 0x494760, K.plain, 8)
        b.ball(0, -0.185, 0.022, 0.065, 0.056, 0.094, boot, K.wood, 9, 6, 0.145)
        b.drum(0, -0.179, 0, 0.056, 0.061, 0.061, leather, K.wood, 8)
      })
      leg.position.set(0.076 * s, 0.238, 0)
      this.legs.push(leg)
      let arm = part(hips, mat, (b) => {
        b.rod([0, 0, 0], [s * 0.021, -0.158, 0.025], 0.071, 0.05, cloth, K.plain, 9)
        b.ball(0, 0, 0, 0.067, 0.065, 0.066, cloth, K.plain, 9, 5)
        b.rod([s * 0.019, -0.128, 0.023], [s * 0.023, -0.157, 0.024], 0.055, 0.055, cream, K.plain, 8)
        b.ball(s * 0.021, -0.192, 0.034, 0.052, 0.057, 0.051, skin, K.plain, 9, 5)
      })
      arm.position.set(0.136 * s, 0.442, 0)
      this.arms.push(arm)
    }
    const teacup = (this.cup = part(this.arms[0], mat, (b) => cup(b, 0, -0.023, 0.024)))
    teacup.visible = false
    group.scale.setScalar(this.scale)
    this.phase = r(0, 6)
    this.bearing = 0
    this.yLook = 0
  }
  pose(t, dt, kind, moving, angle, visible = 1, attention = 0, greet = false, travel = 0) {
    let wave = kind === 'wave',
      seat = kind === 'tea' || kind === 'sit' || kind === 'sail'
    const p = this.phase + this.id * 2.14
    if (moving) this.phase += (travel * PI) / 0.281
    this.swing = moving ? cos(p) : 0
    if (seat) this.shift = 0
    let cycle = sin(p),
      step = moving ? cycle : 0.0,
      rest = sin(t * 2.41 + this.id)
    const chat = smooth(0.06, 0.56, sin(t * 1.519 + this.id)),
      drink = kind === 'tea' ? smooth(0.39, 0.88, sin(t * 1.38 + this.id)) : 0
    this.obj.scale.setScalar(max(0.0001, visible * this.scale))
    this.bearing += turn(this.bearing, angle) * (1 - exp(-dt * 10.9))
    this.obj.rotation.y = this.bearing
    this.hips.position.y = seat
      ? 0.068 + 0.008 * rest
      : moving
        ? 0.018 * abs(this.swing) - 0.016
        : 0.006 * rest
    this.hips.rotation.z = moving ? step * 0.043 : sin(t * 1.33 + p) * 0.027
    this.hips.rotation.x = kind === 'sail' ? sin(t * 3.1) * 0.121 : moving ? 0.042 : drink * 0.084
    this.head.rotation.x =
      (seat ? -0.06 : 0.0) - (greet ? 0.221 : 0) + 0.041 * rest + 0.049 * chat + drink * 0.144
    this.yLook = lerp(this.yLook, attention, 1 - exp(-dt * 5.83))
    this.head.rotation.y = 0.133 * sin(t * 1.89 + this.id) + this.yLook
    this.head.rotation.z = seat ? 0.113 * sin(t * 1.49 + this.id) : 0.04 * cos(t * 1.351 + p)
    for (let i = 0; i < 2; i++) {
      let s = i === 0 ? -1 : 1,
        leg = this.legs[i],
        arm = this.arms[i]
      leg.position.y = 0.238
      leg.rotation.x = seat ? -1.221 + -s * 0.113 : step * s * 0.599
      leg.rotation.z = seat ? s * 0.124 : 0
      arm.rotation.x = -0.079 - step * s * 0.663
      arm.rotation.z = s * 0.144
      arm.rotation.y = 0
      if (seat) {
        arm.rotation.x = kind === 'sail' ? -1.098 + 0.369 * sin(t * 3.1) : -0.913 + 0.19 * chat
        if (i === 0 && kind === 'tea') {
          arm.rotation.x = -1.26 - drink * 0.833
          arm.rotation.y = 0.363 * drink
        }
        if (i === 1 && chat > 0.0) arm.rotation.z += 0.33 * chat
      }
      if ((greet || wave) && i === 1) {
        arm.rotation.z = 2.154 + 0.35 * sin(t * 8.61)
        arm.rotation.x = -0.28
      }
    }
    this.cup.position.set(-0.019, -0.228, 0.031)
    this.cup.visible = kind === 'tea'
    this.cup.rotation.x = -this.arms[0].rotation.x - drink * 0.47
  }
  // A tiny articulated gait. The swinging boot lifts while the planted boot
  // compensates for the hip roll and the changing height of the stone below.
  plant(treads, dt) {
    const scale = this.obj.scale.y
    if (scale < 0.55) return
    const { x, y, z } = this.obj.position
    const c = cos(this.bearing),
      s = sin(this.bearing)
    let avg = 0
    for (const leg of this.legs) {
      const a = leg.rotation.x + this.hips.rotation.x
      const left = leg.position.x * scale
      const forward = (0.022 * cos(a) - 0.185 * sin(a)) * scale
      const support = treads.at(x + c * left + s * forward, z - s * left + c * forward)
      const ground = clamp((support - y) / scale, -0.295, 0.295)
      avg += ground * 0.5
      // Lowest point of the tilted ellipsoid used for the shoe.
      const sole = Math.hypot(0.056 * cos(a), 0.094 * sin(a))
      const lift = max(0, -Math.sign(left) * this.swing) ** 2 * 0.056
      leg.position.y =
        ground + lift + sole + 0.185 * cos(a) + 0.022 * sin(a) - leg.position.x * sin(this.hips.rotation.z)
    }
    this.shift = lerp(this.shift ?? avg, avg, 1 - exp(-dt * 21))
    this.hips.position.y += this.shift
    for (const leg of this.legs) leg.position.y = clamp(leg.position.y - this.hips.position.y, 0.147, 0.331)
  }
  dispose() {
    dispose(this.obj)
  }
}
export function skiff(mat, city = false) {
  const o = new T.Group(),
    r = rng(891)
  const body = part(o, mat, (b) => {
    const n = 12,
      x = (i) => sin((i * PI) / n) ** 0.713 * 0.415,
      z = (i) => (i / n - 0.5) * 2.045,
      y = (i) => 0.301 + abs(i / n - 0.5) ** 3 * 1.01
    for (let i = 0; i < n; i++) {
      for (let s of [-1, 1]) {
        for (let j = 0; j < 3; j++) {
          const q = (i, j) => [x(i) * s * (0.66 + 0.112 * j), -0.063 + ((y(i) + 0.064) * j) / 3, z(i)]
          b.face(
            q(i, j),
            q(i + 1, j),
            q(i + 1, j + 1),
            q(i, j + 1),
            city ? [0x22415d, 0x478d9e, 0xf4e3be][j] : j === 1 ? 0x4a827e : j === 2 ? 0xbf734b : 0x734037,
            K.wood,
            v(s, 0.04, 0)
          )
        }
        b.rod([x(i) * s, y(i), z(i)], [x(i + 1) * s, y(i + 1), z(i + 1)], 0.036, 0.039, 0xf4bc76, K.wood, 6)
      }
      b.face(
        [-x(i), 0.07, z(i)],
        [x(i), 0.07, z(i)],
        [x(i + 1), 0.07, z(i + 1)],
        [-x(i + 1), 0.07, z(i + 1)],
        tint(0x935139, r(0.88, 1.1)),
        K.wood,
        v(0, 1, 0)
      )
    }
    for (let i of [4, 8]) b.box(0, 0.225, z(i), 0.723, 0.066, 0.213, 0xcf8952, K.wood)
    if (city) {
      for (const s of [-1, 1])
        for (const q of [-1, 1])
          b.rod(
            [s * 0.308, 0.239, q * 0.491 - 0.108],
            [s * 0.308, 1.224, q * 0.491 - 0.108],
            0.019,
            0.018,
            0x5f5247,
            K.wood
          )
      for (let j = 0; j < 7; j++) {
        const x = (j - 3) * 0.132,
          c = j % 2 ? 0xf9efd5 : 0x588f95
        b.box(x, 1.272 - 0.094 * (x / 0.5) ** 2, -0.123, 0.143, 0.046, 1.294, c, K.cloth)
      }
      b.box(0, 1.148, 0.507, 0.897, 0.087, 0.052, 0x436d6f, K.enamel)
      b.drum(0, 0.536, 0.81, 0.09, 0.077, 0.206, 0xffc260, K.beacon, 8)
    } else lantern(b, 0, 0.499, 0.81, 0.849)
    b.box(0.031, 0.203, 0.431, 0.271, 0.243, 0.269, 0xcf8647, K.wood, 0.026)
    for (let j = 0; j < 8; j++)
      b.ball(
        r(-0.103, 0.154),
        0.368,
        r(0.342, 0.53),
        0.059,
        0.066,
        0.054,
        r.pick([0xf28749, 0xf35e62, 0xffc448]),
        K.bloom
      )
  })
  const oars = []
  for (let s of [-1, 1]) {
    const paddle = part(o, mat, (b) => {
      b.rod([-0.284 * s, 0, 0], [0.561 * s, 0, 0], 0.022, 0.029, 0xc89253, K.wood, 7)
      b.ball(0.611 * s, 0, 0, 0.213, 0.036, 0.086, 0x9e5e3d, K.wood, 8, 5)
    })
    paddle.position.set(0.368 * s, 0.325, -0.081)
    oars.push(paddle)
  }
  const rider = new Person(mat, 8, 0.931, city)
  o.add(rider.obj)
  rider.obj.position.set(0, -0.041, -0.311)
  return { obj: o, rider, oars, body, city }
}
