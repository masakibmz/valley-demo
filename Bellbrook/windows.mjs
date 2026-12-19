import './build.mjs'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
if (process.platform !== 'win32')
  throw Error(
    'The launcher is built on Windows. npm run build will still produce the standalone HTML on any platform.'
  )
const root = fileURLToPath(new URL('.', import.meta.url))
const csc = ['Framework64', 'Framework']
  .map((dir) => path.resolve(process.env.WINDIR, 'Microsoft.NET', dir, 'v4.0.30319', 'csc.exe'))
  .find((f) => fs.existsSync(f))
if (!csc) throw Error('Missing .NET Framework 4 compiler')
execFileSync(
  csc,
  [
    '/nologo',
    '/codepage:65001',
    '/target:winexe',
    '/optimize+',
    '/platform:anycpu',
    '/reference:System.Windows.Forms.dll',
    '/win32icon:Bellbrook.ico',
    '/resource:../铃溪谷.html,Valley.html',
    '/out:../铃溪谷.exe',
    'Bellbrook.cs',
  ],
  { cwd: root, stdio: 'inherit', windowsHide: true }
)
