// ============================================================
// scales.js —— 纯“乐理计算”，不碰页面
//              Pure music-theory logic, no page/DOM code
// ============================================================

// ------------------------------------------------------------
// 1. 七个音名字母，以及它们不带升降号时的音高（0 = C，每 +1 是一个半音）
//    The seven letters and their natural pitch classes (0 = C, +1 per semitone)
// ------------------------------------------------------------
const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTER_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };


// ------------------------------------------------------------
// 2. 音阶 = 一串“走几步”的规则（单位：半音）
//    A scale is just a pattern of steps (in semitones)
//    2 = 全音 whole step (W)，1 = 半音 half step (H)，3 = 增二度 augmented 2nd (1½)
// ------------------------------------------------------------
const SCALE_TYPES = {
  major: {
    name: 'Major', short: 'Major', zh: '大调',
    steps: [2, 2, 1, 2, 2, 2, 1],          // W W H W W W H
  },
  natural: {
    name: 'Natural Minor', short: 'Natural', zh: '自然小调',
    steps: [2, 1, 2, 2, 1, 2, 2],          // W H W W H W W
  },
  harmonic: {
    name: 'Harmonic Minor', short: 'Harmonic', zh: '和声小调',
    steps: [2, 1, 2, 2, 1, 3, 1],          // 第 7 级升高 → 6 到 7 是 1½ 步 / raised 7th → 1½ step from 6 to 7
  },
  melodic: {
    name: 'Melodic Minor', short: 'Melodic', zh: '旋律小调',
    steps: [2, 1, 2, 2, 2, 2, 1],          // 第 6、7 级都升高 / raised 6th and 7th
    note: 'Ascending form. Descending is the same as natural minor. · 上行形式，下行与自然小调相同。',
  },
};


// ------------------------------------------------------------
// 3. 主音该叫什么名字？同一个琴键可以叫 C♯ 也可以叫 D♭。
//    选“调号更少”的那个：比如大调用 D♭（5 个降号），不用 C♯（7 个升号）。
//    Which name for the root? One key can be C♯ or D♭.
//    Pick the spelling with fewer accidentals: D♭ major (5 flats) over C♯ major (7 sharps).
//    数组下标 = 音高 0–11 / Array index = pitch class 0–11
// ------------------------------------------------------------
const ROOT_SPELLINGS = {
  major: ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'],
  minor: ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'],
};

// 大调用 major 拼法，三种小调都用 minor 拼法
// Major uses the major spellings; all three minors use the minor spellings
function familyOf(typeKey) {
  return typeKey === 'major' ? 'major' : 'minor';
}


// ------------------------------------------------------------
// 4. 显示用的小工具 Display helpers
// ------------------------------------------------------------

// 升降号数字 → 符号：-2 重降，-1 降，0 无，1 升，2 重升
// Accidental number → symbol: -2 double flat … +2 double sharp
const ACCIDENTAL_SYMBOL = { '-2': '𝄫', '-1': '♭', '0': '', '1': '♯', '2': '𝄪' };

// "Db" → "D♭"，"F#" → "F♯"（只替换第一个字母之后的部分，避免把 B 当成降号）
// "Db" → "D♭"; only touches characters after the letter, so "B" stays "B"
function prettyName(s) {
  return s[0] + s.slice(1).replace(/#/g, '♯').replace(/b/g, '♭');
}

// 走一步的文字标签 / Label for each step size
const STEP_LABEL = { 1: 'H', 2: 'W', 3: '1½' };


// ------------------------------------------------------------
// 5. 核心：算出一条音阶 Core: build one scale
//
//    关键规则：七声音阶里，每个字母 C D E F G A B 必须各用一次。
//    所以 F 大调第 4 个音写 B♭ 而不是 A♯；G♯ 和声小调第 7 个音写 F𝄪 而不是 G。
//    Key rule: a 7-note scale uses each letter exactly once.
//    That's why F major has B♭ (not A♯), and G♯ harmonic minor has F𝄪 (not G).
// ------------------------------------------------------------
function buildScale(rootPc, typeKey) {
  const type = SCALE_TYPES[typeKey];
  const rootName = ROOT_SPELLINGS[familyOf(typeKey)][rootPc];
  const rootLetterIndex = LETTERS.indexOf(rootName[0]);

  const notes = [];
  let offset = 0;  // 距离主音多少个半音 / semitones above the root

  // 8 个音：1–7 级 + 高八度的主音 / 8 notes: degrees 1–7 plus the octave
  for (let i = 0; i < 8; i++) {
    // ① 字母：从主音字母开始依次往后 / Letter: walk forward from the root's letter
    const letter = LETTERS[(rootLetterIndex + i) % 7];

    // ② 实际音高 / The actual pitch class
    const pc = (rootPc + offset) % 12;

    // ③ 升降号 = 实际音高 − 这个字母本来的音高，换算到 -6..+5 之间
    //    Accidental = actual pitch − letter's natural pitch, wrapped into -6..+5
    let acc = (pc - LETTER_PC[letter] + 12) % 12;
    if (acc > 6) acc -= 12;

    notes.push({
      degree: i + 1,
      letter,
      acc,
      pc,
      offset,                                       // 第 3 步会用它在键盘上亮灯 / used in step 3 to light keys
      name: letter + ACCIDENTAL_SYMBOL[acc],
    });

    if (i < 7) offset += type.steps[i];
  }

  return {
    typeKey,
    type,
    root: notes[0].name,
    notes,
    steps: type.steps.map(s => STEP_LABEL[s]),
  };
}
