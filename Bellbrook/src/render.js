import { T, v, sin, cos, smooth, lerp, clamp, tau, PI, col, blend, rng, max, floor } from './math'
import common from './common.glsl'
import { atlas } from './lettering'
import { showers } from './weather'
import { Picker } from './picker'
import geometry from './world.vert.glsl'
import paint from './world.frag.glsl'
import finish from './finish.glsl'
import occlusion from './occlusion.glsl'
const quadVS = `varying vec2 uv0;
void main(){uv0=uv;gl_Position=vec4(position.xy,1.,1.);}`
const skyFS = `varying vec2 uv0;
uniform mat4 skyOrient;
uniform mat4 invProj;
void main(){
 vec4 p=invProj*vec4(uv0*2.-1.,1.,1.);
 vec3 ray=normalize(mat3(skyOrient)*p.xyz);
 gl_FragColor=vec4(skyColour(ray),1.);
}`
const shadowFS = `varying vec3 extra;
void main(){if(int(extra.x+.5)==14&&length(extra.yz)>.94)discard;gl_FragColor=vec4(1.);}`
const glowFS = `varying vec2 uv0;
uniform sampler2D inputTex;
uniform vec2 delta;
uniform float isolate;
vec3 read(vec2 uv){vec3 c=texture2D(inputTex,uv).rgb;
 if(isolate>.5)c*=smoothstep(.69,.999,dot(c,vec3(.27,.61,.12)))*.44;
 return c;}
void main(){
 vec3 c=read(uv0)*.165;
 for(int i=1;i<=6;i++){
  float q=float(i);
  vec2 d=delta*q;
  c+=(read(uv0+d)+read(uv0-d))*(.156*exp(-.08*q*q));
 }
 gl_FragColor=vec4(c,1.);
}`
const mat = (uniforms, vs, fs, props = {}) =>
  new T.ShaderMaterial({ uniforms, vertexShader: vs, fragmentShader: fs, side: T.DoubleSide, ...props })
function paperTexture() {
  const pixels = new Uint8Array(256 * 256),
    r = rng(749)
  for (let i = 0; i < pixels.length; i++) pixels[i] = r(0, 256)
  const t = new T.DataTexture(pixels, 256, 256, T.RedFormat)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.minFilter = t.magFilter = T.LinearFilter
  t.needsUpdate = true
  return t
}
const targets = (w = 1, h = 1) => new T.WebGLRenderTarget(w, h, { depthBuffer: true, stencilBuffer: false })
function leafTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const g = canvas.getContext('2d'),
    r = rng(81915)
  for (let variant = 0; variant < 4; variant++) {
    g.save()
    g.translate(64 + 128 * (variant % 2), 64 + 128 * Math.floor(variant / 2))
    g.beginPath()
    g.arc(0, 0, 26.5, 0, tau)
    g.fillStyle = '#b1ffff'
    g.fill()
    const tilt = r(-1.73, 1.73)
    for (let i = 0; i < 36; i++) {
      const ang = i * 2.39996,
        step = Math.pow(i / 36, 0.7) * r(37, 46),
        x = step * cos(ang),
        y = step * sin(ang)
      const L = r(12.6, 22.3),
        ww = variant === 1 ? r(4.4, 7.31) : r(6.65, 11.2)
      g.save()
      g.translate(x, y)
      g.rotate(tilt + r(-1.35, 0.83))
      g.beginPath()
      g.moveTo(-L * 0.78, 1.4)
      g.bezierCurveTo(-L * 0.28, -ww * 1.33, L * 0.33, -ww * 0.98, L, 0)
      g.bezierCurveTo(L * 0.24, ww * 0.74, -L * 0.22, ww * 1.59, -L * 0.78, 1.4)
      g.fillStyle = 'rgb(' + r.int(143, 255) + ',255,255)'
      g.fill()
      g.restore()
    }
    g.restore()
  }
  const tex = new T.CanvasTexture(canvas)
  tex.premultiplyAlpha = false
  return tex
}
const wrap = (map) => Object.fromEntries(Object.entries(map).map(([k, v]) => [k, { value: v }]))
export class Painter {
  constructor(canvas) {
    let renderer = (this.renderer = new T.WebGLRenderer({
      canvas,
      powerPreference: 'high-performance',
      antialias: false,
      alpha: false,
      preserveDrawingBuffer: false,
    }))
    renderer.setClearColor(0xc0d9ed)
    renderer.info.autoReset = false
    this.scene = new T.Scene()
    this.camera = new T.PerspectiveCamera(26, 1, 0.24, 180)
    this.camera.position.set(8, 16, 28)
    this.reflCam = this.camera.clone()
    this.screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2)
    this.shadowCam = new T.OrthographicCamera(-21, 21, 21, -21, 0.1, 108)
    const depth = (this.shadowMap = targets(2560, 2560))
    depth.depthTexture = new T.DepthTexture(2560, 2560, T.UnsignedIntType)
    depth.depthTexture.compareFunction = T.LessEqualCompare
    depth.depthTexture.minFilter = depth.depthTexture.magFilter = T.LinearFilter
    const stage = (this.stage = targets())
    stage.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType)
    this.reflection = targets()
    this.aura = [targets(), targets()]
    this.shade = targets()
    this.shade.texture.minFilter = this.shade.texture.magFilter = T.NearestFilter
    this.u = wrap({
      lookAtWorld: v(),
      eyeAxis: v(),
      sunDir: v(1, 1, 1).normalize(),
      sunshine: v(),
      fill: v(),
      air: v(),
      zenith: v(),
      japanese: 0,
      localHour: 10,
      lettering: null,
      day: 1,
      sunset: 0,
      lit: 0,
      clock: 0,
      focus: 31,
      bokeh: 1,
      fogStrength: 1,
      rain: 0,
      humidity: 0,
      streetView: 0,
      ducks: Array.from({ length: 3 }, () => new T.Vector2(100, 100)),
      splashes: Array.from({ length: 5 }, () => v(0, 0, -20)),
      field: null,
      eddies: null,
      cover: null,
      leafTex: leafTexture(),
      paper: paperTexture(),
      lightMatrix: new T.Matrix4(),
      lakeVP: new T.Matrix4(),
      skyOrient: new T.Matrix4(),
      invProj: new T.Matrix4(),
      mirror: 0,
      shadeTex: depth.depthTexture,
      pixelShadow: 1 / depth.width,
      lakeTex: this.reflection.texture,
      feet: Array.from({ length: 20 }, () => v(400, 0, 0)),
      lights: Array.from({ length: 24 }, () => v(400, 0, 0)),
      wakes: Array.from({ length: 4 }, () => new T.Vector2(100, 100)),
      brush: v(0, 0, -1),
      brushHue: col(0xfff2bd),
      brushLife: 1,
      breeze: new T.Vector4(0, 0, 0, 0),
      touchTime: -10,
      reach: 1,
      pixel: new T.Vector2(),
      lens: 1,
      detail: 1,
      contact: this.shade.texture,
      stepAO: new T.Vector2(),
      frame: stage.texture,
      outline: null,
      highlight: 0,
      depths: stage.depthTexture,
      glow: this.aura[1].texture,
    })
    this.theme = 'valley'
    this.drops = showers(this)
    this.splashIndex = 0
    this.walkBlend = 0
    this.picker = new Picker(this)
    this.material = mat(this.u, geometry, common + paint)
    this.shadowMat = mat(this.u, geometry, shadowFS, { colorWrite: false })
    this.quad = new T.PlaneGeometry(2, 2)
    this.sky = new T.Mesh(
      this.quad,
      mat(this.u, quadVS, common + skyFS, { depthTest: false, depthWrite: false })
    )
    this.sky.frustumCulled = false
    this.sky.renderOrder = -10000
    this.scene.add(this.sky)
    this.blurU = wrap({ delta: new T.Vector2(), inputTex: null, isolate: 0 })
    this.blur = new T.Mesh(
      this.quad,
      mat(this.blurU, quadVS, glowFS, { depthTest: false, depthWrite: false })
    )
    this.contacts = new T.Mesh(
      this.quad,
      mat(this.u, quadVS, occlusion, { depthTest: false, depthWrite: false })
    )
    this.contacts.frustumCulled = false
    this.post = new T.Mesh(this.quad, mat(this.u, quadVS, finish, { depthTest: false, depthWrite: false }))
    this.post.frustumCulled = this.blur.frustumCulled = false
    this.onQuality = null
    this.details = 1
    this.dirty = true
    this.lastMirror = -1
    this.frame = 0
    this.field = null
    this.detailDirty = true
    this.setDay(9)
  }
  splash(p, time) {
    const rings = this.u.splashes.value
    rings[this.splashIndex++ % rings.length].set(p.x, p.z, time)
  }
  atmosphere(weather) {
    this.weather = weather
    this.u.rain.value = weather === 'rain' ? 1 : 0
    this.u.humidity.value = weather === 'mist' ? 1 : weather === 'rain' ? 0.487 : 0
    this.u.fogStrength.value = 1 + this.u.humidity.value * 1.53
    this.drops.geometry.setDrawRange(0, weather === 'rain' ? [1380, 3536, 5184][this.details] * 6 : 0)
  }
  setDay(hour) {
    const u = this.u
    const old = this.hour
    this.hour = hour
    const day = smooth(5, 7.7, hour) * smooth(19.9, 17.1, hour)
    const glow =
      smooth(4.55, 6.2, hour) * smooth(10, 6.25, hour) +
      smooth(15, 18.36, hour) * smooth(20.18, 18.25, hour)
    const lit = 1 - smooth(5.4, 7.3, hour) * smooth(19.52, 17.23, hour)
    const arc = ((hour - 6) * PI) / 12
    let x = -cos(arc),
      y = max(0.23, sin(arc)),
      z = 0.49 + 0.19 * cos(arc)
    // Crossfade the direction into moonlight, including when scrubbing the clock.
    const moon = 1 - smooth(4.35, 5.96, hour) * smooth(20.47, 18.69, hour)
    x = lerp(x, -0.71, moon)
    z = lerp(z, -0.64, moon)
    y = lerp(max(y, 0.483 + 0.221 * glow), 0.76, moon)
    u.sunDir.value.set(x, y, z).normalize()
    u.day.value = day
    u.sunset.value = glow
    u.lit.value = lit
    u.localHour.value = hour
    u.sunshine.value = col(blend(0x2d3f68, 0x89765e, day)).lerp(col(0xf69e52), glow * 0.888)
    u.fill.value = col(blend(0x354a75, 0xacbcdc, day)).lerp(col(0x9985ba), glow * 0.682)
    u.air.value = col(blend(0x5870ac, 0xfff4d9, day)).lerp(col(0xffbe83), glow)
    u.zenith.value = col(blend(0x151e50, 0x78c7ee, day)).lerp(col(0x7e7fbd), glow)
    const city = this.theme === 'harukawa'
    u.japanese.value = city ? 1 : 0
    if (city) {
      u.lettering.value ??= atlas()
      u.sunshine.value = col(blend(0x273855, 0x83755e, day)).lerp(col(0xf89559), glow * 0.859)
      u.fill.value = col(blend(0x334f76, 0xabc5e4, day)).lerp(col(0x997caf), glow * 0.649)
      u.zenith.value = col(blend(0x0e2448, 0x4faee6, day)).lerp(col(0x7762ad), glow * 0.787)
      u.air.value = col(blend(0x38598e, 0xcdeef4, day)).lerp(col(0xff927e), glow * 0.942)
    }
    if (u.humidity.value) {
      const wet = u.rain.value
      u.sunshine.value.multiplyScalar(wet ? 0.595 : 0.792)
      u.fill.value.lerp(col(blend(0x394978, 0xb3bfcb, day)), wet ? 0.592 : 0.373)
      u.air.value.lerp(col(blend(0x405785, 0xc4d2dc, day)), wet ? 0.698 : 0.422)
      u.zenith.value.lerp(u.air.value, wet ? 0.734 : 0.601)
    }
    if (old !== hour) this.dirty = true
  }
  resize(w, h, detail = this.details, exporting = false) {
    w = max(2, Math.round(w))
    h = max(2, Math.round(h))
    const aspect = w / h
    this.details = detail
    this.exporting = exporting
    this.detailDirty = true
    this.camera.aspect = aspect
    this.setLens(this.walkBlend)
    this.atmosphere(this.weather)
    this.renderer.setSize(w, h, false)
    // Re-create framebuffer attachments when changing MSAA, even when the
    // window happens to have the exact same resolution at two quality levels.
    const samples = exporting ? 4 : detail > 1 ? 2 : 0
    if (this.stage.samples !== samples) {
      this.stage.dispose()
      this.stage.samples = samples
    }
    this.stage.setSize(w, h)
    const refl = exporting ? 0.69 : detail === 0 ? 0.32 : 0.49
    this.reflection.setSize(floor(w * refl), floor(h * refl))
    this.aura.forEach((q) => q.setSize(max(1, floor(w / 4)), max(1, floor(h / 4))))
    const res = exporting ? 4096 : [1536, 2560, 3072][detail]
    this.shadowMap.setSize(res, res)
    this.u.pixelShadow.value = 1 / res
    // A freshly resized depth target must be written before sampling it, even
    // when the low-power mode normally skips shadows for several frames.
    this.lastShadow = undefined
    this.lastMirror = -Infinity
    this.u.detail.value = detail === 0 ? 0.0 : 1
    const ao = exporting ? 0.753 : detail === 2 ? 0.617 : 0.5
    this.shade.setSize(max(1, floor(w * ao)), max(1, floor(h * ao)))
    this.u.stepAO.value.set(1 / this.shade.width, 1 / this.shade.height)
    this.u.pixel.value.set(1 / w, 1 / h)
    this.u.lens.value = 0.5 / Math.tan((this.camera.fov * PI) / 360)
    this.dirty = true
  }
  setLens(blend) {
    this.walkBlend = this.u.streetView.value = blend
    const f = clamp(Math.pow(1.55 / this.camera.aspect, 0.74), 1, 2.2)
    this.camera.fov = lerp(26 * f, Math.min(85, 60 * f), blend)
    this.camera.updateProjectionMatrix()
    this.u.lens.value = 0.5 / Math.tan((this.camera.fov * PI) / 360)
  }
  view(target, distance, pitch, yaw) {
    let c = this.camera
    c.position
      .set(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch))
      .multiplyScalar(distance)
      .add(target)
    c.lookAt(target)
    c.updateMatrixWorld()
    this.u.lookAtWorld.value.copy(target)
    this.u.eyeAxis.value.set(sin(yaw), 0, cos(yaw))
    this.target = target
    this.u.focus.value = distance
  }
  skyView(cam) {
    this.u.skyOrient.value.copy(cam.matrixWorld)
    this.u.invProj.value.copy(cam.projectionMatrixInverse)
  }
  render(t, moving = false) {
    const { renderer: r, camera, scene, u, shadowCam: light, stage, reflCam: mirror, field } = this
    u.clock.value = t
    r.info.reset()
    const dirty = this.dirty || this.exporting,
      eco = this.details === 0
    if (this.detailDirty) {
      this.detailDirty = false
      this.onQuality?.(this.details)
    }
    const updateShadow =
      !eco || this.exporting || t - this.lastShadow > 0.12 || this.lastShadow === undefined
    if ((dirty && updateShadow) || t - this.lastShadow > (eco ? 0.57 : 0.112)) {
      let anchor = this.target.clone()
      anchor.y = 2
      light.position.copy(u.sunDir.value).multiplyScalar(48).add(anchor)
      light.lookAt(anchor)
      light.updateMatrixWorld()
      u.lightMatrix.value.multiplyMatrices(light.projectionMatrix, light.matrixWorldInverse)
      this.sky.visible = field.pond.visible = false
      scene.overrideMaterial = this.shadowMat
      scene.traverseVisible((o) => {
        if (o.userData.noShade) o.visible = false
      })
      if (eco) field.mesh.geometry = field.coarse
      r.setRenderTarget(this.shadowMap)
      r.render(scene, light)
      field.mesh.geometry = field.fine
      scene.traverse((o) => {
        if (o.userData.noShade) o.visible = true
      })
      scene.overrideMaterial = null
      this.sky.visible = true
      this.lastShadow = t
    }
    if (
      ((dirty || moving) && (!eco || t - this.lastMirror > 0.117)) ||
      t - this.lastMirror > (eco ? 0.372 : 0.077)
    ) {
      mirror.projectionMatrix.copy(camera.projectionMatrix)
      mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse)
      mirror.position.copy(camera.position)
      mirror.position.y *= -1
      mirror.up.set(0, -1, 0)
      mirror.lookAt(this.target.x, -this.target.y, this.target.z)
      mirror.updateMatrixWorld()
      u.lakeVP.value.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse)
      this.skyView(mirror)
      u.mirror.value = 1
      field.pond.visible = false
      u.lakeTex.value = null
      if (eco) {
        scene.traverse((o) => {
          if (o.userData.cheapMirror) {
            o.userData.wasVisible = o.visible
            o.visible = false
          }
        })
        field.mesh.geometry = field.coarse
      }
      r.setRenderTarget(this.reflection)
      r.render(scene, mirror)
      if (eco) {
        field.mesh.geometry = field.fine
        scene.traverse((o) => {
          if (o.userData.cheapMirror) o.visible = o.userData.wasVisible
        })
      }
      u.lakeTex.value = this.reflection.texture
      u.mirror.value = 0
      this.lastMirror = t
    }
    field.pond.visible = true
    this.skyView(camera)
    r.setRenderTarget(stage)
    r.render(scene, camera)
    this.picker.highlight()
    if (!eco) {
      r.setRenderTarget(this.shade)
      r.render(this.contacts, this.screen)
    }
    this.blurU.inputTex.value = stage.texture
    this.blurU.isolate.value = 1
    this.blurU.delta.value.set(1 / this.aura[0].width, 0)
    r.setRenderTarget(this.aura[0])
    r.render(this.blur, this.screen)
    this.blurU.inputTex.value = this.aura[0].texture
    this.blurU.isolate.value = 0
    this.blurU.delta.value.set(0, 1 / this.aura[1].height)
    r.setRenderTarget(this.aura[1])
    r.render(this.blur, this.screen)
    r.setRenderTarget(null)
    r.render(this.post, this.screen)
    this.frame++
    this.dirty = false
  }
}
