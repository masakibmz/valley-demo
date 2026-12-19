import { T } from './math'
import { K } from './mesh'

// A small print shop built into the game. The atlas is typeset locally. UVs
// are inset so adjacent signs cannot bleed together at postcard resolution.
const notices = [
  ['晴川駅', '#f5f0d6', '#334742'],
  ['晴川商店', '#fff8e1', '#28605a'],
  ['花 日 和', '#953b35', '#fff3cf'],
  ['珈 琲', '#f2dbac', '#593837'],
  ['川辺食堂', '#3b5c6b', '#fff1d0'],
  ['文庫堂', '#41545e', '#fff1cf'],
  ['おでん', '#c04331', '#fff5dd'],
  ['晴川口', '#fdf1ce', '#345b70'],
  ['ミルク', '#41758e', '#fff4e2'],
  ['パン工房', '#b05942', '#fff0d7'],
  ['夏の氷', '#f7f6e7', '#416581'],
  ['花と茶', '#56837a', '#fff8dc'],
  ['写真館', '#b0443d', '#ffedd2', 1],
  ['晴川ビル', '#236778', '#fffcda', 1],
  ['書店', '#31547f', '#fffbd7', 1],
  ['薬局', '#f4f5d6', '#276f60', 1],
  ['映画館', '#9e4639', '#fff2ba', 1],
  ['喫茶店', '#70453c', '#fff1cb', 1],
  ['おでん', '#f0603f', '#fff1ce', 1],
  ['珈琲', '#eee5ca', '#693b2c', 1],
  ['ゆ', '#27546b', '#f9efd0'],
  ['郵便', '#d14738', '#fff6de'],
  ['HARUKAWA', '#356968', '#fbf0d9'],
  ['水 と 風', '#fae6b7', '#4e6c7d'],
  ['本日の珈琲', '#384e46', '#fff1d5'],
  ['自家製', '#c86445', '#fff6d2'],
  ['晴川町', '#fff2d9', '#ba4038'],
  ['涼風', '#406088', '#faf2dc'],
  ['ラムネ', '#6e9baa', '#fff9e0'],
  ['白川荘', '#e5ecda', '#3a5862'],
  ['珈琲と本', '#2d5858', '#ffdb9e', 1],
  ['花屋', '#4f876c', '#fff4c5', 1],
]
const N = 6,
  S = 248
export function atlas() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = N * S
  const c = canvas.getContext('2d')
  for (const [i, [name, bg, fg, vertical]] of notices.entries()) {
    c.save()
    c.translate(((i % N) + 0.5) * S, (Math.floor(i / N) + 0.5) * S)
    c.fillStyle = String(bg)
    c.fillRect(-S / 2, -S / 2, S, S)
    c.strokeStyle = String(fg)
    c.globalAlpha = 0.68
    c.lineWidth = 2.35
    const w = vertical ? 39 : 117,
      h = vertical ? 117 : 39
    c.strokeRect(-w, -h, w * 2, h * 2)
    c.fillStyle = String(fg)
    c.globalAlpha = 1
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    const str = String(name)
    c.font =
      '700 ' +
      (vertical ? Math.min(58, 194 / str.length) : 53) +
      'px "Yu Gothic","Microsoft YaHei UI","PingFang SC",sans-serif'
    if (vertical) {
      for (let j = 0; j < str.length; j++)
        c.fillText(str[j], 0, ((j + 0.5 - str.length / 2) * 202) / str.length + 3, 65)
    } else c.fillText(str, 0, 3, 211)
    c.restore()
  }
  const tex = new T.CanvasTexture(canvas)
  tex.anisotropy = 4
  return tex
}
export function lettering(b, id, x, y, z, w, h, frame = 0x504c4c, depth = 0.066) {
  if (frame !== null) b.box(x, y, z - depth * 0.51, w + 0.039, h + 0.046, depth, frame, K.metal, 0.008)
  const vert = notices[id][3],
    du = vert ? 0.177 : 0.488,
    dv = vert ? 0.488 : 0.177
  const pt = (u, t) =>
    b.vertex(
      x + (u * w) / 2,
      y + (t * h) / 2,
      z,
      0,
      0,
      1,
      0xffffff,
      K.letters,
      ((id % N) + 0.5 + du * u) / N,
      1 - (Math.floor(id / N) + 0.5 - dv * t) / N
    )
  b.connect(pt(-1, -1), pt(1, -1), pt(1, 1), pt(-1, 1))
}
