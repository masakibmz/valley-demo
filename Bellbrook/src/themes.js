// Pure descriptors are shared by geometry, UI, file validation and the recorder.
// The original house and tower keep their v1 dimensions and palette indices.
export const buildings = {
  house: [3.33, 2.44, 2.359, 2],
  tower: [2.12, 2.12, 3.91, 1],
  pavilion: [2.73, 2.48, 2.04, 0],
  arcade: [5.4, 2.1, 2.396, 1],
  mill: [3.43, 2.839, 3.965, 2],
  residence: [3.48, 2.93, 3.736, 0],
  machiya: [3.09, 2.65, 3.979, 1],
  apartment: [4.412, 3.028, 5.84, 1],
  office: [2.51, 2.872, 7.58, 2],
  store: [4.59, 3.152, 2.42, 2],
  station: [5.108, 2.76, 2.956, 1],
}
export const isBuilding = (type) => Object.hasOwn(buildings, type)
export function dimensions(type) {
  const [w, d, h, fancy] = buildings[type]
  return { w, d, h, fancy }
}
export const isPath = (type) => type === 'path' || type === 'paving'
export const isFlower = (type) => type === 'flowers' || type === 'hydrangea'
export const isFlat = (type) => ['apartment', 'office', 'store'].includes(type)
export const valleyRoofs = ['#c96645', '#526990', '#dba04b', '#468782', '#99657b', '#798553']
export const walls = [0xffe2b8, 0xe0e4dc, 0xf3c0a0, 0xc7dfcd, 0xecd5cb, 0xffefcb]
export const valleyProps = ['tea', 'bench', 'lamp', 'cart', 'well', 'signpost']
export const cityProps = ['vending', 'bus', 'pole', 'streetlamp', 'stall', 'post', 'bicycle']
export const props = valleyProps.concat(cityProps)
export const cityHouses = ['residence', 'machiya', 'apartment', 'office', 'store', 'station']
export const valleyHouses = ['house', 'tower', 'pavilion', 'arcade', 'mill']
export const cityTrees = ['cherry', 'ginkgo', 'maple', 'avenue', 'hydrangea']
export const valleyTrees = ['cherry', 'lime', 'maple', 'pine', 'flowers']
export const trees = valleyTrees.concat(cityTrees)
export const themeLabels = {
  pavilion: '观景亭',
  arcade: '拱廊',
  mill: '风车屋',
  cart: '鲜花车',
  well: '石井',
  signpost: '路标',
  residence: '一户建',
  machiya: '町屋小店',
  apartment: '小公寓',
  office: '窄商楼',
  store: '便利店',
  station: '小车站',
  vending: '贩卖机',
  bus: '公交站',
  pole: '电线杆',
  streetlamp: '街灯',
  stall: '关东煮',
  post: '邮筒',
  bicycle: '自行车',
  hydrangea: '紫阳花',
  ginkgo: '银杏',
  avenue: '行道树',
  paving: '商店街',
  bamboo: '竹垣',
}
export const cityLabels = {
  path: '柏油巷',
  wall: '混凝土墙',
  fence: '白护栏',
  road: '街道',
  forest: '植栽',
}
// wall, tile or fascia, timber, joinery, accent/sign colour, metal
export const cityPalettes = [
  [0xfff1d6, 0x536577, 0xab6a45, 0x655150, 0xcd5446, 0x465369],
  [0xafd5cd, 0x427c83, 0x895c41, 0x3a616a, 0x2f837c, 0x435868],
  [0xeab584, 0x754f4d, 0xa05839, 0x573836, 0xab3d36, 0x5b4d4d],
  [0x8a9bab, 0x3e485e, 0xc28559, 0x424660, 0x48577c, 0x48586a],
  [0xd58c74, 0x664952, 0x8c4e3a, 0x583d39, 0xad4236, 0x413944],
  [0xf6dbaa, 0xb56553, 0x9c694b, 0x527379, 0xc38132, 0x556366],
]
export const themes = {
  valley: {
    name: '铃溪谷',
    title: '欧式花谷 · 铃溪谷',
    buildings: valleyHouses,
    props: valleyProps,
    trees: valleyTrees,
    road: ['path', 'wall', 'fence'],
    colors: valleyRoofs,
    names: ['砖红', '黛蓝', '蜜糖', '铜绿', '莓紫', '橄榄'],
    photos: ['晨光山谷', '花下茶叙', '落日石桥', '小镇夜灯'],
    views: [
      [[0, 4.36, 0.42], 43.77, 0.477, 0.329, 9.32],
      [[-3.77, 1.71, 2.87], 13.27, 0.286, 0.231, 16.31],
      [[2.72, 2.726, 2.862], 25.339, 0.369, -0.642, 18.36],
      [[1.16, 2.66, 2.193], 30.71, 0.428, -0.607, 19.586],
    ],
  },
  harukawa: {
    name: '晴川町',
    title: '日式街区 · 晴川町',
    buildings: cityHouses,
    props: cityProps,
    trees: cityTrees,
    road: ['path', 'paving', 'wall', 'fence', 'bamboo'],
    colors: ['#fff1d6', '#82bbb5', '#bd7d4d', '#536078', '#c47159', '#f9cb77'],
    names: ['奶白灰泥', '浅青瓷砖', '暖木', '深炭', '砖红', '蜂蜜黄'],
    photos: ['樱花运河', '街角商店', '坂道晚霞', '晴川夜色'],
    views: [
      [[0.048, 4.139, 0.246], 47.117, 0.483, 0.405, 10.45],
      [[-6.008, 3.138, -0.615], 18.247, 0.329, 0.663, 11.808],
      [[3.404, 3.077, -2.312], 25.591, 0.366, -0.398, 18.156],
      [[-0.274, 2.227, 1.561], 31.879, 0.435, 0.192, 19.497],
    ],
  },
}
export function modeList(theme, key, fallback) {
  const d = themes[theme] || themes.valley
  if (key === 'build') return d.buildings.concat(d.props, 'adjust')
  if (key === 'forest') return d.trees.concat('meadow', 'shore')
  if (key === 'road') return d.road
  return fallback
}
export function roofHeight(o) {
  if (o.type === 'tower') return o.w * 1.011 + 0.26
  if (isFlat(o.type)) return o.type === 'store' ? 0.311 : 0.728
  if (o.type === 'pavilion') return 0.534 * o.d + 0.285
  if (o.type === 'arcade') return 0.359 * o.d + 0.073
  if (cityHouses.includes(o.type)) return o.d * (o.type === 'station' ? 0.429 : 0.316) + 0.117
  return o.d * 0.729 + 0.086
}

export function levels(o) {
  return Math.max(1, Math.min(7, Math.round(o.h / 1.935)))
}
