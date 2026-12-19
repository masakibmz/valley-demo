const { chromium } = require('playwright-core')
const path = require('node:path')
const fs = require('node:fs')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
const project = path.resolve(__dirname, '../..')
const game = pathToFileURL(path.join(project, '铃溪谷.html')).href
const exe =
  process.env.BELL_BROWSER ||
  ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe']
    .flatMap((name) =>
      [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]
        .filter(Boolean)
        .map((dir) => path.join(dir, name))
    )
    .find((file) => fs.existsSync(file))
const banks = () => {
  const e = window.bell
  const map = {
    version: 1,
    blank: true,
    buildings: [
      { id: 1, type: 'house', x: -4.7, z: -1.48, w: 3.11, h: 2.35, d: 2.48, a: 0, roof: 1, fancy: 1 },
    ],
    props: [{ id: 2, type: 'tea', x: 4, z: 0, a: 0 }],
    trees: [],
    paths: [],
    walls: [],
    brushes: [
      {
        id: 3,
        type: 'water',
        r: 2.25,
        pts: Array.from({ length: 23 }, (_, i) => ({ x: 0, z: i * 0.412 - 4.53, f: 1 })),
      },
    ],
    hour: 11,
    next: 4,
  }
  const check = (bridge) => {
    const t0 = performance.now()
    if (bridge)
      map.paths.push({
        id: 4,
        pts: [
          { x: -4.67, z: 0.488 },
          { x: -2.17, z: 0.528 },
          { x: 3.436, z: 0.48 },
        ],
        w: 1.087,
      })
    map.next = 5
    e.garden.rebuild(map, true)
    const life = e.life,
      person = life.people[0],
      seat = life.network.tables[0]
    life.unseat(person)
    const h = person.home.end
    person.pos.set(h.x, h.y, h.z)
    const start = life.stats.bridges
    const ok = life.visit(person, seat)
    let wet = 0,
      peak = 0,
      elapsed = 0
    const path = person.route.map((p) => [p.x, p.z, p.y])
    for (let n = 0; n < 2600 && person.mode !== 'rest'; n++) {
      life.tick((e.simTime += 1 / 30), 1 / 30, 11)
      if (person.pos.y < 0.018) wet++
      peak = Math.max(peak, Math.abs(person.pos.z))
      elapsed += 1 / 30
    }
    return {
      ok,
      steps: path.length,
      wet,
      peak,
      elapsed,
      mode: person.mode,
      bridges: life.stats.bridges - start,
      ms: performance.now() - t0,
    }
  }
  return [check(false), check(true)]
}
async function run() {
  const browser = await chromium.launch({
    executablePath: exe,
    headless: true,
    args:
      process.platform === 'win32' && !process.env.BELL_ECO
        ? ['--use-angle=d3d11', '--force-high-performance-gpu', '--enable-gpu']
        : [],
  })
  const problems = []
  try {
    const page = await browser.newPage({
      acceptDownloads: true,
      viewport: { width: 1440, height: 855 },
      offline: true,
    })
    page.setDefaultTimeout(22000)
    page.on('console', (m) => {
      if (['error', 'warning'].includes(m.type())) problems.push(m.text())
    })
    page.on('pageerror', (e) => problems.push(e.stack))
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) problems.push('Unexpected request ' + r.url())
    })
    const ready = () => page.waitForFunction(() => window.bell?.art.frame > 3)
    const action = async (k) => page.locator('[data-act="' + k + '"]').click()
    const mode = async (k) => page.locator('[data-name="' + k + '"]').click()
    const press = (k) => page.keyboard.press(k)
    const state = () => page.evaluate(() => JSON.stringify(window.bell.map))
    const at = (x, z, y) =>
      page.evaluate(
        ([x, z, y]) => {
          const e = window.bell
          return e.project({ x, z, y: y ?? Math.max(0, e.field.at(x, z)) })
        },
        [x, z, y]
      )
    const touch = async (point) => page.mouse.click(point.x, point.y)
    const drag = async (p, q, n = 14, ms = 0) => {
      await page.mouse.move(p.x, p.y)
      await page.mouse.down()
      if (ms) await page.waitForTimeout(ms)
      await page.mouse.move(q.x, q.y, { steps: n })
      await page.mouse.up()
      await page.waitForTimeout(100)
    }
    const settle = () =>
      page.waitForFunction(() => {
        const c = bell.cur,
          a = bell.aim
        return Math.abs(c.distance - a.distance) < 0.025 && c.target.distanceTo(a.target) < 0.026
      })
    const set = async (id, value) =>
      page.locator('#' + id).evaluate((input, n) => {
        input.value = n
        for (const type of ['input', 'change']) input.dispatchEvent(new Event(type, { bubbles: true }))
      }, value)
    const stats = () =>
      page.evaluate(() => {
        const e = bell,
          g = e.garden
        return {
          homes: e.map.buildings.length,
          residents: e.life.people.length,
          boats: e.life.boats.length,
          trees: e.map.trees.length,
          stairs: g.paths.flatMap((p) => p.stairs).length,
          bridges: g.paths.flatMap((p) => p.bridges).length,
          gates: e.life.gates.length,
          waterfalls: e.field.cascades.length,
          gl: e.art.renderer.getContext().getError(),
        }
      })
    await page.goto(game)
    await ready()
    console.log(
      'Renderer',
      await page.evaluate(() => {
        const gl = bell.art.renderer.getContext(),
          ext = gl.getExtension('WEBGL_debug_renderer_info')
        return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'WebGL 2'
      })
    )
    const surface = await page.evaluate(() => {
      const { field, garden: g } = bell
      const info = g.bank.geometry.attributes.info,
        norm = g.bank.geometry.attributes.normal
      let rock = 0,
        slopes = 0,
        wash = 0
      for (let i = 0; i < info.count; i++)
        if (info.getX(i) === 22) {
          rock++
          if (norm.getY(i) > 0.13 && norm.getY(i) < 0.85) slopes++
        }
      for (const pair of g.items.values())
        if (pair.layer === 'buildings')
          pair.obj.traverse((m) => {
            if (!m.isMesh) return
            const d = m.geometry.attributes.info
            for (let i = 0; i < d.count; i++) if (d.getX(i) === 23 && d.getZ(i) > 0.21) wash++
          })
      return { rock, slopes, wash, impacts: field.inlets.length, foam: field.foam.some((v) => v > 150) }
    })
    assert.ok(
      surface.rock > 100 && surface.slopes > 100 && surface.wash > 30 && surface.impacts > 2 && surface.foam
    )
    console.log('v2 · rock, sill and water contacts', surface)
    const first = await stats()
    console.log('Morning', first)
    assert.equal(first.homes, 10)
    assert.equal(first.residents, 13)
    assert.equal(first.boats, 1)
    assert.ok(first.gates > 0 && first.stairs > 0 && first.bridges > 0)
    const person = await page.evaluate(() => {
      const e = bell,
        p = e.life.people[11].pos
      return e.project({ x: p.x, z: p.z, y: p.y + 0.54 })
    })
    await touch(person)
    assert.ok(await page.evaluate(() => bell.life.people.some((p) => p.greet > 0)))
    const observed = await page.evaluate(() => {
      const e = window.bell
      const step = (hour, n) => {
        e.setDay(hour)
        for (let i = 0; i < n; i++) e.life.tick((e.simTime += 1 / 30), 1 / 30, hour)
      }
      step(10, 1350)
      step(20, 1800)
      const result = {
        ...e.life.stats,
        asleep: e.life.people.filter((p) => p.mode === 'sleep').length,
        ashore: e.life.boats.every((b) => b.fade < 0.02),
      }
      step(9, 60)
      return result
    })
    assert.ok(observed.stairs > 0 && observed.bridges > 0 && observed.arches > 0 && observed.waves > 0)
    assert.equal(observed.asleep, 13)
    assert.ok(observed.ashore)
    console.log('Stroll and nightfall', observed)
    await action('menu')
    await action('blank')
    await settle()
    await press('1')
    await mode('cascade')
    await drag(await at(-0.4, -4.7), await at(-0.2, 1.4))
    assert.equal((await stats()).waterfalls, 1)
    await press('Control+z')
    assert.equal((await stats()).waterfalls, 0)
    await mode('hill')
    await drag(await at(-3.06, -3.4), await at(-3.1, -1.22), 9, 390)
    await mode('water')
    await set('radius', 2.48)
    await drag(await at(4.15, -6.42), await at(4.46, 5.58), 26)
    assert.ok((await stats()).boats > 0)
    await press('2')
    await drag(await at(-7.29, -3.81), await at(-7.09, 3.12))
    await mode('flowers')
    await drag(await at(0.31, -0.1), await at(1.75, -0.3))
    assert.ok((await stats()).trees >= 4)
    await press('3')
    await drag(await at(-5.29, -3.52), await at(-1.41, -3.51), 22)
    await mode('tower')
    const spot = await at(8.217, -1.8)
    await drag(spot, { x: spot.x + 23, y: spot.y - 49 })
    await page.waitForTimeout(438)
    const tower = () => page.evaluate(() => bell.map.buildings[1])
    const top = () =>
      page.evaluate(() => {
        let o = bell.map.buildings[1]
        return bell.project({ x: o.x, z: o.z, y: bell.garden.sample(o) + o.h * 0.813 })
      })
    assert.equal((await stats()).homes, 2)
    await mode('adjust')
    await page.locator('.swatch[data-index="3"]').click()
    const original = await tower()
    await touch(await top())
    assert.equal((await tower()).roof, 3)
    await action('undo')
    assert.equal((await tower()).roof, original.roof)
    await press('Control+y')
    const chosen = await top()
    await drag(chosen, { x: chosen.x + 46, y: chosen.y - 41 })
    const updated = await tower()
    assert.ok(updated.h > original.h && updated.w > original.w && updated.roof === 3)
    for (const key of ['Alt', 'Shift']) {
      const a = await top()
      await page.keyboard.down(key)
      await drag(a, { x: a.x + 32, y: a.y + 7 })
      await page.keyboard.up(key)
    }
    const rotated = await tower()
    assert.notEqual(updated.a, rotated.a)
    assert.notEqual(updated.x, rotated.x)
    await mode('tea')
    await touch(await at(-4.885, 2.46))
    await mode('lamp')
    await touch(await at(0.07, 1.32))
    await press('4')
    await mode('wall')
    await drag(await at(-6.08, 0.231), await at(0.963, 0.329), 22)
    await mode('path')
    await drag(await at(-3.16, -2.511), await at(-2.832, 5.1), 24)
    await drag(await at(-3.05, 3.6), await at(8.546, 3.36), 23)
    const made = await stats()
    console.log('Hand-drawn village', made)
    assert.ok(made.bridges > 0 && made.gates > 0 && made.stairs > 0)
    await press('Control+z')
    assert.ok((await stats()).bridges < made.bridges)
    await action('redo')
    await press('5')
    await set('hours', 17.42)
    await action('auto')
    await page.waitForTimeout(334)
    await action('auto')
    assert.ok(await page.evaluate(() => bell.map.hour > 17.424))
    await press('Escape')
    await press('h')
    assert.ok(await page.evaluate(() => bell.ui.hidden))
    await press('h')
    await press('x')
    const count = (await stats()).trees
    await touch(await at(-7.29, -3.81, 2.31))
    assert.ok((await stats()).trees < count)
    await action('undo')
    const saved = await state()
    await page.reload()
    await ready()
    assert.equal(await state(), saved)
    await action('menu')
    const download = page.waitForEvent('download')
    await action('save')
    const file = await (await download).path()
    assert.equal(JSON.stringify(JSON.parse(fs.readFileSync(file, 'utf8'))), saved)
    await action('menu')
    await action('demo')
    await action('photo')
    await page.locator('[data-act="scene"]').nth(1).click()
    await settle()
    let photo = page.waitForEvent('download')
    await action('capture')
    let png = fs.readFileSync(await (await photo).path())
    assert.equal(png.readUInt32BE(16), 3840)
    assert.equal(png.readUInt32BE(20), 2160)
    await page.waitForFunction(() => !bell.capture)
    for (let quality of [0, 1, 2, 0]) {
      const frame = await page.evaluate((q) => {
        const { ui, art } = bell
        ui.quality = q
        ui.onResize(q)
        return art.frame
      }, quality)
      await page.waitForFunction((f) => bell.art.frame > f + 3, frame)
      assert.equal((await stats()).gl, 0)
    }
    await page.evaluate(() => bell.ui.photo())
    await page.waitForTimeout(800)
    assert.equal((await stats()).gl, 0)
    await action('menu')
    await page.setInputFiles('#loadfile', {
      name: 'roundtrip.json',
      mimeType: 'application/json',
      buffer: fs.readFileSync(file),
    })
    await page.waitForFunction(() => bell.map.blank)
    assert.equal(await state(), saved)
    const banksResult = await page.evaluate(banks)
    console.log('Walk to the tea table before and after building a bridge', banksResult)
    for (let r of banksResult) {
      assert.equal(r.wet, 0)
      assert.equal(r.mode, 'rest')
      assert.ok(r.ok)
    }
    assert.ok(
      banksResult[0].peak > 5 &&
        banksResult[1].bridges > 0 &&
        banksResult[1].elapsed < banksResult[0].elapsed
    )
    await action('menu')
    await action('demo')
    const extra = path.join(project, '溪畔花屋-演示存档.json')
    if (fs.existsSync(extra)) {
      await action('menu')
      await page.setInputFiles('#loadfile', extra)
      await page.waitForFunction(() => bell.map.blank)
      const m = await stats()
      assert.equal(await page.evaluate(() => bell.map.theme), 'valley')
      assert.ok(
        m.waterfalls === 1 && m.homes === 2 && m.gates > 0 && m.bridges > 0 && m.stairs > 0 && m.boats === 1
      )
    }
    assert.equal((await stats()).gl, 0)
    // Keep this fixture small enough to verify exact pointer hit positions.
    const blankScene = async (extra = {}) => {
      await page.evaluate((extra) => {
        const e = bell
        e.replace({
          version: 1,
          blank: true,
          hour: 10,
          next: 500,
          buildings: [],
          trees: [],
          walls: [],
          paths: [],
          props: [],
          brushes: [],
          ...extra,
        })
        e.snap(0, false, true)
        e.past = []
        e.future = []
        e.ui.history()
      }, extra)
      await settle()
    }
    const stroke = async (points) => {
      const all = await Promise.all(points.map(([x, z]) => at(x, z)))
      await page.mouse.move(all[0].x, all[0].y)
      await page.mouse.down()
      for (const q of all.slice(1)) await page.mouse.move(q.x, q.y, { steps: 5 })
      await page.mouse.up()
      await page.waitForTimeout(72)
    }
    const home = { id: 11, type: 'house', x: -2, z: -3, w: 3.68, d: 2.42, h: 3.36, a: 0, roof: 0, fancy: 2 }
    const turret = {
      id: 12,
      type: 'tower',
      x: -2,
      z: -1.66,
      w: 2.26,
      d: 2.26,
      h: 4.4,
      a: 0.08,
      roof: 1,
      fancy: 1,
    }
    await blankScene({ buildings: [home, turret] })
    const joinDetails = await page.evaluate(() => {
      const f = bell.field.facades.get(11)
      return {
        hidden: f.sockets.filter((q) => q.blind).length,
        joins: f.joints.length,
        front: f.entrance?.point,
      }
    })
    assert.ok(
      joinDetails.hidden > 0 && joinDetails.joins > 0 && !joinDetails.front,
      JSON.stringify(joinDetails)
    )
    await blankScene({ buildings: [home, { ...home, id: 12, roof: 2 }] })
    assert.deepEqual(await page.evaluate(() => [11, 12].map((k) => bell.garden.items.get(k).obj.visible)), [
      false,
      true,
    ])
    await blankScene({ buildings: [home] })
    await press('4')
    await mode('wall')
    await stroke([
      [-6.7, 0.14],
      [-4.5, 0.82],
      [-2, 1.42],
      [0.334, 1.206],
      [1.89, -0.16],
    ])
    const wall = await page.evaluate(() => bell.map.walls[0])
    assert.ok(wall.pts.length > 6 && Math.max(...wall.pts.map((q) => q.z)) > 1.26)
    await mode('path')
    await stroke([
      [-2, -1.54],
      [-2, 0.56],
      [-2, 4.42],
    ])
    const opened = await page.evaluate(() => {
      const e = bell,
        g = e.garden,
        b = g.items.get(e.map.walls[0].id).obj
      const { gates } = b.userData
      const q = e.life.gates[0],
        attr = b.geometry.attributes.info
      let keys = 0
      for (let j = 0; j < attr.count; j++)
        if (attr.getX(j) === 1 && attr.getY(j) > 0.2 && attr.getZ(j) > 0) keys++
      return {
        n: gates.length,
        keys,
        p: q,
        open: q && e.life.network.ground.land(q.x, q.z),
        linked: e.field.facades.get(11).entrance?.linked,
      }
    })
    assert.ok(
      opened.n === 1 && opened.keys > 30 && opened.p.z > 1 && opened.open && opened.linked,
      JSON.stringify(opened)
    )
    await mode('fence')
    await stroke([
      [1.93, -0.22],
      [1.82, -1.27],
      [-0.133, -1.72],
    ])
    const snapped = await page.evaluate(() => bell.map.walls[1])
    assert.deepEqual(snapped.p, wall.q)
    assert.ok(Math.abs(snapped.q.x + 0.16) < 0.003 && Math.abs(snapped.q.z + 1.79) < 0.003)
    await stroke([
      [2.65, -0.75],
      [4.45, -1.49],
      [6.26, -0.04],
      [5.54, 2.11],
      [3.48, 1.77],
      [2.69, -0.73],
    ])
    assert.ok(await page.evaluate(() => bell.garden.yard > 70))
    await press('3')
    await mode('adjust')
    const spotOnFace = await at(
      -2,
      -1.78,
      await page.evaluate(() => bell.garden.sample(bell.map.buildings[0]) + 1.07)
    )
    await touch(spotOnFace)
    const fit = await page.evaluate(() => bell.map.buildings[0].facade)
    assert.equal(Object.keys(fit).length, 1)
    await press('Control+z')
    assert.equal(await page.evaluate(() => bell.map.buildings[0].facade), undefined)
    await press('Control+y')
    assert.deepEqual(await page.evaluate(() => bell.map.buildings[0].facade), fit)
    console.log(
      'v2 · joined facades, curved arches, snapping, courtyard, fitting edits',
      joinDetails,
      opened
    )
    await blankScene({ buildings: [{ ...home, x: -0.86, z: -0.432, h: 2.65 }] })
    await press('1')
    await mode('terrace')
    await stroke([
      [-4, -1.4],
      [-2.44, -1.09],
      [-1.49, -0.71],
    ])
    await page.waitForFunction(() => !bell.settle)
    const table = await page.evaluate(() => ({
      a: bell.field.at(-4, -1.4),
      b: bell.field.at(-1.5, -0.71),
      supports: bell.garden.items.get(11).obj.children.filter((c) => c.userData.foundation).length,
    }))
    assert.ok(
      table.a > 1.5 && Math.abs(table.a - table.b) < 0.035 && table.supports === 1,
      JSON.stringify(table)
    )
    await mode('plaza')
    await stroke([
      [-3, 2.6],
      [-1.76, 3.1],
      [1.44, 2.58],
    ])
    await press('2')
    await mode('meadow')
    await stroke([
      [3.55, -3],
      [4.38, -1.25],
      [5.16, 1.34],
    ])
    await mode('shore')
    await stroke([
      [4.66, 3.17],
      [6.2, 3.61],
    ])
    const eco = await page.evaluate(() => {
      const { field: f, art, garden: g } = bell
      return {
        stone: f.cover[f.index(-1.76, 3.1) * 4],
        ...g.patches.userData,
        last: art.u.touchTime.value,
        wind: art.u.breeze.value.z,
      }
    })
    assert.ok(
      eco.stone > 100 && eco.plants > 4 && eco.pebbles > 4 && eco.reeds > 0 && eco.last > 0 && eco.wind > 0,
      JSON.stringify(eco)
    )
    const gardenSave = await state()
    await page.reload()
    await ready()
    assert.equal(await state(), gardenSave)
    assert.equal(await page.evaluate(() => bell.garden.patches.userData.plants), eco.plants)
    await blankScene({ buildings: [{ ...home, x: 0, z: -0.47, h: 2.47 }] })
    await press('3')
    await mode('adjust')
    const mid = await at(0, -0.47, 2.89)
    await page.mouse.move(mid.x, mid.y)
    await page.waitForFunction(() => bell.ui.handles.grips.length > 4)
    const gripTest = async (kind, delta = 26) => {
      const handle = await page.evaluate((k) => bell.ui.handles.grips.find((g) => g.kind === k), kind)
      assert.ok(handle, 'missing handle ' + kind)
      const { x, y, dx, dy } = handle
      const target =
        kind === 'rotate'
          ? { x: x - 22, y: y + 39 }
          : kind === 'move'
            ? { x: x + 32, y: y - 9 }
            : { x: x + dx * delta, y: y + dy * delta }
      await drag({ x, y }, target, 9)
      return page.evaluate(() => bell.map.buildings[0])
    }
    const raised = await gripTest('height')
    assert.ok(raised.h > 2.54 && raised.w === home.w && raised.d === home.d, JSON.stringify(raised))
    const widened = await gripTest('width')
    assert.ok(widened.w > raised.w && widened.h === raised.h && widened.d === raised.d)
    const deeper = await gripTest('depth', 17)
    assert.ok(
      deeper.d > widened.d && deeper.w === widened.w && deeper.h === widened.h,
      JSON.stringify(deeper)
    )
    const moved = await gripTest('move')
    assert.ok(Math.abs(moved.x) > 0.05 && moved.w === deeper.w)
    const turned = await gripTest('rotate')
    assert.ok(Math.abs(turned.a - moved.a) > 0.025 && turned.x === moved.x, JSON.stringify(turned))
    console.log(
      'v2 · stepped terrain and foundations, plaza, meadow, shore, five projected handles',
      table,
      eco
    )
    // The red outline comes from a depth-tested picking pass, including foliage cutouts.
    const hoverAt = async (q, type) => {
      await page.mouse.move(q.x, q.y)
      await page.waitForFunction(
        (type) =>
          bell.eraser.hover?.type === type &&
          bell.art.u.highlight.value === 1 &&
          bell.eraser.x === bell.pointer.x &&
          bell.eraser.y === bell.pointer.y,
        type
      )
      return page.evaluate(() => [bell.eraser.hover.pair.o.id, bell.ui.handles.tag.textContent])
    }
    const block = [
      { ...home, x: -2.76, z: 0.12, h: 2.78 },
      { ...home, id: 12, x: 2.88, z: 0.26, h: 2.66 },
    ]
    await blankScene({ buildings: block })
    await press('x')
    const leftHouse = await at(-2.76, 0.12, 2.37)
    const rightHouse = await at(2.88, 0.26, 2.37)
    assert.deepEqual(await hoverAt(leftHouse, 'house'), [11, '花屋 · 点拆'])
    await drag(leftHouse, rightHouse, 5)
    assert.deepEqual(await page.evaluate(() => [bell.map.buildings.length, bell.past.length]), [2, 0])
    await touch(leftHouse)
    const retired = await page.evaluate(() => {
      const q = bell.garden.retiring[0]
      return {
        life: q?.duration,
        stillDrawn: !!q?.pivot.parent,
        count: bell.map.buildings.length,
        tiles: bell.air.bursts.filter((b) => b.kind === 7).length,
      }
    })
    assert.ok(
      retired.life >= 0.25 &&
        retired.life <= 0.38 &&
        retired.stillDrawn &&
        retired.count === 1 &&
        retired.tiles > 7,
      JSON.stringify(retired)
    )
    await press('Control+z')
    assert.deepEqual(
      await page.evaluate(() => [bell.map.buildings.length, bell.garden.retiring.length]),
      [2, 0]
    )
    const row = [-4.62, -1.58, 1.57, 4.63].map((x, i) => ({
      id: 21 + i,
      type: 'cherry',
      x,
      z: 2.27,
      s: 1.06,
      a: 0,
    }))
    await blankScene({ trees: row, buildings: block })
    await press('x')
    const cherries = await Promise.all(row.map((o) => at(o.x, o.z, 2.65)))
    for (let j = 0; j < row.length; j++)
      assert.deepEqual(await hoverAt(cherries[j], 'cherry'), [row[j].id, '樱花 · 拖擦'])
    await drag(cherries[0], cherries.at(-1), 2)
    assert.deepEqual(
      await page.evaluate(() => [bell.map.trees.length, bell.map.buildings.length, bell.past.length]),
      [0, 2, 1]
    )
    await press('Control+z')
    assert.equal((await stats()).trees, 4)
    await blankScene({ walls: [{ id: 31, p: { x: -4, z: 0 }, q: { x: 4, z: 0 }, h: 1.74, fence: false }] })
    await press('x')
    const masonryAt = await at(0, 0, 1.43)
    assert.deepEqual(await hoverAt(masonryAt, 'wall'), [31, '石墙 · 点拆'])
    await drag(masonryAt, await at(3, 0, 1.43), 4)
    assert.equal(await page.evaluate(() => bell.map.walls.length), 1)
    await touch(masonryAt)
    assert.equal(await page.evaluate(() => bell.map.walls.length), 0)
    await blankScene({ props: [{ id: 32, type: 'bench', x: 0, z: 0, a: 0 }] })
    await press('x')
    const chairAt = await at(0, 0, 1.03)
    await hoverAt(chairAt, 'bench')
    await page.mouse.down()
    await page.waitForFunction(() => bell.map.props.length === 0)
    await press('Escape')
    await page.mouse.up()
    assert.deepEqual(
      await page.evaluate(() => [bell.map.props.length, bell.garden.retiring.length, bell.past.length]),
      [1, 0, 0]
    )
    await blankScene({
      paths: [
        {
          id: 55,
          w: 1.08,
          pts: [
            { x: -6, z: 0 },
            { x: 6, z: 0 },
          ],
        },
      ],
    })
    await press('x')
    await set('radius', 1.13)
    const centre = await at(0, 0)
    assert.deepEqual(await hoverAt(centre, 'path'), [55, '小路 · 局部擦除'])
    await touch(centre)
    const clipped = await page.evaluate(() => bell.map.paths)
    assert.ok(
      clipped.length === 2 &&
        clipped.every((p) => p.cut && p.w === 1.08) &&
        clipped[0].pts.at(-1).x < -0.95 &&
        clipped[1].pts[0].x > 0.95,
      JSON.stringify(clipped.map((p) => [p.id, p.pts[0], p.pts.at(-1)]))
    )
    await press('Control+z')
    assert.equal(await page.evaluate(() => bell.map.paths.length), 1)
    await press('Control+y')
    assert.deepEqual(await page.evaluate(() => bell.map.paths), clipped)
    await blankScene({ buildings: block })
    await press('3')
    await mode('adjust')
    for (const key of ['Delete', 'Backspace', 'button']) {
      await page.mouse.move(leftHouse.x, leftHouse.y)
      await page.waitForFunction(() =>
        bell.ui.handles.grips.some((g) => g.kind === 'remove' && g.id === 11)
      )
      if (key === 'button')
        await touch(await page.evaluate(() => bell.ui.handles.grips.find((g) => g.kind === 'remove')))
      else await press(key)
      assert.deepEqual(await page.evaluate(() => bell.map.buildings.map((o) => o.id)), [12])
      await press('Control+z')
    }
    assert.equal((await stats()).gl, 0)
    console.log(
      'v2 · pixel picking, click protection, stroke undo, local cuts, keyboard and button demolition',
      retired
    )
    // Habitat, wet-weather rendering and road-level photography.
    await action('menu')
    await action('demo')
    await page.evaluate(() => bell.snap(0, false, true))
    const habitat = await page.evaluate(() => {
      const e = bell,
        w = e.garden.wild
      const q = w.birds.find((b) => !b.flight)
      if (q) w.spook(q.pos, 0.69)
      const startled = w.birds.filter((b) => b.flight).length
      let landings = 0,
        dry = 0,
        near = 100,
        perched = 0
      const origin = w.ducks[0]?.pos.clone()
      for (let i = 0; i < 549; i++) {
        e.garden.tick((e.simTime += 1 / 30), 1 / 30)
        for (const d of w.ducks) {
          if (!w.safe(d.pos.x, d.pos.z)) dry++
          for (const b of e.life.boats) near = Math.min(near, d.pos.distanceTo(b.obj.position))
        }
        if (i > 200 && q && !q.flight) landings++
        if (w.birds.some((b) => !b.flight && b.site.roof)) perched++
      }
      return {
        ducks: w.ducks.length,
        birds: w.birds.length,
        travel: w.ducks[0]?.pos.distanceTo(origin),
        dry,
        near,
        perched,
        landings,
        startled,
      }
    })
    assert.ok(
      habitat.ducks >= 2 &&
        habitat.birds >= 2 &&
        habitat.travel > 0.18 &&
        habitat.dry === 0 &&
        habitat.near > 0.625 &&
        habitat.perched > 0 &&
        habitat.landings > 0 &&
        habitat.startled > 0,
      JSON.stringify(habitat)
    )
    await touch(await at(3.663, -1.936, 0))
    assert.ok(
      await page.evaluate(
        () =>
          bell.art.u.splashes.value.some((p) => p.z > bell.simTime - 0.88) &&
          bell.air.bursts.some((b) => b.liquid)
      )
    )
    await action('clock')
    const weather = async (key) => page.locator('[data-weather="' + key + '"]').click()
    await weather('mist')
    assert.ok(
      await page.evaluate(() => bell.art.u.fogStrength.value > 1.5 && bell.art.u.humidity.value === 1)
    )
    await weather('rain')
    await set('hours', 19.24)
    const rainy = await page.evaluate(() => [
      bell.map.weather,
      bell.art.u.rain.value,
      bell.art.drops.geometry.drawRange.count,
      bell.art.u.lit.value,
    ])
    assert.ok(rainy[0] === 'rain' && rainy[1] === 1 && rainy[2] > 0 && rainy[3] > 0.75)
    await page.reload()
    await ready()
    assert.equal(await page.evaluate(() => bell.map.weather), 'rain')
    await action('walk')
    await page.waitForFunction(() => bell.walking?.travel > 0.26 && bell.art.walkBlend === 1)
    await action('pauseWalk')
    const still = await page.evaluate(() => bell.walking.travel)
    await page.waitForTimeout(157)
    assert.equal(await page.evaluate(() => bell.walking.travel), still)
    const hike = await page.evaluate(() => {
      const e = bell,
        w = e.walking,
        home = w.home.distance
      w.toggle()
      const eye = e.art.camera.position.y
      let highest = eye,
        low = Infinity,
        clipped = 0
      for (let j = 0; j < 326; j++) {
        e.view(1 / 30)
        const p = e.art.camera.position
        highest = Math.max(highest, p.y)
        low = Math.min(low, p.y - e.field.at(p.x, p.z))
        if (e.life.network.ground.inside(p.x, p.z)) clipped++
      }
      return { travel: w.travel, change: highest - eye, low, clipped, home }
    })
    assert.ok(
      hike.travel > 9.6 && hike.change > 1 && hike.low > 0.373 && !hike.clipped,
      JSON.stringify(hike)
    )
    await press('Escape')
    await page.waitForFunction(() => !bell.walking && bell.art.walkBlend === 0)
    assert.ok(Math.abs((await page.evaluate(() => bell.cur.distance)) - hike.home) < 0.046)
    assert.equal((await stats()).gl, 0)
    console.log('v2 · wildlife, splash, weather, staircase walk and smooth return', habitat, hike)
    const navigation = await page.evaluate(() => {
      const e = bell
      e.replace({
        version: 1,
        next: 509,
        blank: true,
        buildings: [],
        trees: [],
        props: [],
        paths: [],
        walls: [],
        hour: 10,
        brushes: [
          {
            id: 58,
            type: 'water',
            r: 2.61,
            pts: Array.from({ length: 34 }, (_, i) => ({ x: 0, z: i * 0.43 - 7.43, f: 1 })),
          },
        ],
      })
      let failures = 0,
        minBoat = 100,
        minDuck = 100,
        near = 0
      const w = e.garden.wild
      for (let i = 0; i < 2016; i++) {
        e.garden.tick((e.simTime += 1 / 30), 1 / 30)
        for (const d of w.ducks) {
          if (!w.safe(d.pos.x, d.pos.z)) failures++
          for (const q of w.ducks) if (d !== q) minDuck = Math.min(minDuck, d.pos.distanceTo(q.pos))
          for (const b of e.life.boats) {
            const m = d.pos.distanceTo(b.obj.position)
            minBoat = Math.min(minBoat, m)
            if (m < 1.8) near++
          }
        }
      }
      return { failures, near, minBoat, minDuck, ducks: w.ducks.length, boats: e.life.boats.length }
    })
    assert.ok(
      navigation.ducks === 3 &&
        navigation.boats === 1 &&
        navigation.failures === 0 &&
        navigation.minBoat > 0.861,
      JSON.stringify(navigation)
    )
    console.log('v2 · boat avoidance on a narrow channel', navigation)
    // Both catalogues are live, through the very same pointer/undo/save paths.
    const worldSelect = async (id) => {
      await action('menu')
      await action(id)
      await settle()
    }
    await worldSelect('blank')
    await press('3')
    const swatch = (i) => page.locator('[data-act="roof"]').nth(i).click()
    const sceneKinds = () =>
      page.evaluate(() => [
        bell.map.theme,
        bell.map.buildings.map((o) => o.type),
        bell.map.props.map((o) => o.type),
      ])
    await mode('mill')
    await swatch(4)
    await action('material')
    await swatch(3)
    await touch(await at(-5, -2.57))
    await mode('arcade')
    await touch(await at(0.08, -2.77))
    await mode('pavilion')
    await touch(await at(5.36, -2.478))
    for (const [j, key] of ['cart', 'well', 'signpost'].entries()) {
      await mode(key)
      await touch(await at(-3 + j * 3, 1.38))
    }
    assert.deepEqual(await sceneKinds(), [
      'valley',
      ['mill', 'arcade', 'pavilion'],
      ['cart', 'well', 'signpost'],
    ])
    const spin = await page.evaluate(() => {
      const g = bell.garden,
        m = bell.map.buildings[0],
        sail = g.sails[0],
        before = sail.rotation.z
      g.tick((bell.simTime += 0.3), 0.03)
      return [m.roof, m.plaster, g.sails.length, Math.abs(sail.rotation.z - before) > 0.01]
    })
    assert.deepEqual(spin, [4, 3, 1, true])
    const farm = await state()
    await worldSelect('harukawa')
    await press('Control+z')
    assert.equal(await state(), farm)
    assert.equal(await page.locator('.brand span').innerText(), '铃溪谷')
    await press('Control+y')
    await settle()
    assert.equal(await page.locator('.brand span').innerText(), '晴川町')
    const town = await page.evaluate(() => {
      const e = bell,
        g = e.garden,
        u = g.items,
        m = e.map,
        slots = {}
      const types = new Set(m.buildings.map((o) => o.type)),
        props = new Set(m.props.map((o) => o.type))
      for (const o of [...m.buildings, ...m.props]) {
        const mesh = u.get(o.id).obj
        if (!mesh.visible) throw Error('Invisible module ' + o.type)
        mesh.traverse((q) => {
          if (!q.isMesh) return
          const info = q.geometry.attributes.info
          for (let j = 0; j < info.count; j++) {
            const k = info.getX(j)
            slots[k] = (slots[k] || 0) + 1
          }
        })
      }
      const paths = g.paths.map((p) => u.get(p.id).obj.userData)
      const total = (k) => paths.reduce((n, p) => n + p[k], 0)
      const ground = e.life.network.ground
      if (g.paths.some((p) => p.nodes.some((q) => q.inside))) throw Error('Street crosses a house')
      for (const p of g.paths)
        for (const b of p.bridges) {
          for (let j = b.start; j <= b.end + 1; j++) {
            const q = p.nodes[j],
              a = p.nodes[j - 1]
            if (a && q && Math.abs(a.y - q.y) > 0.152) throw Error('Broken bridge approach ' + p.id)
          }
        }
      for (const o of [...m.props, ...m.trees]) {
        if (ground.inside(o.x, o.z, 0.065)) throw Error('Blocked street detail ' + o.id + ' ' + o.type)
      }
      for (const o of m.buildings) {
        const q = e.field.facades.get(o.id)?.entrance?.point
        if (q && Math.abs(g.sample(o) + 0.074 - e.field.at(q.x, q.z)) > 0.18)
          throw Error('Door above pavement ' + o.id)
      }
      const train = g.town.userData.train,
        x = train.position.x
      g.tick((e.simTime += 0.148), 0.04)
      return {
        types: [...types].sort(),
        props: [...props].sort(),
        spans: paths.flatMap((p) => p.spans).sort(),
        manholes: total('manholes'),
        zebra: total('zebra'),
        rails: total('rails'),
        railsMove: Math.abs(x - train.position.x) > 0.1,
        storeys: Math.max(...m.buildings.map((o) => u.get(o.id).obj.userData.floors)),
        slots: [24, 25, 26, 27, 28, 29, 30, 31].map((k) => slots[k]),
        copper: !!g.wires,
        boats: e.life.boats.length,
        people: e.life.people.length,
        alleys: m.paths.filter((p) => !p.stone).length,
        iron: m.walls.filter((p) => p.fence && !p.bamboo).length,
        bamboo: m.walls.filter((p) => p.bamboo).length,
        lit: e.art.u.japanese.value,
        weather: m.weather,
      }
    })
    assert.deepEqual(town.types, ['apartment', 'machiya', 'office', 'residence', 'station', 'store'])
    assert.deepEqual(town.props, ['bicycle', 'bus', 'pole', 'post', 'stall', 'streetlamp', 'vending'])
    assert.deepEqual(town.spans, ['concrete', 'iron'])
    assert.ok(
      town.railsMove &&
        town.rails >= 8 &&
        town.manholes >= 2 &&
        town.zebra >= 2 &&
        town.storeys >= 4 &&
        town.slots.every((n) => n > 0),
      JSON.stringify(town)
    )
    assert.ok(
      town.people >= 15 &&
        town.boats === 2 &&
        town.copper &&
        town.alleys &&
        town.iron &&
        town.bamboo &&
        town.lit === 1
    )
    console.log('v2 · six city façades, seven street props, moving train and automatic crossings', town)
    await action('photo')
    const cameraNames = await page.locator('[data-act="scene"]').allTextContents()
    assert.equal(new Set(cameraNames).size, 4)
    assert.match(cameraNames[0], /樱花运河/)
    const viewpoints = new Set()
    for (let i = 0; i < 4; i++) {
      await page.locator('[data-act="scene"]').nth(i).click()
      const cam = await page.evaluate(() => [
        bell.aim.target.toArray(),
        bell.aim.distance,
        bell.map.hour,
        bell.art.u.localHour.value,
      ])
      assert.equal(cam[2], cam[3])
      viewpoints.add(JSON.stringify(cam[0]))
    }
    assert.equal(viewpoints.size, 4)
    await action('clock')
    await page.locator('[data-weather="rain"]').click()
    await settle()
    const rainyPhoto = page.waitForEvent('download')
    await press('p')
    const nightShot = await rainyPhoto
    assert.match(nightShot.suggestedFilename(), /^晴川町/)
    const townPNG = fs.readFileSync(await nightShot.path())
    assert.deepEqual([townPNG.readUInt32BE(16), townPNG.readUInt32BE(20)], [3840, 2160])
    await page.waitForFunction(() => !bell.capture)
    const citySave = await state()
    await page.reload()
    await ready()
    assert.equal(await state(), citySave)
    assert.equal((await stats()).gl, 0)
    await press('v')
    await page.waitForFunction(() => bell.walking?.travel > 0.193)
    await press('Escape')
    await page.waitForFunction(() => !bell.walking)
    await worldSelect('cityBlank')
    assert.deepEqual(await sceneKinds(), ['harukawa', [], []])
    await press('3')
    await mode('office')
    assert.equal(await page.locator('.swatch').count(), 6)
    await swatch(1)
    await drag(await at(-2.1, -1.24), await at(2.17, -1.24), 13)
    await page.waitForTimeout(508)
    const built = await page.evaluate(() => bell.map.buildings[0])
    assert.ok(built.type === 'office' && built.roof === 1 && built.w > 3.981, JSON.stringify(built))
    const windowPt = await page.evaluate(() => {
      const e = bell,
        o = e.map.buildings[0],
        p = e.garden.items.get(o.id).obj
      const q = p.userData.plan.sides[0].slots.find((s) => s.row === 1 && s.style === 'window')
      return e.project({ x: q.point.x, y: p.position.y + q.y + q.h * 0.5, z: q.point.z })
    })
    await mode('adjust')
    await touch(windowPt)
    assert.ok(Object.values(JSON.parse(await state()).buildings[0].facade || {}).includes('shutters'))
    await swatch(4)
    await touch(windowPt)
    assert.equal(JSON.parse(await state()).buildings[0].roof, 4)
    await press('x')
    await page.mouse.move(windowPt.x, windowPt.y)
    await page.waitForFunction(() => bell.eraser.hover?.type === 'office')
    assert.match(await page.evaluate(() => bell.ui.handles.tag.textContent), /窄商楼/)
    await touch(windowPt)
    assert.deepEqual(await sceneKinds(), ['harukawa', [], []])
    await press('Control+z')
    assert.equal(JSON.parse(await state()).buildings[0].roof, 4)
    const fixedCity = await state()
    await blankScene({ theme: 'harukawa' })
    await press('4')
    await mode('wall')
    await stroke([
      [-5, -1.9],
      [-2.7, -0.53],
      [0, 0.086],
      [2.7, -0.54],
      [5, -1.91],
    ])
    await mode('paving')
    await stroke([
      [0, -4.72],
      [0.01, -1.92],
      [0, 2.83],
    ])
    await mode('path')
    await stroke([
      [-4, 1.87],
      [-0.01, 1.89],
      [4, 1.87],
    ])
    const curb = await page.evaluate(() => {
      const { map, field, garden: g } = bell
      return [
        g.items.get(map.walls[0].id).obj.userData.gates.length,
        field.cover[field.index(2, 1.89) * 4 + 3],
        field.cover[field.index(0, -2) * 4 + 3],
        ...map.paths.map((p) => g.items.get(p.id).obj.userData.paving),
      ]
    })
    assert.deepEqual(curb, [1, 255, 0, 'pavers', 'asphalt'])
    await press('Control+z')
    assert.equal(await page.evaluate(() => bell.field.cover[bell.field.index(2, 1.89) * 4 + 3]), 0)
    await worldSelect('blank')
    await page.setInputFiles('#loadfile', {
      name: '晴川町.json',
      mimeType: 'application/json',
      buffer: Buffer.from(fixedCity),
    })
    await page.waitForFunction(() => bell.map.theme === 'harukawa')
    assert.equal(await state(), fixedCity)
    const legacyFile = path.join(project, '溪畔花屋-演示存档.json')
    const legacyMap = fs.existsSync(legacyFile) ? fs.readFileSync(legacyFile, 'utf8') : farm
    await page.evaluate((data) => {
      const old = JSON.parse(data)
      delete old.theme
      delete old.weather
      window.addEventListener(
        'pagehide',
        () => localStorage.setItem('bellbrook.v1.valley', JSON.stringify(old)),
        { once: true }
      )
    }, legacyMap)
    await page.reload()
    await ready()
    assert.deepEqual(
      await page.evaluate(() => [
        bell.map.theme,
        bell.map.weather,
        bell.map.buildings.length,
        bell.art.u.japanese.value,
      ]),
      ['valley', 'clear', JSON.parse(legacyMap).buildings.length, 0]
    )
    assert.equal((await stats()).gl, 0)
    console.log('v2 · world undo, city colour, window, erase, rain 4K, JSON and legacy storage passed')
    // The real mixer must decode from the file bundle and survive a fresh load.
    await action('menu')
    const engine = await page.evaluate(async () => {
      const m = bell.audio
      await m.ready
      const b = m.mix.reverb.buffer
      return {
        failed: m.mix.samples.failed,
        decoded: m.mix.samples.buffers.size,
        stereo: b.numberOfChannels,
        duration: b.duration,
        hrtf: m.mix.beds.brook.pan instanceof StereoPannerNode,
        channels: Object.keys(m.mix.bus),
        spatial: m.mix.beds.brook.loop.buffer.numberOfChannels,
      }
    })
    assert.deepEqual(engine.failed, [])
    assert.ok(
      engine.decoded === 16 &&
        engine.stereo === 2 &&
        engine.duration > 0.6 &&
        engine.duration < 1.4 &&
        engine.hrtf &&
        engine.spatial === 2
    )
    assert.deepEqual(engine.channels, ['music', 'effects', 'ambience'])
    const testLevels = { music: 0.38, effects: 0.81, ambience: 0.56 }
    for (const [key, amount] of Object.entries(testLevels))
      await set('level-' + key, Math.round(amount * 100))
    await page.waitForTimeout(190)
    const channels = await page.evaluate(() => Object.values(bell.audio.mix.bus).map((g) => g.gain.value))
    assert.ok(channels[0] < channels[2] && channels[2] < channels[1])
    await press('m')
    await page.waitForFunction(() => !bell.audio.enabled && bell.audio.master.gain.value < 0.01)
    await page.reload()
    await ready()
    assert.deepEqual(await page.evaluate(() => [bell.audio.enabled, bell.audio.levels]), [
      false,
      testLevels,
    ])
    await press('m')
    await page.waitForFunction(() => bell.audio?.mix?.samples?.loaded && bell.audio.ctx.state === 'running')
    const ear = await page.evaluate(async () => {
      const e = bell,
        a = e.audio
      e.showWorld('valley')
      e.snap(0, true, true)
      const g = e.garden,
        f = g.falls[0]
      const sound = (yaw, distance) => {
        a.landscape.update(g, { yaw, distance, target: { x: f.x - 3.348, z: f.z } }, true)
        return { ...a.landscape.field }
      }
      const left = sound(Math.PI, 5),
        right = sound(0, 5),
        far = sound(0, 55)
      e.showWorld('harukawa', true)
      e.setWeather('rain')
      a.tick(g, e.cur)
      a.landscape.update(g, e.cur, true)
      return {
        left: left.fallX,
        right: right.fallX,
        near: right.close,
        far: far.close,
        silent: a.landscape.field.river,
        theme: a.theme,
        playing: a.mix.beds.rain.loop.loop,
        period: a.period,
      }
    })
    assert.ok(
      ear.left < -0.85 &&
        ear.right > 0.85 &&
        ear.near > ear.far &&
        ear.silent === 0 &&
        ear.theme === 'harukawa' &&
        ear.playing,
      JSON.stringify(ear)
    )
    await page.waitForFunction(() => bell.audio.mix.beds.rain.gain.gain.value > 0.03)
    await page.waitForFunction(() => bell.audio.lastPhrase?.theme === 'harukawa')
    await page.evaluate(() => bell.setDay(22.4))
    await page.waitForFunction(() => bell.audio.lastPhrase?.phase === 'night')
    await page.evaluate(() => bell.setWeather('clear'))
    await page.waitForFunction(() => bell.audio.mix.beds.rain.gain.gain.value < 0.027)
    // Offline render exercises the instrument envelopes and collision impulses,
    // including the silent gap. Measure the waveform, not just node presence.
    const soundProof = await page.evaluate(async () => {
      const sr = 32000,
        ctx = new OfflineAudioContext(2, 25 * sr, sr)
      const m = new bell.audio.constructor(true)
      m.attach(ctx)
      await m.ready
      const repertoire = []
      m.level('music', 0)
      for (const id of ['valley', 'harukawa'])
        for (const hour of [11, 17.87, 21.4]) {
          for (let i = 0; i < 8; i++) {
            const p = m.perform(id, hour, 0)
            if (
              p.notes.length < 2 ||
              p.notes.length > 4 ||
              p.rest < 6 ||
              p.rest > 15 ||
              p.duration < p.notes.at(-1).time + p.release + 6
            )
              throw Error('Invalid music phrase')
            repertoire.push(p.voice)
          }
        }
      m.steps.clear()
      m.level('music', 0.61)
      m.pointer(122, 201, 1200, 100, true)
      m.ping('house', true, { w: 1.8, h: 2.3 })
      const small = { ...m.lastHit }
      m.pointer(376, 201, 1200, 121)
      m.ping('hill', true)
      const fast = { ...m.lastHit }
      m.pointer(128, 201, 1200, 500, true)
      m.ping('office', true, { w: 4.8, h: 8.7 })
      const large = { ...m.lastHit }
      m.cue('stone', 0.875, 0.561, 0.87, 0.916)
      m.cue('water', 1.512, 0.413, 0.071, 1)
      m.cue('leaf', 2.175, 0.438, 0.184, 1.143)
      m.seal(-0.38, 2.85)
      const p = m.perform('valley', 10.45, 4.871)
      const next = 4.871 + p.duration
      m.perform('harukawa', 10.45, next)
      const buffer = await ctx.startRendering()
      const l = buffer.getChannelData(0),
        r = buffer.getChannelData(1)
      function measure(start, end) {
        let a = 0,
          b = 0,
          peak = 0,
          width = 0
        for (let i = Math.floor(start * sr); i < Math.min(l.length, end * sr); i++) {
          if (!Number.isFinite(l[i] + r[i])) throw Error('Audio overflow')
          peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]))
          a += l[i] * l[i]
          b += r[i] * r[i]
          width += (l[i] - r[i]) ** 2
        }
        return { a, b, peak, width }
      }
      return {
        instruments: [...new Set(repertoire)].sort(),
        pitch: [small.rate, large.rate],
        force: [small.gain, fast.gain],
        left: measure(0, 0.43),
        right: measure(0.873, 1.183),
        water: measure(1.51, 1.88).peak,
        foliage: measure(2.17, 2.61).peak,
        arch: measure(2.849, 4.021).peak,
        music: measure(4.9, 7.7),
        quiet: measure(next - 2.9, next - 0.06).peak,
        city: measure(next, next + 2.23),
        peak: measure(0, 25).peak,
      }
    })
    assert.deepEqual(soundProof.instruments, ['electric', 'felt', 'harp', 'nylon'])
    assert.ok(
      soundProof.left.a > soundProof.left.b * 2 && soundProof.right.b > soundProof.right.a * 2,
      JSON.stringify(soundProof)
    )
    assert.ok(soundProof.pitch[0] > soundProof.pitch[1] && soundProof.force[0] < soundProof.force[1])
    assert.ok(
      Math.min(
        soundProof.water,
        soundProof.foliage,
        soundProof.arch,
        soundProof.city.peak,
        soundProof.music.peak
      ) > 0.008
    )
    assert.ok(
      soundProof.music.width > 0 &&
        soundProof.city.width > 0 &&
        soundProof.quiet < 0.0001 &&
        soundProof.peak < 0.94
    )
    console.log(
      'v2 · stereo Foley, six scores, spatial falls, rain, saved mixer and actual silence',
      engine,
      ear,
      soundProof
    )
    // Exercise real user-facing files through the same input as a manual import.
    // The flower market has no tea table, the quay has crossing traffic.
    for (const [file, theme, houses] of [
      ['溪畔花屋', 'valley', 2],
      ['风车花市', 'valley', 3],
      ['溪湾小院', 'valley', 2],
      ['晴川町', 'harukawa', 17],
    ]) {
      const save = path.join(project, file + '-演示存档.json')
      const before = await page.evaluate(() => bell.past.length)
      await page.setInputFiles('#loadfile', save)
      await page.waitForFunction((n) => bell.past.length > n, before, { timeout: 6000 })
      const result = await page.evaluate(() => {
        const e = window.bell,
          g = e.garden
        e.capture = true
        e.snap(0, false, true)
        e.tick(1 / 30)
        let near = Infinity,
          spawns = 0,
          posts = 0,
          inside = 0
        for (let step = 0; step <= 600; step++) {
          if (step > 0) e.life.tick((e.simTime += 1 / 30), 1 / 30, 11)
          if (step % 3) continue
          for (const p of e.life.people) {
            if (!p.visible) continue
            if (e.life.network.ground.inside(p.pos.x, p.pos.z, -0.021)) inside++
            if (e.life.blockers.some((b) => (p.pos.x - b.x) ** 2 + (p.pos.z - b.z) ** 2 < 0.245 ** 2))
              posts++
            for (const q of e.life.people) {
              if (p.id <= q.id || !q.visible) continue
              const d = p.pos.distanceTo(q.pos)
              near = Math.min(near, d)
              if (step === 0 && d < 0.289) spawns++
            }
          }
        }
        e.tick(1 / 30)
        e.capture = false
        return {
          theme: e.map.theme,
          houses: e.map.buildings.length,
          gates: e.life.gates.length,
          stairs: g.paths.flatMap((p) => p.stairs).length,
          gl: e.art.renderer.getContext().getError(),
          spawns,
          posts,
          near,
          inside,
        }
      })
      assert.equal(result.theme, theme)
      assert.equal(result.houses, houses)
      assert.equal(result.gl, 0)
      assert.equal(result.spawns, 0)
      assert.equal(result.posts, 0)
      assert.ok(result.near > 0.205, JSON.stringify(result))
      assert.equal(result.inside, 0)
      if (file === '溪湾小院') assert.ok(result.gates === 1 && result.stairs > 0)
      console.log('v2 · playable save', file, result)
    }
    // Sample the rendered boots themselves, not the path centre. A resident
    // midway through a stride must have at least one foot near the ground.
    for (const theme of ['valley', 'harukawa']) {
      const gait = await page.evaluate((theme) => {
        const e = window.bell
        e.capture = true
        e.showWorld(theme)
        const life = e.life,
          point = life.people[0].pos.clone(),
          samples = [],
          stairs = []
        const paths = life.network.paths
        for (let tick = 0; tick < 720; tick++) {
          life.tick((e.simTime += 1 / 30), 1 / 30, 10.4)
          if (tick % 4) continue
          for (const p of life.people) {
            if (p.mode !== 'walk' || p.visible < 0.9 || p.body.obj.scale.y < 0.8) continue
            p.body.obj.updateMatrixWorld(true)
            let gap = Infinity
            for (const leg of p.body.legs) {
              const vertices = leg.geometry.getAttribute('position')
              let x,
                z,
                y = Infinity
              for (let i = 0; i < vertices.count; i++) {
                point.fromBufferAttribute(vertices, i).applyMatrix4(leg.matrixWorld)
                if (point.y < y) {
                  x = point.x
                  y = point.y
                  z = point.z
                }
              }
              gap = Math.min(gap, Math.abs(y - life.network.treads.at(x, z)))
            }
            samples.push(gap)
            if (p.route[p.segment]?.stair || p.route[p.segment - 1]?.stair) stairs.push(gap)
          }
        }
        const p95 = (list) => list.sort((a, b) => a - b)[Math.floor(list.length * 0.95)]
        e.capture = false
        return {
          people: life.people.length,
          costumes: new Set(life.people.map((p) => p.body.costume)).size,
          gap: paths.some((p) => p.nodes.some((q) => q.deck && !q.pier && q.gap)),
          steps: stairs.length,
          poses: samples.length,
          floor95: p95(samples),
          stair95: p95(stairs),
        }
      }, theme)
      assert.equal(gait.people, gait.costumes)
      if (theme === 'valley') assert.ok(gait.gap)
      assert.ok(gait.poses > 500 && gait.steps > 15, JSON.stringify(gait))
      assert.ok(gait.floor95 < 0.032 && gait.stair95 < 0.084, JSON.stringify(gait))
      console.log('v2 · foot contacts and street outfits', theme, gait)
    }
    assert.equal(problems.length, 0, problems.slice(0, 3).join('\n'))
    console.log('PASS · offline, mouse, brushes, animation, village life, save/load, 4K, WebGL')
  } finally {
    if (problems.length) console.error(problems.slice(0, 4))
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
