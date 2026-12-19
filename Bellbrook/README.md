# Bellbrook 2.0　工程手册

`Bellbrook/src` 是运行时代码。两张示范图、两种空地、画笔、照相机、居民、音色和音量设置都在同一个应用中。Three.js 负责 WebGL 2 渲染，地形、建筑、植被、人物、招牌字图和后期效果由本地代码生成。16 份压缩录音随包内嵌。游戏可从 file URL 运行，页面内容安全策略禁止向网络发起连接。

## 构建与检查

使用 Node.js 24、npm 和桌面 Chrome 或 Edge。在包含本文件的目录运行。使用已经准备好依赖缓存的电脑时，可把第一行换成 `npm ci --offline --no-audit --no-fund`。只有从源代码开发才需要安装依赖。

```powershell
npm ci
npm run check
npm run build
npm test
npm run windows
```

| 命令 | 用途 |
| --- | --- |
| `npm run check` | 由 TypeScript 检查 JS 和声明，并检查未使用的局部变量、参数。GLSL 在浏览器里编译验证。 |
| `npm run build` | esbuild 合并 Three.js、逻辑、着色器、样式、图标和 MP3，输出 `../铃溪谷.html`。文件支持双击打开。 |
| `npm test` | 再做检查和构建，运行 `tests/valley.cjs`，使用独立的 Playwright 离线浏览器，记录脚本错误、警告和外部请求。四份示范 JSON 放在工程上一层。 |
| `npm run windows` | 重新生成 HTML，使用 Windows .NET Framework 4 C# 编译器把网页作为资源嵌入 `../铃溪谷.exe`。 |
| `npm run gallery -- --out "../实机照片/本次取景"` | 在全新或空目录重拍 12 张照片。10 张用游戏的 4K 导出，另两张用真实鼠标悬停，在 2560 × 1440 下记录界面。加 `--preview` 以 1280 × 720 预览。 |

自动化工具会在常用的 Chrome、Edge 目录中寻找浏览器，也可将环境变量 `BELL_BROWSER` 指向浏览器程序。设置 `BELL_ECO=1` 可在回归测试时取消独显优先。Windows 启动器默认使用本机 Chrome 或 Edge，在 `%LOCALAPPDATA%\Bellbrook` 单独保存网页和配置。启动器不依赖旁边的 HTML。

如果要单独验证 Windows 包，可从 PowerShell 执行下面的命令。参数指向一个尚不存在的目录，避免污染游玩进度。退出码为 0 时可检查生成的 `Bellbrook.png` 和解出的 `Valley.html`。已有目录会被拒绝。

```powershell
$proof = Join-Path $env:TEMP ("Bellbrook-" + [guid]::NewGuid())
$p = Start-Process -FilePath '..\铃溪谷.exe' -ArgumentList ('--check "' + $proof + '"') -WindowStyle Hidden -Wait -PassThru
$p.ExitCode
(Get-FileHash "$proof\Valley.html").Hash -eq (Get-FileHash '..\铃溪谷.html').Hash
```

## 离线影像和立体声

游戏内 **P** 保存无界面 3840 × 2160 PNG，支持漫步、天气和自选机位。视频由 `tools/postcard.cjs` 在临时离线上下文中以每秒 30 步推进。需要本地浏览器、支持 libx264 的 FFmpeg，录音还需 AAC 编码器。FFmpeg 可放入 PATH 或通过 `BELL_FFMPEG` 指定完整路径。

```powershell
npm run postcard -- --theme valley --weather clear --scene 1 --duration 20 --uhd --audio --out "../山谷晨光.mp4"
npm run postcard -- --theme harukawa --weather rain --scene 4 --duration 20 --uhd --audio --out "../晴川町雨夜.mp4"
npm run postcard -- --map "../溪畔花屋-演示存档.json" --time 16.25 --weather mist --duration 12 --out "../我的花屋.mp4"
```

| 参数 | 说明 |
| --- | --- |
| `--theme` | 内置的 `valley` 或 `harukawa`。两者省略时使用花谷。 |
| `--map` | 从游戏导出的 JSON，自带主题，和 `--theme` 二选一。 |
| `--scene` | 1 至 4，按各主题的预设顺序。镜头 1 取全景。其余机位按示范图布局设计。 |
| `--time` | 光照小时数，0 至 24，可用小数覆盖预设。 |
| `--weather` | `clear` 晴，`mist` 薄雾，`rain` 微雨。默认使用地图天气。 |
| `--duration` | 1 至 600 秒，默认 20。 |
| `--uhd` | 3840 × 2160，省略时 1920 × 1080。 |
| `--audio` | 在 OfflineAudioContext 中按游戏时钟渲染主题音乐和环境，输出 32 kHz 双声道 AAC。默认导出静音影片。 |
| `--out` | 指定一个尚不存在的 MP4 文件。 |

声音在导出时使用新上下文的默认混音。每段只做一次整体增益调整，并淡入淡出。画面记录连续活动，片尾没有将行人、船只或电车复位，循环播放会有切点。工具不会修改系统壁纸。

## 源码索引

| 子系统 | 入口 |
| --- | --- |
| 编辑与状态 | `main.js`、`editor.js`、`world.js`、`valley.js`、`themes.js`、`harukawa.js` |
| 操作界面、投影和拾取 | `game.html`、`game.css`、`icons.js`、`ui.js`、`gizmos.js`、`picker.js`、`eraser.js` |
| 建筑与街景 | `mesh.js`、`houses.js`、`joinery.js`、`furniture.js`、`landmarks.js`、`city.js`、`lettering.js`、`cityline.js`、`street.js` |
| 曲墙、路面、阶梯与桥梁 | `walls.js`、`roads.js`、`streetscape.js`、`treads.js` |
| 生命与漫步 | `life.js`、`footing.js`、`spacing.js`、`people.js`、`wildlife.js`、`walk.js` |
| 地表、气象与渲染 | `garden.js`、`air.js`、`weather.js`、`render.js`、`*.glsl` |
| 环境与乐器 | `sound.js`、`samples.js`、`mixer.js`、`acoustics.js`、`ambience.js`、`score.js`、`audio/*.mp3` |
| 构建和录制 | `build.mjs`、`windows.mjs`、`Bellbrook.cs`、`tools/gallery.cjs`、`tools/postcard.cjs`、`tools/soundtrack.cjs` |

## 存档和边界

- 旧的 `bellbrook.v1.valley` 与旧 JSON 继续使用。没有 `theme` 时读取为 `valley`。新世界用 `harukawa`，旧式两点墙和新曲线墙都能载入。三轨音量单独保存在 `bellbrook.mix`。切换地图会更新当前自动存档，可撤销，长期留存用 JSON。
- 人物姿态、行走进度、镜头和 56 步撤销记录属于运行会话。房屋、门窗微调、路径、地形笔触、天气与光照写入世界数据。
- 60 × 60 的局部世界有 385 × 385 个高度采样点，造景使用连续坐标。远山、楼群和远处电车属于背景。轻盈模式降低内部渲染尺寸、植被密度和部分渲染开销。极端密度、陡坡或大面积相互覆盖可能出现裁切和绕行失败。独立墙可以开拱，密闭建筑需要可达的门。
- 最多 32 名地面角色和 3 艘小船。居民使用路网、局部绕行和错身，脚部在路面几何上采样。水道须满足宽、深、长与桥下净空条件。孤立区域可能需要补路。

Three.js 的 MIT 许可见 [THREE-LICENSE.txt](THREE-LICENSE.txt)，音色录音出处和改编见 [AUDIO_SOURCES.md](AUDIO_SOURCES.md)。
