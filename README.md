# Fastest Top-10 Word Frequency Sprint in Node

[![make.fun competition](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/c/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/bbulls013/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/rank.svg)](https://make.fun/c/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/bbulls013/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/reward.svg)](https://make.fun/c/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

Entry for the [make.fun bounty](https://make.fun/c/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636):
find the ten most frequent lowercase words in a text, ties broken by
ascending byte order, least CPU time wins.

`main.ts` counts words in a custom open-addressing hash table that works
directly on the input bytes — no string is allocated per word. Each slot
stores the offset of the word's first occurrence plus one packed integer
(count in the high bits, length in the low 12 bits). Collisions are
resolved by comparing the actual bytes, so words crafted to share a
32-bit hash are still counted separately, and counts past 65,535 and
words up to 3,000 letters are handled exactly.

Locally this runs roughly 3–4x faster than the split-into-strings + Map
reference approach on prose-like, many-distinct, few-distinct, and
all-tied inputs shaped like the hidden tests.
