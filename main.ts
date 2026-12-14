// Fastest Top-10 Word Frequency Sprint in Node.
//
// Strategy: one pass over the raw input bytes. Each word (a run of
// lowercase a-z bytes) is hashed with FNV-1a while it is scanned, then
// counted in a custom open-addressing hash table whose slots store the
// word's byte range (start + length) inside the input buffer, its hash
// and its count. No string is allocated per word occurrence; a slot only
// matches when length and hash agree AND the bytes compare equal, so
// hash collisions between different words can never merge their counts.
// Long words compare with Buffer.compare (native memcmp). Finally the
// distinct slots are scanned once to keep the best ten, ordered by
// count descending, then word ascending in byte order.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const names = readdirSync(inputDir);
let inputName = names[0];
for (const name of names) {
  if (name.endsWith('.in')) { inputName = name; break; }
}
const id = inputName.endsWith('.in') ? inputName.slice(0, -3) : inputName;
const buf = readFileSync(inputDir + '/' + inputName);
const n = buf.length;

// Size the table from the input length: distinct words are at most the
// number of words, and a load factor under one half keeps probing short.
let cap = 16384;
while (cap < n / 8 && cap < 262144) cap <<= 1;
let mask = cap - 1;
let starts = new Uint32Array(cap);
let lens = new Uint32Array(cap);
let counts = new Uint32Array(cap);
let hashes = new Uint32Array(cap);
let distinctSlots = new Int32Array(cap >> 1);
let distinct = 0;

function grow() {
  const oldStarts = starts, oldLens = lens, oldCounts = counts, oldHashes = hashes;
  cap <<= 1;
  mask = cap - 1;
  starts = new Uint32Array(cap);
  lens = new Uint32Array(cap);
  counts = new Uint32Array(cap);
  hashes = new Uint32Array(cap);
  const moved = new Int32Array(Math.max(distinctSlots.length, distinct * 2));
  let di = 0;
  for (let k = 0; k < distinct; k++) {
    const os = distinctSlots[k];
    let slot = oldHashes[os] & mask;
    while (lens[slot] !== 0) slot = (slot + 1) & mask;
    starts[slot] = oldStarts[os];
    lens[slot] = oldLens[os];
    counts[slot] = oldCounts[os];
    hashes[slot] = oldHashes[os];
    moved[di++] = slot;
  }
  distinctSlots = moved;
}

let i = 0;
while (i < n) {
  let c = buf[i];
  if ((c - 97) >>> 0 > 25) { i++; continue; }
  const start = i;
  let h = 2166136261;
  while (i < n) {
    c = buf[i];
    if ((c - 97) >>> 0 > 25) break;
    h = Math.imul(h ^ c, 16777619);
    i++;
  }
  const len = i - start;
  // Mix the length in and avalanche the hash so similar words scatter.
  h ^= len;
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  h ^= h >>> 13;
  h >>>= 0;
  let slot = h & mask;
  for (;;) {
    const slotLen = lens[slot];
    if (slotLen === 0) {
      starts[slot] = start;
      lens[slot] = len;
      counts[slot] = 1;
      hashes[slot] = h;
      if (distinct === distinctSlots.length) {
        const bigger = new Int32Array(distinctSlots.length * 2);
        bigger.set(distinctSlots);
        distinctSlots = bigger;
      }
      distinctSlots[distinct++] = slot;
      if (distinct * 2 > cap) grow();
      break;
    }
    if (slotLen === len && hashes[slot] === h) {
      const slotStart = starts[slot];
      let equal;
      if (len > 32) {
        equal = buf.compare(buf, slotStart, slotStart + len, start, start + len) === 0;
      } else {
        equal = true;
        for (let k = 0; k < len; k++) {
          if (buf[slotStart + k] !== buf[start + k]) { equal = false; break; }
        }
      }
      if (equal) { counts[slot]++; break; }
    }
    slot = (slot + 1) & mask;
  }
}

// Keep the best ten distinct words: count descending, then the word
// itself ascending in byte order (a word that begins another is first).
function compareWords(s1, s2) {
  const l1 = lens[s1], l2 = lens[s2];
  const a = starts[s1], b = starts[s2];
  if (l1 > 32 && l2 > 32) {
    return buf.compare(buf, a, a + l1, b, b + l2);
  }
  const m = l1 < l2 ? l1 : l2;
  for (let k = 0; k < m; k++) {
    const d = buf[a + k] - buf[b + k];
    if (d !== 0) return d;
  }
  return l1 - l2;
}

const top = [];
for (let k = 0; k < distinct; k++) {
  const slot = distinctSlots[k];
  const count = counts[slot];
  if (top.length === 10) {
    const last = top[9];
    if (count < counts[last]) continue;
    if (count === counts[last] && compareWords(slot, last) > 0) continue;
  }
  let j = top.length;
  while (j > 0) {
    const prev = top[j - 1];
    if (counts[prev] > count) break;
    if (counts[prev] === count && compareWords(prev, slot) < 0) break;
    j--;
  }
  // Shift the tail down by hand instead of splice: at most ten entries.
  const newLength = top.length < 10 ? top.length + 1 : 10;
  for (let k = newLength - 1; k > j; k--) top[k] = top[k - 1];
  top[j] = slot;
  top.length = newLength;
}

let out = '';
for (const slot of top) {
  out += buf.toString('latin1', starts[slot], starts[slot] + lens[slot]) + ' ' + counts[slot] + '\n';
}
writeFileSync(outputDir + '/' + id + '.out', out);
