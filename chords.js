// ============================================================
// chords.js —— 音阶里的和弦（纯乐理，不碰页面）（第 5 步）
//              Chords built from a scale: pure theory, no DOM (step 5)
// ============================================================

// ------------------------------------------------------------
// 1. 和弦类型表：用“根音到每个音的半音数”来识别
//    Chord quality table, identified by semitones from the root to each tone
//
//    roman: 罗马数字用大写还是小写（大/增 = 大写，小/减 = 小写）
//           upper- or lowercase numeral (major/augmented = upper, minor/diminished = lower)
//    suffix: 罗马数字后缀 / numeral suffix      symbol: 和弦符号后缀 / chord-symbol suffix
// ------------------------------------------------------------
const CHORD_QUALITIES = [
  // 三和弦 Triads: [三度 3rd, 五度 5th]
  { size: 3, iv: [4, 7], roman: 'upper', suffix: '',  symbol: '',  name: 'Major',      zh: '大三和弦' },
  { size: 3, iv: [3, 7], roman: 'lower', suffix: '',  symbol: 'm', name: 'Minor',      zh: '小三和弦' },
  { size: 3, iv: [3, 6], roman: 'lower', suffix: '°', symbol: '°', name: 'Diminished', zh: '减三和弦' },
  { size: 3, iv: [4, 8], roman: 'upper', suffix: '+', symbol: '+', name: 'Augmented',  zh: '增三和弦' },

  // 七和弦 Sevenths: [三度 3rd, 五度 5th, 七度 7th]
  { size: 4, iv: [4, 7, 11], roman: 'upper', suffix: 'maj7',   symbol: 'maj7',    name: 'Major 7th',           zh: '大七和弦' },
  { size: 4, iv: [4, 7, 10], roman: 'upper', suffix: '7',      symbol: '7',       name: 'Dominant 7th',        zh: '属七和弦' },
  { size: 4, iv: [3, 7, 10], roman: 'lower', suffix: '7',      symbol: 'm7',      name: 'Minor 7th',           zh: '小七和弦' },
  { size: 4, iv: [3, 6, 10], roman: 'lower', suffix: 'ø7',     symbol: 'm7♭5',    name: 'Half-diminished 7th', zh: '半减七和弦' },
  { size: 4, iv: [3, 6, 9],  roman: 'lower', suffix: '°7',     symbol: '°7',      name: 'Diminished 7th',      zh: '减七和弦' },
  { size: 4, iv: [3, 7, 11], roman: 'lower', suffix: '(maj7)', symbol: 'm(maj7)', name: 'Minor-major 7th',     zh: '小大七和弦' },
  { size: 4, iv: [4, 8, 11], roman: 'upper', suffix: '+maj7',  symbol: '+maj7',   name: 'Augmented major 7th', zh: '增大七和弦' },
];

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];


// ------------------------------------------------------------
// 2. 叠三度：从第 i 级开始，隔一个音取一个 → 1、3、5（、7）
//    Stack thirds: from degree i, take every other scale note → 1, 3, 5 (, 7)
//
//    size = 3 三和弦 triads，size = 4 七和弦 7th chords
//    旋律小调用它的上行形式来叠（爵士里也是这么用的）
//    Melodic minor uses its ascending form (as in jazz harmony)
// ------------------------------------------------------------
function buildChords(scale, size) {
  const seven = scale.notes.slice(0, 7);   // 去掉高八度的主音 / drop the octave note

  return seven.map((rootNote, i) => {
    const tones = [];
    for (let k = 0; k < size; k++) {
      const idx = i + 2 * k;               // 第 i、i+2、i+4、i+6 个音 / notes i, i+2, i+4, i+6
      const note = seven[idx % 7];         // 超过 7 就绕回开头 / wrap past the 7th note
      // 绕回时要再加一个八度（12 个半音）/ add an octave (12 semitones) when wrapping
      const semis = note.offset + 12 * Math.floor(idx / 7);
      tones.push({ note, semis });         // semis = 距离音阶主音的半音数 / semitones above the scale root
    }

    // 根音到其他音的距离，拿去查表 / Distances from the chord root, looked up in the table
    const iv = tones.slice(1).map(t => t.semis - tones[0].semis);
    const q = CHORD_QUALITIES.find(c => c.size === size && c.iv.join() === iv.join());

    const numeral = q.roman === 'upper' ? ROMAN[i] : ROMAN[i].toLowerCase();
    return {
      degree: i + 1,
      roman: numeral + q.suffix,           // 例如 "V7"、"iiø7"、"III+" / e.g. "V7", "iiø7", "III+"
      symbol: rootNote.name + q.symbol,    // 例如 "G7"、"Dm7♭5" / e.g. "G7", "Dm7♭5"
      quality: q,
      tones,
    };
  });
}
