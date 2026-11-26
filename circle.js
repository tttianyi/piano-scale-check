// ============================================================
// circle.js —— 五度圈 Circle of fifths
//   外圈 12 个大调，内圈对应的关系小调，中间显示调号
//   Outer ring: 12 major keys. Inner ring: their relative minors. Center: key signature
//   用到 app.js 的 state / render，piano.js 的 playChord / START_MIDI
//   Uses state / render from app.js and playChord / START_MIDI from piano.js
// ============================================================

// 从 12 点钟开始顺时针，每格升高一个纯五度（7 个半音）
// Starting at 12 o'clock and going clockwise, each slot is a perfect fifth (7 semitones) higher
const CIRCLE = Array.from({ length: 12 }, (_, i) => {
  const majorPc = (i * 7) % 12;
  return {
    majorPc,
    minorPc: (majorPc + 9) % 12,   // 关系小调 = 大调往下小三度 / relative minor = a minor third below
  };
});

// 显示的名字。和上面的主音按钮拼法一致；6 点钟那格两种写法都常用，所以都写上
// Display names, spelled like the root pills; the 6 o'clock slot has two common spellings, so show both
const CIRCLE_MAJOR = ['C', 'G', 'D', 'A', 'E', 'B', 'F♯/G♭', 'D♭', 'A♭', 'E♭', 'B♭', 'F'];
const CIRCLE_MINOR = ['Am', 'Em', 'Bm', 'F♯m', 'C♯m', 'G♯m', 'D♯m/E♭m', 'B♭m', 'Fm', 'Cm', 'Gm', 'Dm'];

// 调号：右半圈是升号，左半圈是降号 / Key signature: sharps on the right half, flats on the left
function circleSignature(i) {
  if (i === 0) return '0';
  if (i === 6) return '6♯/6♭';
  return i < 6 ? `${i}♯` : `${12 - i}♭`;
}

// ------------------------------------------------------------
// 画图用的几何 Geometry
//   画布中心是 (0,0)，半径单位和 viewBox 一样
//   The canvas is centered on (0,0); radii are in viewBox units
// ------------------------------------------------------------
const R_OUT = 196;   // 外圈外沿 outer edge of the major ring
const R_MID = 136;   // 大调 / 小调分界 border between major and minor rings
const R_IN  = 86;    // 小调圈内沿 inner edge of the minor ring
const SVG_NS = 'http://www.w3.org/2000/svg';

// 角度（度，0 = 12 点钟，顺时针）→ 坐标 / Angle (degrees, 0 = 12 o'clock, clockwise) → point
function polar(r, deg) {
  const a = (deg * Math.PI) / 180;
  return [r * Math.sin(a), -r * Math.cos(a)];
}

// 一块扇环：从 r1 到 r2，第 i 格（每格 30°）/ One ring segment from r1 to r2, slot i (30° each)
function wedgePath(i, r1, r2) {
  const a0 = i * 30 - 15, a1 = i * 30 + 15;
  const [x0, y0] = polar(r2, a0), [x1, y1] = polar(r2, a1);
  const [x2, y2] = polar(r1, a1), [x3, y3] = polar(r1, a0);
  return `M${x0} ${y0} A${r2} ${r2} 0 0 1 ${x1} ${y1} L${x2} ${y2} A${r1} ${r1} 0 0 0 ${x3} ${y3} Z`;
}

function svgEl(tag, attrs, text) {
  const el = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
  if (text != null) el.textContent = text;
  return el;
}

// ------------------------------------------------------------
// 建图（只做一次）Build the SVG (once)
// ------------------------------------------------------------
const circleEl = document.getElementById('circle');
const circleSvg = svgEl('svg', { viewBox: '-200 -200 400 400', class: 'circle-svg' });
const majorWedges = [];
const minorWedges = [];

// 点一格：换主音 + 音阶类型，并播放主和弦
// 点小调时，如果当前已经是某种小调（和声 / 旋律），就保留那种
// Tap a slot: switch root + scale type and play its tonic triad.
// For a minor slot, keep the current minor flavour (harmonic / melodic) if one is selected
function pickFromCircle(pc, isMinor) {
  state.root = pc;
  if (!isMinor) state.type = 'major';
  else if (state.type === 'major') state.type = 'natural';
  render();
  const third = isMinor ? 3 : 4;
  playChord([0, third, 7].map(s => START_MIDI + pc + s));
}

function makeWedge(i, r1, r2, isMinor) {
  const g = svgEl('g', { class: 'wedge' + (isMinor ? ' minor' : ''), tabindex: 0, role: 'button' });
  g.appendChild(svgEl('path', { d: wedgePath(i, r1, r2) }));

  const [cx, cy] = polar((r1 + r2) / 2, i * 30);
  const name = (isMinor ? CIRCLE_MINOR : CIRCLE_MAJOR)[i];
  const long = name.includes('/');   // 两种拼写的那格字小一点 / smaller text for the double-spelled slot

  if (isMinor) {
    g.appendChild(svgEl('text', { x: cx, y: cy, class: 'w-name' + (long ? ' long' : '') }, name));
  } else {
    // 大调格：上面音名，下面一行小字是调号 / Major slot: name on top, key signature below
    g.appendChild(svgEl('text', { x: cx, y: cy - 6, class: 'w-name' + (long ? ' long' : '') }, name));
    g.appendChild(svgEl('text', { x: cx, y: cy + 14, class: 'w-sig' }, circleSignature(i)));
  }

  const pc = isMinor ? CIRCLE[i].minorPc : CIRCLE[i].majorPc;
  g.setAttribute('aria-label', name.replace(/m/g, ' minor') + (isMinor ? '' : ' major'));
  g.addEventListener('click', () => pickFromCircle(pc, isMinor));
  // SVG 里的 <g> 不是真按钮，要自己处理回车 / 空格 / <g> isn't a real button, so handle Enter / Space ourselves
  g.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickFromCircle(pc, isMinor); }
  });
  circleSvg.appendChild(g);
  return g;
}

CIRCLE.forEach((_, i) => {
  majorWedges.push(makeWedge(i, R_MID, R_OUT, false));
  minorWedges.push(makeWedge(i, R_IN, R_MID, true));
});

// 中间：当前调的调号 + 说明 / Center: current key signature + caption
const centerSig = svgEl('text', { x: 0, y: 4, class: 'c-sig' });
const centerCap = svgEl('text', { x: 0, y: 30, class: 'c-cap' });
circleSvg.appendChild(centerSig);
circleSvg.appendChild(centerCap);
circleEl.appendChild(circleSvg);


// ------------------------------------------------------------
// 根据当前音阶更新高亮 Update highlights from the current scale
//   选中的那格反色；它左右两格 + 对面圈的三格染灰 ——
//   这 6 格正好是这个调最常用的 6 个和弦（C 大调：F C G / Dm Am Em）
//   The selected slot is inverted; its neighbours and the three slots in the other ring are tinted.
//   Those 6 are exactly the key's main chords (C major: F C G / Dm Am Em)
// ------------------------------------------------------------
// 当前调在圈上的第几格 / Which slot the current key sits in
function circlePos(scale) {
  const isMinor = familyOf(scale.typeKey) === 'minor';
  return CIRCLE.findIndex(c => (isMinor ? c.minorPc : c.majorPc) === state.root);
}

function renderCircle(scale) {
  const isMinor = familyOf(scale.typeKey) === 'minor';
  const pos = circlePos(scale);
  const near = i => [11, 0, 1].includes((i - pos + 12) % 12);

  majorWedges.forEach((g, i) => {
    g.classList.toggle('selected', !isMinor && i === pos);
    g.classList.toggle('related', near(i) && (isMinor || i !== pos));
  });
  minorWedges.forEach((g, i) => {
    g.classList.toggle('selected', isMinor && i === pos);
    g.classList.toggle('related', near(i) && (!isMinor || i !== pos));
  });

  centerSig.textContent = circleSignature(pos);
  centerCap.textContent = `${CIRCLE_MAJOR[pos]} · ${CIRCLE_MINOR[pos]}`;
}
