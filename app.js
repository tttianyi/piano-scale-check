// ============================================================
// app.js —— 把“选择按钮”和“音阶卡片”连起来
//           Wires the pickers to the scale card
//   用到 scales.js 里的 SCALE_TYPES / ROOT_SPELLINGS / buildScale 等
//   Uses SCALE_TYPES / ROOT_SPELLINGS / buildScale etc. from scales.js
// ============================================================

// ------------------------------------------------------------
// 1. 当前选择（整个页面只有这一份“状态”）
//    Current selection: the page's single source of truth
// ------------------------------------------------------------
const state = {
  root: 0,          // 主音的音高 0–11，0 = C / root pitch class, 0 = C
  type: 'major',    // SCALE_TYPES 里的 key / a key of SCALE_TYPES
  chordSize: 3,     // 3 = 三和弦 triads，4 = 七和弦 7ths（第 5 步 step 5）
  chord: null,      // 选中的和弦下标 0–6，null = 没选 / selected chord index 0–6, null = none
};

// 页面上要用到的元素 / Elements we'll update
const rootPicker   = document.getElementById('root-picker');
const typePicker   = document.getElementById('type-picker');
const titleEl      = document.getElementById('scale-title');
const subtitleEl   = document.getElementById('scale-subtitle');
const degreesEl    = document.getElementById('scale-degrees');
const notesEl      = document.getElementById('scale-notes');
const stepsEl      = document.getElementById('scale-steps');
const footnoteEl   = document.getElementById('scale-footnote');
const playBtn      = document.getElementById('play-btn');
const chordSizeEl  = document.getElementById('chord-size');
const chordGridEl  = document.getElementById('chord-grid');


// ------------------------------------------------------------
// 2. 生成按钮（只做一次）Create the buttons (once)
// ------------------------------------------------------------

// 12 个主音按钮。文字先留空，render() 里再填 ——
// 因为大调显示 D♭，小调显示 C♯，名字会随音阶类型变化
// 12 root buttons. Text is filled in render(), because the name
// changes with the scale type (D♭ for major, C♯ for minor)
const rootButtons = [];
for (let pc = 0; pc < 12; pc++) {
  const btn = document.createElement('button');
  btn.className = 'pill';
  btn.addEventListener('click', () => {
    state.root = pc;
    render();
  });
  rootPicker.appendChild(btn);
  rootButtons.push(btn);
}

// 4 个音阶类型按钮 / 4 scale-type buttons
const typeButtons = {};
Object.entries(SCALE_TYPES).forEach(([key, type]) => {
  const btn = document.createElement('button');
  btn.textContent = type.short;
  btn.title = type.name + ' · ' + type.zh;   // 鼠标悬停显示全名 full name on hover
  btn.addEventListener('click', () => {
    state.type = key;
    render();
  });
  typePicker.appendChild(btn);
  typeButtons[key] = btn;
});


// ------------------------------------------------------------
// 3. 根据 state 重画页面 Re-draw the page from state
//    每次点按钮都调用一次 / Called after every click
// ------------------------------------------------------------

// 小工具：把一组文字变成 <span>，塞进某个容器
// Helper: turn a list of strings into <span>s inside a container
function fillSpans(container, texts, classFn) {
  container.innerHTML = '';
  texts.forEach((text, i) => {
    const span = document.createElement('span');
    span.textContent = text;
    if (classFn) span.className = classFn(text, i);
    container.appendChild(span);
  });
}

function render() {
  stopScale();   // 换了音阶就停掉正在播的 / switching scales stops any playback
  const scale = buildScale(state.root, state.type);
  const family = familyOf(state.type);

  // ① 按钮：更新主音名字 + 选中状态 / Buttons: root names + selected state
  rootButtons.forEach((btn, pc) => {
    btn.textContent = prettyName(ROOT_SPELLINGS[family][pc]);
    btn.setAttribute('aria-pressed', pc === state.root);
  });
  Object.entries(typeButtons).forEach(([key, btn]) => {
    btn.setAttribute('aria-pressed', key === state.type);
  });

  // ② 标题 / Title
  titleEl.textContent    = `${scale.root} ${scale.type.name}`;
  subtitleEl.textContent = `${scale.root} ${scale.type.zh}`;

  // ③ 三行：级数、音名、全半音 / Three rows: degrees, names, steps
  fillSpans(degreesEl, scale.notes.map(n => String(n.degree)));
  fillSpans(notesEl,   scale.notes.map(n => n.name));
  fillSpans(stepsEl,   scale.steps, text => (text === '1½' ? 'wide' : ''));

  // ④ 旋律小调的说明（其他音阶为空，CSS 会隐藏）
  //    Melodic-minor footnote (empty for others; CSS hides it)
  footnoteEl.textContent = scale.type.note || '';

  // ⑤ 在键盘上标出这条音阶（函数在 piano.js 里）/ Mark it on the keyboard (function lives in piano.js)
  showScaleOnPiano(scale);

  // ⑥ 画五线谱（函数在 staff.js 里）/ Draw the staff (function lives in staff.js)
  renderStaff(scale);

  // ⑦ 和弦卡片 / Chord card
  renderChords(scale);

  // ⑧ 五度圈高亮（函数在 circle.js 里）/ Circle-of-fifths highlight (function lives in circle.js)
  renderCircle(scale);

  // ⑨ 顶部悬浮条：调名 + 中文 + 调号 / Sticky bar: key name + Chinese name + key signature
  keybarTitle.textContent = titleEl.textContent;
  keybarSig.textContent   = circleSignature(circlePos(scale));
  keybarSub.textContent   = subtitleEl.textContent;
}


// ------------------------------------------------------------
// 4. 播放音阶 Play the scale (step 3)
// ------------------------------------------------------------

const NOTE_MS = 320;   // 每个音间隔 320 毫秒 / 320 ms between notes
let timers = [];       // 排好队的定时器，停止时要全部取消 / queued timers, cancelled on stop

// 按钮里的图标：三角 = 播放，方块 = 停止 / Button icons: triangle = play, square = stop
const ICON_PLAY = '<svg viewBox="0 0 12 12"><path d="M2 1l9 5-9 5z"/></svg>';
const ICON_STOP = '<svg viewBox="0 0 12 12"><rect x="1.5" y="1.5" width="9" height="9" rx="1"/></svg>';

function setPlaying(isPlaying) {
  playBtn.innerHTML = isPlaying ? ICON_STOP + 'Stop' : ICON_PLAY + 'Play scale';
}

// 要弹的音的顺序：上行 8 个 + 下行 7 个（最高的主音不重复）
// 旋律小调下行时改用自然小调（第 6、7 级还原）
// Note order: 8 going up + 7 coming down (top note not repeated).
// Melodic minor comes down as natural minor (6th and 7th lowered back)
function playSequence() {
  const up = buildScale(state.root, state.type);
  const down = state.type === 'melodic' ? buildScale(state.root, 'natural') : up;

  const toItem = (scale, note) => {
    const midi = scaleMidi(scale, note);
    return { midi, label: spelledName(note, midi) };
  };

  const upItems = up.notes.map(n => toItem(up, n));
  const downItems = down.notes.map(n => toItem(down, n)).reverse().slice(1);
  return upItems.concat(downItems);
}

function playScale() {
  stopScale();
  deselectChord();   // 播音阶时退出和弦模式，让音阶圆点回来 / leave chord mode so the scale dots come back
  const seq = playSequence();
  setPlaying(true);

  // 用 setTimeout 把每个音排到 0ms、320ms、640ms…… 依次“按下”
  // Queue each note with setTimeout at 0, 320, 640 ms… and "press" it
  seq.forEach((item, i) => {
    timers.push(setTimeout(() => pressKey(keyEls[item.midi], item.label), i * NOTE_MS));
  });

  // 最后一个音之后，按钮变回“播放” / After the last note, switch the button back to Play
  timers.push(setTimeout(() => setPlaying(false), seq.length * NOTE_MS));
}

function stopScale() {
  timers.forEach(clearTimeout);
  timers = [];
  setPlaying(false);
}

// 同一个按钮：没在播就开始，正在播就停 / One button: start if idle, stop if playing
playBtn.addEventListener('click', () => {
  if (timers.length) stopScale();
  else playScale();
});

// ------------------------------------------------------------
// 5. 和弦 Chords (step 5)
// ------------------------------------------------------------

let chords = [];        // 当前音阶的 7 个和弦 / the 7 chords of the current scale
let chordTiles = [];    // 对应的 7 个按钮 / their 7 buttons

// 三和弦 / 七和弦 切换按钮（只建一次）/ Triads / 7ths toggle (created once)
const chordSizeButtons = {};
[[3, 'Triads'], [4, '7ths']].forEach(([size, label]) => {
  const btn = document.createElement('button');
  btn.textContent = label;
  btn.addEventListener('click', () => {
    state.chordSize = size;
    deselectChord();
    renderChords(buildScale(state.root, state.type));
  });
  chordSizeEl.appendChild(btn);
  chordSizeButtons[size] = btn;
});

// 和弦里每个音在键盘上的位置 + 拼写好的名字
// 键盘只到 C6，如果和弦最高音超出了，就整体往下挪一个八度
// Where each chord tone sits on the keyboard, plus its spelled name.
// The keyboard ends at C6, so if the top note would fall off, move the whole chord down an octave
function chordTones(chord) {
  const rootMidi = START_MIDI + state.root;
  let midis = chord.tones.map(t => rootMidi + t.semis);
  if (Math.max(...midis) > START_MIDI + OCTAVES * 12) midis = midis.map(m => m - 12);
  return chord.tones.map((t, i) => ({ midi: midis[i], name: spelledName(t.note, midis[i]) }));
}

function renderChords(scale) {
  chords = buildChords(scale, state.chordSize);
  state.chord = null;   // 和弦块重建了，之前的选择作废 / tiles are rebuilt, so the old selection is gone

  Object.entries(chordSizeButtons).forEach(([size, btn]) => {
    btn.setAttribute('aria-pressed', Number(size) === state.chordSize);
  });

  // 每次重建 7 个和弦块：罗马数字 / 和弦符号 / 组成音
  // Rebuild the 7 tiles: roman numeral / chord symbol / chord tones
  chordGridEl.innerHTML = '';
  chordTiles = chords.map((chord, i) => {
    const tile = document.createElement('button');
    tile.className = 'chord-tile';
    tile.title = `${chord.quality.name} · ${chord.quality.zh}`;   // 悬停显示和弦类型 quality on hover
    tile.setAttribute('aria-pressed', 'false');
    tile.innerHTML = `
      <span class="chord-roman"></span>
      <span class="chord-symbol"></span>
      <span class="chord-notes"></span>`;
    tile.querySelector('.chord-roman').textContent = chord.roman;
    // 在 "(" 前插一个“零宽空格”：窄屏放不下时只会在这里换行，比如 G♯m / (maj7)
    // Insert a zero-width space before "(" so narrow tiles break only there, e.g. G♯m / (maj7)
    tile.querySelector('.chord-symbol').textContent = chord.symbol.replace('(', '​(');
    tile.querySelector('.chord-notes').textContent = chord.tones.map(t => t.note.name).join(' ');

    tile.addEventListener('click', () => selectChord(i));
    chordGridEl.appendChild(tile);
    return tile;
  });
}

// 点一个和弦：高亮 + 播放；再点一次同一个就取消
// Tap a chord: highlight + play. Tap the same one again to turn it off
function selectChord(i) {
  stopScale();
  if (state.chord === i) {
    deselectChord();
    return;
  }
  state.chord = i;
  chordTiles.forEach((tile, j) => tile.setAttribute('aria-pressed', j === i));

  const chord = chords[i];
  const tones = chordTones(chord);
  showChordOnPiano(tones);                                 // piano.js
  playChord(tones.map(t => t.midi));                       // piano.js

  noteNameEl.textContent = chord.symbol;                   // 上方显示和弦名 / readout: chord symbol
  noteFreqEl.textContent = tones.map(t => t.name).join(' · ');   // 下面一行：组成音 / below: the notes
}

function deselectChord() {
  state.chord = null;
  chordTiles.forEach(tile => tile.setAttribute('aria-pressed', 'false'));
  clearChordOnPiano();
}

// ------------------------------------------------------------
// 6. 顶部悬浮条 Sticky key bar
//    选择按钮滑出屏幕顶部时出现，滑回来就收起
//    Slides in when the pickers scroll off the top, hides when they come back
// ------------------------------------------------------------
const keybarEl     = document.getElementById('keybar');
const keybarTitle  = document.getElementById('keybar-title');
const keybarSig    = document.getElementById('keybar-sig');
const keybarSub    = document.getElementById('keybar-sub');
const keybarChange = document.getElementById('keybar-change');
const controlsEl   = document.querySelector('.controls');

// IntersectionObserver：浏览器告诉我们某个元素是否在屏幕里，不用自己监听滚动
// IntersectionObserver: the browser tells us whether an element is on screen, no scroll listener needed
new IntersectionObserver(([entry]) => {
  // 只有“在屏幕上方”才显示；在下方（还没滑到）不算
  // Show only when the pickers are above the screen, not below it
  const show = !entry.isIntersecting && entry.boundingClientRect.top < 0;
  keybarEl.classList.toggle('show', show);
  keybarEl.setAttribute('aria-hidden', !show);
  keybarChange.tabIndex = show ? 0 : -1;
}).observe(controlsEl);

// 点“换调”平滑滚回选择按钮 / "Change" smoothly scrolls back to the pickers
keybarChange.addEventListener('click', () => {
  controlsEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
});

// 页面打开时先画一次 / Draw once on page load
render();
