declare module 'three'
declare module '*.glsl' {
  const glsl: string
  export default glsl
}
interface Window {
  bell: import('./editor').Editor
  webkitAudioContext?: typeof AudioContext
}
declare module '*.mp3' {
  const base64: string
  export default base64
}
