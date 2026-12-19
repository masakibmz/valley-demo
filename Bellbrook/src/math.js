import * as T from 'three'
export { T }
export const { sin, cos, abs, min, max, sqrt, floor, round, atan2, hypot, exp, pow, PI } = Math
export const tau = PI * 2,
  v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export function clamp(x, a = 0, b = 1) {
  return min(b, max(a, x))
}
export const lerp = (a, b, t) => a + (b - a) * t
export function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export function spring(k) {
  return k >= 1 ? 1 : (1 - exp(-6.4 * k) * cos(8 * k)) * (1 - Math.pow(1 - k, 16))
}
export function rng(seed) {
  let n = seed | 0
  function r(a = 0, b = 1) {
    n |= 0
    n = (n + 0x6d2b79f5) | 0
    let t = Math.imul(n ^ (n >>> 15), 1 | n)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return a + (b - a) * (((t ^ (t >>> 14)) >>> 0) / 4294967296)
  }
  r.seed = (value) => {
    n = value | 0
  }
  r.pick = (a) => a[floor(r() * a.length)]
  r.int = (a, b) => floor(r(a, b + 1))
  return r
}
export function hash(x, y = 0) {
  let n = Math.imul(x | 0, 1597334677) ^ Math.imul(y | 0, 3812015801)
  n = Math.imul(n ^ (n >>> 16), 2246822519)
  n = Math.imul(n ^ (n >>> 13), 3266489917)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
export function noise(x, y) {
  let i = floor(x),
    j = floor(y),
    u = x - i,
    f = y - j
  u = u * u * (3 - 2 * u)
  f = f * f * (3 - 2 * f)
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), f)
}
export const pack = (r, g, b) => (clamp(r, 0, 255) << 16) + (clamp(g, 0, 255) << 8) + (clamp(b, 0, 255) | 0)
export const tint = (c, t) => pack((c >> 16) * t, ((c >> 8) & 255) * t, (c & 255) * t)
export const blend = (a, b, k) =>
  pack(lerp(a >> 16, b >> 16, k), lerp((a >> 8) & 255, (b >> 8) & 255, k), lerp(a & 255, b & 255, k))
export const col = (c) => v((c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255)
export const dist = (a, b) => hypot(a.x - b.x, a.z - b.z)
export const yaw = (a, b) => atan2(b.x - a.x, b.z - a.z)
export const turn = (f, t) => atan2(sin(t - f), cos(t - f))
export function at(o, x = 0, z = 0) {
  const a = o.a || 0
  return { x: o.x + x * cos(a) + z * sin(a), z: o.z - x * sin(a) + z * cos(a) }
}
export function local(o, x, z) {
  const a = o.a || 0,
    dx = x - o.x,
    dz = z - o.z
  return { x: dx * cos(a) - dz * sin(a), z: dx * sin(a) + dz * cos(a) }
}
export const point = (x, z) => ({ x, z })
export const tween = (a, b, t) => point(lerp(a.x, b.x, t), lerp(a.z, b.z, t))
export function nearest(p, a, b) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    k = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1))
  return tween(a, b, k)
}
export function sampleLine(ps, step = 0.25, curve = true) {
  if (ps.length < 2) return ps.slice()
  if (!curve || ps.length < 3) {
    let out = [point(ps[0].x, ps[0].z)]
    for (let i = 1; i < ps.length; i++) {
      const a = ps[i - 1],
        b = ps[i],
        n = Math.ceil(dist(a, b) / step)
      for (let j = 1; j <= n; j++) out.push(tween(a, b, j / n))
    }
    return out
  }
  const spline = new T.CatmullRomCurve3(ps.map((p) => v(p.x, 0, p.z)))
  const n = Math.ceil(spline.getLength() / step)
  return n > 0 ? spline.getSpacedPoints(n).map((p) => point(p.x, p.z)) : ps.slice(0, 1)
}
export function dispose(obj) {
  obj.traverse((o) => {
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose()
    if (o.isInstancedMesh) o.dispose()
  })
  obj.removeFromParent()
}
export function mount(scene, obj, p, y, a = 0) {
  obj.position.set(p.x, y, p.z)
  obj.rotation.y = a
  scene.add(obj)
  return obj
}
export function springGroup(object, duration = 0.6, lag = 0) {
  object.userData.grow = { duration, lag, elapsed: 0, scale: object.scale.clone() }
  object.scale.setScalar(0.001)
  return object
}
