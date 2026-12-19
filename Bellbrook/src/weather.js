import { T, rng } from './math'

export const weatherNames = { clear: '晴', mist: '薄雾', rain: '微雨' }
// Each drop is a narrow world-space ribbon. Using the scene depth buffer keeps
// distant drops behind the houses. The seed is stable when exporting or pausing.
const vertex = `
attribute vec3 seed;
uniform float clock;
uniform float rain;
uniform float mirror;
uniform vec2 pixel;
uniform vec3 lookAtWorld;
varying vec2 shape;
varying float alpha;
void main(){
 vec3 center=vec3(lookAtWorld.x,4.,lookAtWorld.z);
 float speed=5.47+3.51*seed.z;
 vec3 dir=vec3(.123+.028*sin(clock*.27),-1.,.046);
 vec3 p=position+dir*clock*speed;
 p=mod(p-center+vec3(18.,10.,18.),vec3(36.,20.,36.))-vec3(18.,10.,18.)+center;
 p+=uv.y*dir*(.087+.198*seed.x);
 vec4 view=viewMatrix*vec4(p,1.);
 vec4 pp=projectionMatrix*view;
 vec3 line=mat3(viewMatrix)*dir;
 vec2 side=normalize(vec2(-line.y,line.x)+.0001);
 float w=clamp(3.9/max(1.,-view.z),.98,1.63)*max(1.,.00066/pixel.y);
 pp.xy+=side*uv.x*pixel*pp.w*w*1.44;
 gl_Position=pp;
 alpha=(.112+.27*seed.y)*rain*(1.-mirror)*smoothstep(.51,2.52,-view.z)*smoothstep(-.13,.345,p.y);
 shape=uv;
}`
const fragment = `
uniform float day;
varying vec2 shape;
varying float alpha;
void main(){
 float f=(1.-smoothstep(.052,1.,abs(shape.x)))*(1.-shape.y*shape.y);
 gl_FragColor=vec4(mix(vec3(.615,.768,.963),vec3(.882,.974,1.),day),alpha*f);
}`
export function showers(art) {
  const g = new T.BufferGeometry(),
    r = rng(7129),
    index = [],
    points = [],
    uv = [],
    seeds = []
  for (let i = 0; i < 5184; i++) {
    const x = r(0, 36),
      y = r(0, 20),
      z = r(0, 36),
      a = r(),
      b = r(),
      c = r()
    for (const u of [-1, 1])
      for (const t of [-1, 1]) {
        points.push(x, y, z)
        uv.push(u, t)
        seeds.push(a, b, c)
      }
    const j = i * 4
    index.push(j, j + 1, j + 2, j + 1, j + 2, j + 3)
  }
  for (const [name, array] of Object.entries({ position: points, uv, seed: seeds }))
    g.setAttribute(name, new T.Float32BufferAttribute(array, name === 'uv' ? 2 : 3))
  g.setIndex(index)
  g.setDrawRange(0, 0)
  const mat = new T.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: art.u,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    forceSinglePass: true,
  })
  const drops = new T.Mesh(g, mat)
  drops.renderOrder = 6
  drops.frustumCulled = false
  drops.userData.noShade = true
  drops.userData.cheapMirror = true
  art.scene.add(drops)
  return drops
}
