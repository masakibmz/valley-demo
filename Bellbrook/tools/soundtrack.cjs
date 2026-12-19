// Offline stereo print. The scheduling clock is the same one used by the
// game, independent of how long the graphics driver takes to render each frame.
const fs = require('node:fs')
const rate = 32000
async function soundtrack(page, file, duration) {
  let bytes = 0
  await page.exposeFunction('writeBellAudio', (b64) => {
    const block = Buffer.from(b64, 'base64')
    fs.appendFileSync(file, block)
    bytes += block.length
  })
  const length = Math.round(duration * rate)
  const result = await page.evaluate(
    async ({ length, rate }) => {
      const e = window.bell
      const c = new OfflineAudioContext(2, length, rate)
      const sound = new e.audio.constructor(true)
      sound.attach(c)
      await sound.ready
      if (sound.mix.samples.failed.length) throw Error('无法解码内嵌录音')
      const start = e.simTime
      const begin = () => {
        e.garden.placeTrain(start + c.currentTime)
        sound.tick(e.garden, e.cur)
      }
      const waits = []
      begin()
      let fault
      for (let i = 1; (i * rate) / 6 < length - 128; i++) {
        waits.push(
          c.suspend(i / 6).then(async () => {
            try {
              begin()
            } catch (error) {
              fault = error
            } finally {
              await c.resume()
            }
          })
        )
      }
      const rendered = await c.startRendering()
      await Promise.all(waits)
      e.garden.placeTrain(start)
      if (fault) throw fault
      const l = rendered.getChannelData(0),
        r = rendered.getChannelData(1)
      const fade = Math.min(rate * 0.57, length * 0.21)
      let peak = 0,
        stereo = 0
      for (let from = 0; from < length; from += 65536) {
        const n = Math.min(65536, length - from)
        const pcm = new Int16Array(n * 2)
        for (let j = 0; j < n; j++) {
          const i = from + j
          const gain = Math.min(1, i / (rate * 0.093), (length - 1 - i) / fade)
          const a = l[i] * gain,
            b = r[i] * gain
          peak = Math.max(peak, Math.abs(a), Math.abs(b))
          stereo += (a - b) ** 2
          pcm[j * 2] = Math.round(Math.max(-1, Math.min(1, a)) * 32767)
          pcm[j * 2 + 1] = Math.round(Math.max(-1, Math.min(1, b)) * 32767)
        }
        let raw = ''
        const bytes = new Uint8Array(pcm.buffer)
        for (let i = 0; i < bytes.length; i += 16384)
          raw += String.fromCharCode(...bytes.subarray(i, i + 16384))
        await window.writeBellAudio(btoa(raw))
      }
      return { peak, stereo, theme: e.map.theme, weather: e.map.weather }
    },
    { length, rate }
  )
  if (bytes !== length * 4 || !(result.peak > 0 && result.peak <= 1 && result.stereo > 0))
    throw Error('离线混音校验失败')
  console.log(
    'Stereo · ' + result.theme + ' · ' + result.weather + ' · ' + rate + ' Hz · ' + duration + ' s'
  )
  // One fixed gain per recording, preserving the natural rests between notes.
  const gain = Math.min(3.98, 0.752 / result.peak)
  return [
    '-f',
    's16le',
    '-ar',
    String(rate),
    '-ac',
    '2',
    '-i',
    file,
    '-af',
    'volume=' + gain.toFixed(4),
    '-c:a',
    'aac',
    '-b:a',
    '160k',
  ]
}
module.exports = { soundtrack }
