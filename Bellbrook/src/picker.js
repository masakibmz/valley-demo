import { T, v, clamp } from './math'
import vertex from './world.vert.glsl'

// Reuse the live vertex program (foliage cards, ivy, growing bricks, wind).
// A single-pixel visibility pass resolves overlapping silhouettes only as
// the pointer moves. The second pass draws the selected object's visible ink.
const idFS = `
uniform sampler2D leafTex;
uniform sampler2D depths;
uniform vec2 pixel;
uniform float identifier;
uniform vec3 scope;
varying vec3 pos;
varying vec3 norm;
varying vec3 extra;
void main(){
 if(int(extra.x+.5)==14){
  vec2 axis=normalize(norm.xy+vec2(.17,.25));
  vec2 q=mat2(axis.x,axis.y,-axis.y,axis.x)*extra.yz;
  vec2 atlas=step(vec2(0.),norm.xz);
  if(max(abs(q.x),abs(q.y))>1. || texture2D(leafTex,q*.25+.25+atlas*.5).a<.39)discard;
 }
 if(identifier<0.){
  if(scope.z>0.&&distance(pos.xz,scope.xy)>scope.z)discard;
  if(gl_FragCoord.z>texture2D(depths,gl_FragCoord.xy*pixel).x+.000044)discard;
  gl_FragColor=vec4(1.);
 }else{
  float depth=floor(clamp(length(pos-cameraPosition)*512.,0.,65535.));
  gl_FragColor=vec4(mod(identifier,256.),floor(identifier/256.),mod(depth,256.),floor(depth/256.))/255.;
 }
}`
export class Picker {
  constructor(art) {
    this.art = art
    this.selected = null
    this.scene = new T.Scene()
    this.eye = new T.PerspectiveCamera()
    this.material = new T.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: idFS,
      side: T.DoubleSide,
      uniforms: { ...art.u, identifier: { value: 0 }, scope: { value: v(0, 0, -1) } },
    })
    this.cache = new WeakMap()
    this.pixel = new Uint8Array(4)
    this.sample = new T.WebGLRenderTarget(1, 1)
    this.mask = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
    this.clear = new T.Color()
  }
  add(obj, id) {
    obj.traverseVisible((m) => {
      if (!m.isMesh) return
      let p = this.cache.get(m)
      if (!p) {
        p = new T.Mesh(m.geometry, this.material)
        p.matrixAutoUpdate = false
        p.onBeforeRender = () => {
          this.material.uniforms.identifier.value = p.userData.id
          this.material.uniformsNeedUpdate = true
        }
        this.cache.set(m, p)
      }
      p.geometry = m.geometry
      p.matrix.copy(m.matrixWorld)
      p.matrixWorldNeedsUpdate = true
      p.userData.id = id
      this.scene.add(p)
    })
  }
  render(target, cam) {
    const r = this.art.renderer,
      before = r.getRenderTarget()
    r.getClearColor(this.clear)
    const alpha = r.getClearAlpha()
    r.setClearColor(0, 0)
    try {
      r.setRenderTarget(target)
      r.render(this.scene, cam)
    } finally {
      this.scene.clear()
      r.setClearColor(this.clear, alpha)
      r.setRenderTarget(before)
    }
  }
  pick(e, x, y) {
    const { camera, renderer, stage } = this.art
    const ids = [null]
    e.garden.root.updateWorldMatrix(true, true)
    const cam = this.eye.copy(camera)
    const X = clamp(Math.floor((x * stage.width) / innerWidth), 0, stage.width - 1),
      Y = clamp(Math.floor((y * stage.height) / innerHeight), 0, stage.height - 1)
    cam.setViewOffset(stage.width, stage.height, X, Y, 1, 1)
    cam.updateMatrixWorld()
    const frustum = new T.Frustum().setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
    )
    for (const pair of e.garden.items.values()) {
      const obj = pair.obj
      if (!obj.visible || (obj.isMesh && !frustum.intersectsObject(obj))) continue
      this.add(obj, ids.length)
      ids.push(pair)
    }
    this.render(this.sample, cam)
    renderer.readRenderTargetPixels(this.sample, 0, 0, 1, 1, this.pixel)
    const [a, b, c, d] = this.pixel,
      pair = ids[a + b * 256]
    if (!pair) return null
    const distance = (c + d * 256) / 512
    return { pair, point: e.raycast(x, y).at(distance, v()), distance }
  }
  highlight() {
    const { stage, camera, u, exporting } = this.art
    const hit = this.selected
    u.highlight.value = 0
    if (!hit?.pair.obj.visible || !hit.pair.obj.parent || exporting) return
    this.mask.setSize(stage.width, stage.height)
    this.material.uniforms.scope.value.set(hit.point.x, hit.point.z, hit.radius || -1)
    this.add(hit.pair.obj, -1)
    this.render(this.mask, camera)
    u.outline.value = this.mask.texture
    u.highlight.value = 1
  }
}
