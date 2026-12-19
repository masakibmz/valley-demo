// Recreate the review gallery using the game camera, its own 4K exporter,
// the supplied saves and genuine pointer events. No overlays are added here.
const { chromium } = require('playwright-core')
const { parseArgs } = require('node:util')
const { pathToFileURL } = require('node:url')
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { values } = parseArgs({
  options: { out: { type: 'string' }, preview: { type: 'boolean', default: false } },
})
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

const destination = path.resolve(values.out || '../实机照片/取景-' + Date.now())
const width = values.preview ? 1280 : 2560,
  height = (width * 9) / 16

async function main() {
  if (fs.existsSync(destination) && fs.readdirSync(destination).length)
    throw Error('请为照片选择一个空目录。')
  fs.mkdirSync(destination, { recursive: true })
  const browser = await chromium.launch({
    executablePath: browserExe,
    headless: true,
    args:
      process.platform === 'win32'
        ? ['--force-high-performance-gpu', '--use-angle=d3d11', '--enable-gpu']
        : [],
  })
  try {
    const page = await browser.newPage({ offline: true, viewport: { width, height } })
    const errors = []
    page.on('pageerror', (err) => errors.push(err.message))
    page.on('console', (m) => {
      if (['warning', 'error'].includes(m.type())) errors.push(m.text())
    })
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push('外部请求 ' + r.url())
    })
    await page.goto(pathToFileURL(path.join(root, '铃溪谷.html')).href)
    await page.waitForFunction(() => window.bell?.art.frame > 2)
    await page.evaluate(() => {
      const e = window.bell
      e.capture = true
      e.ui.quality = 2
      e.ui.onResize(2)
      e.ui.hide()
    })
    const frame = async (name, ui = false) => {
      const file = path.join(destination, name + '.png')
      if (ui || values.preview) await page.screenshot({ path: file, animations: 'disabled' })
      else {
        const event = page.waitForEvent('download')
        await page.evaluate(async () => {
          bell.capture = false
          await bell.ui.photo()
          bell.capture = true
        })
        const fileEvent = await event
        await fileEvent.saveAs(file)
      }
      const png = fs.readFileSync(file)
      const w = png.readUInt32BE(16),
        h = png.readUInt32BE(20)
      assert.equal(w, ui || values.preview ? width : 3840)
      assert.equal(h, ui || values.preview ? height : 2160)
      assert.equal(await page.evaluate(() => bell.art.renderer.getContext().getError()), 0)
      assert.deepEqual(errors, [])
      console.log(name, w + ' × ' + h)
    }
    const pose = async (cam, steps = 4, weather = 'clear', start = null) => {
      await page.evaluate(
        ({ cam, steps, weather, start }) => {
          const e = bell
          e.capture = true
          if (!e.ui.hidden) e.ui.hide()
          e.walking?.close()
          e.use('')
          if (Array.isArray(cam)) {
            const [x, y, z, distance, pitch, yaw, h] = cam
            for (const c of [e.aim, e.cur]) {
              c.target.set(x, y, z)
              Object.assign(c, { distance, pitch, yaw })
            }
            e.setDay(h)
          } else e.snap(cam, true, true)
          e.setWeather(weather)
          e.view(0)
          if (start != null) e.simTime = start
          for (let i = 0; i < steps; i++) {
            e.garden.tick((e.simTime += 1 / 30), 1 / 30)
            e.air.tick(e.simTime, 1 / 30)
          }
          e.tick(1 / 30)
          e.tick(1 / 30)
        },
        { cam, steps, weather, start }
      )
    }
    const hover = async (mode, p) => {
      // Let the real export notification fade before showing the editor again.
      await page.waitForFunction(() => !document.querySelector('#message').classList.contains('show'))
      const at = await page.evaluate(
        ({ mode, p }) => {
          const e = bell
          if (e.ui.hidden) e.ui.hide()
          e.capture = false
          e.use(mode === 'erase' ? 'erase' : 'build', mode)
          return e.project(p)
        },
        { mode, p }
      )
      await page.mouse.move(at.x, at.y)
      await page.waitForFunction(
        (mode) =>
          mode === 'erase'
            ? bell.eraser.hover?.pair.o.id === 15 && bell.art.u.highlight.value > 0
            : bell.ui.handles.grips.length >= 6 && bell.ui.handles.grips.every((q) => q.id === 15),
        mode
      )
      await page.waitForTimeout(325)
    }
    const load = async (name) => {
      const n = await page.evaluate(() => bell.past.length)
      await page.setInputFiles('#loadfile', path.join(root, name + '-演示存档.json'))
      await page.waitForFunction((n) => bell.past.length > n, n, { timeout: 9000 })
    }
    await pose(0, 88, 'clear', 0.02)
    await frame('01-铃溪谷晨光')
    await pose([3.755, 3.045, -8.942, 19.865, 0.318, 0.164, 10.25])
    await frame('02-苔岩与瀑布')
    await pose([-7.018, 2.783, 1.815, 21.363, 0.397, 0.387, 10.823])
    const roof = { x: -8.28, y: 3.76, z: 1.25 }
    await hover('adjust', roof)
    await frame('03-花屋改造手柄', true)
    await pose([0, 4.302, 0.23, 42.2, 0.49, 0.018, 9.37])
    await hover('erase', roof)
    await frame('04-花屋拆除预览', true)
    // Re-enter the demo so the live UI shots above cannot affect this walk.
    await page.evaluate(() => bell.showWorld('valley'))
    await pose(0, 58, 'clear', 0.05)
    await page.evaluate(() => {
      const e = bell
      e.capture = false
      e.walk()
      e.capture = true
      for (let j = 0; j < 39; j++) {
        e.view(1 / 30)
        e.garden.tick((e.simTime += 1 / 30), 1 / 30)
        e.air.tick(e.simTime, 1 / 30)
      }
      e.art.render(e.simTime, true)
    })
    await frame('05-居民视角')
    await load('风车花市')
    await pose([0.036, 3.541, -0.789, 24.21, 0.364, 0.321, 10.811], 128, 'clear', 1.14)
    await frame('06-风车花市')
    await load('溪湾小院')
    await pose([-0.124, 4.065, -0.631, 27.792, 0.517, 0.305, 9.862], 142, 'clear', 0.018)
    await frame('07-曲墙拱门与浅滩')
    await page.evaluate(() => bell.showWorld('harukawa'))
    await pose(0, 25, 'clear', 0.01)
    await frame('08-晴川町樱花运河')
    await pose(1, 72)
    await frame('09-町屋商店与贩卖机')
    await pose(2, 132)
    await frame('10-坂道晚霞')
    await pose(3, 44, 'rain')
    await frame('11-晴川町微雨夜')
    await page.evaluate(() => bell.showWorld('valley'))
    await pose(3, 84, 'clear', 0.01)
    await frame('12-石桥灯火')
    assert.deepEqual(errors, [])
    console.log('PASS · ' + destination)
  } finally {
    await browser.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
