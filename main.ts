// Top-10 word frequency in Node, built for least CPU time.
//
// Words are counted in a custom open-addressing hash table that works
// directly on the input bytes, so no string is allocated per word (the
// split-into-strings + Map approach spends most of its time there).
// Each slot stores the offset of the word's first occurrence and one
// packed integer: count in the high bits, word length in the low 12
// bits (counts pass 65,535 and words reach 3,000 letters, so both need
// the room). A zero packed value marks an empty slot. Hash collisions
// are resolved by comparing the actual bytes, so words crafted to share
// a 32-bit hash are still counted separately. The table grows at 70%
// load; hashes are recomputed from the stored bytes when it does, which
// is cheaper than keeping a hash array.
//
// The input holds only lowercase letters and whitespace (space, tab,
// LF, CR), all at or below byte 32, so a byte above 32 is a letter.
const fs = require('fs');

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = fs.readdirSync(inDir).find((f) => f.endsWith('.in'));
const buf = fs.readFileSync(inDir + '/' + name);
const n = buf.length;

// Distinct words are bounded by the input size; sizing the table from it
// avoids most rehashing while keeping the zeroing cost small.
let cap = 1 << 15;
while (cap < (1 << 18) && cap * 8 < n) cap <<= 1;
let mask = cap - 1;
let offs = new Int32Array(cap);
let cl = new Int32Array(cap); // (count << 12) | length; 0 = empty
let slots = new Int32Array(cap); // occupied slots, in insert order
let used = 0;

function grow() {
  const oldOffs = offs, oldCl = cl, oldSlots = slots;
  cap <<= 1;
  mask = cap - 1;
  offs = new Int32Array(cap);
  cl = new Int32Array(cap);
  slots = new Int32Array(cap);
  for (let s = 0; s < used; s++) {
    const o = oldSlots[s];
    const off = oldOffs[o];
    const len = oldCl[o] & 4095;
    let h = 0;
    for (let j = 0; j < len; j++) h = (Math.imul(h, 31) + (buf[off + j] - 96)) | 0;
    const hu = h >>> 0;
    let idx = (hu ^ (hu >>> 16)) & mask;
    while (cl[idx] !== 0) idx = (idx + 1) & mask;
    offs[idx] = off;
    cl[idx] = oldCl[o];
    slots[s] = idx;
  }
}

let i = 0;
while (i < n) {
  if (buf[i] <= 32) { i++; continue; }
  const start = i;
  let h = 0;
  while (i < n && buf[i] > 32) {
    h = (Math.imul(h, 31) + (buf[i] - 96)) | 0;
    i++;
  }
  const len = i - start;
  const hu = h >>> 0;
  let idx = (hu ^ (hu >>> 16)) & mask;
  for (;;) {
    const v = cl[idx];
    if (v === 0) {
      if ((used + 1) * 10 > cap * 7) {
        grow();
        idx = (hu ^ (hu >>> 16)) & mask;
        while (cl[idx] !== 0) idx = (idx + 1) & mask;
      }
      offs[idx] = start;
      cl[idx] = 4096 + len;
      slots[used++] = idx;
      break;
    }
    if ((v & 4095) === len) {
      const o = offs[idx];
      let same = true;
      for (let j = 0; j < len; j++) {
        if (buf[o + j] !== buf[start + j]) { same = false; break; }
      }
      if (same) { cl[idx] = v + 4096; break; }
    }
    idx = (idx + 1) & mask;
  }
}

// Byte-order comparison of two entries' words; a word that begins
// another comes first, which the length difference gives.
function lexCmp(a, b) {
  const oa = offs[a], ob = offs[b];
  const la = cl[a] & 4095, lb = cl[b] & 4095;
  const m = la < lb ? la : lb;
  for (let j = 0; j < m; j++) {
    const d = buf[oa + j] - buf[ob + j];
    if (d !== 0) return d;
  }
  return la - lb;
}

// Keep the best ten ordered by count descending, then word ascending.
// Once ten are held, most entries are rejected by one count comparison
// against the current tenth; ties at the tenth count are settled by
// word order, never by first appearance.
const best = new Int32Array(10);
const bestCnt = new Int32Array(10);
let m = 0;
for (let s = 0; s < used; s++) {
  const idx = slots[s];
  const c = cl[idx] >> 12;
  if (m === 10) {
    if (c < bestCnt[9]) continue;
    if (c === bestCnt[9] && lexCmp(idx, best[9]) >= 0) continue;
  }
  let pos = m < 10 ? m : 9;
  while (pos > 0) {
    const pc = bestCnt[pos - 1];
    if (pc > c) break;
    if (pc === c && lexCmp(idx, best[pos - 1]) > 0) break;
    if (pos < 10) { best[pos] = best[pos - 1]; bestCnt[pos] = pc; }
    pos--;
  }
  best[pos] = idx;
  bestCnt[pos] = c;
  if (m < 10) m++;
}

let out = '';
for (let k = 0; k < m; k++) {
  const idx = best[k];
  out += buf.toString('latin1', offs[idx], offs[idx] + (cl[idx] & 4095)) +
    ' ' + (cl[idx] >> 12) + '\n';
}
fs.writeFileSync(outDir + '/' + name.slice(0, -3) + '.out', out);
