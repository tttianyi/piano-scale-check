// ============================================================
// 1. 基础数据 Basic data
// ============================================================

// 一个八度里的 12 个音 / The 12 notes in one octave
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

// MIDI 编号：每个琴键一个整数，中央 C (C4) = 60，A4 = 69
// MIDI number: one integer per key. Middle C (C4) = 60, A4 = 69
const START_MIDI = 60;   // 从 C4 开始 start at C4
const OCTAVES = 2;       // 两个八度 two octaves

// MIDI → 频率：A4 = 440Hz，每升一个半音 ×2^(1/12)
// MIDI → frequency: A4 = 440 Hz, each semitone multiplies by 2^(1/12)
function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// MIDI → 音名，例如 61 → "C#4" / MIDI → note name, e.g. 61 → "C#4"
function midiToName(midi) {
  const octave = Math.floor(midi / 12) - 1;
  return NOTE_NAMES[midi % 12] + octave;
}

// 名字里带 # 的就是黑键 / A note with "#" in its name is a black key
function isBlack(midi) {
  return NOTE_NAMES[midi % 12].includes('#');
}


// ============================================================
// 2. 声音 Sound —— 用浏览器自带的 Web Audio API 合成，不需要音频文件
//    Synthesized with the browser's built-in Web Audio API, no audio files needed
// ============================================================

let audioCtx = null;

// 浏览器规定：必须在用户点击之后才能开始播放声音，所以第一次点击时才创建
// Browsers only allow audio after a user gesture, so create the context on first click
function getAudio() {
  if (!audioCtx) {
    // iPhone：默认会被“静音键”静音，设成 playback 后静音模式下也能出声（iOS 16.4+）
    // iPhone: web audio is muted by the silent switch by default; 'playback' lets it sound anyway (iOS 16.4+)
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

// iPhone 上只有“手指抬起 / 点击”才算有效手势，按下 (pointerdown) 不算，
// 所以在这些事件里解锁一次声音：播放一个极短的静音片段，之后就一直能响了
// On iPhone only touchend / click count as a user gesture (pointerdown doesn't),
// so unlock audio there once by playing a tiny silent buffer; after that sound works
function unlockAudio() {
  const ctx = getAudio();
  const src = ctx.createBufferSource();
  src.buffer = ctx.createBuffer(1, 1, 22050);
  src.connect(ctx.destination);
  src.start(0);
  if (ctx.state === 'running') {
    ['touchend', 'click', 'keydown'].forEach(t => document.removeEventListener(t, unlockAudio, true));
  }
}
['touchend', 'click', 'keydown'].forEach(t => document.addEventListener(t, unlockAudio, true));

function playNote(freq) {
  const ctx = getAudio();
  const now = ctx.currentTime;
  const duration = 2;  // 声音持续 2 秒 / ring for 2 seconds

  // 总音量包络：瞬间变响，然后慢慢衰减 —— 模仿钢琴“一敲就慢慢消失”的感觉
  // Volume envelope: fast attack, slow decay, like a piano string fading out
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(0.25, now + 0.005);
  master.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  master.connect(ctx.destination);

  // 叠加几个泛音（基频的 1、2、3、4 倍），声音比单一正弦波更饱满
  // Stack a few harmonics (1×, 2×, 3×, 4× the base frequency) for a richer tone
  const harmonics = [1, 0.5, 0.25, 0.12];
  harmonics.forEach((amp, i) => {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq * (i + 1);

    const g = ctx.createGain();
    g.gain.value = amp;          // 越高的泛音越轻 higher harmonics are quieter

    osc.connect(g).connect(master);
    osc.start(now);
    osc.stop(now + duration);
  });
}


// ============================================================
// 3. 画键盘 Build the keyboard
// ============================================================

const piano = document.getElementById('piano');
const noteNameEl = document.getElementById('note-name');
const noteFreqEl = document.getElementById('note-freq');

// 两个八度 + 最后一个 C，一共 25 个键 / Two octaves plus a closing C = 25 keys
const midis = Array.from({ length: OCTAVES * 12 + 1 }, (_, i) => START_MIDI + i);

// 白键宽度 = 100% ÷ 白键数量；黑键宽度取白键的 60%
// White key width = 100% ÷ number of white keys; black keys are 60% of that
const whiteCount = midis.filter(m => !isBlack(m)).length;
const whiteW = 100 / whiteCount;
const blackW = whiteW * 0.6;

let whiteIndex = 0;  // 已经放了几个白键 / how many white keys placed so far

// MIDI 编号 → 琴键元素，方便以后按编号找到键（第 3 步新增）
// MIDI number → key element, so other code can find a key by number (added in step 3)
const keyEls = {};

midis.forEach(midi => {
  const key = document.createElement('button');
  keyEls[midi] = key;
  key.className = 'key ' + (isBlack(midi) ? 'black' : 'white');
  key.dataset.midi = midi;
  key.setAttribute('aria-label', midiToName(midi));

  if (isBlack(midi)) {
    // 黑键放在“前一个白键和后一个白键的交界线”正中间
    // Center the black key on the line between the two neighbouring white keys
    key.style.left = (whiteIndex * whiteW - blackW / 2) + '%';
    key.style.width = blackW + '%';
  } else {
    // 只给 C 键加小标签，方便认位置 / Label only the C keys, as landmarks
    if (midi % 12 === 0) {
      const label = document.createElement('span');
      label.className = 'key-label';
      label.textContent = midiToName(midi);
      key.appendChild(label);
    }
    whiteIndex++;
  }

  // pointerdown 比 click 更快响应，手机和鼠标都适用
  // pointerdown fires sooner than click and works for both touch and mouse
  key.addEventListener('pointerdown', e => {
    e.preventDefault();
    pressKey(key);
  });

  // 用键盘 Tab + 回车/空格 也能弹（e.detail === 0 表示不是鼠标点的）
  // Also playable with Tab + Enter/Space (e.detail === 0 means not a mouse click)
  key.addEventListener('click', e => {
    if (e.detail === 0) pressKey(key);
  });

  piano.appendChild(key);
});


// ============================================================
// 4. 按下一个键 Press a key
// ============================================================

// label 可选：想显示的名字（比如 "B♭4"）。没给就用琴键上存的音阶名，再没有就用默认的升号名
// label is optional: the name to show (e.g. "B♭4"). Falls back to the key's scale name,
// then to the default sharp name
function pressKey(key, label) {
  const midi = Number(key.dataset.midi);
  const freq = midiToFreq(midi);

  playNote(freq);

  // 更新上方显示 / Update the readout
  noteNameEl.textContent = label || key.dataset.name || midiToName(midi).replace('#', '♯');
  noteFreqEl.textContent = freq.toFixed(2) + ' Hz';

  // 按下的视觉效果，180ms 后松开 / Pressed look, released after 180 ms
  key.classList.add('down');
  setTimeout(() => key.classList.remove('down'), 180);
}


// ============================================================
// 5. 在键盘上标出音阶（第 3 步新增）Mark a scale on the keyboard (added in step 3)
// ============================================================

// 带八度的“正确拼写”，比如 MIDI 70 在 F 大调里叫 B♭4，不是 A♯4
// 八度按字母算：B♯3 和 C4 是同一个键，但 B♯ 属于第 3 组
// Correctly spelled name with octave, e.g. MIDI 70 in F major is B♭4, not A♯4.
// The octave follows the letter: B♯3 is the same key as C4, but B♯ belongs to octave 3
function spelledName(note, midi) {
  const octave = Math.floor((midi - note.acc) / 12) - 1;
  return note.name + octave;
}

// 主音放在第一个八度（C4–B4），整条音阶 8 个音一定落在这 25 个键里
// The root sits in the first octave (C4–B4), so all 8 notes always fit on these 25 keys
function scaleMidi(scale, note) {
  return START_MIDI + scale.notes[0].pc + note.offset;
}

function showScaleOnPiano(scale) {
  // ① 先清掉上一次的标记、和弦高亮和音名显示 / Clear previous marks, chord highlight and the readout
  clearChordOnPiano();
  noteNameEl.textContent = '—';
  noteFreqEl.textContent = ' ';   // 不换行空格，保持高度不跳 / non-breaking space keeps the height steady
  Object.values(keyEls).forEach(key => {
    key.classList.remove('in-scale', 'is-root');
    delete key.dataset.name;
    const old = key.querySelector('.marker');
    if (old) old.remove();
  });

  // ② 给音阶里的每个键加一个圆点，里面写拼好的音名
  //    Add a dot with the spelled note name to every key in the scale
  scale.notes.forEach(note => {
    const midi = scaleMidi(scale, note);
    const key = keyEls[midi];

    key.classList.add('in-scale');
    if (note.degree === 1 || note.degree === 8) key.classList.add('is-root');
    key.dataset.name = spelledName(note, midi);   // pressKey 会读它 / read by pressKey

    const marker = document.createElement('span');
    marker.className = 'marker';
    marker.textContent = note.name;
    key.appendChild(marker);
  });
}


// ============================================================
// 6. 和弦（第 5 步新增）Chords (added in step 5)
// ============================================================

// 高亮一个和弦。tones = [{ midi, name }]，比如 [{ midi: 67, name: 'G4' }, …]
// 和弦模式下隐藏音阶圆点，只显示和弦音的圆点，并把这些键染灰
// Highlight a chord. tones = [{ midi, name }], e.g. [{ midi: 67, name: 'G4' }, …]
// In chord mode the scale dots are hidden; only chord tones get dots and a gray tint
function showChordOnPiano(tones) {
  clearChordOnPiano();
  piano.classList.add('chord-mode');

  tones.forEach(({ midi, name }) => {
    const key = keyEls[midi];
    key.classList.add('in-chord');
    key.dataset.name = name;   // 单独点这个键时也显示正确拼写 / correct spelling if the key is tapped alone

    const marker = document.createElement('span');
    marker.className = 'marker chord-marker';
    marker.textContent = name.replace(/-?\d+$/, '');   // 圆点里去掉八度数字 / drop the octave number in the dot
    key.appendChild(marker);
  });
}

function clearChordOnPiano() {
  piano.classList.remove('chord-mode');
  Object.values(keyEls).forEach(key => {
    key.classList.remove('in-chord');
    const old = key.querySelector('.chord-marker');
    if (old) old.remove();
  });
}

// 弹和弦：每个音间隔 30 毫秒，像手指“扫”过去一样，比完全同时更好听
// Play a chord with a 30 ms strum between notes, which sounds nicer than perfectly together
function playChord(midis) {
  midis.forEach((midi, i) => {
    setTimeout(() => {
      playNote(midiToFreq(midi));
      const key = keyEls[midi];
      key.classList.add('down');
      setTimeout(() => key.classList.remove('down'), 180);
    }, i * 30);
  });
}
