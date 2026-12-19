# 铃溪谷 · 录音与改编

游戏使用下面的 CC0 录音和原创配乐。音频随 HTML 和 Windows 启动程序一并打包。以下链接只供查阅出处，游戏不会访问它们。

## 乐器

[Versilian Community Sample Library](https://versilian-studios.com/vcsl/) 由 Versilian Studios LLC 发布，使用 [CC0](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/LICENSE)。
[原始音源目录](https://github.com/sgossner/VCSL/tree/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Chordophones)

- `p42` 至 `p78` 选自 Grand Piano, Kawai / Sustains 的轻力度 Player 录音。原始键名为 F#1、C2、F#2、C3、F#3、C4、F#4，后缀为 `v1_rr1_Player`。
- `h48` 至 `h72` 选自 Folk Harp 的 Normal 录音。原始键名为 C2、F#2、C3、F#3、C4，后缀为 `v2_RR1`。

原始录音经裁剪、降噪滤波、响度整理和尾音淡化，重采样至 32 kHz 并压缩。播放器根据实测基频做移调，叠加随力度改变的低通滤波和原创立体声房间脉冲。

## 环境

- `thrush` 使用 tinga 的 [Common blackbird singing denoised](https://commons.wikimedia.org/wiki/File:Common_blackbird_singing_denoised.flac)，[原始录音](https://freesound.org/people/tinga/sounds/189522/)。
- `summer` 使用 Jidanni 的 [Bird call with so-called separated chirps](https://commons.wikimedia.org/wiki/File:Bird_call_with_so-called_separated_chirps.ogg)。
- `brook` 使用 Ksd5 / Siddharth Patil 的 [Swale](https://commons.wikimedia.org/wiki/File:Swale.ogg)。

环境录音均按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 发布。鸟鸣经过滤波、截取和淡入淡出。溪流保留左右声道，采用等功率交叉淡化制作循环，混入实时风声、落水和水滴。

## 材质拟音

`textures` 取自 Kenney 的 [Impact Sounds 1.0](https://kenney.nl/assets/impact-sounds)，使用 [CC0](https://creativecommons.org/publicdomain/zero/1.0/)。选用 `footstep_concrete`、`footstep_grass`、`footstep_snow`、`impactPlank_medium`、`impactSoft_medium` 和 `impactPlate_light` 各自的 000、002、003 号片段，经截取、滤波、归一化和淡化后依次放进一个短采样库。播放时与程序生成的材质冲击、摩擦声叠加。
