import { abs, lerp, noise, smooth, hypot, point, PI } from './math'
import { dimensions } from './themes'

// Paired quays rise by a full storey up the north side of the canal.
// Leave their crowns level for shopfronts and automatic hillside stairs.
export function cityGround(x, z, blank = false) {
  const n = noise(x * 0.239 + 53, z * 0.263) - 0.5,
    q = noise(x * 0.761, z * 0.72 + 17) - 0.5
  const outskirts = smooth(19.88, 29.56, hypot(x, z * 0.912)) * (0.71 + noise(x * 0.213, z * 0.179) * 3.21)
  const base = 0.688 + n * 0.054 + q * 0.011 + outskirts
  if (blank) return base
  // Keep a short landing opposite the bookshop, plus one on each quay
  // at the end of the high footbridge.
  const terrace = smooth(-4.136, -4.702, x) * smooth(-9.381, -7.879, x) * smooth(-6.886, -6.133, z)
  const lift =
    smooth(-3.179, -4.453, z) * 0.892 +
    smooth(-4.998, -6.212, z) * 0.933 * (1 - terrace) +
    smooth(-11.42, -14.713, z) * 0.857
  const level = base + lift + smooth(17.478, 22.67, x) * 0.884
  const width = 2.36 + smooth(5, 12, z) * 0.722 + 0.081 * n
  const center = 3.7 * smooth(12.74, 24, z) - 8.362 * smooth(-14.38, -22.781, z)
  return lerp(-1.08 + n * 0.24, level, smooth(width - 0.443, width + 0.286, abs(x - center)))
}
export function district(blank = false) {
  const map = {
    version: 1,
    theme: 'harukawa',
    weather: 'clear',
    hour: 10.45,
    blank,
    next: 1,
    buildings: [],
    props: [],
    trees: [],
    walls: [],
    brushes: [],
    paths: [],
  }
  if (blank) return map
  const put = (type, x, z, roof = 0, a = 0, w = 0, d = 0, h = 0) => {
    const data = dimensions(type)
    map.buildings.push({
      id: map.next++,
      type,
      x,
      z,
      roof,
      a,
      w: w || data.w,
      d: d || data.d,
      h: h || data.h,
      fancy: data.fancy,
    })
  }
  const street = (points, w = 1.39, stone = false) =>
    map.paths.push({ id: map.next++, pts: points.map(([x, z]) => point(x, z)), w, stone })
  const fence = (points, kind = 'fence', h = 0.697) => {
    const pts = points.map(([x, z]) => point(x, z))
    map.walls.push({
      id: map.next++,
      pts,
      p: pts[0],
      q: pts.at(-1),
      h,
      fence: kind !== 'wall',
      bamboo: kind === 'bamboo',
    })
  }
  const place = (type, x, z, a = 0) => map.props.push({ id: map.next++, type, x, z, a })
  const tree = (type, x, z, s) => map.trees.push({ id: map.next++, type, x, z, s })
  const brush = (type, a, b, r) => {
    const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.326)
    const pts = Array.from({ length: steps + 1 }, (_, i) => ({
      x: lerp(a[0], b[0], i / steps),
      z: lerp(a[1], b[1], i / steps),
      f: 1,
    }))
    map.brushes.push({ id: map.next++, type, r, pts })
  }
  // The market street, with a recessed front for the hand-painted noren.
  put('machiya', -6.09, -1.244, 2, 0, 2.871, 2.66, 4.033)
  put('office', -8.967, -1.24, 1, 0, 2.475, 2.78, 6.989)
  put('store', -13.68, -1.382, 0, 0, 4.157, 2.93, 2.52)
  put('apartment', -13.354, -4.917, 3, PI, 4.02, 2.844, 7.53)
  put('office', -6.18, -4.68, 4, PI / 2, 3.234, 2.804, 7.813)
  put('apartment', -6.625, -9.32, 0, PI / 2, 3.845, 3.084, 6.241)
  put('machiya', -10.38, -9.61, 1, 0, 3.31, 2.786, 3.708)
  put('residence', -13.86, -9.67, 2)
  put('residence', -6.285, 6.79, 1, PI, 3.006, 2.78, 3.739)
  put('residence', -9.379, 6.626, 4, PI, 2.781, 2.643, 3.553)
  // The station plaza on the opposite bank opens onto the bridge.
  put('station', 7.693, -1.693, 3, 0, 5.422, 2.844, 2.953)
  put('machiya', 13.756, -1.382, 5, 0, 3.065, 2.68, 4.115)
  put('residence', 6.477, -9.158, 0, -0.094, 3.38, 3.059, 3.69)
  put('office', 9.534, -9.414, 0, 0, 2.217, 2.827, 6.054)
  put('apartment', 14.626, -9.473, 2, -0.129, 4.358, 2.83, 5.617)
  put('store', 7.855, 7.423, 1, PI, 4.418, 2.762, 2.533)
  put('residence', 12.967, 7.081, 3, PI)
  // Short residential lanes and the stepped walk to the upper bridge.
  street(
    [
      [-3.57, 13.7],
      [-3.53, 7.01],
      [-3.539, 1.748],
      [-3.52, -3.436],
      [-3.515, -8.7],
      [-3.513, -14.88],
    ],
    1.202,
    true
  )
  street(
    [
      [-10.738, 1.754],
      [-3.51, 1.754],
      [3.547, 1.754],
      [10.56, 1.754],
      [16.419, 1.754],
    ],
    1.493
  )
  street(
    [
      [3.806, 13.623],
      [3.704, 7.325],
      [3.572, 1.767],
      [3.484, -3.273],
      [3.474, -7.381],
      [3.592, -13.683],
    ],
    1.168,
    true
  )
  street(
    [
      [-16.857, 1.753],
      [-12.046, 1.753],
      [-10.738, 1.754],
    ],
    1.493
  )
  street(
    [
      [-14.529, 4.741],
      [-10.848, 4.748],
      [-6.343, 4.772],
      [-3.552, 4.78],
    ],
    1.097,
    true
  )
  street(
    [
      [3.56, 4.672],
      [7.92, 4.704],
      [11.543, 4.683],
      [15.77, 4.672],
    ],
    1.206,
    true
  )
  street(
    [
      [-10.832, 10.571],
      [-10.84, 1.708],
      [-10.784, -6.83],
    ],
    1.14
  )
  street(
    [
      [11.591, 4.685],
      [11.574, 1.712],
      [11.567, -6.973],
      [11.514, -11.531],
    ],
    1.093
  )
  street(
    [
      [-15.448, -6.925],
      [-10.722, -6.908],
      [-3.513, -6.916],
      [3.484, -6.892],
      [7.832, -6.945],
      [15.204, -6.962],
    ],
    1.102,
    true
  )
  street(
    [
      [-6.115, 1.739],
      [-6.1, 0.206],
    ],
    0.847,
    true
  )
  street(
    [
      [7.713, 1.749],
      [7.719, -0.017],
    ],
    1.143,
    true
  )
  street(
    [
      [-15.743, -12.37],
      [-8.241, -12.245],
      [-3.542, -12.217],
    ],
    1.13
  )
  street(
    [
      [3.49, -12.526],
      [11.52, -12.533],
      [15.881, -12.632],
    ],
    1.13
  )
  for (const side of [-1, 1]) {
    const w = 2.714 * side
    fence([
      [w, -13.59],
      [w, -7.74],
    ])
    fence([
      [w, -6.03],
      [w, -2.32],
      [w, 0.773],
    ])
    fence([
      [w, 2.753],
      [w, 4.13],
      [w, 6.2],
      [3.15 * side, 9.24],
      [3.428 * side, 12.3],
    ])
  }
  fence(
    [
      [-4.64, 5.48],
      [-4.43, 6.491],
      [-4.48, 8.092],
      [-6.24, 8.462],
    ],
    'bamboo',
    0.98
  )
  fence(
    [
      [8.355, -8.409],
      [8.55, -10.641],
      [9.74, -11.254],
      [10.862, -11.23],
    ],
    'wall',
    1.473
  )
  fence(
    [
      [-8.465, -4.45],
      [-10.87, -4.449],
      [-11.393, -4.766],
    ],
    'wall',
    1.79
  )
  // Small objects are free-standing. Keep the two main walking lines unobstructed.
  place('vending', -7.853, 0.609, 0.107)
  place('vending', -13.047, 0.554, 0.027)
  place('vending', 5.961, 0.153, -0.197)
  place('stall', -6.449, 3.639, -0.469)
  place('post', -4.667, 0.632, 0.118)
  place('post', 9.714, 0.23, -0.344)
  place('bus', 8.478, 3.575, PI + 0.185)
  place('bicycle', -8.516, 3.768, -0.157)
  place('bicycle', 6.976, 0.246, 0.071)
  place('bicycle', 4.393, -8.761, -1.46)
  for (const [x, z] of [
    [-10.47, 0.496],
    [-10.488, -5.832],
    [-12.74, -11.8],
    [10.62, -0.015],
    [10.543, 5.817],
    [10.554, 11.691],
  ])
    place('pole', x, z, x < 0 ? PI / 2 : -PI / 2)
  for (const side of [-1, 1]) {
    for (const z of [-11.208, -5.533, 0.59, 3.168, 8.721])
      place('streetlamp', (z > 7 ? 3.1 : 2.797) * side, z, (side * PI) / 2)
  }
  for (const [x, z, s] of [
    [-9.734, 3.468, 0.662],
    [-4.292, -3.598, 0.623],
    [-4.259, -10.686, 1.133],
    [-4.981, 9.725, 1.14],
    [4.776, 6.132, 0.792],
    [4.597, -3.73, 0.823],
    [4.276, -10.839, 0.944],
    [4.757, 9.186, 1.047],
    [-12.48, 4.113, 1.12],
    [15.99, 0.411, 0.962],
    [-4.36, -13.636, 1.115],
    [4.66, -13.935, 1.052],
    [-15.64, 4.22, 1.053],
    [1.935, -18.664, 0.951],
    [-15.67, -13.489, 1.181],
  ])
    tree('cherry', x, z, s)
  for (const [x, z, s] of [
    [-16.448, -5.223, 0.995],
    [10.728, 7.135, 0.794],
    [-11.873, 7.656, 1.17],
    [14.418, 3.33, 1.013],
    [-9.842, 10.147, 1.26],
  ])
    tree('ginkgo', x, z, s)
  for (const [x, z] of [
    [-11.706, 0.659],
    [-8.824, -4.867],
    [-9.262, -11.737],
    [-5.544, -13.33],
    [8.519, -11.622],
    [12.4, -4.548],
    [9.312, 9.758],
    [-6.747, 10.615],
    [14.609, 9.668],
    [-16.418, 1.071],
  ])
    tree('avenue', x, z, 0.887)
  for (const s of [-1, 1])
    for (const [i, z] of [-10.04, -4.05, -2.47, 3.551, 5.542, 8.852, 9.647].entries())
      tree('hydrangea', s * (4.323 + i * 0.04), z, 0.75 + 0.18 * (i % 3))
  for (const x of [-7.384, 7.462]) {
    brush('plaza', [x, -2.593], [x, 5.298], 4.348)
    brush('plaza', [x, -12.346], [x, -7.368], 4.168)
  }
  brush('plaza', [-14.882, 0.848], [15.431, 0.846], 1.73)
  brush('plaza', [11.043, -4.11], [11.26, 6.74], 2.617)
  brush('meadow', [4.38, 9.775], [4.781, 12.446], 0.896)
  return map
}
