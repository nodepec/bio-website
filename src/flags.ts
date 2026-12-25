import { encode, fromBase64, sha256, type Bytes } from './bytes.ts';

/**
 * The flag hunt. Only SHA-256 digests ship, so reading this file proves
 * nothing: you still have to solve them. To change a puzzle, replace its data
 * and its digest together.
 */
export interface Puzzle { file: string; data: Bytes; digest: string; hint: string }

export const puzzles: readonly Puzzle[] = [
  {
    file: '1-warmup.txt',
    data: encode('bmljZSwgeW91IHJlYWQgZmlsZXMuIGZsYWd7Y3VyaW9zaXR5X2lzX2ZpbmVfZm9yX2NhdHN9Cg==\n'),
    digest: 'b846ac7f824ce615f0fff168d3b9933036533fab93d450ae9039ad688ba43897',
    hint: 'Letters, digits and two equals signs at the end. That padding gives it away.',
  },
  {
    file: '2-layers.txt',
    data: encode('62617220796e6c72652071626a612c206261722067622074622e2073796e747b676a625f796e6c7265665f6261725f6c6e65615f6f6e79797d0a\n'),
    digest: '01ed06195ed27949e128ad242b22378c45668d0fc29269e29302c8cd5895149c',
    hint: 'Two layers. Turn the hex back into bytes (xxd -r -p), then move every letter halfway round the alphabet.',
  },
  {
    file: '3-locked.bin',
    data: fromBase64('Aw0JQwwMEVcRHhYcGRZXHAMWTwMKAEtMBQMMAgwRBAYwDgQDOhgMAwk6DgoZPBsFACgOCRoSZw=='),
    digest: 'c5f428aa5a8cc49cb87790415004663a1c27344fa05bae3efa4e0b2a1f2d4441',
    hint: 'xor needs a key. It is the first word the cat ever said to you: cat .cat',
  },
  {
    file: '4-outside.txt',
    data: encode('This one is not in here. It is on the web server.\nEvery site keeps a list of the places it would rather crawlers did not look.\n'),
    digest: 'ae789a7e7363ea76c82e9e21b06e0b1d60dc5e2fa22c1446db9e8be265b7ce32',
    hint: 'curl /robots.txt, then follow it. If the text looks backwards, that is because it is.',
  },
];

/** Index of the puzzle this flag solves, or -1. */
export async function check(flag: string): Promise<number> {
  const digest = await sha256(encode(flag.trim()));
  return puzzles.findIndex(puzzle => puzzle.digest === digest);
}
