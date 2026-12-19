import { riverWalls } from './streetscape'
import {
  T,
  v,
  lerp,
  clamp,
  smooth,
  rng,
  noise,
  hash,
  tint,
  blend,
  sin,
  cos,
  sqrt,
  round,
  PI,
  tau,
  hypot,
  max,
  min,
  abs,
} from './math'
import { K, Batch } from './mesh'
import { stream, CELLS, STEP, HALF } from './valley'
export const foliage = {
  ginkgo: [0xae7330, 0xe2aa25, 0xffd356, 0xffef8d],
  avenue: [0x255148, 0x387359, 0x619749, 0x9ec55e],
  cherry: [0xb04864, 0xf08296, 0xffb3b5, 0xffd4c6],
  maple: [0xa84626, 0xe06934, 0xf9a448, 0xffcc65],
  lime: [0x366347, 0x72a54e, 0xa2c856, 0xc6de70],
  sage: [0x274f46, 0x49865a, 0x7aab65, 0xa0c277],
  pine: [0x1c4547, 0x346959, 0x528e71, 0x83ad6c],
  willow: [0x25604d, 0x47986e, 0x81b870, 0xb9d57c],
  plum: [0x6a3d60, 0xba6576, 0xe68a8c, 0xffad94],
}
function card(b, x, y, z, dx, dy, dz, col, h, w) {
  let m = b.n
  b.vertex(x, y, z, dx, dy, dz, col, K.leaflet, -w, -h)
  b.vertex(x, y, z, dx, dy, dz, col, K.leaflet, w, -h)
  b.vertex(x, y, z, dx, dy, dz, col, K.leaflet, w, h)
  b.vertex(x, y, z, dx, dy, dz, col, K.leaflet, -w, h)
  b.connect(m, m + 1, m + 2, m + 3)
}
function tone(pal, t) {
  return t < 0.5
    ? blend(pal[0], pal[1], t * 2)
    : t < 0.85
      ? blend(pal[1], pal[2], (t - 0.5) / 0.35)
      : blend(pal[2], pal[3], (t - 0.85) / 0.15)
}
function crown(b, r, pal, x, y, z, rx, ry, rz, light, count, small = false) {
  const c = tone(pal, clamp(light))
  b.ball(
    x,
    y,
    z,
    rx * 0.91,
    ry * 0.914,
    rz * 0.91,
    tint(c, 0.986),
    K.leaf,
    count > 60 ? 9 : 6,
    count > 60 ? 6 : 4,
    0.32
  )
  const f = small ? 0.8 : 1
  for (let j = 0; j < count; j++) {
    let a = 2.399963 * j + light * 7,
      fraction = ((j + r(0.0, 0.998)) / count) * 2 - 1
    let u = sqrt(1 - fraction * fraction),
      dx = u * cos(a),
      dz = u * sin(a),
      dy = fraction
    const rad = 0.958 + 0.057 * sin(a * 4 + dy * 1.1) + r(-0.048, 0.071)
    const px = x + rx * dx * rad,
      py = y + ry * dy * rad,
      pz = z + rz * dz * rad
    const value = clamp(light + dy * 0.164 + dx * 0.038 + r(-0.058, 0.082) - 0.026)
    const color = tint(tone(pal, value), r(0.917, 1.061))
    const scale = r(0.78, 1.36) * max(0.057, (rx + ry + rz) * 0.31) * f
    let R = scale * (count > 100 ? 0.224 : count > 55 ? 0.297 : 0.428)
    card(b, px, py, pz, dx, dy + 0.26, dz, color, R * r(0.79, 1.17), R * r(0.89, 1.14))
    if (count > 66 && j % 2 === 0) {
      let off = R * r(0.31, 1.34)
      card(
        b,
        px + dx * off,
        py + dy * off,
        pz + dz * off,
        dx,
        dy + 0.356,
        dz,
        tint(color, r(0.961, 1.18)),
        R * 0.545,
        R * 0.433
      )
    }
  }
}
function wood(b, r, x, z, size, h, _pine) {
  const bark = 0x795540,
    twist = r(-0.09, 0.09)
  let p = v(x, -0.19, z),
    pt = []
  for (let j = 0; j < 4; j++) {
    const next = v(
      x + size * r(-0.093, 0.103) + j * twist * 0.36,
      ((j + 0.79) * h) / 4,
      z + size * r(-0.066, 0.088)
    )
    b.rod(
      p,
      next,
      (j === 0 ? 0.27 : 0.174 - j * 0.023) * size,
      (0.16 - j * 0.028) * size,
      tint(bark, r(0.816, 1.032)),
      K.bark,
      7,
      false
    )
    p = next
    pt.push(p)
  }
  for (let i = 0; i < 5; i++) {
    let a = (tau * i) / 5
    b.rod(
      [x, 0.27, z],
      [x + cos(a) * 0.526 * size, -0.038, z + sin(a) * 0.478 * size],
      0.139 * size,
      0.035 * size,
      bark,
      K.bark,
      5,
      false
    )
  }
  return pt
}
function deciduous(b, r, type, s, lod) {
  const pal = foliage[type] || foliage.sage,
    tall = type === 'pine' || type === 'sage',
    z = 0,
    x = 0
  const H = r(2.21, 2.68) * s,
    leg = wood(b, r, x, z, s, H, false)
  const high = type === 'cherry' ? 1.035 : tall ? 1.316 : 1.139
  const crownSize = r(0.91, 1.082) * s * (type === 'avenue' ? 0.649 : type === 'ginkgo' ? 0.804 : 1)
  let spin = r(0, tau)
  const count = lod === 0 ? 11 : lod === 1 ? 8 : 5
  for (let j = 0; j < count; j++) {
    const p = j / count,
      a = spin + j * 2.39996
    let sx = cos(a),
      sz = sin(a)
    let d = (j === count - 1 ? 0.0 : 1 - p * 0.48) * crownSize * r(0.721, 1.46)
    let x1 = x + d * sx,
      z1 = z + d * sz,
      y = H * (0.748 + 0.56 * p) + r(-0.31, 0.31) * s
    const legpt = leg[(j % 2) + 1]
    let fork = legpt.clone().lerp(v(x1, y, z1), 0.633)
    fork.y -= 0.188 * s
    if (lod < 2) {
      b.rod(legpt, fork, 0.113 * s, 0.057 * s, 0x765141, K.bark, 6, false)
      b.rod(fork, [x1, y, z1], 0.066 * s, 0.026 * s, 0x79574c, K.bark, 5, false)
      b.rod(
        fork,
        [x1 + 0.32 * s * sz, y + 0.19 * s, z1 - 0.32 * s * sx],
        0.046 * s,
        0.013 * s,
        0x695042,
        K.bark,
        5,
        false
      )
    }
    const scale = crownSize * r(0.54, 0.924) * (lod === 2 ? 1.33 : 1)
    const weight = r(0.378, 0.539) + 0.252 * p
    crown(
      b,
      r,
      pal,
      x1,
      y,
      z1,
      scale * 1.04,
      scale * high,
      scale,
      weight,
      lod === 0 ? 133 : lod === 1 ? 56 : 22
    )
  }
}
function fir(b, r, s, lod) {
  const pal = foliage.pine,
    toneShift = r(-0.08, 0.12),
    h = s * r(4.57, 6.48),
    width = r(0.887, 1.375) * s
  b.rod([0, -0.34, 0], [0, h, 0], 0.156 * s, 0.023 * s, 0x694637, K.bark, 6)
  const n = lod === 0 ? 10 : lod === 1 ? 8 : 7
  for (let i = 0; i < n; i++) {
    const u = i / n,
      cy = lerp(0.144, 0.984, u) * h
    const R = width * (1 - u * 0.856) * (0.73 + smooth(0, 3, i) * 0.291)
    const c = tone(pal, clamp(0.278 + u * 0.355 + toneShift))
    const k = lod === 2 ? 8 : 11
    for (let j = 0; j < k; j++) {
      const a = (tau * j) / k + i * 2.3311,
        B = a + tau / k
      const rad = r(0.812, 1.17) * R,
        dh = (0.111 + 0.02 * r()) * h
      const x1 = cos(a) * rad,
        z1 = sin(a) * rad
      const y1 = cy + r(-0.21, 0.14) * s
      const x2 = cos(B) * R,
        z2 = sin(B) * R
      b.face(
        [x1, y1, z1],
        [(x1 + x2) * 0.29, cy + dh * 0.74, (z1 + z2) * 0.29],
        [x2, cy, z2],
        null,
        tint(c, r(0.918, 1.125)),
        K.leaf,
        v(cos(a), 0.39, sin(a))
      )
      if (lod < 2) {
        const scale = R * r(0.28, 0.43)
        const col = tint(c, r(1.01, 1.129))
        b.face(
          [x1, y1 - 0.167, z1],
          [x1 * 0.5 + z1 * 0.209, cy + 0.139, z1 * 0.5 - x1 * 0.209],
          [0, cy + dh, 0],
          [x1 * 0.5 - z1 * 0.209, cy + 0.13, z1 * 0.5 + x1 * 0.209],
          col,
          K.leaf,
          v(cos(a), 0.518, sin(a))
        )
        card(b, x1 * 0.69, cy + 0.121 * s, z1 * 0.69, cos(a), 0.41, sin(a), col, scale * 1.19, scale * 0.91)
      }
      for (let m = 0; m < (lod === 0 ? 5 : lod === 1 ? 4 : 3); m++) {
        const off = r(0.558, 1.07),
          d = R * r(0.141, 0.289) + 0.051
        card(
          b,
          x1 * off + r(-0.075, 0.083),
          y1 + (1 - off) * dh + 0.04,
          z1 * off + r(-0.069, 0.091),
          cos(a),
          0.488,
          sin(a),
          tint(c, r(0.848, 1.274)),
          d * 1.619,
          d * 0.876
        )
      }
    }
    b.drum(0, cy, 0, R * 0.583, 0.009, dhCap(i, n, h), c, K.leaf, 10)
  }
}
function dhCap(i, n, h) {
  return (i === n - 1 ? 0.165 : 0.183) * h
}
export function treeMesh(mat, o, lod = 0) {
  const b = new Batch(lod > 0 ? 1060 : 8614),
    r = rng(o.id * 641 + 35)
  if (o.type === 'hydrangea') {
    const petals = r.pick([
      [0x565aa5, 0x7682d2, 0xa9b2ff, 0xcadfff],
      [0x875091, 0xb773c6, 0xd69be8, 0xffddff],
      [0x4868b1, 0x698fd9, 0x7fc9e6, 0xb9e4ec],
    ])
    for (let j = 0; j < 7; j++) {
      const a = j * 2.399,
        d = j === 0 ? 0 : r(0.171, 0.389),
        h = r(0.396, 0.659)
      const x = cos(a) * d,
        z = sin(a) * d
      crown(b, r, foliage.avenue, x, h * 0.48, z, 0.287, 0.302, 0.269, 0.539, 22)
      crown(b, r, petals, x, h, z, 0.164, 0.143, 0.175, r(0.452, 0.779), 26, true)
      for (let k = 0; k < 10; k++) {
        const dx = sin(k * 2.37) * 0.128,
          dz = cos(k * 2.37) * 0.118
        b.ball(
          x + dx,
          h + 0.063 + 0.051 * sin(k * 1.146),
          z + dz,
          0.054,
          0.049,
          0.053,
          r.pick(petals.slice(1)),
          K.bloom,
          5,
          3
        )
      }
    }
  } else if (o.type === 'flowers' || o.type === 'bush') {
    for (let j = 0; j < 6; j++) {
      const x = r(-0.466, 0.46),
        z = r(-0.44, 0.459),
        rad = r(0.19, 0.43)
      crown(b, r, foliage.lime, x, 0.176, z, rad, rad * 1.03, rad, 0.49, 26)
    }
    for (let j = 0; j < 49; j++) {
      const a = r(0, tau),
        rad = r(0.159, 0.821)
      stalk(
        b,
        r,
        cos(a) * rad,
        0,
        sin(a) * rad,
        r(0.429, 0.887),
        r.pick([0xe687c2, 0xffb47a, 0xffeaad, 0xf47869, 0xaf93ff]),
        true
      )
    }
  } else if (o.type === 'pine') fir(b, r, 1, lod)
  else deciduous(b, r, o.type, 1, lod)
  const t = b.mesh(mat)
  t.rotation.y = r(0, tau)
  t.scale.setScalar(o.s || 1)
  return t
}
export function stalk(b, r, x, y, z, h, c, tall = false) {
  const f = r(-0.19, 0.19) * h,
    q = r(-0.17, 0.17) * h
  const tip = v(x + f, y + h, z + q)
  b.rod([x, y, z], tip, 0.012, 0.008, 0x739043, K.leaf, 4, false)
  for (let j = 0; j < 3; j++) {
    let a = j * 2.4 + f * 5,
      dx = cos(a) * h * 0.38,
      dz = sin(a) * h * 0.38
    b.face(
      [x, y, z],
      [x + dx * 0.4 + dz * 0.25, y + h * 0.28, z + dz * 0.4 - dx * 0.25],
      [x + dx, y + h * 0.6, z + dz],
      [x + dx * 0.4 - dz * 0.25, y + h * 0.32, z + dz * 0.4 + dx * 0.25],
      0x6f9a3f,
      K.leaf,
      v(dx, 0.35, dz)
    )
  }
  if (tall) {
    for (let j = 0; j < 5; j++) {
      const s = 0.059 - 0.005 * j
      b.ball(
        tip.x + sin(j * 2.3) * s * 0.4,
        tip.y - h * 0.32 + j * 0.083 * h,
        tip.z + cos(j * 2.3) * s * 0.4,
        s,
        s * 1.36,
        s,
        tint(c, 0.861 + j * 0.055),
        K.bloom,
        5,
        3
      )
    }
  } else {
    for (let j = 0; j < 5; j++) {
      const a = (j * tau) / 5
      b.ball(tip.x + cos(a) * 0.041, tip.y, tip.z + sin(a) * 0.041, 0.038, 0.024, 0.038, c, K.bloom, 5, 3)
    }
    b.ball(tip.x, tip.y + 0.013, tip.z, 0.03, 0.028, 0.03, 0xf5a02d, K.bloom, 6, 3)
  }
}
export function grassLand(scene, mat) {
  const r = rng(54)
  const group = new T.Group()
  for (let k = -3; k < 3; k++)
    for (let m = -3; m < 3; m++) {
      const b = new Batch(24576),
        xx = k * 8,
        zz = m * 8
      const far = hypot(xx + 4, zz + 4) > 15.1
      const amount = far ? 1450 : 4610
      for (let i = 0; i < amount; i++) {
        let x = xx + r(0, 8),
          z = zz + r(0, 8)
        let dens = noise(x * 0.489 + 39, z * 0.489 + 14),
          rug = noise(x * 1.787, z * 1.746)
        let color = blend(0x6caa49, 0xd4db6b, clamp(dens * 0.58 + rug * 0.37 + r(-0.245, 0.215)))
        let h = (0.088 + dens * 0.16 + rug * 0.074) * r(0.731, 1.182)
        let n = far ? 2 : 3
        for (let j = 0; j < n; j++) {
          let a = r(0, 6.28),
            dx = cos(a),
            dz = sin(a),
            px = x + dx * 0.039,
            pz = z + dz * 0.039,
            lean = r(0.025, 0.124)
          let y = h * r(0.521, 1.07),
            w = r(0.016, 0.035)
          let c = tint(color, r(0.901, 1.135)),
            idx = b.n
          let nx = dx * 0.44,
            nz = dz * 0.44
          b.vertex(px - dz * w, -0.01, pz + dx * w, nx, 0.69, nz, tint(c, 0.713), K.grass, px, pz)
          b.vertex(px + dz * w, -0.01, pz - dx * w, nx, 0.69, nz, tint(c, 0.742), K.grass, px, pz)
          b.vertex(px + dx * lean + 0.024, y, pz + dz * lean, nx, 0.86, nz, tint(c, 1.122), K.grass, px, pz)
          b.tri(idx, idx + 1, idx + 2)
        }
        if (!far && r() < 0.071 && noise(x * 0.896 + 64, z * 0.867 + 32) > 0.445) {
          const c = r.pick([0xffedb1, 0xfff8e5, 0xffca55, 0xf49276, 0xf8ffff, 0xffd03d, 0xffab96])
          const t = h + 0.064,
            rad = r(0.028, 0.056)
          b.use(K.grassflower, x, z)
          const angle = hash(i, k * 81 + m) * tau
          const tx = x + 0.031 * cos(angle),
            tz = z + 0.031 * sin(angle)
          const stem = 0x719338
          b.face(
            [x - 0.007, 0.0, z],
            [x + 0.007, 0.0, z],
            [tx + 0.005, t, tz],
            [tx - 0.005, t, tz],
            stem,
            K.grassflower,
            v(0.25, 0.48, 0.61)
          )
          b.face(
            [x, 0.0, z - 0.007],
            [x, 0.0, z + 0.007],
            [tx, t, tz + 0.005],
            [tx, t, tz - 0.005],
            stem,
            K.grassflower,
            v(0.54, 0.43, 0.21)
          )
          if (rad < 0.036) b.ball(tx, t, tz, rad, 0.96 * rad, rad, c, K.grassflower, 5, 3)
          else {
            // A five-petal buttercup, with a tiny saffron heart, on a flexible stem.
            const R = rad * 1.26
            for (let j = 0; j < 5; j++) {
              const a = angle + j * 1.25664,
                C = cos(a) * R,
                S = sin(a) * R
              const edge = (l, w, h) => [tx + C * l + S * w, t + R * h - S * 0.31, tz + S * l - C * w]
              b.face(
                [tx, t, tz],
                edge(0.66, -0.41, 0.033),
                edge(1.07, 0, 0.38),
                edge(0.66, 0.41, 0.175),
                c,
                K.grassflower,
                v(-C * 4, 1, 0.43 - S * 3)
              )
            }
            b.ball(tx, t + 0.012, tz, rad * 0.438, rad * 0.355, rad * 0.438, 0xffac25, K.grassflower, 5, 3)
          }
          b.use()
        }
      }
      const o = b.mesh(mat)
      o.userData.noShade = true
      o.userData.cheapMirror = true
      o.userData.far = far
      o.geometry.boundingSphere.radius += 6
      group.add(o)
    }
  scene.add(group)
  return group
}
// The forest outside the clearing is grouped by variety so hundreds of trees share a few draw calls.
export function woodland(scene, mat, field, blank) {
  const r = rng(87301),
    buckets = {},
    woods = new T.Group()
  const kinds = [
    'sage',
    'sage',
    'pine',
    'willow',
    'pine',
    'lime',
    'pine',
    'maple',
    'plum',
    'sage',
    'pine',
    'cherry',
  ]
  for (let i = 0; i < 630; i++) {
    let a = r(0, tau),
      R = r(10.73, 32.93),
      x = cos(a) * R,
      z = sin(a) * R
    const rad = hypot(x, z * 1.22)
    if (
      abs(x) > 28.6 ||
      abs(z) > 28.6 ||
      abs(x - stream(z)) < 2.38 ||
      (rad < 12.52 && z > -9) ||
      (blank && rad < 16) ||
      (field.theme === 'harukawa' &&
        ((abs(x) < 17.36 && abs(z) < 17.79) ||
          abs(z + 16.922) < 1.71 ||
          (!blank &&
            ((abs(x) > 18.36 && abs(x) < 21.27) || abs(z + 20.392) < 1.393 || abs(z - 21.573) < 1.679))))
    )
      continue
    if (!blank && z < -8 && z > -12 && x > -2 && x < 8) continue
    let j = r.int(0, kinds.length - 1)
    if (rad > 19 && r() < 0.25) j = 2
    const type = kinds[j],
      key = j + (rad > 18 ? 100 : 0)
    let s = r(0.721, 1.638) * (rad > 22 ? 1.12 : 1)
    if (z > 4 && rad < 16) s *= 0.763
    ;(buckets[key] ??= []).push({ x, z, s, type, a: r(0, tau) })
  }
  if (!blank && field.theme !== 'harukawa')
    for (let j = 0; j < 19; j++) {
      const x = 0.714 + sin(j * 3.454) * 1.714,
        z = 18.47 + j * 0.334
      const key = j % 2 ? 100 : 102
      ;(buckets[key] ??= []).push({
        x,
        z,
        type: j % 2 ? 'sage' : 'pine',
        s: 0.696 + 0.436 * noise(x, z),
        a: j,
      })
    }
  for (let j in buckets) {
    const set = buckets[j],
      o = treeMesh(mat, { id: 751 + Number(j), type: set[0].type }, Number(j) >= 100 ? 2 : 1)
    const m = new T.InstancedMesh(o.geometry, mat, set.length)
    m.userData.plants = set
    m.userData.far = Number(j) >= 100
    m.userData.cheapMirror = true
    woods.add(m)
  }
  placeWoods(woods, field)
  scene.add(woods)
  return woods
}
export function placeWoods(woods, field) {
  const d = new T.Object3D()
  for (const m of woods.children) {
    const set = m.userData.plants
    for (let j = 0; j < set.length; j++) {
      const { x, z, s, a } = set[j],
        y = field.at(x, z)
      const id = field.index(x, z)
      let visible = y > 0.26 && field.data[id * 4 + 2] < 60 && field.data[id * 4 + 3] < 120
      d.position.set(x, y - 0.183, z)
      d.rotation.y = a
      d.scale.setScalar(visible ? s : 0.00001)
      d.updateMatrix()
      m.setMatrixAt(j, d.matrix)
      if (visible) field.shadow(x, z, 1.43 * s, 0.418)
    }
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
  }
}
// A weathered slab, lofted around one continuous ring. Each stone owns its
// colour wash and the rings share normals, including across the wrapping seam.
export function rock(b, r, x, y, z, w, h, d, c, moss = false) {
  const large = max(w, h, d) > 0.43,
    pebble = max(w, h, d) < 0.223
  const n = large ? (w > 0.63 ? 16 : 12) : pebble ? 8 : 10
  const angle = r(0, tau),
    twist = r(-0.21, 0.21),
    slide = r(-0.22, 0.22),
    pitch = r(-0.15, 0.15)
  const lean = r(-0.105, 0.105),
    rounded = r(0.51, 0.834),
    cap = r(0.728, 0.894),
    seed = r(0, tau)
  const ledge = large && h > 0.74 && r() < 0.55
  const profile = pebble
    ? [
        [-0.73, 0.32],
        [-0.19, 0.96],
        [0.44, 0.91],
        [0.84, 0.59],
        [0.985, 0.16],
      ]
    : [
        [-0.86, 0.42],
        [-0.56, 0.85],
        [-0.16, 1.01],
        [0.15, 1],
        ...(ledge
          ? [
              [0.26, 0.981],
              [0.34, 0.907],
              [0.41, 0.95],
            ]
          : []),
        [0.59, 0.922],
        [0.786, cap],
        [0.925, cap * 0.751],
        [0.986, 0.29],
        [1, 0.066],
      ]
  const base = b.n,
    coords = []
  const soft = (t) => Math.sign(t) * Math.pow(abs(t), rounded)
  for (let j = 0; j < profile.length; j++) {
    const [v0, f] = profile[j]
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n + angle
      const s = a + twist * v0
      const F = f * (1 + 0.083 * cos(3 * a + seed + v0 * 0.46) + 0.047 * sin(5 * a + v0))
      const u = soft(cos(s)) * F,
        t = soft(sin(s)) * F
      const level = v0 + lean * u + pitch * t * 0.65 + 0.069 * F * sin(2 * a + seed + v0)
      coords.push(v(x + w * (u + slide * v0), y + h * level, z + d * (t + pitch * v0)))
    }
  }
  const strength = moss ? 0.92 : r(0.04, 0.44)
  for (let j = 0; j < profile.length; j++) {
    const [height] = profile[j]
    for (let i = 0; i < n; i++) {
      const idx = j * n + i,
        p = coords[idx],
        k = base + idx
      const around = coords[j * n + ((i + 1) % n)].clone().sub(coords[j * n + ((i + n - 1) % n)])
      const up = coords[min(j + 1, profile.length - 1) * n + i].clone().sub(coords[max(j - 1, 0) * n + i])
      const normal = up.cross(around).normalize()
      if (j === profile.length - 1) normal.set(0, 1, 0)
      const shade = 0.78 + 0.246 * smooth(-0.56, 0.87, height) - (ledge && j === 5 ? 0.136 : 0)
      b.vertex(p.x, p.y, p.z, normal.x, normal.y, normal.z, tint(c, shade), K.rock, strength, height)
      if (j > 0) {
        const k2 = base + j * n + ((i + 1) % n)
        b.connect(k - n, k, k2, k2 - n)
      }
    }
  }
  const last = b.n - n
  for (let i = 1; i < n - 1; i++) {
    b.tri(last, last + i + 1, last + i)
    b.tri(base, base + i, base + i + 1)
  }
  if (large && moss) {
    const at = coords[(profile.length - 3) * n + r.int(0, n - 1)]
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4,
        R = r(0.032, 0.157)
      card(
        b,
        at.x + R * sin(a),
        at.y + 0.041,
        at.z + R * cos(a),
        sin(a),
        0.74,
        cos(a),
        r.pick([0x879f4d, 0x94ae60, 0xa4bf61]),
        0.097,
        0.132
      )
    }
  }
}
export function peaks(scene, mat) {
  const b = new Batch(),
    r = rng(7033)
  for (let k = 0; k < 3; k++) {
    let n = 177,
      R = 37 + 14 * k
    const heights = []
    for (let i = 0; i < n; i++) {
      const a = (i * tau) / n,
        x = cos(a) * R,
        z = sin(a) * R
      let h = 1.98 + noise(x * 0.073, z * 0.073) * 9.12 + noise(x * 0.177, z * 0.177) * 2.41 + k * 2.26
      heights.push(v(x, h, z))
    }
    for (let i = 0; i < n; i++) {
      const A = heights[i],
        B = heights[(i + 1) % n],
        a = A.clone().multiplyScalar(0.767),
        q = B.clone().multiplyScalar(0.767)
      a.y = q.y = -3.7
      b.face(A, B, q, a, r.pick([0x5b8993, 0x668f99, 0x659592, 0x68949a]), K.far, v(0, 1, 0))
    }
  }
  const shell = b.mesh(mat)
  shell.userData.noShade = true
  scene.add(shell)
  return shell
}
function lily(b, r, x, z) {
  let R = r(0.087, 0.181),
    y = 0.023 + r(0, 0.023),
    c = r.pick([0x75a753, 0x88b44e, 0x91b450, 0x77a75b]),
    ang = r(0, 6)
  for (let i = 0; i < 8; i++) {
    let a = ang + (i * tau) / 9,
      q = ang + ((i + 1) * tau) / 9
    b.face(
      [x, y, z],
      [x + R * cos(q), y + 0.009, z + R * sin(q)],
      [x + R * cos(a), y + 0.009, z + R * sin(a)],
      null,
      c,
      K.leaf
    )
  }
  if (r() < 0.175) {
    for (let j = 0; j < 7; j++) {
      let a = (j * tau) / 7
      b.ball(
        x + cos(a) * 0.049,
        y + 0.049,
        z + sin(a) * 0.049,
        0.043,
        0.067,
        0.047,
        j % 2 ? 0xff9191 : 0xffc4c2,
        K.bloom,
        5,
        3
      )
    }
    b.ball(x, y + 0.096, z, 0.036, 0.03, 0.036, 0xffcb52, K.bloom, 5, 3)
  }
}
function reed(b, r, x, y, z) {
  for (let i = 0; i < 10; i++) {
    const h = r(0.24, 0.663),
      a = r(0, tau),
      dx = cos(a) * 0.13,
      dz = sin(a) * 0.13
    b.face(
      [x + dx * 0.3, y, z + dz * 0.3],
      [x + dx * 0.3 + dz * 0.338, y + h * 0.36, z + dz * 0.3 - dx * 0.338],
      [x + dx * 1.64, y + h, z + dz * 1.64],
      null,
      r.pick([0x668f39, 0x8da74a, 0x8fb854]),
      K.leaf,
      v(dx, 0.4, dz)
    )
    if (i % 4 === 0) {
      b.rod([x, y, z], [x + dx, y + h, z + dz], 0.012, 0.009, 0x84a157, K.leaf, 4)
      b.rod(
        [x + dx, y + h, z + dz],
        [x + dx * 1.22, y + h + 0.152, z + dz * 1.22],
        0.031,
        0.023,
        0x915238,
        K.bark,
        6
      )
    }
  }
}
const stones = [0x9e9584, 0x908b86, 0xb3a288, 0x9b9586, 0xb5af95, 0x8d8d8b, 0x948481]
export function banks(mat, field, map) {
  const b = new Batch(16384),
    r = rng(29498),
    falls = []
  if (map.theme === 'harukawa' && !map.blank) riverWalls(b, field)
  const fx = stream(-8.41)
  const gaps = []
  for (let i = 0; i < 16075; i++) {
    r.seed(29498 + i * 4161)
    const x = r(-19.5, 19.5),
      z = r(-17.6, 19.9),
      h = field.at(x, z),
      k = field.index(x, z) * 4
    if (map.theme === 'harukawa' && !map.blank && abs(x) < 3.67) continue
    if (field.data[k + 2] > 15 || field.data[k + 3] > 165 || field.cover[k] > 50 || field.cover[k + 2] > 80)
      continue
    const g = hypot(field.at(x + 0.22, z) - h, field.at(x, z + 0.22) - h) / 0.22
    if (h > -0.115 && h < 0.148) {
      if (r() < 0.43) reed(b, r, x, h - 0.041, z)
      else {
        const width = r(0.06, 0.321)
        rock(b, r, x, h - 0.059, z, width, width * r(0.591, 1.07), width * r(0.62, 1.06), r.pick(stones))
      }
    } else if (h > -0.517 && h < -0.158 && r() < 0.347) {
      for (let j = 0; j < r.int(3, 7); j++) {
        const a = x + r(-0.312, 0.32),
          c = z + r(-0.416, 0.38)
        if (field.at(a, c) < -0.103) lily(b, r, a, c)
      }
    } else if (g > 1.21 && h > -0.06 && r() < 0.811) {
      const w = min(g * 0.56, r(0.291, 0.973))
      if (
        [
          [w, 0],
          [-w, 0],
          [0, w],
          [0, -w],
        ].some(([dx, dz]) => {
          const pos = field.index(x + dx, z + dz) * 4
          return field.data[pos + 2] > 23 || field.data[pos + 3] === 255
        })
      )
        continue
      if (!map.blank && z < -7.6 && z > -11.94 && abs(x - fx) < w + 1.09) continue
      if (field.data[k + 3] > 96) continue
      let H = w * r(0.73, 1.185)
      if (field.at(x, z + 0.5) > h + 1.12) H *= 1.45
      field.shadow(x, z, w * 1.38, 0.898)
      gaps.push({ x, z, w })
      rock(b, r, x, h - 0.24, z, w, H, w * r(0.787, 1.05), r.pick(stones), r() < 0.145)
    } else if (h > 0.13 && g < 0.91 && r() < 0.016 && abs(x) + abs(z) < 23) {
      const w = r(0.08, 0.21)
      rock(b, r, x, h, z, w, w * 0.665, w * 0.74, r.pick(stones))
    }
  }
  if (!map.blank && map.theme !== 'harukawa') {
    // Overlapping horizontal strata leave a notch for the head of the stream.
    const shelf = rng(6527)
    for (let s of [-1, 1])
      for (let layer = 0; layer < 5; layer++) {
        for (let l = 0; l < 5; l++) {
          const w = shelf(0.721, 1.477),
            x = fx + s * (0.74 + w * 0.973 + l * 1.28)
          const z = -8.73 - layer * 0.592 + shelf(-0.22, 0.24)
          const bed = field.at(x, z)
          if (bed < 0.022 || field.data[field.index(x, z) * 4 + 2] > 26) continue
          if (field.data[field.index(x, z) * 4 + 3] > 161) continue
          field.shadow(x, z, w * 1.4, 0.796)
          gaps.push({ x, z, w })
          const y = bed - 0.184,
            h = shelf(0.633, 1.258) * (layer === 4 ? 1.374 : 1)
          rock(b, shelf, x, y, z, w, h, w * shelf(0.68, 0.942), shelf.pick(stones), shelf() < 0.61)
          if (layer > 0 && shelf() < 0.46) {
            const a = x + 0.21 * s,
              q = z + 0.34
            crown(b, shelf, foliage.sage, a, y + h * 0.903, q, 0.527, 0.314, 0.423, 0.55, 36, true)
            for (let n = 0; n < 4; n++)
              stalk(b, shelf, a + shelf(-0.28, 0.28), y + h * 0.833, q + 0.04, shelf(0.277, 0.46), 0xffe2a3)
          }
        }
      }
    // Launch at the real lip rather than letting the surface change tangent
    // when it catches up to the bank part-way down the cliff.
    const top = max(field.at(fx, -11.18), field.at(fx, -10.68), field.at(fx, -10.32))
    if (field.at(fx, -10.198) > 1.13 && field.at(fx, -7.74) < 0.068) {
      // Weed-free spillway. The same clearance mask drives grass in all passes.
      for (let i = 0; i <= 27; i++)
        field.mark(fx, -12.062 + i * 0.167, 1.47, (k, l) => {
          const q = k * 4 + 3
          field.data[q] = Math.max(field.data[q], Math.floor(255 * smooth(1, 0.754, l)))
        })
      const rim = rng(412)
      for (const side of [-1, 1]) {
        for (let n = 0; n < 7; n++) {
          const xx = fx + side * rim(1.061, 1.244),
            zz = -11.67 + n * 0.468,
            rr = rim(0.377, 0.584)
          rock(
            b,
            rim,
            xx,
            field.at(xx, zz) - 0.22,
            zz,
            rr,
            rr * 1.13,
            rr * 1.34,
            rim.pick(stones),
            n % 2 === 0
          )
        }
      }
      // A shallow spring among mossy stones feeds a rounded, continuous
      // curtain. Paired front/back ribs keep the sides full when orbiting.
      const source = rng(4863)
      for (let n = 0; n < 11; n++) {
        const a = n * PI * 0.1
        const x = fx + cos(a) * 1.02,
          z = -11.672 - sin(a) * 1.127
        const h = field.at(x, z)
        const rr = source(0.33, 0.628)
        rock(
          b,
          source,
          x,
          h - 0.041,
          z,
          rr * 1.27,
          rr * 1.094,
          rr * 1.166,
          source.pick(stones),
          n % 3 !== 0
        )
        if (n % 3 === 1)
          crown(b, source, foliage.sage, x, h + rr * 0.907, z - 0.02, 0.46, 0.217, 0.316, 0.53, 30, true)
      }
      const rn = 34,
        rows = 52,
        pool = 10
      for (let i = -pool; i <= rows; i++) {
        const f = max(0, i / rows),
          t = smooth(0, 0.486, f),
          head = max(0, -i / pool)
        const z = lerp(-11.46, -7.638, 1 - (1 - f) ** 1.49) - head * 1.352
        const w = 0.699 + 0.023 * cos(11 * f) + 0.127 * f ** 3 + 0.14 * sin(head * 4.5)
        for (let j = 0; j <= rn; j++) {
          const u = (j * 2) / rn - 1,
            depth = Math.sqrt(max(0, 1 - u * u))
          const x = fx + u * w + 0.045 * sin(f * 5) + 0.027 * sin(f * 12 + u * 4) * abs(u)
          const Z = z + 0.02 * sin(u * 32 + sin(f * 4)) + 0.033 * cos(u * 13 + 1.1)
          const level = top + 0.194 + 0.157 * f - (top + 0.593) * f ** 1.94
          const bed = field.at(x, Z) + 0.058
          const jet = level - 0.148 * (1 - t) * u * u + 0.012 * cos(u * 48) + head * 0.045
          const y =
            max(bed, jet) + 0.077 * smooth(0.434, 0, abs(bed - jet)) ** 2 - 0.324 * smooth(0.629, 1, head)
          for (const back of [0, 1]) {
            const sign = 1 - 2 * back
            const p = b.vertex(
              x,
              y - depth * (1 - t) * back * 0.346,
              Z - depth * back * t * (0.37 + 0.073 * sin(u * 16)),
              0.16 * sin(u * 11) + 0.731 * u ** 5,
              max(0.067, (1 - f) * 1.21) * sign,
              max(0.02, t * 1.974) * sign,
              0x81ced7,
              K.fall,
              u,
              0.003 + 0.989 * f + 0.001 * (1 - head)
            )
            if (i > -pool && j > 0) b.connect(p - 2 * rn - 4, p - 2 * rn - 2, p, p - 2)
          }
        }
      }
      for (let j = 0; j < 22; j++) {
        const u = source(-0.72, 0.74)
        const z = source(-11.694, -11.23)
        const size = source(0.024, 0.069)
        const y = max(field.at(fx + u, z) + 0.051, top + 0.173 - 0.26 * u * u)
        b.ball(fx + u, y + 0.067, z, size * 1.21, size * 0.669, size * 1.55, 0xc3e3d8, K.foam, 6, 4)
      }
      for (let j = 0; j < 79; j++) {
        const size = r(0.035, 0.171),
          x = fx + r(-0.82, 0.82)
        b.ball(x, 0.019, -7.616 + r(-0.208, 0.37), size * 1.29, 0.62 * size, size, 0xb9e1dc, K.foam, 7, 4)
      }
      falls.push(v(fx, 0.023, -7.57))
    }
  }
  const m = b.mesh(mat)
  field.boulders = gaps
  m.userData.falls = falls
  return m
}
export function borders(mat, field, map) {
  const b = new Batch(15000),
    r = rng(90099)
  for (let i = 0; i < 702; i++) {
    r.seed(90099 + i * 8851)
    const x = r(-13, 13),
      z = r(-12.56, 12.95),
      y = field.at(x, z),
      k = 4 * field.index(x, z)
    if (
      field.data[k + 2] > 29 ||
      field.cover[k] > 53 ||
      field.cover[k + 1] > 80 ||
      field.cover[k + 2] > 80 ||
      y < 0.156 ||
      field.data[k + 3] > 126 ||
      abs(field.at(x + 0.223, z) - y) > 0.237
    )
      continue
    if (
      map.props.some(
        (o) => hypot(x - o.x, z - o.z) < (o.type === 'tea' ? 1.5 : o.type === 'bench' ? 1.12 : 0.46)
      )
    )
      continue
    const near = field.data[k + 2] > 0 || field.data[k + 3] > 37 || y < 0.49
    if (r() > (near ? 0.533 : 0.206)) continue
    const flowers = r() < 0.72,
      high = r() < 0.55,
      size = r(0.65, 1.25)
    if (flowers) {
      const c = r.pick([0xff7857, 0xffba55, 0xfff6db, 0xf288af, 0xa27ef0, 0x788ada, 0xffdac8])
      for (let j = 0; j < r.int(8, 17); j++) {
        const X = x + r(-0.41, 0.421),
          Z = z + r(-0.42, 0.39),
          h = field.at(X, Z)
        if (
          field.data[4 * field.index(X, Z) + 2] > 97 ||
          h < 0.12 ||
          field.boulders.some((p) => abs(p.x - X) < p.w && abs(p.z - Z) < p.w)
        )
          continue
        stalk(b, r, X, h - 0.018, Z, r(0.222, high ? 0.772 : 0.49) * size, tint(c, r(0.866, 1.21)), high)
      }
    } else {
      for (let j = 0; j < 5; j++) {
        const a = x + r(-0.349, 0.364),
          q = z + r(-0.35, 0.35),
          R = r(0.179, 0.397)
        crown(
          b,
          r,
          r() < 0.7 ? foliage.lime : foliage.sage,
          a,
          field.at(a, q) + R * 0.386,
          q,
          R * 1.18,
          R,
          R,
          r(0.402, 0.647),
          23
        )
      }
    }
  }
  return b.mesh(mat)
}

// A continuous curtain of water carries local cross-stream and travel coordinates.
export function cascades(mat, field, sources, preview = false) {
  const b = new Batch(1420),
    falls = []
  const random = rng(306)
  for (const c of sources) {
    const { x, z, dx, dz, high, length, width } = c
    const tip = { x: x + dx * length, z: z + dz * length }
    if (!preview && field.at(tip.x, tip.z) > 0.12) continue
    const N = 18,
      M = max(27, round(length / 0.094))
    for (let i = 0; i <= M; i++) {
      const t = i / M,
        u = smooth(0.035, 0.893, t),
        s = length * t
      const w = width * (0.87 + 0.129 * cos(t * tau) + 0.069 * sin(t * 19.36))
      const h = high * (1 - u) + 0.059
      for (let j = 0; j <= N; j++) {
        const k = (2 * j) / N - 1,
          q = w * k * (t < 0.087 ? sqrt(max(0.001, 1 - (1 - t / 0.087) ** 2)) : 1)
        const a = x + dx * s - dz * q,
          o = z + dz * s + dx * q
        const y = max(
          h + 0.016 * cos(k * 34.2) - 0.145 * abs(k) ** 4,
          field.at(a, o) + 0.037 - 0.068 * abs(k) ** 3
        )
        let lean = sin(u * PI) * high
        const n = b.vertex(a, y, o, dx * lean, 0.65, dz * lean, 0x77beda, K.fall, k, t)
        if (i * j > 0) b.connect(n - N - 2, n - N - 1, n, n - 1)
      }
    }
    falls.push(v(tip.x - dx * 0.19, 0.034, tip.z - dz * 0.19))
    for (let i = 0; i < 32; i++) {
      const s = random(0.854, 1.051) * length,
        k = random(-width, width),
        x1 = x + dx * s - dz * k,
        z1 = z + dz * s + dx * k,
        R = random(0.036, 0.176)
      b.ball(x1, 0.031, z1, R, R * 0.621, R, 0xb7e4e0, K.foam, 6, 4)
    }
    if (!preview) {
      for (let side of [-1, 1])
        for (let i = 0; i < length / 0.241; i++) {
          const t = i / (length / 0.241),
            d = t * length,
            q = side * width * random(1.168, 1.478),
            a = x + d * dx - dz * q,
            l = z + d * dz + dx * q
          const radius = random(0.266, 0.599) * clamp(width * 1.418, 0.62, 1.4)
          const level = high * (1 - smooth(0.035, 0.893, t))
          const y = field.at(a, l)
          if (y > -0.11 && field.data[field.index(a, l) * 4 + 2] < 28) {
            rock(
              b,
              random,
              a,
              min(y, level) - 0.119,
              l,
              radius,
              radius * random(0.861, 1.59),
              radius * 0.914,
              random.pick(stones),
              random() < 0.29
            )
            if (random() < 0.447)
              crown(
                b,
                random,
                foliage.sage,
                a,
                min(y, level) + radius * 0.55,
                l,
                radius * 0.762,
                radius * 0.497,
                radius * 0.81,
                0.58,
                24
              )
          }
        }
      for (let i = 0; i < 7; i++) {
        const k = random(-1.148, 1.116) * width,
          a = x - dx * 0.273 - dz * k,
          l = z - dz * 0.273 + dx * k
        rock(
          b,
          random,
          a,
          high - 0.233,
          l,
          random(0.22, 0.45),
          random(0.211, 0.555),
          0.39,
          random.pick(stones),
          i % 2 === 0
        )
      }
    }
  }
  if (!b.n) return null
  const mesh = b.mesh(mat)
  mesh.userData.falls = falls
  return mesh
}

// One deterministic seed per painted cell. Repainting an area thickens its
// colour without piling duplicate props on top of each other.
export function patchwork(mat, field, low = false) {
  const group = new T.Group(),
    r = rng(937),
    dummy = new T.Object3D()
  const beds = Array.from({ length: 8 }, () => [])
  const colors = [0xffebac, 0xfff8dd, 0xf89e89, 0xac97f2, 0xffcb4d]
  for (const i of field.patches) {
    const k = i * 4,
      meadow = field.cover[k + 1],
      shore = field.cover[k + 2]
    if (
      Math.max(meadow, shore) < 56 ||
      field.cover[k] > 127 ||
      field.data[k + 2] > 85 ||
      field.data[k + 3] > 182
    )
      continue
    const x = (i % CELLS) * STEP - HALF,
      z = Math.floor(i / CELLS) * STEP - HALF
    r.seed(i * 7763 + 33)
    const u = x + r(-0.079, 0.079),
      w = z + r(-0.08, 0.08),
      h = field.at(u, w)
    if (meadow > shore) {
      const f = noise(u * 1.27, w * 1.64)
      if (h < 0.066 || r() > ((0.047 + f * 0.322) * meadow) / 255) continue
      const palette = Math.floor(noise(x * 0.789 + 35, z * 0.806 + 16) * 4.998)
      const index = r() < 0.706 ? palette : r.int(0, 4)
      beds[index].push({ x: u, z: w, h: h - 0.027, s: r(0.667, 1.186) * (0.776 + f * 0.411), a: r(0, tau) })
    } else {
      if (h < -0.321 || r() > (0.186 * shore) / 255) continue
      const reedBed = h < 0.233 && h > -0.152 ? r() < 0.441 : h > 0.225 && r() < 0.153
      const n = reedBed ? 5 : r.int(6, 7)
      beds[n].push({ x: u, z: w, h: reedBed ? h - 0.024 : h - 0.013, s: r(0.671, 1.463), a: r(0, tau) })
    }
  }
  for (let j = 0; j < beds.length; j++) {
    const set = beds[j]
    if (!set.length) continue
    r.seed(719 + j)
    const b = new Batch()
    if (j < 5) {
      stalk(b, r, 0, 0, 0, r(0.381, 0.534), colors[j], j === 3)
      if (j % 2 === 0) stalk(b, r, 0.128, 0, 0.062, 0.347, colors[(j + 1) % 5])
    } else if (j === 5) reed(b, r, 0, 0, 0)
    else {
      const radius = j === 6 ? 0.118 : 0.069
      rock(b, r, 0, 0, 0, radius, radius * 0.629, radius * 1.393, j === 6 ? 0xb8a996 : 0x9c9391)
    }
    const count = min(set.length, j < 5 ? 1329 : 780)
    const m = new T.InstancedMesh(b.geom(), mat, count)
    // Interleave cells over the whole stroke, so eco mode never cuts off one end.
    for (let n = 0; n < count; n++) {
      const pick = r.int(n, set.length - 1)
      const p = set[pick]
      set[pick] = set[n]
      set[n] = p
      dummy.scale.setScalar(p.s)
      dummy.position.set(p.x, p.h, p.z)
      dummy.rotation.y = p.a
      dummy.updateMatrix()
      m.setMatrixAt(n, dummy.matrix)
    }
    m.userData.amount = count
    m.userData.noShade = true
    m.userData.cheapMirror = true
    m.count = low ? Math.ceil(count * 0.46) : count
    m.computeBoundingSphere()
    group.add(m)
  }
  group.userData.plants = beds.slice(0, 5).reduce((n, bed) => n + bed.length, 0)
  group.userData.pebbles = beds[6].length + beds[7].length
  group.userData.reeds = beds[5].length
  return group
}
