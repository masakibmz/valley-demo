// All recordings are part of the HTML. See AUDIO_SOURCES.md for provenance.
import p42 from './audio/p42.mp3'
import p48 from './audio/p48.mp3'
import p54 from './audio/p54.mp3'
import p60 from './audio/p60.mp3'
import p66 from './audio/p66.mp3'
import p72 from './audio/p72.mp3'
import p78 from './audio/p78.mp3'
import h48 from './audio/h48.mp3'
import h54 from './audio/h54.mp3'
import h60 from './audio/h60.mp3'
import h66 from './audio/h66.mp3'
import h72 from './audio/h72.mp3'
import thrush from './audio/thrush.mp3'
import summer from './audio/summer.mp3'
import brook from './audio/brook.mp3'

import textures from './audio/textures.mp3'
const assets = {
  textures,
  thrush,
  summer,
  brook,
  p60,
  p54,
  p66,
  p48,
  p72,
  p42,
  p78,
  h60,
  h54,
  h66,
  h48,
  h72,
}
const measured = {
  p42: 92.14,
  p48: 130.24,
  p54: 184.62,
  p60: 261.24,
  p66: 368.58,
  p72: 522.41,
  p78: 738.78,
  h48: 130.39,
  h54: 185.09,
  h60: 261.41,
  h66: 370.62,
  h72: 523.07,
}
export const hz = (key) => 440 * 2 ** ((key - 69) / 12)
export class Samples {
  constructor(context) {
    this.buffers = new Map()
    this.failed = []
    this.loaded = false
    this.ready = Promise.all(
      Object.entries(assets).map(async ([name, base64]) => {
        try {
          const bin = atob(base64)
          const bytes = new Uint8Array(bin.length)
          for (let j = 0; j < bin.length; j++) bytes[j] = bin.charCodeAt(j)
          const buf = await context.decodeAudioData(bytes.buffer)
          this.buffers.set(name, buf)
        } catch {
          this.failed.push(name)
        }
      })
    ).then(() => {
      this.loaded = true
    })
  }
  texture(kind, variant) {
    const buffer = this.buffers.get('textures')
    const row = ['stone', 'leaf', 'earth', 'wood', 'cloth', 'metal'].indexOf(kind)
    if (!buffer || row < 0) return null
    return {
      buffer,
      offset: (row * 3 + (variant % 3)) * 0.375,
      mix: [0.84, 0.44, 0.35, 0.847, 0.725, 0.501][row],
      rate: [1.542, 0.939, 0.946, 1.379, 1.271, 0.81][row],
    }
  }
  note(voice, key) {
    const k =
      (voice === 'harp' ? 'h' : 'p') +
      Math.max(voice === 'harp' ? 48 : 42, Math.min(voice === 'harp' ? 72 : 78, Math.round(key / 6) * 6))
    const buffer = this.buffers.get(k)
    return buffer ? { buffer, rate: hz(key) / measured[k] } : null
  }
}
