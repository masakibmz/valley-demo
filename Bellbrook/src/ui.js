import { themes, walls, isBuilding, isPath } from './themes'

import { labels, tools, saveText, setting } from './editor'
import { channels } from './mixer'
import { weatherNames } from './weather'
import { icon } from './icons'
import { Handles } from './gizmos'
const tag = (key, label, symbol = key, pos = 'below', cls = 'utility') =>
  `<button type="button" class="${cls}" data-act="${key}" aria-label="${label}" data-tip="${label}" data-pos="${pos}">${icon(symbol)}</button>`
const cityHints = {
  path: '画柏油小巷，交叉成斑马线，跨河架铁桥',
  paving: '画商店街石板路，跨河架步行桥',
  wall: '拖出混凝土墙，遇路自动开涵洞',
  fence: '沿河画一排白色铁护栏',
  bamboo: '拖出竹垣，靠近庭院转角自动吸附',
  adjust: '拖箭头调尺寸，点墙面换门窗招牌，选色后点楼体',
}
const tips = (e, m) =>
  (e.map.theme === 'harukawa' && cityHints[m]) ||
  descriptions[m] ||
  (isBuilding(m)
    ? '拖出' + e.label(m) + '的宽度和朝向，按住时滚轮调高'
    : e.theme.trees.includes(m)
      ? '点种' + e.label(m) + '，拖动成片生长'
      : '点放' + e.label(m) + '，拖动决定朝向')
const names = ['轻盈', '均衡', '细腻']
const line = () => `<div class="rule"></div>`
const descriptions = {
  hill: '按住隆起山丘，拖动延展山脊',
  terrace: '从起点刷出同高台地，在台上再画一层',
  plaza: '铺一片碎石板，围出花屋前的小广场',
  meadow: '轻刷草地，播撒成片野花',
  shore: '沿水线刷出芦苇与鹅卵石，深水会变浅',
  water: '向下挖出湖面，连笔画成小河',
  cascade: '从泉眼往下游拖动，松手形成瀑布和水潭',
  flat: '轻刷山地或水面，恢复草地',
  cherry: '点种樱花，拖动成林',
  lime: '点种绿树，拖动成林',
  maple: '点种红枫，拖动成林',
  pine: '点种云杉，拖动成林',
  flowers: '轻刷草地，长出一簇野花',
  house: '沿屋脊拖动定宽，按住时滚轮调高',
  tower: '向上拉高，左右拖动改变塔身粗细',
  tea: '点放茶桌，拖动决定朝向',
  bench: '点放长椅，拖动决定朝向',
  lamp: '点放一盏暖灯',
  adjust: '拖动箭头调尺寸，底环搬动或旋转，点墙换门窗',
  path: '拖着画路，穿墙成拱，遇水成桥',
  wall: '自由画弧，靠近墙角或圆塔吸附，穿路开拱',
  fence: '沿地形弯曲，回到起点合围成院',
  erase: '点拆楼墙，拖擦花木与小物，局部擦断小路',
  sun: '拖动太阳，或让时间自动流动',
}
const format = (x) => String(Math.floor(x)).padStart(2, '0')
const hourLabel = (n) => format(n % 24) + ':' + format((n * 60) % 60)
export class Interface {
  constructor(editor, quality, onResize) {
    this.editor = editor
    editor.ui = this
    this.hidden = false
    this.quality = quality
    this.onResize = onResize
    this.root = document.getElementById('ui')
    this.root.innerHTML = `
   <header class="hud">
    <button data-act="menu" class="brand" aria-label="铃溪谷 · 山谷菜单">${icon('crest')}<span>铃溪谷</span>${icon('down')}</button>
    <button data-act="clock" class="clock" aria-label="调节时间"></button>
    <div class="right"><div class="tools history">${tag('undo', '撤销  Ctrl Z')}${tag('redo', '重做  Ctrl Y')}</div>
    <div class="tools">${tag('home', '回到全景  F')}${tag('walk', '漫步  V')}${tag('audio', '声音  M')}${tag('photo', '拍照  P')}${tag('help', '操作手册')}</div>
    </div>
   </header>
   <div class="dock hud">
    <div id="tray"></div>
    <div id="stroll" class="subtools"></div>
    <div id="paint">${tools.map((k, i) => tag(k, labels[k] + '  ' + (i === 5 ? 'X' : i + 1), k, 'above', 'paint ' + k)).join('')}</div>
   </div>
   <div class="hints hud" id="hints"><span>右键旋转</span><i></i><span>中键平移</span><i></i><span>滚轮缩放</span></div>
   <div id="message" role="status"></div>
   <div id="panel" class="hud"></div>
   <button id="resume" data-act="resume" aria-label="显示工具栏">${icon('left')} 显示工具</button>
   <input type="file" accept=".json,application/json" hidden id="loadfile">`
    this.$ = (q) => this.root.querySelector(q)
    this.handles = new Handles(editor, this)
    this.tray = this.$('#tray')
    this.panel = this.$('#panel')
    this.root.addEventListener('click', (e) => {
      if (!(e.target instanceof Element)) return
      const btn = e.target.closest('button')
      if (!btn || btn.disabled) return
      this.act(btn.dataset.act, btn)
    })
    this.root.addEventListener('input', (e) => {
      if (!(e.target instanceof HTMLInputElement)) return
      if (e.target.dataset.channel) {
        const name = e.target.dataset.channel
        editor.audio.level(name, Number(e.target.value) / 100)
        this.$('#read-' + name).textContent = e.target.value + '%'
        setting('mix', editor.audio.levels)
        return
      }
      if (e.target.id === 'radius') {
        editor.sizes[editor.tool] = Number(e.target.value)
        this.$('#radiusValue').textContent = Number(e.target.value).toFixed(1)
      }
      if (e.target.id === 'hours') {
        editor.auto = false
        editor.setDay(Number(e.target.value))
        if (this.lastTick !== Math.floor(editor.map.hour)) {
          editor.audio.ping('ui')
          this.lastTick = Math.floor(editor.map.hour)
        }
      }
      if (e.target.id === 'lens') {
        editor.art.u.bokeh.value = Number(e.target.value)
        setting('bokeh', Number(e.target.value))
      }
    })
    this.root.addEventListener('change', (e) => {
      if (!(e.target instanceof HTMLInputElement)) return
      if (e.target.dataset.channel === 'effects') editor.audio.ping('ui', true)
      if (e.target.id === 'hours') editor.save()
      if (e.target.id === 'loadfile') {
        editor.import(e.target.files[0])
        e.target.value = ''
        this.closePanel()
      }
    })
    editor.canvas.addEventListener(
      'pointerdown',
      () => {
        this.closePanel()
        this.$('#hints').classList.add('gone')
      },
      { capture: true }
    )
    window.addEventListener('pointermove', () => {
      if (!this.hidden) return
      this.$('#resume').classList.add('show')
      clearTimeout(this.resumeTimeout)
      this.resumeTimeout = setTimeout(() => this.$('#resume').classList.remove('show'), 1741)
    })
    this.syncTheme()
    this.showClock()
    this.renderTools()
    this.history()
    this.syncSound()
    setTimeout(() => this.$('#hints').classList.add('gone'), 8250)
  }
  syncTheme() {
    const e = this.editor,
      city = e.map.theme === 'harukawa'
    this.root.classList.toggle('city', city)
    this.$('.brand').innerHTML =
      icon(city ? 'sakura' : 'crest') + '<span>' + e.theme.name + '</span>' + icon('down')
    this.$('.brand').setAttribute('aria-label', e.theme.name + ' · 世界菜单')
    this.$('[data-act="build"]').innerHTML = icon(city ? 'town' : 'build')
    this.$('[data-act="road"]').setAttribute('data-tip', e.label('road') + '  4')
    this.$('[data-act="forest"]').setAttribute('data-tip', e.label('forest') + '  2')
    document.title = '铃溪谷 · ' + e.theme.title
  }
  walkControls() {
    const w = this.editor.walking
    this.root.classList.toggle('strolling', !!w)
    this.$('[data-act="walk"]').setAttribute('aria-pressed', String(!!w && !w.exit))
    this.$('#stroll').innerHTML = w
      ? (w.line.length > 1
          ? '<button data-act="pauseWalk" class="option">' +
            icon(w.auto ? 'pause' : 'play') +
            (w.auto ? '停一停' : '继续走') +
            '</button>'
          : '<span>W A S D　漫步</span>') +
        '<button data-act="leaveWalk" class="option on">' +
        icon('left') +
        '回全景</button>'
      : ''
  }
  showClock() {
    const e = this.editor,
      n = e.map.hour
    const text = hourLabel(n)
    if (text + e.map.weather !== this.clockText) {
      this.$('.clock').innerHTML =
        icon(e.map.weather === 'clear' ? (n < 5.8 || n > 18.74 ? 'moon' : 'sun') : e.map.weather) +
        '<span>' +
        text +
        '</span>'
      this.clockText = text + e.map.weather
      for (const b of this.root.querySelectorAll('[data-weather]')) {
        const on = b.getAttribute('data-weather') === e.map.weather
        b.classList.toggle('on', on)
        b.setAttribute('aria-pressed', String(on))
      }
    }
    if (this.$('#hours')) {
      this.$('#stamp').textContent = text
      if (document.activeElement !== this.$('#hours') || e.auto) this.$('#hours').value = n
      this.$('#cycle').innerHTML = icon(e.auto ? 'pause' : 'play')
      this.$('#cycle').setAttribute('aria-label', e.auto ? '暂停时间' : '播放昼夜')
    }
  }
  history() {
    this.$('[data-act="undo"]').disabled = !this.editor.past.length
    this.$('[data-act="redo"]').disabled = !this.editor.future.length
  }
  renderTools() {
    const e = this.editor,
      m = e.mode,
      k = e.tool
    this.$('#paint')
      .querySelectorAll('button')
      .forEach((btn) => {
        const active = btn.dataset.act === k
        btn.classList.toggle('active', active)
        btn.setAttribute('aria-pressed', active)
      })
    this.root.classList.toggle('editing', !!k)
    this.tray.innerHTML = ''
    if (!k) return
    this.$('#hints').classList.add('gone')
    let content = ''
    if (k === 'time') {
      content = `<div class="day">${icon('moon')}<input id="hours" type="range" aria-label="昼夜时间" min="0" max="24" step="0.02" value="${e.map.hour}">${icon('sun')}<b id="stamp"></b><button id="cycle" data-act="auto"></button></div>
      <div class="weather">${Object.entries(weatherNames)
        .map(
          ([key, label]) =>
            `<button data-act="weather" data-weather="${key}" class="option ${e.map.weather === key ? 'on' : ''}" aria-pressed="${e.map.weather === key}">${icon(key === 'clear' ? 'sun' : key)}${label}</button>`
        )
        .join('')}</div>`
    } else if (k === 'erase') {
      content =
        '<span class="erasetext">断路范围</span><div class="ruler">' +
        icon('diameter') +
        '<input id="radius" type="range" aria-label="断路范围" min=".63" max="1.81" step=".01" value="' +
        e.size +
        '"><small id="radiusValue">' +
        e.size.toFixed(1) +
        '</small></div>'
    } else {
      content = e
        .options(k)
        .map(
          (s) =>
            `<button class="option ${s === m ? 'on' : ''}" data-act="mode" data-name="${s}" aria-pressed="${s === m}">${e.label(s)}</button>`
        )
        .join('')
      if (k === 'land' || k === 'forest' || isPath(m)) {
        let min = k === 'land' ? 0.81 : 0.63,
          max = k === 'land' ? 4.39 : k === 'forest' ? 1.81 : 1.86
        content += `<div class="ruler">${icon('diameter')}<input type="range" aria-label="笔刷大小" id="radius" min="${min}" max="${max}" step=".01" value="${e.size}"><small id="radiusValue">${e.size.toFixed(1)}</small></div>`
      }
      if (isBuilding(m) || m === 'adjust') {
        const wall = e.palette === 'plaster'
        const colors = wall ? walls.map((c) => '#' + c.toString(16)) : e.theme.colors
        const names = wall ? ['杏仁', '月白', '赤陶', '青瓷', '蔷薇', '米黄'] : e.theme.names
        const active = m === 'adjust' ? e.dye : e[e.palette]
        content +=
          '<div class="palette">' +
          (e.map.theme === 'valley'
            ? '<button data-act="material" class="material" data-tip="切换屋顶与墙面">' +
              (wall ? '墙面' : '屋瓦') +
              icon('down') +
              '</button>'
            : '') +
          names
            .map(
              (label, j) =>
                `<button aria-label="${label}" class="swatch ${active === j ? 'on' : ''}" data-act="roof" data-index="${j}" data-tip="${label}" style="--pigment:${colors[j]}"></button>`
            )
            .join('') +
          '</div>'
      }
    }
    this.tray.innerHTML =
      `<div class="instruction">${tips(e, m)}</div>` +
      (content ? `<div class="subtools">${content}</div>` : '')
    this.showClock()
  }
  toast(message, delay = 2480) {
    const box = this.$('#message')
    box.textContent = message
    box.classList.add('show')
    clearTimeout(this.messageTimeout)
    this.messageTimeout = setTimeout(() => box.classList.remove('show'), delay)
  }
  closePanel() {
    if (!this.open) return false
    this.open = null
    this.panel.innerHTML = ''
    return true
  }
  close() {
    if (this.hidden) {
      this.hide()
      return true
    }
    return this.closePanel()
  }
  hasModal() {
    return this.open === 'help'
  }
  hide() {
    this.closePanel()
    this.hidden = !this.hidden
    this.root.classList.toggle('zen', this.hidden)
    this.editor.art.u.brush.value.z = -1
  }
  syncSound() {
    const on = this.editor.audio.enabled
    this.$('[data-act="audio"]').innerHTML = icon(on ? 'audio' : 'mute')
    this.$('[data-act="audio"]').setAttribute('aria-pressed', on)
    if (this.$('#muteFlag')) this.$('#muteFlag').textContent = on ? 'M　静音' : 'M　取消静音'
  }
  sound() {
    const e = this.editor
    e.audio.set(!e.audio.enabled)
    setting('sound', e.audio.enabled)
    this.syncSound()
    e.audio.ping()
  }
  pop(kind, force = false) {
    if (this.open === kind && !force) {
      this.closePanel()
      return
    }
    this.open = kind
    const e = this.editor
    const title =
      kind === 'menu' ? '我的世界' : kind === 'photo' ? '取景手记' : '在' + e.theme.name + '散步'
    const button = (key, label, ico = key) =>
      `<button data-act="${key}" class="row">${icon(ico)}${label}</button>`
    let content = ''
    if (kind === 'menu')
      content = `
   <div class="worlds">${Object.entries(themes)
     .map(([id, t]) => {
       const c = id === 'harukawa'
       return `<div class="worldrow ${c ? 'sakura' : ''} ${id === e.map.theme ? 'current' : ''}">
       <button data-act="${c ? 'harukawa' : 'demo'}" class="worldselect">${icon(c ? 'town' : 'build')}<span>${t.title}<small>打开示范图</small></span></button>
       <button data-act="${c ? 'cityBlank' : 'blank'}" aria-label="${t.name}空白草地" class="newmap">${icon('new')}草地</button>
     </div>`
     })
     .join('')}</div>
   <p class="quiet">自动保存在本机。切换地图后可撤销，长期保留作品请导出存档。</p>
   <div class="fileops">${button('save', '导出存档')}${button('load', '载入存档')}</div>
   ${line()}<label>画质</label><div class="choices">${names.map((name, i) => `<button class="option ${i === this.quality ? 'on' : ''}" data-act="quality" data-index="${i}">${name}</button>`).join('')}</div>
   ${line()}<div class="mixTitle"><b>声音</b><button id="muteFlag" data-act="silence">${e.audio.enabled ? 'M　静音' : 'M　取消静音'}</button></div>
   <div class="mixers">${Object.entries(channels)
     .map(([name, title]) => {
       const v = Math.round(100 * e.audio.levels[name])
       return `<label for="level-${name}"><span>${title}</span><input type="range" min="0" max="100" step="1" data-channel="${name}" id="level-${name}" aria-label="${title}音量" value="${v}"><output id="read-${name}">${v}%</output></label>`
     })
     .join('')}</div>
   ${button('full', '切换全屏', 'full')}`
    if (kind === 'photo')
      content = `
   <p class="desc">点选一个镜头，或直接转到你喜欢的角度。</p>
   <div class="views">${e.theme.photos.map((name, i) => `<button class="view" data-act="scene" data-index="${i}"><span>0${i + 1}</span>${name}</button>`).join('')}</div>
   <label class="lens">景深 <input id="lens" type="range" min="0" max="2.3" step=".05" value="${e.art.u.bokeh.value}" aria-label="景深"></label>${line()}
   ${button('hide', '隐藏工具栏　H', 'hide')}
   <button class="snap" data-act="capture">${icon('photo')} 保存 4K 照片</button>
   <p class="quiet">3840 × 2160 · 无界面 PNG</p>`
    if (kind === 'help')
      content = `
   <p class="desc">从底部选一支画笔，用左键点一下或拖一笔。收笔后，轻点居民和他们打个招呼。</p>
   <ul class="manual">
    <li>${icon('land')}<div><b>山水</b>按住抬高山丘。挖水连成河道，水面够宽、够长就会迎来小船。</div></li>
    <li>${icon('forest')}<div><b>林木</b>沿着草地刷出树林。按住 Shift 滚动滚轮调笔刷大小。</div></li>
    <li>${icon('build')}<div><b>营造</b>拖出屋脊，滚轮调高度。拉塔时上移增高，横移增宽。改造时拖箭头调尺寸，底环搬动和旋转，点墙面切换门窗。也可用 Shift 搬家、Alt 旋转、Ctrl 调进深。选好瓦色再点屋顶可换色。R 转向。</div></li>
    <li>${icon('road')}<div><b>小径</b>先拉一截石墙，再画条路穿过它。陡坡会长出石阶，横跨水面则架起桥梁。</div></li>
    <li>${icon('time')}<div><b>日光</b>拖太阳调光，切换晴天、薄雾或微雨。入夜后，居民会沿路回家。</div></li>
    <li>${icon('walk')}<div><b>漫步</b>V 沿路漫步，拖动环顾，空格停步，W、S 前进后退。Esc 返回。收笔后可轻点水面。</div></li>
    <li>${icon('erase')}<div><b>拆除</b>点拆建筑和墙，拖擦树木、摆件和局部路段。改造时也能按 Delete。</div></li>
   </ul>
   ${line()}<div class="keys"><span>右键旋转 · 中键平移 · 滚轮缩放</span><span>双击聚焦 · F 全景 · H 隐藏界面</span><span>1–5 选笔 · X 移除 · Esc 收笔 · Ctrl Z 撤销</span></div>`
    this.panel.innerHTML = `<section class="paper ${kind}"><div class="panelhead"><h2>${title}</h2><button data-act="close" aria-label="关闭">${icon('close')}</button></div>${content}</section>`
  }
  act(a, b) {
    const e = this.editor
    if (tools.includes(a)) {
      this.closePanel()
      e.use(e.tool === a ? '' : a)
      return
    }
    switch (a) {
      case 'mode':
        e.use(e.tool, b.dataset.name)
        break
      case 'walk':
        this.closePanel()
        e.walk()
        break
      case 'pauseWalk':
        e.walking?.toggle()
        break
      case 'leaveWalk':
        if (e.walking) e.walking.exit = true
        break
      case 'weather':
        e.setWeather(b.dataset.weather)
        e.audio.ping('ui')
        break
      case 'auto':
        e.auto = !e.auto
        this.showClock()
        e.audio.ping()
        break
      case 'material':
        e.palette = e.palette === 'plaster' ? 'roof' : 'plaster'
        e.dye = null
        this.renderTools()
        break
      case 'roof': {
        const id = Number(b.dataset.index)
        if (e.mode === 'adjust') e.dye = e.dye === id ? null : id
        else e[e.palette] = id
        this.renderTools()
        e.audio.ping()
        break
      }
      case 'home':
        if (e.walking) e.walking.exit = true
        else e.snap(0, false)
        this.closePanel()
        break
      case 'undo':
      case 'redo':
        e.restore(a)
        break
      case 'clock':
        this.closePanel()
        e.use('time')
        break
      case 'silence':
      case 'audio':
        this.sound()
        break
      case 'menu':
      case 'photo':
      case 'help':
        this.pop(a)
        e.audio.ping()
        break
      case 'close':
        this.closePanel()
        break
      case 'save':
        e.export()
        this.closePanel()
        break
      case 'load':
        this.$('#loadfile').click()
        break
      case 'blank':
      case 'demo':
      case 'cityBlank':
      case 'harukawa': {
        const blank = a === 'blank' || a === 'cityBlank'
        e.showWorld(a === 'harukawa' || a === 'cityBlank' ? 'harukawa' : 'valley', blank)
        this.closePanel()
        this.toast(e.theme.name + (blank ? ' · 空白草地' : ' · 示范图'))
        break
      }
      case 'quality':
        this.quality = Number(b.dataset.index)
        this.onResize(this.quality)
        setting('quality', this.quality)
        this.pop('menu', true)
        break
      case 'scene':
        e.auto = false
        e.snap(Number(b.dataset.index))
        e.save()
        break
      case 'full':
        this.fullscreen()
        break
      case 'hide':
      case 'resume':
        this.hide()
        break
      case 'capture':
        this.photo()
        break
    }
  }
  async fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      this.toast('可按 F11 切换全屏')
    }
  }
  async photo() {
    const e = this.editor,
      art = e.art
    if (e.capture || e.gesture) return
    e.capture = true
    this.toast('正在冲印照片…', 8000)
    try {
      art.u.brush.value.z = -1
      art.resize(3840, 2160, 2, true)
      art.view(e.cur.target, e.cur.distance, e.cur.pitch, e.cur.yaw)
      e.air.tick(e.simTime, 0)
      art.render(e.simTime, true)
      const image = await new Promise((resolve) => e.canvas.toBlob(resolve, 'image/png'))
      if (!image) throw Error('empty')
      saveText(
        e.theme.name +
          '-' +
          hourLabel(e.map.hour).replace(':', '') +
          '-' +
          new Date().toISOString().slice(11, 19).replaceAll(':', '') +
          '.png',
        image,
        'image/png'
      )
      this.toast('照片已导出 · 3840 × 2160')
    } catch {
      this.toast('未能导出照片，请关闭多余的图形程序后再试')
    } finally {
      e.capture = false
      this.onResize(this.quality)
      e.view(0.001)
      e.air.tick(e.simTime, 0)
      art.render(e.simTime, true)
    }
  }
}
