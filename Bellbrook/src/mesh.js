// All models use a shared, packed vertex format. Colours are specified in display space.
import { T, v, PI, tau, sin, cos, hypot, tint } from './math'
export const K = {
  plain: 0,
  stone: 1,
  roof: 2,
  wood: 3,
  leaf: 4,
  grass: 5,
  glass: 6,
  metal: 7,
  ground: 8,
  bloom: 9,
  cloth: 10,
  lamp: 11,
  water: 12,
  spray: 13,
  leaflet: 14,
  far: 15,
  foam: 16,
  bark: 17,
  fall: 18,
  lit: 19,
  grassflower: 20,
  ghost: 21,
  rock: 22,
  facade: 23,
  pane: 24,
  letters: 25,
  tile: 26,
  porcelain: 27,
  beacon: 28,
  enamel: 29,
  dial: 30,
  room: 31,
}
const ID = new T.Matrix4()
const vec = (p) => (Array.isArray(p) ? v(...p) : p)
export const Up = v(0, 1, 0)
const stride = 12
const rings = new Map()
function circle(n) {
  if (!rings.has(n))
    rings.set(
      n,
      Array.from({ length: n }, (_, i) => [cos((i * tau) / n), sin((i * tau) / n)])
    )
  return rings.get(n)
}
export class Batch {
  constructor(verts = 128) {
    this.sills = []
    this.vertices = new Float32Array(stride * verts)
    this.indices = new Uint32Array(verts * 2)
    this.n = 0
    this.idx = 0
    this.trans = ID
    this.kind = 0
    this.a = 0
    this.b = 0
  }
  use(k = 0, a = 0, b = 0) {
    this.kind = k
    this.a = a
    this.b = b
    return this
  }
  local(x, y, z, ry, cb, rz = 0, rx = 0) {
    if (typeof ry === 'function') {
      cb = ry
      ry = 0
    }
    const prev = this.trans,
      m = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z)
    this.trans = prev.clone().multiply(m)
    cb(this)
    this.trans = prev
  }
  pos(x, y, z) {
    return v(x, y, z).applyMatrix4(this.trans)
  }
  vertex(x, y, z, nx, ny, nz, c, k = this.kind, a = this.a, b = this.b) {
    let i = stride * this.n,
      t = this.vertices
    if (i + stride > t.length) {
      const tmp = t
      t = this.vertices = new Float32Array(t.length * 2)
      t.set(tmp)
    }
    if (this.trans !== ID) {
      const m = this.trans.elements
      t[i++] = m[0] * x + m[4] * y + m[8] * z + m[12]
      t[i++] = m[1] * x + m[5] * y + m[9] * z + m[13]
      t[i++] = m[2] * x + m[6] * y + m[10] * z + m[14]
      t[i++] = m[0] * nx + m[4] * ny + m[8] * nz
      t[i++] = m[1] * nx + m[5] * ny + m[9] * nz
      t[i++] = m[2] * nx + m[6] * ny + m[10] * nz
    } else {
      t[i++] = x
      t[i++] = y
      t[i++] = z
      t[i++] = nx
      t[i++] = ny
      t[i++] = nz
    }
    t[i++] = (c >> 16) / 255
    t[i++] = ((c >> 8) & 255) / 255
    t[i++] = (c & 255) / 255
    t[i++] = k
    t[i++] = a
    t[i] = b
    return this.n++
  }
  tri(i, j, k) {
    if (this.idx + 3 > this.indices.length) {
      let prev = this.indices
      this.indices = new Uint32Array(prev.length * 2)
      this.indices.set(prev)
    }
    this.indices[this.idx++] = i
    this.indices[this.idx++] = j
    this.indices[this.idx++] = k
  }
  connect(a, b, c, d) {
    this.tri(a, b, c)
    this.tri(a, c, d)
  }
  face(a, b, c, d, color, kind = this.kind, norm = null) {
    a = vec(a)
    b = vec(b)
    c = vec(c)
    if (d) d = vec(d)
    const n = norm || b.clone().sub(a).cross(c.clone().sub(a)).normalize()
    const m = this.n
    this.vertex(a.x, a.y, a.z, n.x, n.y, n.z, color, kind)
    this.vertex(b.x, b.y, b.z, n.x, n.y, n.z, color, kind)
    this.vertex(c.x, c.y, c.z, n.x, n.y, n.z, color, kind)
    if (d) {
      this.vertex(d.x, d.y, d.z, n.x, n.y, n.z, color, kind)
      this.tri(m, m + 2, m + 3)
    }
    this.tri(m, m + 1, m + 2)
  }
  box(x, y, z, w, h, d, color, k = this.kind, bevel = 0) {
    const a = w * 0.5,
      b = h * 0.5,
      e = d * 0.5
    if (bevel > 0) {
      const r = Math.min(bevel, a * 0.8, b * 0.8, e * 0.8)
      const loop = [
        [-a + r, e],
        [a - r, e],
        [a, e - r],
        [a, -e + r],
        [a - r, -e],
        [-a + r, -e],
        [-a, -e + r],
        [-a, e - r],
      ]
      let last, base
      for (const [yy, dr] of [
        [-b, r],
        [-b + r, 0],
        [b - r, 0],
        [b, r],
      ]) {
        const l = loop.map(([u, f]) =>
          v(x + u - Math.sign(u) * dr * 0.6, y + yy, z + f - Math.sign(f) * dr * 0.6)
        )
        if (last)
          for (let j = 0; j < 8; j++) this.face(last[j], last[(j + 1) % 8], l[(j + 1) % 8], l[j], color, k)
        else base = l
        last = l
      }
      for (let j = 1; j < 7; j++) {
        this.face(last[0], last[j], last[j + 1], null, color, k, Up)
        this.face(base[0], base[j + 1], base[j], null, color, k)
      }
      return
    }
    for (let axis = 0; axis < 3; axis++)
      for (let sign = -1; sign <= 1; sign += 2) {
        for (let j = 0; j < 4; j++) {
          const u = (j === 0 || j === 3 ? -1 : 1) * sign,
            f = j < 2 ? -1 : 1
          if (axis === 0) this.vertex(x + sign * a, y + u * b, z + f * e, sign, 0, 0, color, k)
          if (axis === 1) this.vertex(x + f * a, y + sign * b, z + u * e, 0, sign, 0, color, k)
          if (axis === 2) this.vertex(x + u * a, y + f * b, z + sign * e, 0, 0, sign, color, k)
        }
        this.connect(this.n - 4, this.n - 3, this.n - 2, this.n - 1)
      }
  }
  ball(x, y, z, rx, ry, rz, c, k = this.kind, n = 8, m = 5, shade = 0) {
    const base = this.n,
      loop = circle(n)
    for (let j = 0; j <= m; j++) {
      const a = PI * (j / m - 0.5),
        r = cos(a),
        dy = sin(a),
        cc = shade ? tint(c, 1 - shade * (1 - dy) * 0.5) : c
      for (let i = 0; i < n; i++) {
        const dx = loop[i][0] * r,
          dz = loop[i][1] * r
        let nx = dx / rx,
          ny = dy / ry,
          nz = dz / rz,
          l = hypot(nx, ny, nz) || 1
        this.vertex(x + rx * dx, y + ry * dy, z + rz * dz, nx / l, ny / l, nz / l, cc, k)
        if (j > 0) {
          const a = base + j * n + i,
            b = base + j * n + ((i + 1) % n)
          if (j > 1) this.tri(a - n, a, b - n)
          if (j < m) this.tri(b - n, a, b)
        }
      }
    }
  }
  // Lathe with a bevel per profile segment, smooth around its circumference
  lathe(x, y, z, profile, c, k = this.kind, n = 12, ratio = 1) {
    const loop = circle(n)
    for (let j = 0; j < profile.length - 1; j++) {
      const [h, r, col = c] = profile[j],
        [h2, r2] = profile[j + 1],
        s = hypot(h2 - h, r2 - r) || 1,
        ny = (r - r2) / s,
        nx = (h2 - h) / s
      const base = this.n
      for (let i = 0; i < n; i++) {
        const [u, f] = loop[i]
        this.vertex(x + u * r, y + h, z + f * r * ratio, u * nx, ny, f * nx, col, k)
        this.vertex(x + u * r2, y + h2, z + f * r2 * ratio, u * nx, ny, f * nx, col, k)
        const a = base + i * 2,
          b = base + ((i + 1) % n) * 2
        this.connect(a, a + 1, b + 1, b)
      }
    }
  }
  drum(x, y, z, r1, r2, h, c, k = this.kind, n = 12, ratio = 1) {
    this.lathe(
      x,
      y,
      z,
      [
        [0, 0],
        [0, r1],
        [h, r2],
        [h, 0],
      ],
      c,
      k,
      n,
      ratio
    )
  }
  rod(a, b, r1, r2, c, k = this.kind, n = 6, cap = true) {
    a = vec(a)
    b = vec(b)
    const y = b.clone().sub(a).normalize(),
      x = (Math.abs(y.y) > 0.96 ? v(0, 0, 1) : v(0, 1, 0)).cross(y).normalize(),
      z = x.clone().cross(y)
    const loop = circle(n),
      base = this.n
    for (let i = 0; i < n; i++) {
      const [u, f] = loop[i],
        nx = x.x * u + z.x * f,
        ny = x.y * u + z.y * f,
        nz = x.z * u + z.z * f
      this.vertex(a.x + r1 * nx, a.y + r1 * ny, a.z + r1 * nz, nx, ny, nz, c, k)
      this.vertex(b.x + r2 * nx, b.y + r2 * ny, b.z + r2 * nz, nx, ny, nz, c, k)
      const p = i * 2 + base,
        q = ((i + 1) % n) * 2 + base
      this.connect(p, p + 1, q + 1, q)
      if (cap && i > 0 && i < n - 1) {
        this.tri(base, p, q)
        this.tri(base + 1, q + 1, p + 1)
      }
    }
  }
  beam(a, b, w, d, c, k = this.kind) {
    a = vec(a)
    b = vec(b)
    const m = a.clone().lerp(b, 0.5),
      dir = b.clone().sub(a),
      length = dir.length()
    this.local(
      m.x,
      m.y,
      m.z,
      Math.atan2(dir.x, dir.z),
      () => this.box(0, 0, 0, w, d, length, c, k),
      0,
      -Math.atan2(dir.y, hypot(dir.x, dir.z))
    )
  }
  geom() {
    const g = new T.BufferGeometry(),
      data = new T.InterleavedBuffer(this.vertices.slice(0, this.n * stride), stride)
    for (const [name, off] of [
      ['position', 0],
      ['normal', 3],
      ['paint', 6],
      ['info', 9],
    ])
      g.setAttribute(name, new T.InterleavedBufferAttribute(data, 3, off))
    g.setIndex(
      new T.BufferAttribute(
        this.n < 65536
          ? new Uint16Array(this.indices.subarray(0, this.idx))
          : this.indices.slice(0, this.idx),
        1
      )
    )
    g.computeBoundingSphere()
    return g
  }
  mesh(mat) {
    let m = new T.Mesh(this.geom(), mat)
    return m
  }
}
export function part(parent, mat, cb) {
  const b = new Batch()
  cb(b)
  const o = b.mesh(mat)
  parent.add(o)
  return o
}
