import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
const root = fileURLToPath(new URL('.', import.meta.url))
const deps = process.env.BELL_DEPS || root
const requireDep = createRequire(path.resolve(deps, 'package.json'))
const { buildSync } = requireDep('esbuild')
const data = buildSync({
  absWorkingDir: root,
  entryPoints: ['src/main.js'],
  nodePaths: [path.join(deps, 'node_modules')],
  bundle: true,
  platform: 'browser',
  target: 'chrome108',
  minify: true,
  legalComments: 'inline',
  write: false,
  format: 'iife',
  loader: { '.glsl': 'text', '.mp3': 'base64' },
}).outputFiles[0].text
const read = (file) => fs.readFileSync(path.resolve(root, 'src', file), 'utf8').replace(/^\uFEFF/, '')
const icon = fs.readFileSync(path.join(root, 'src/icon.png')).toString('base64')
const license = '<!-- Three.js\n' + fs.readFileSync(path.join(root, 'THREE-LICENSE.txt'), 'utf8') + '-->\n'
const credits =
  '<!-- Sound references\n' +
  fs.readFileSync(path.join(root, 'AUDIO_SOURCES.md'), 'utf8').replaceAll('--', '—') +
  '\n-->\n'
const page = read('game.html')
  .replace('/*mark*/', icon)
  .replace(
    '<head>',
    '<head>' + license + credits + '<link rel="icon" href="data:image/png;base64,' + icon + '">'
  )
  .replace('/*styles*/', () => read('game.css'))
  .replace('/*bundle*/', () => data.replaceAll(/<\/script/gi, '<\\/script'))
fs.writeFileSync(path.resolve(root, '../铃溪谷.html'), page)
console.log('Bellbrook built · ' + (Buffer.byteLength(page) / 1024).toFixed(1) + ' KiB')
