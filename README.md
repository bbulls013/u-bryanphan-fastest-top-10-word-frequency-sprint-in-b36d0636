# Byte-Range Hash Sprint — Top-10 Word Frequency in Node

[![make.fun competition](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/c/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![make.fun rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/bbulls013/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/rank.svg)](https://make.fun/c/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![make.fun reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/bbulls013/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/reward.svg)](https://make.fun/c/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

Entry for the make.fun bounty
[Fastest Top-10 Word Frequency Sprint in Node](https://make.fun/c/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636):
read the text in `/input/<id>.in`, write the ten most frequent lowercase
words with their counts to `/output/<id>.out`, count descending and ties
in ascending byte order. Least CPU time wins.

## How it works

`main.ts` (plain JavaScript, Node 22 standard library only) makes a single
pass over the raw input bytes:

- A word is a run of `a`–`z` bytes. While scanning it, the program folds
  each letter into an FNV-1a hash, then mixes in the length and avalanches
  the hash so similar words scatter across the table.
- Counts live in a custom open-addressing hash table over typed arrays.
  A slot stores the word's byte range inside the input buffer (start and
  length), its hash and its count — no string is allocated per word
  occurrence, which is where a `split` + `Map` program spends its time.
- A slot matches only when length and hash agree **and** the bytes compare
  equal (native `Buffer.compare` for words longer than 32 letters), so
  different words whose hashes collide are never merged.
- The table is sized from the input length and doubles if the distinct
  count passes half its capacity, keeping probe chains short.
- One final scan over the distinct slots keeps the best ten, ordered by
  count descending, then word ascending in byte order (a word that begins
  another comes first).

Locally this runs several times faster than an idiomatic
split-into-words + `Map` counting + full sort baseline on
hidden-test-sized inputs (prose-like text, tens of thousands of distinct
words, a handful of distinct words, and multi-kilobyte long words alike),
and it passes all four public examples in the competition kit.
