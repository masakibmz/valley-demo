// Record real engine frames at a fixed simulation rate. The browser runs in
// a temporary, offline context, so it cannot change the player's auto-save.
const { soundtrack } = require('./soundtrack.cjs')
const { tmpdir } = require('node:os')
const { chromium } = require('playwright-core')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { once } = require('node:events')
const { spawn, spawnSync } = require('node:child_process')
const { parseArgs } = require('node:util')
const { values } = parseArgs({
  options: {
    theme: { type: 'string' },
    audio: { type: 'boolean', default: false },
    weather: { type: 'string' },
    scene: { type: 'string', default: '1' },
    time: { type: 'string' },
    duration: { type: 'string', default: '20' },
    map: { type: 'string' },
    out: { type: 'string' },
    uhd: { type: 'boolean', default: false },
  },
})
const scene = Number(values.scene) - 1,
  seconds = Number(values.duration)
const time = values.time == null ? null : Number(values.time)
const width = values.uhd ? 3840 : 1920,
  height = values.uhd ? 2160 : 1080
const fps = 30
const output = path.resolve(values.out || '../铃溪谷-动态风景-' + Date.now() + '.mp4')
const ff = process.env.BELL_FFMPEG || 'ffmpeg'
const root = path.resolve(__dirname, '../..')
const browserExe =
  process.env.BELL_BROWSER ||
  ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe']
    .flatMap((name) =>
      [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]
        .filter(Boolean)
        .map((dir) => path.join(dir, name))
    )
    .find((file) => fs.existsSync(file))
async function main() {
  if (
    !Number.isInteger(scene) ||
    scene < 0 ||
    scene > 3 ||
    !(seconds >= 1 && seconds <= 600) ||
    (time !== null && !(time >= 0 && time <= 24))
  )
    throw Error('请指定镜头 1–4、1–600 秒和 0–24 的时间。')
  if (values.theme && !['valley', 'harukawa'].includes(values.theme))
    throw Error('主题可以选择 valley 或 harukawa。')
  if (values.map && values.theme) throw Error('自定义存档已包含主题，请仅指定 --map。')
  if (values.weather && !['clear', 'mist', 'rain'].includes(values.weather))
    throw Error('天气可以选择 clear、mist 或 rain。')
  if (fs.existsSync(output)) throw Error('输出文件已经存在，请换一个名字。')
  if (spawnSync(ff, ['-version'], { windowsHide: true }).status !== 0)
    throw Error('请先安装 FFmpeg，或把 BELL_FFMPEG 设为可执行文件路径。')
  const browser = await chromium.launch({
    executablePath: browserExe,
    headless: true,
    args:
      process.platform === 'win32'
        ? ['--force-high-performance-gpu', '--use-angle=d3d11', '--enable-gpu']
        : [],
  })
  let encoder, cache, pcm
  const frames = Math.round(fps * seconds)
  try {
    const page = await browser.newPage({ offline: true, viewport: { width, height } })
    const warnings = []
    page.on('request', (r) => {
      if (/^https?:/i.test(r.url())) warnings.push('非本地请求 ' + r.url())
    })
    page.on('pageerror', (e) => warnings.push(e.message))
    page.on('console', (m) => {
      if (['error', 'warning'].includes(m.type())) warnings.push(m.text())
    })
    await page.goto(pathToFileURL(path.join(root, '铃溪谷.html')).href)
    await page.waitForFunction(() => window.bell)
    if (values.theme) await page.evaluate((theme) => window.bell.showWorld(theme), values.theme)
    if (values.map) {
      await page.setInputFiles('#loadfile', path.resolve(values.map))
      await page.waitForFunction(() => window.bell.past.length > 0, null, { timeout: 12000 })
    }
    await page.evaluate(
      ({ width, height, scene, time, weather }) => {
        const e = window.bell
        e.capture = true
        e.snap(scene, true, true)
        if (weather) e.setWeather(weather)
        if (time !== null) e.setDay(time)
        e.art.resize(width, height, 2, width > 1920)
        e.view(0)
        e.ui.root.style.display = 'none'
        e.art.u.brush.value.z = -1
        e.audio.enabled = false
        // Let the camera and the new lighting settle before recording.
        for (let i = 0; i < 18; i++) e.garden.tick((e.simTime += 1 / 30), 1 / 30)
      },
      { width, height, scene, time, weather: values.weather }
    )
    let audio = ['-an']
    if (values.audio) {
      cache = fs.mkdtempSync(path.join(tmpdir(), 'Bellbrook-'))
      pcm = path.join(cache, 'ambience.pcm')
      audio = await soundtrack(page, pcm, frames / fps)
    }
    encoder = spawn(
      ff,
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-n',
        '-f',
        'image2pipe',
        '-framerate',
        String(fps),
        '-vcodec',
        'mjpeg',
        '-i',
        'pipe:0',
        ...audio,
        '-vf',
        'scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p',
        '-colorspace',
        'bt709',
        '-color_primaries',
        'bt709',
        '-color_trc',
        'bt709',
        '-c:v',
        'libx264',
        '-threads',
        '6',
        '-preset',
        'fast',
        '-crf',
        '18',
        '-movflags',
        '+faststart',
        output,
      ],
      { windowsHide: true, stdio: ['pipe', 'ignore', 'inherit'] }
    )
    const done = once(encoder, 'close')
    encoder.stdin.on('error', (error) => warnings.push(error.message))
    for (let i = 0; i < frames; i++) {
      if (warnings.length) throw Error(warnings[0])
      await page.evaluate((dt) => bell.tick(dt), 1 / fps)
      const image = await page.screenshot({ type: 'jpeg', quality: 97 })
      if (!encoder.stdin.write(image)) await once(encoder.stdin, 'drain')
      if (i % 150 === 0) console.log(i / fps + ' / ' + seconds + ' s')
    }
    encoder.stdin.end()
    const [code] = await done
    if (warnings.length || code || (await page.evaluate(() => bell.art.renderer.getContext().getError())))
      throw Error(warnings[0] || '录制失败')
    console.log(width + ' × ' + height + ' · ' + seconds + ' s · ' + output)
  } finally {
    if (encoder?.exitCode === null) {
      const done = once(encoder, 'close')
      encoder.kill()
      await done.catch(() => {})
    }
    await browser.close()
    if (pcm && fs.existsSync(pcm)) fs.unlinkSync(pcm)
    if (cache) fs.rmdirSync(cache)
  }
}
main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
