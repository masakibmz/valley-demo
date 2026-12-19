import { roofHeight } from './themes'
import { PI, at, local, dist, rng } from './math'
import { Batch, K } from './mesh'
import { lettering } from './lettering'
import { noren } from './city'
import { wheel } from './landmarks'

const steel = 0x445665,
  metal = 0x84969a,
  red = 0xcf4236,
  ceramic = 0xfff6e3,
  wood = 0x9e6241
function vending(b, r, id) {
  const col = [0xf1efdc, 0xc84539, 0x497799][id % 3]
  for (let s of [-1, 1]) b.box(s * 0.358, 0.063, 0, 0.144, 0.154, 0.512, steel, K.metal, 0.012)
  b.box(0, 0.894, 0, 0.981, 1.633, 0.612, col, K.enamel, 0.043)
  b.box(0, 1.231, 0.318, 0.888, 0.766, 0.059, steel, K.enamel, 0.023)
  b.box(0, 1.253, 0.346, 0.841, 0.681, 0.012, 0xf4ffec, K.beacon)
  for (let j = 0; j < 3; j++) {
    const y = 1.005 + j * 0.214
    b.box(0, y - 0.053, 0.364, 0.839, 0.061, 0.076, 0xeae7da, K.enamel)
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 0.113,
        h = 0.101 + 0.025 * (i % 2),
        label = r.pick([0x548c8f, 0xd73e2a, 0x326583, 0xd38f40, 0x7aa450, 0xc27f9b, 0xffefb9])
      b.drum(x, y - 0.018, 0.388, 0.034, 0.031, h, label, K.enamel, 7)
      b.drum(x, y + 0.029, 0.388, 0.035, 0.035, 0.023, 0xfff5cd, K.enamel, 7)
      b.drum(x, y - 0.016 + h, 0.387, 0.025, 0.019, 0.018, 0xf2ece5, K.enamel, 6)
      b.ball(x, y - 0.057, 0.412, 0.026, 0.011, 0.01, j === 0 ? 0xffb445 : 0x508aaa, K.beacon, 6, 3)
    }
  }
  b.box(-0.082, 0.335, 0.307, 0.642, 0.179, 0.036, steel, K.enamel, 0.016)
  b.box(-0.082, 0.362, 0.334, 0.571, 0.087, 0.025, 0x26333a, K.enamel)
  b.box(0.267, 0.655, 0.323, 0.229, 0.291, 0.077, steel, K.enamel, 0.013)
  b.box(0.265, 0.722, 0.364, 0.138, 0.039, 0.015, 0x9ecb6a, K.beacon)
  b.rod([0.328, 0.613, 0.35], [0.328, 0.613, 0.383], 0.035, 0.036, 0xf1b384, K.metal)
  b.box(0.223, 0.613, 0.374, 0.084, 0.011, 0.014, metal, K.metal)
  lettering(b, 28, -0.172, 0.686, 0.328, 0.398, 0.173, null)
  b.local(0.5, 0.954, 0, PI / 2, () => lettering(b, 27, 0, 0, 0.013, 0.421, 0.163, null))
}
function bus(b) {
  const c = 0x3c827d
  for (const s of [-1, 1]) {
    b.box(s * 0.723, 0.158, 0, 0.082, 0.411, 0.381, steel, K.enamel, 0.023)
    b.box(0.788 * s, 0.965, -0.228, 0.072, 1.987, 0.074, c, K.enamel)
  }
  for (let j = 0; j < 3; j++)
    b.box(0, 0.331, 0.123 * j - 0.111, 1.716, 0.062, 0.115, 0xc68a53, K.wood, 0.012)
  for (let j = 0; j < 2; j++) b.box(0, 0.536 + 0.133 * j, -0.156, 1.728, 0.113, 0.052, wood, K.wood, 0.013)
  b.box(0, 1.828, -0.219, 1.953, 0.167, 0.087, c, K.enamel)
  b.local(0, 1.956, 0.038, 0, () => b.box(0, 0, 0, 2.141, 0.084, 0.941, c, K.enamel, 0.026), 0, 0.141)
  b.box(0, 1.264, -0.216, 1.443, 0.788, 0.037, 0xaacece, K.enamel)
  b.box(-0.451, 1.25, -0.175, 0.326, 0.541, 0.046, ceramic, K.enamel)
  for (let i = 0; i < 6; i++) b.box(-0.452, 1.379 - 0.062 * i, -0.146, 0.235, 0.014, 0.021, steel, K.enamel)
  b.drum(1.219, 0, 0, 0.171, 0.156, 0.103, 0x7a8588, K.stone)
  b.drum(1.219, 0, 0, 0.041, 0.037, 1.712, c, K.enamel)
  b.rod([1.219, 1.686, -0.041], [1.219, 1.686, 0.059], 0.281, 0.281, c, K.enamel, 21)
  b.rod([1.219, 1.686, 0.06], [1.219, 1.686, 0.072], 0.234, 0.234, ceramic, K.beacon, 21)
  lettering(b, 7, 1.219, 1.681, 0.084, 0.439, 0.162, null)
  b.box(1.219, 1.031, 0.021, 0.312, 0.579, 0.065, ceramic, K.enamel, 0.016)
  for (let i = 0; i < 5; i++) b.box(1.218, 1.168 - i * 0.068, 0.056, 0.209, 0.015, 0.022, steel, K.enamel)
}
function pole(b) {
  b.drum(0, -0.267, 0, 0.108, 0.069, 4.761, 0xa49e94, K.stone, 12)
  for (let i = 0; i < 5; i++)
    b.drum(0, 0.129 + i * 0.133, 0, 0.116, 0.114, 0.13, i % 2 ? 0xf7b935 : steel, K.enamel, 9)
  for (const y of [4.311, 3.762]) {
    b.box(0, y, 0, 0.112, 0.091, 1.12, metal, K.enamel)
    for (const x of [-1, 1]) b.drum(0, y + 0.047, x * 0.419, 0.065, 0.061, 0.154, ceramic, K.enamel, 8)
  }
  b.drum(0.206, 2.873, 0, 0.168, 0.171, 0.576, 0xb5b0a2, K.enamel, 12)
  for (let j = 0; j < 4; j++) b.drum(0.206, 2.94 + 0.123 * j, 0, 0.184, 0.184, 0.019, metal, K.enamel)
  b.rod([0, 2.541, 0], [0, 2.854, 0.756], 0.03, 0.027, steel, K.metal)
  b.box(0, 2.822, 0.719, 0.203, 0.084, 0.484, 0xffefb1, K.beacon, 0.026)
  b.box(0, 2.886, 0.719, 0.218, 0.064, 0.51, steel, K.enamel, 0.021)
  b.box(0, 1.267, 0.086, 0.144, 0.514, 0.033, 0x33837b, K.enamel)
  for (let j = 0; j < 4; j++) b.box(0, 1.403 - j * 0.086, 0.113, 0.067, 0.034, 0.012, ceramic, K.plain)
}
function streetlamp(b) {
  b.drum(0, -0.219, 0, 0.106, 0.083, 0.556, steel, K.enamel, 8)
  b.drum(0, 0.079, 0, 0.047, 0.035, 1.919, steel, K.enamel, 8)
  b.box(0, 1.956, 0.163, 0.06, 0.048, 0.533, steel, K.enamel)
  b.rod([0, 1.676, 0], [0, 1.951, 0.268], 0.018, 0.016, steel, K.metal)
  b.drum(0, 1.896, 0.373, 0.036, 0.031, 0.136, steel, K.enamel)
  b.drum(0, 1.801, 0.373, 0.203, 0.046, 0.119, 0x427a73, K.enamel, 12)
  b.ball(0, 1.744, 0.373, 0.133, 0.152, 0.127, 0xffdc94, K.beacon, 10, 6)
  b.drum(0, 1.576, 0.373, 0.047, 0.064, 0.042, 0xad7739, K.enamel)
}
function stall(b, r) {
  for (const s of [-1, 1]) {
    wheel(b, -0.437, 0.244, s * 0.369, 0.224, steel, 0.024)
    b.box(s * 0.742, 0.959, -0.217, 0.059, 1.702, 0.072, wood, K.wood)
    b.box(s * 0.739, 0.91, 0.313, 0.065, 1.686, 0.072, wood, K.wood)
  }
  b.box(0, 0.471, 0, 1.477, 0.498, 0.683, wood, K.wood, 0.016)
  b.box(0, 0.738, 0.067, 1.734, 0.083, 0.939, 0xd29559, K.wood, 0.012)
  b.local(
    0,
    1.822,
    0.082,
    0,
    () => b.box(0, 0, 0, 1.964, 0.084, 1.143, 0x884435, K.enamel, 0.017),
    0,
    0.127
  )
  b.box(0, 1.174, -0.287, 1.392, 0.799, 0.059, 0xf5c570, K.beacon)
  b.box(0.176, 0.826, 0.049, 0.806, 0.087, 0.457, 0x79685d, K.enamel)
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 2; j++)
      b.ball(
        -0.137 + 0.149 * i,
        0.887,
        j * 0.162,
        0.072,
        0.048,
        0.067,
        r.pick([0xdf8845, 0xffdf90, 0xfff4ca]),
        K.plain
      )
  for (const x of [-0.551, -0.369]) b.drum(x, 0.776, 0.125, 0.08, 0.123, 0.111, 0xf3dabb, K.enamel, 9)
  b.local(0, 0, 0, 0, () => noren(b, 1.414, 1.681, 0.531, 0x97432e, 6))
  b.lathe(
    0.844,
    1.132,
    0.479,
    [
      [0, 0.081],
      [0.102, 0.136],
      [0.246, 0.142],
      [0.351, 0.117],
      [0.434, 0.082],
    ],
    0xff5e26,
    K.beacon,
    10
  )
  b.drum(0.844, 1.559, 0.479, 0.057, 0.046, 0.199, steel, K.metal)
  for (const s of [-1, 1]) {
    b.drum(s * 0.489, -0.037, 0.893, 0.061, 0.052, 0.363, steel, K.enamel)
    b.drum(s * 0.489, 0.309, 0.893, 0.19, 0.193, 0.072, 0xc14936, K.wood)
  }
}
function cycle(b) {
  const c = 0x40928c
  for (const s of [-1, 1]) {
    wheel(b, 0.453 * s, 0.326, 0, 0.294, steel, 0.018, 11)
    b.rod([0.443 * s, 0.339, 0], [0.309 * s, 0.754, 0], 0.023, 0.025, c, K.metal)
    b.rod([0.439 * s, 0.339, 0], [-0.056, 0.279, 0], 0.018, 0.019, c, K.metal)
    b.rod([-0.056, 0.279, 0], [0.31 * s, 0.696, 0], 0.019, 0.022, c, K.metal)
  }
  b.rod([-0.308, 0.621, 0], [0.324, 0.621, 0], 0.022, 0.022, c, K.metal)
  b.rod([0.306, 0.674, 0], [0.261, 0.941, 0], 0.017, 0.016, metal, K.metal)
  b.rod([0.255, 0.928, -0.179], [0.255, 0.928, 0.18], 0.017, 0.017, steel, K.metal)
  b.ball(-0.294, 0.767, 0, 0.132, 0.036, 0.068, wood, K.wood)
  b.box(0.467, 0.778, 0.015, 0.241, 0.155, 0.244, 0xb59c75, K.wood, 0.012)
  for (let k = 0; k < 3; k++) b.box(0.468, 0.728 + k * 0.045, 0.017, 0.246, 0.015, 0.247, 0xd5af7c, K.wood)
  b.rod([-0.055, 0.283, -0.052], [-0.055, 0.283, 0.052], 0.074, 0.074, metal, K.metal, 10)
  b.rod([-0.148, 0.333, 0], [-0.142, 0.005, 0.171], 0.012, 0.012, steel, K.metal)
}
export function streetside(b, r, o) {
  switch (o.type) {
    case 'vending':
      vending(b, r, o.id)
      break
    case 'bus':
      bus(b)
      break
    case 'pole':
      pole(b)
      break
    case 'streetlamp':
      streetlamp(b)
      break
    case 'stall':
      stall(b, r)
      break
    case 'bicycle':
      cycle(b)
      break
    case 'post':
      b.drum(0, -0.074, 0, 0.141, 0.124, 0.674, steel, K.enamel)
      b.lathe(
        0,
        0.442,
        0,
        [
          [0, 0.198],
          [0.052, 0.222],
          [0.079, 0.206],
          [0.739, 0.206],
          [0.776, 0.269],
          [0.832, 0.262],
          [0.908, 0.146],
          [0.919, 0],
        ],
        red,
        K.enamel,
        20
      )
      b.box(0, 1.059, 0.199, 0.301, 0.073, 0.068, 0x4a2928, K.enamel)
      b.box(0, 1.116, 0.219, 0.341, 0.033, 0.093, red, K.enamel)
      b.box(0, 0.936, 0.219, 0.107, 0.026, 0.016, ceramic)
      b.box(0, 0.905, 0.219, 0.107, 0.014, 0.016, ceramic)
      b.box(0, 0.862, 0.219, 0.017, 0.077, 0.016, ceramic)
      lettering(b, 21, 0, 0.704, 0.219, 0.222, 0.086, null)
      break
  }
}
// Only link nearby poles along a lane. Sag is proportional to the span.
export function cables(mat, map, field) {
  const poles = map.props.filter((p) => p.type === 'pole' && field.at(p.x, p.z) > 0.034)
  if (poles.length < 2) return null
  const b = new Batch(),
    r = rng(219)
  const used = new Map()
  for (let i = 0; i < poles.length; i++) {
    const a = poles[i]
    const b0 = poles
      .slice(i + 1)
      .filter((q) => dist(a, q) < 10.43 && dist(a, q) > 1.37)
      .sort((u, w) => dist(a, u) - dist(a, w))[0]
    if (!b0) continue
    if ((used.get(b0.id) || 0) > 1) continue
    used.set(b0.id, (used.get(b0.id) || 0) + 1)
    for (const j of [-1, 0, 1]) {
      const anchor = (p) => ({ ...at(p, 0, j * 0.417), y: field.at(p.x, p.z) + (j ? 4.476 : 3.79) })
      const p = anchor(a),
        q = anchor(b0),
        sag = dist(p, q) * r(0.031, 0.057)
      const pt = (k) => [
        p.x + (q.x - p.x) * k,
        p.y + (q.y - p.y) * k - 4 * sag * k * (1 - k),
        p.z + (q.z - p.z) * k,
      ]
      let blocked = false
      for (let s = 0; s <= 18; s++) {
        const [x, y, z] = pt(s / 18)
        if (
          map.buildings.some((o) => {
            const u = local(o, x, z)
            return (
              Math.abs(u.x) < o.w * 0.5 + 0.22 &&
              Math.abs(u.z) < o.d * 0.5 + 0.28 &&
              field.at(o.x, o.z) + o.h + roofHeight(o) + 0.194 > y
            )
          })
        ) {
          blocked = true
          break
        }
      }
      if (blocked) continue
      for (let s = 0; s < 12; s++)
        b.rod(pt(s / 12), pt((s + 1) / 12), 0.009, 0.009, 0x3b3d4a, K.enamel, 4, false)
    }
  }
  return b.n ? b.mesh(mat) : null
}
