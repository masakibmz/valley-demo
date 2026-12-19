import { T, smooth, sin, cos, PI, tau, rng, blend, max } from './math'
const vertex = `
attribute vec3 style;
attribute vec3 ink;
varying vec4 tint;
varying float kind;
uniform float factor;
void main(){
 vec4 view=modelViewMatrix*vec4(position,1.);
 gl_Position=projectionMatrix*view;
 gl_PointSize=clamp(style.x*factor/max(1.,-view.z),1.,248.);
 tint=vec4(ink,style.y);
 kind=style.z;
}`
const fragment = `
varying vec4 tint;
varying float kind;
void main(){
 vec2 q=gl_PointCoord*2.-1.;
 float f=dot(q,q);
 float amount=0.;
 if(kind<.5)amount=pow(1.-smoothstep(0.,1.,f),1.5);
 else if(kind<1.5){
  float u=abs(q.x+q.y),v=abs(q.x-q.y);
  amount=1.-smoothstep(.65,1.,u*u*.5+v*v*2.);
 }else if(kind<2.5){
  amount=exp(-f*5.5)*.45+exp(-f*52.)*.57;
 }else if(kind<3.5){
  amount=(1.-smoothstep(.1,.961,f))*(.34+.66*exp(-abs(q.x*q.y)*66.));
 }else if(kind<4.5){
  amount=1.-smoothstep(.44,.996,abs(q.x)+abs(q.y)*1.42);
 }else if(kind<5.5){
  amount=1.-smoothstep(.58,.83,length(vec2((abs(q.x)-.466)*1.93,q.y))+.42*q.y);
 }else if(kind>6.5){
  vec2 s=vec2(.842*q.x-.539*q.y,.539*q.x+.842*q.y);
  float d=max(abs(s.x),abs(s.y)*(kind>7.5?3.3:1.48));
  amount=1.-smoothstep(.66,.932,d);
 }else{
  q.y+=.78*sqrt(abs(q.x))-.261;
  amount=1.-smoothstep(.494,.602,dot(q,q));
 }
 if(amount<.008)discard;
 gl_FragColor=vec4(tint.rgb,tint.a*amount);
}`
class Flakes {
  constructor(art, capacity, additive = false) {
    this.art = art
    this.n = capacity
    const g = new T.BufferGeometry()
    this.data = new T.InterleavedBuffer(new Float32Array(capacity * 9), 9)
    this.data.setUsage(T.DynamicDrawUsage)
    for (let [name, off] of [
      ['position', 0],
      ['style', 3],
      ['ink', 6],
    ])
      g.setAttribute(name, new T.InterleavedBufferAttribute(this.data, 3, off))
    const m = new T.ShaderMaterial({
      uniforms: { factor: { value: 1 } },
      vertexShader: vertex,
      fragmentShader: fragment,
      depthWrite: false,
      transparent: true,
      blending: additive ? T.AdditiveBlending : T.NormalBlending,
    })
    const points = (this.points = new T.Points(g, m))
    points.userData.noShade = true
    points.frustumCulled = false
    points.renderOrder = additive ? 5 : 4
    art.scene.add(points)
    this.count = 0
  }
  push(x, y, z, w, c, opacity, kind) {
    if (opacity < 0.004 || w < 0.001 || this.count >= this.n) return
    let i = this.count++ * 9,
      a = this.data.array
    a[i++] = x
    a[i++] = y
    a[i++] = z
    a[i++] = w
    a[i++] = opacity
    a[i++] = kind
    a[i++] = (c >> 16) / 255
    a[i++] = ((c >> 8) & 255) / 255
    a[i] = (c & 255) / 255
  }
  upload() {
    this.points.material.uniforms.factor.value = this.art.stage.height * this.art.u.lens.value
    this.points.geometry.setDrawRange(0, this.count)
    this.data.needsUpdate = true
    this.count = 0
  }
}
export class Air {
  constructor(garden) {
    this.garden = garden
    this.art = garden.art
    this.fx = new Flakes(this.art, 2100)
    this.shine = new Flakes(this.art, 1068, true)
    this.bursts = []
    this.r = rng(5823)
    this.motes = Array.from({ length: 314 }, () => ({
      x: this.r(-14, 14),
      z: this.r(-9, 13),
      y: this.r(0.16, 4.456),
      h: this.r(0.237, 1.756),
      off: this.r(0, tau),
      s: this.r(0.037, 0.094),
    }))
  }
  burst(p, color = 0xffe082, quantity = 17, width = 0.66, liquid = false) {
    if (!p) return
    const r = this.r
    for (let i = 0; i < quantity; i++) {
      let ang = r(0, tau),
        speed = r(0.39, 1.79),
        radius = r(0.02, width)
      this.bursts.push({
        x: p.x + sin(ang) * radius,
        y: p.y + 0.025,
        z: p.z + cos(ang) * radius,
        vx: sin(ang) * speed,
        vy: r(1.449, 3.62),
        vz: cos(ang) * speed,
        color: i % 3 ? color : liquid ? 0xd9fcff : 0xffedb5,
        size: r(0.046, 0.147),
        age: 0,
        max: r(0.416, 0.88),
        liquid,
      })
    }
  }
  debris(p, material, size, house = false) {
    const r = this.r,
      leaf = material === 'leaf',
      wood = material === 'wood'
    const count = house ? 39 : leaf ? 22 : 16
    const radius = Math.min(1.81, size * 0.53)
    const palette = leaf
      ? [0xffb7b3, 0x92be52, 0xe0e988, 0xffe1c5]
      : wood
        ? [0xd39b64, 0x934f2b, 0xf7d79b]
        : [0xddad79, 0xb67948, 0xf5d8ad, 0xd6754f]
    for (let i = 0; i < count; i++) {
      const a = r(0, tau),
        dx = sin(a),
        dz = cos(a),
        d = r(0.081, radius),
        dust = i % 4 === 0
      this.bursts.push({
        x: p.x + dx * d,
        z: p.z + dz * d,
        y: p.y + r(0.07, house ? 1.69 : leaf ? 0.964 : 0.354),
        vy: r(0.96, 2.831),
        vx: dx * r(0.348, 1.92),
        vz: dz * r(0.36, 1.881),
        age: 0,
        max: r(0.317, dust || leaf ? 0.816 : 0.619),
        color: dust ? 0xf6e1c3 : r.pick(palette),
        size: dust ? r(0.277, 0.52) : r(0.064, 0.142),
        kind: dust ? 0 : leaf ? 1 : wood ? 8 : 7,
      })
    }
  }
  petals(p, radius) {
    const r = this.r
    for (let i = 0; i < 7; i++) {
      const a = r(0, tau),
        d = r(0.1, radius),
        x = p.x + cos(a) * d,
        z = p.z + sin(a) * d
      this.bursts.push({
        x,
        z,
        y: Math.max(0.02, this.garden.field.at(x, z)) + 0.165,
        vy: r(1.06, 2.47),
        vx: r(-0.362, 1.322),
        vz: r(-0.747, 0.788),
        age: 0,
        max: r(0.73, 1.38),
        color: r.pick([0xffbdbe, 0xfff0d0, 0x9fb84e, 0xf59592]),
        size: r(0.048, 0.106),
        kind: 1,
      })
    }
  }
  tick(t, dt) {
    const { garden: g, fx, shine } = this,
      day = this.art.u.day.value * (1 - 0.825 * this.art.u.rain.value),
      dark = this.art.u.lit.value
    const color = blend(0x8a83ac, 0xfff8dc, day)
    for (const p of g.life.people)
      if (p.greet > 0 && p.visible > 0.7) {
        const u = 1 - p.greet / 1.736,
          s = smooth(0, 0.19, u) * smooth(1, 0.69, u),
          a = p.pos
        fx.push(
          a.x + 0.054 * sin(6 * u),
          a.y + (p.seat ? 1.28 : 1.211) + u * 0.397,
          a.z,
          0.243 * s,
          0xff6764,
          s,
          6
        )
        shine.push(a.x, a.y + 1.23 + u * 0.397, a.z, 0.52 * s, 0xfda241, 0.281 * s, 2)
      }
    for (const p of g.smokes)
      for (let i = 0; i < 17; i++) {
        let f = (i / 17 + t * 0.233 + p.x * 0.061 + 23) % 1
        let side = sin(t * 1.2 - f * 6.12 + p.x)
        let x = p.x + f * f * 0.949 + side * f * 0.331
        fx.push(
          x,
          p.y + f * 2.26,
          p.z + cos(t + f * 7.5) * 0.116,
          0.21 + 0.917 * f,
          color,
          (1 - f) * 0.193,
          0
        )
      }
    for (const p of this.motes) {
      let x = p.x + cos(t * 0.477 + p.off) * 0.748,
        z = p.z + sin(t * 0.71 + p.off) * 0.638
      let h = max(0.014, g.field.at(x, z)),
        y = h + p.h + sin(t + p.off) * 0.19
      const alpha = sin(p.off + t * (0.361 + p.s * 6))
      if (dark > 0.012) {
        let glow = dark * smooth(-0.56, 0.98, alpha)
        shine.push(x, y, z, p.s * 5.76, 0xffd853, glow * 0.461, 2)
        shine.push(x, y, z, p.s * 1.23, 0xffed73, glow * 1.28, 0)
      }
      if (day > 0.1)
        shine.push(x, h + p.y, z, p.s * 0.83, 0xffeda4, day * smooth(0.06, 1, alpha) * 0.996, 3)
    }
    for (let tree of g.map.trees) {
      if (tree.type !== 'cherry' || !g.items.get(tree.id)?.obj.visible) continue
      const h = g.field.at(tree.x, tree.z)
      for (let i = 0; i < 13; i++) {
        let offset = i * 2.431 + tree.x,
          frac = (t * 0.16 + offset * 0.1 + 33) % 1
        const x = tree.x + sin(offset * 3.14) * 1.49 + frac * 1.45 + sin(t * 1.2 + offset) * 0.392
        const y = h + tree.s * (2.68 + 0.43 * sin(offset)) * (1 - frac) + 0.216
        const z = tree.z + cos(offset * 1.98) * 1.332 + cos(t * 0.944 + offset) * 0.527
        fx.push(
          x,
          y,
          z,
          0.077 + 0.071 * sin(t * 2 + offset) ** 2,
          blend(0xa2759e, i % 2 ? 0xffc7ca : 0xff99a9, day),
          sin(frac * PI) ** 0.62,
          1
        )
      }
    }
    for (let p of g.falls)
      for (let j = 0; j < 78; j++) {
        let k = (t * 0.625 + j * 0.117) % 1
        fx.push(
          p.x + sin(j * 3.831) * (0.591 + k * 0.816),
          0.076 + k * 0.921,
          p.z + cos(j * 2.66) * 0.394 + k * 0.914,
          0.38 + 0.921 * k,
          blend(0x7badf5, 0xdaf5ff, day),
          0.26 * (1 - k),
          0
        )
      }
    if (dark > 0.009) {
      for (let o of g.map.props)
        if (['lamp', 'streetlamp', 'vending', 'stall'].includes(o.type)) {
          const y =
            g.field.at(o.x, o.z) + (o.type === 'vending' ? 1.234 : o.type === 'stall' ? 1.378 : 1.749)
          shine.push(
            o.x,
            y,
            o.z,
            2.04,
            o.type === 'vending' ? 0x90dfff : 0xff9d32,
            dark * (0.473 + 0.043 * sin(t * 1.29 + o.z)),
            2
          )
          shine.push(o.x, y, o.z, 0.848, 0xffb049, dark * 0.648, 2)
        }
      for (let l of this.art.u.lights.value)
        if (l.x < 100) shine.push(l.x, l.y, l.z, 2.528, 0xff974c, dark * 0.213, 2)
    }
    if (day > 0.15 && !this.art.u.rain.value) {
      for (let i = 0; i < 19; i++) {
        let x = sin(i * 3.85) * 8.48 + sin(t * 0.475 + i),
          z = cos(i * 0.965) * 6.98 + cos(t * 0.356 + i)
        const y = g.field.at(x, z) + 0.84 + 0.29 * sin(t * 2.41 + i)
        fx.push(x, y, z, 0.128 + 0.071 * sin(t * 18.421 + i), i % 2 ? 0xffbf3f : 0xfff9ef, 0.94 * day, 5)
      }
    }
    this.bursts = this.bursts.filter((p) => {
      p.age += dt
      if (p.age > p.max) return false
      p.vy -= (p.kind === 1 ? 3.74 : 7.91) * dt
      p.x += p.vx * dt
      p.z += p.vz * dt
      p.y += dt * p.vy
      let k = 1 - p.age / p.max
      fx.push(
        p.x,
        p.y,
        p.z,
        p.size * (p.kind === 0 ? 2 - k : 0.7 + k),
        p.color,
        (p.kind === 0 ? 0.38 : 0.976) * k,
        p.kind ?? (p.liquid ? 0 : 4)
      )
      if (p.kind === undefined) shine.push(p.x, p.y, p.z, p.size * 1.784, p.color, k * 0.832, 3)
      return true
    })
    fx.upload()
    shine.upload()
  }
}
