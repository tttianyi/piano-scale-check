# Piano Scales · 钢琴音阶

Every major and minor scale on a piano keyboard and a staff, with its chords. Tap to hear.
所有大调、小调音阶的键盘图和五线谱，以及每个音阶的和弦，点一下就能听。

**Live site 在线访问:** https://tttianyi.github.io/piano-scale-check/

## Features 功能

- **48 scales 48 条音阶**: 12 keys × Major / Natural minor / Harmonic minor / Melodic minor
  12 个调 × 大调 / 自然小调 / 和声小调 / 旋律小调
- **Correct spelling 正确拼写**: each letter used once, so you get E♯, F𝄪 and C♭ where theory needs them
  每个字母只用一次，该写 E♯、F𝄪、C♭ 的地方就这么写
- **Keyboard 键盘**: scale notes marked on a 2-octave keyboard; tap any key to play it
  两个八度的键盘上标出音阶，点任意键发声
- **Play the scale 播放音阶**: up and back down; melodic minor descends as natural minor
  上行再下行，旋律小调下行按自然小调
- **Staff 五线谱**: treble clef with key signature; accidentals only where they differ from it
  高音谱号 + 调号，只有和调号不同的音才写临时记号
- **Chords 和弦**: diatonic triads and 7th chords with Roman numerals (I, ii, V7, viiø7 …); tap to hear and see them on the keyboard
  每一级的三和弦和七和弦，带罗马数字，点一下听并在键盘上显示
- **Light & dark mode 深浅色模式**, works on phones 手机可用

## Run locally 本地运行

No build step. Any static file server works:
不需要构建，任何静态文件服务器都行：

```bash
python3 -m http.server 8770
```

Then open http://localhost:8770. (Opening `index.html` directly also works in most browsers.)
然后打开 http://localhost:8770（大多数浏览器直接双击 `index.html` 也能用）。

## Files 文件

| File 文件 | What it does 作用 |
|---|---|
| `index.html` | Page structure 页面结构 |
| `style.css` | Apple-style monochrome design, dark mode 黑白简约风格、深色模式 |
| `scales.js` | Scale patterns + spelling (pure theory) 音阶规则与拼写（纯乐理） |
| `chords.js` | Diatonic chords + quality table (pure theory) 和弦计算与类型表（纯乐理） |
| `piano.js` | Keyboard, sound (Web Audio), scale and chord markers 键盘、声音、音阶与和弦标记 |
| `staff.js` | Staff rendering with VexFlow 用 VexFlow 画五线谱 |
| `app.js` | Page state and wiring 页面状态，把各部分连起来 |

## How the spelling works 拼写原理

A scale is a list of steps in semitones (major = `2 2 1 2 2 2 1`). Walking those steps gives the pitches;
walking the letters `C D E F G A B` from the root gives the names. The accidental is the difference
between the two. That's why G♯ harmonic minor ends in **F𝄪**, not G.

音阶就是一串步长（大调 = `2 2 1 2 2 2 1` 个半音）。按步长走得到音高，从主音字母依次走 `C D E F G A B` 得到音名，
两者之差就是升降号。所以 G♯ 和声小调的第 7 个音是 **F𝄪** 而不是 G。

## Credits 致谢

- Notation: [VexFlow](https://www.vexflow.com) (loaded from jsDelivr) 五线谱
- Sound: synthesized in the browser with the Web Audio API, no audio files 声音由浏览器实时合成
