// ============================================================
// staff.js —— 用 VexFlow 把音阶画成五线谱（第 4 步）
//             Draw the scale on a staff with VexFlow (step 4)
//   VexFlow 是从 CDN 加载的五线谱库，它提供全局变量 Vex
//   VexFlow is a notation library loaded from a CDN; it exposes the global `Vex`
// ============================================================

const VF = Vex.Flow;
const staffEl = document.getElementById('staff');

// 我们的升降号数字 → VexFlow 的写法 / Our accidental numbers → VexFlow's notation
const VF_KEY_ACC   = { '-2': 'bb', '-1': 'b', '0': '',  '1': '#', '2': '##' };  // 写在音名里 used in the note key
const VF_SHOWN_ACC = { '-2': 'bb', '-1': 'b', '0': 'n', '1': '#', '2': '##' };  // 画出来的符号，n = 还原号 ♮ drawn symbol, n = natural ♮


// ------------------------------------------------------------
// 1. 调号 Key signature
//
//    调号 = 这个调“默认”的升降号：大调看大调本身，三种小调都看自然小调。
//    和声/旋律小调升高的那几个音不在调号里，要在音符前面临时加记号。
//    The key signature is the key's default sharps/flats: major uses the major scale,
//    all three minors use the natural minor. The raised notes of harmonic/melodic minor
//    are NOT in the signature, so they get accidentals written next to the note.
// ------------------------------------------------------------
function keySignatureOf(scale) {
  const rootPc = scale.notes[0].pc;
  const family = familyOf(scale.typeKey);
  const base = buildScale(rootPc, family === 'major' ? 'major' : 'natural');

  // 每个字母在调号里是升、降还是没有 / For each letter: sharp, flat or nothing in the signature
  const byLetter = {};
  base.notes.forEach(n => { byLetter[n.letter] = n.acc; });

  // VexFlow 认识 "Eb"、"C#m" 这种写法 / VexFlow understands specs like "Eb" or "C#m"
  const spec = ROOT_SPELLINGS[family][rootPc] + (family === 'minor' ? 'm' : '');
  return { spec, byLetter };
}


// ------------------------------------------------------------
// 2. 画五线谱 Draw the staff
// ------------------------------------------------------------
let lastScale = null;   // 记住最后画的音阶，窗口变宽变窄时重画 / remembered for redraw on resize

function renderStaff(scale) {
  lastScale = scale;
  staffEl.innerHTML = '';                 // 清掉旧的 SVG / remove the old SVG

  const width = staffEl.clientWidth;      // 跟着容器宽度走 / follow the container's width

  // 缩放倍数跟着宽度走：VexFlow 至少需要约 430 的“逻辑宽度”才能放下谱号 + 6 个升降号 + 8 个全音符。
  // 宽屏（600px）放大到约 1.4 倍；手机上缩小到 0.8 倍，免得音符挤在一起
  // Zoom follows the width: VexFlow needs ~430 logical px for clef + 6 sharps/flats + 8 whole notes.
  // Wide screens (600px) get ~1.4×; phones shrink to 0.8× so the notes don't pile up
  const zoom = Math.min(1.4, Math.max(0.8, width / 430));
  const height = 112 * zoom;              // 刚好装下 C4 到 B5 的加线 / just enough for ledger lines from C4 to B5

  // ① 建一个 SVG 画布 / Create an SVG canvas
  const renderer = new VF.Renderer(staffEl, VF.Renderer.Backends.SVG);
  renderer.resize(width, height);
  const ctx = renderer.getContext();
  ctx.scale(zoom, zoom);                  // 之后所有坐标都按放大后的算 / every coordinate after this is scaled

  // ② 五条线 + 高音谱号 + 调号 / Five lines + treble clef + key signature
  //    放大后，“逻辑宽度” = 实际宽度 ÷ 放大倍数 / after scaling, logical width = real width ÷ zoom
  const { spec, byLetter } = keySignatureOf(scale);
  // y = -8：VexFlow 默认在谱线上方留 4 格空白，我们往上挪一点，减少空白
  // y = -8: VexFlow leaves 4 spaces above the top line by default; shift up to trim that
  const stave = new VF.Stave(0, -8, width / zoom - 1);
  stave.addClef('treble').addKeySignature(spec);
  stave.setContext(ctx).draw();

  // ③ 8 个全音符 / Eight whole notes
  const notes = scale.notes.map(note => {
    const midi = scaleMidi(scale, note);                        // piano.js
    const octave = Math.floor((midi - note.acc) / 12) - 1;      // 和 spelledName 同样的八度规则 same octave rule as spelledName

    // VexFlow 的音名格式："f##/5" = F𝄪5，"bb/4" = B♭4
    // VexFlow key format: "f##/5" = F𝄪5, "bb/4" = B♭4
    const staveNote = new VF.StaveNote({
      keys: [`${note.letter.toLowerCase()}${VF_KEY_ACC[note.acc]}/${octave}`],
      duration: 'w',                                            // w = whole note 全音符
    });

    // 只有和调号不一样时才写临时记号，比如 A 和声小调的 G♯、C 和声小调的 B♮
    // Only draw an accidental when it differs from the key signature,
    // e.g. G♯ in A harmonic minor, B♮ in C harmonic minor
    if (note.acc !== byLetter[note.letter]) {
      staveNote.addModifier(new VF.Accidental(VF_SHOWN_ACC[note.acc]));
    }
    return staveNote;
  });

  // ④ 自动排版并画出来（平均分布在谱线上）/ Lay out evenly across the stave and draw
  VF.Formatter.FormatAndDraw(ctx, stave, notes);
}


// ------------------------------------------------------------
// 3. 窗口大小变化时重画 Redraw when the window resizes
//    requestAnimationFrame：一帧只画一次，拖动窗口时不卡
//    requestAnimationFrame: at most one redraw per frame, so resizing stays smooth
// ------------------------------------------------------------
let resizeQueued = false;
window.addEventListener('resize', () => {
  if (resizeQueued || !lastScale) return;
  resizeQueued = true;
  requestAnimationFrame(() => {
    resizeQueued = false;
    renderStaff(lastScale);
  });
});
