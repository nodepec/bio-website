/**
 * How the puzzles were solved. The build turns each entry into a page of its own under /writeups/.
 * Paragraphs are HTML. Everything else is plain text. A test works every answer out again from what is on the coin.
 */
export interface Exhibit { label: string; text: string }
export interface Step { title: string; body: readonly (string | Exhibit)[] }
export interface Writeup {
  slug: string;
  name: string;
  year: number;
  /** Size of `src/coins/<year>.webp` in pixels, or nothing when there is no picture. */
  picture?: number;
  /** What there is to see, without giving anything away. */
  lead: string;
  coin: readonly Exhibit[];
  steps: readonly Step[];
  prize: { kind: 'flag' | 'last address'; text: string; from?: string; note?: string };
  python: string;
  needs?: string;
}

export const source = 'https://github.com/nodepec/pecan-pluh';

const record2025 = 'T3S32ni9W5h+tw0p5+NVvYBhEW/nrl2nLCbVeem3HQCRJeU0Ek/ojGxqp6kvktH6Ph5A+CnmSVsy7uUNoniBovnGNfawHrJ16V+PAtymjaMf0MFYEcGvzM9tA/rmszu4EEnHx4NQjkvuWYt5RtV7qQLSTz9LllZjoSemSkYjEp0ukcHzmylRNKqu0S7m3m5ClHuH8U/o+XPlJYOkiR4vuQ0=';

export const writeups: readonly Writeup[] = [
  {
    slug: 'pecan-coin-2022', name: 'Pecan+ coin 2022', year: 2022, picture: 285,
    lead: 'Thirteen triangles, a ring of letters and two blocks of hex.',
    coin: [
      { label: 'Ring', text: 'WMHD35RA3NIDSXTOHR3MTA0YUHCE4LNP' },
      { label: 'Above the triangles', text: '89F72F41\nAB9001F122B63E\n244BEDB0C7BFEA66' },
      { label: 'Below the triangles', text: '1DFC8241A36B955B\n0166C2E3B08AD6\n017DF4' },
    ],
    steps: [
      { title: 'The triangles', body: [
        'The two rows of triangles are the Templar cipher, a relative of pigpen. Each shape stands for one letter.',
        { label: 'Decoded', text: 'TRY EVERY OTHER' },
      ] },
      { title: 'The ring', body: [
        'Start at the W and take every other character, clockwise. Then go around again for the ones you skipped.',
        { label: 'First time around', text: 'WH3R3ISTH3T0UC4N' },
        { label: 'Second time around', text: 'MD5ANDXORMAYHELP' },
        '“Where is the toucan” is the key. “MD5 and XOR may help” says what to do with it.',
      ] },
      { title: 'The key', body: [
        'Take the MD5 of the first phrase exactly as it is on the ring, in capitals and without spaces. The key is the 16 bytes of the hash, not its letters and digits as text.',
        { label: 'MD5 of WH3R3ISTH3T0UC4N', text: 'CB85462FCCB075994BC51E42278CD7E7' },
      ] },
      { title: 'The hex', body: [
        'Put both blocks of hex together. That is 37 bytes. XOR them with the key, and start the key again every 16 bytes. Out comes a sentence with the flag at the end.',
        'If it comes out almost right, check your typing. I had two mistakes in the last two lines at first, and got <code>PEC?N4WASGR6</code>.',
      ] },
    ],
    prize: { kind: 'flag', text: 'PECAN4WASGR8', from: 'Bring this flag to 2024: PECAN4WASGR8' },
    python: `import hashlib

key = hashlib.md5(b"WH3R3ISTH3T0UC4N").digest()
ct = bytes.fromhex("89F72F41AB9001F122B63E244BEDB0C7BFEA66"
                   "1DFC8241A36B955B0166C2E3B08AD6017DF4")
print(bytes(c ^ key[i % 16] for i, c in enumerate(ct)).decode())`,
  },
  {
    slug: 'pecan-coin-2023', name: 'Pecan+ coin 2023', year: 2023, picture: 368,
    lead: 'Two numbers, some Morse, four lines of scrambled text and three small symbols.',
    coin: [
      { label: 'Ring', text: 'VGJQTRSKY GJKYTP EXI JXGNSUTILI IQPD-2023 MEOG' },
      { label: 'Numbers', text: '1037990 42488' },
      { label: 'Morse', text: '- .... .-. . .' },
      { label: 'Text', text: 'DDYASDTS TE\nYEEYIIEB EGE NE H\nE,NRHWS,TE R H EV\nLUUREAO THATK' },
    ],
    steps: [
      { title: 'The Morse', body: [
        { label: 'Decoded', text: 'THREE' },
        'That is the number of rails for the next step.',
      ] },
      { title: 'The scrambled text', body: [
        'It is a rail fence cipher with three rails. Join the four lines with a space between them. Spaces and commas count as characters here, so without those spaces you get gibberish.',
        { label: 'Decoded', text: 'DIVIDE BY LEAGUES UNDER THE SEA, NORTH WEST, THEY ARE THE KEY' },
      ] },
      { title: 'The numbers', body: [
        'The book is <em>Twenty Thousand Leagues Under the Sea</em>, so divide both numbers by 20,000. North and west say which half of the world.',
        { label: '1037990 and 42488, divided by 20000', text: '51.8995 N, 2.1244 W' },
        'That is GCHQ in Cheltenham, in the building known as the Doughnut. They are the key, so the key is <code>GCHQ</code>.',
      ] },
      { title: 'The symbols', body: [
        'The three symbols at the bottom are pigpen for <code>URL</code>. The answer is a web address.',
      ] },
      { title: 'The ring', body: [
        'It is a Vigenère cipher with the key GCHQ. The key moves on only for letters. Spaces, digits and the hyphen stay as they are.',
        { label: 'Decoded', text: 'PECANPLUS ECUSRI ORG CHALLENGES COIN-2023 GCHQ' },
      ] },
    ],
    prize: { kind: 'last address', text: 'pecanplus.ecusri.org/challenges/coin-2023/gchq', note: 'The page itself is gone. The address leads to the Pecan+ home page now, so this is as far as the coin goes today.' },
    python: `def rail_decrypt(ct, n):
    pat, r, d = [], 0, 1
    for _ in ct:
        pat.append(r)
        d = 1 if r == 0 else -1 if r == n - 1 else d
        r += d
    rails, pos = [], 0
    for k in range(n):
        c = pat.count(k)
        rails.append(list(ct[pos:pos + c]))
        pos += c
    return "".join(rails[p].pop(0) for p in pat)

print(rail_decrypt("DDYASDTS TE YEEYIIEB EGE NE H E,NRHWS,TE R H EV LUUREAO THATK", 3))

ring, key, k, out = "VGJQTRSKY GJKYTP EXI JXGNSUTILI IQPD-2023 MEOG", "GCHQ", 0, ""
for ch in ring:
    if ch.isalpha():
        out += chr((ord(ch) - ord(key[k % 4])) % 26 + 65)
        k += 1
    else:
        out += ch
print(out)`,
  },
  {
    slug: 'pecan-coin-2024', name: 'Pecan+ coin 2024', year: 2024, picture: 432,
    lead: 'Four stick figures, a number around the edge, and text that looks like Base64 but isn’t quite.',
    coin: [
      { label: 'Ring', text: '059035342x iv 13 6' },
      { label: 'Text', text: 'VGbzB2i9Wcg\nN3IGIulScAdk9Xa\nvKIvVmc0=0xmTrBONCY\nvFW Gdutma=\nUvB2du9y53eUlw\nGdwU3cu' },
    ],
    steps: [
      { title: 'The stick figures', body: [
        'Look at their arms. They are signalling in flag semaphore.',
        { label: 'Decoded', text: 'ISBN' },
      ] },
      { title: 'The ring', body: [
        'So <code>059035342x</code> is a book: the Scholastic edition of <em>Harry Potter and the Sorcerer’s Stone</em>. The rest points at one word in it: page iv, line 13, word 6. Page iv is the copyright page, the one that says no part of this publication may be reproduced.',
        { label: 'Key', text: 'PUBLICATION' },
      ] },
      { title: 'The text', body: [
        'Take out the spaces. That leaves 76 characters in a columnar transposition, 11 columns wide. Fill the columns in the alphabetical order of the letters in the key, then read along the rows. The key has two I’s. The left one goes first.',
        { label: 'In the right order', text: 'UG90dGVyIGNvdWxkIG5vdCBwcm9ub3VuY2UgTXlzemtvd3NraSBUcmFuc3Bvc2l0aW9uIOKAiw==' },
      ] },
      { title: 'The Base64', body: ['Now it is real Base64. Decode it to get the flag.'] },
    ],
    prize: { kind: 'flag', text: 'Potter could not pronounce Myszkowski Transposition \u200B', note: 'It is a joke about the cipher. A Myszkowski transposition reads columns with the same letter together, and with that one the two I’s turn this into garbage. The flag also ends with a space and a zero-width space, which you can’t see. The copy button keeps both.' },
    python: `import base64

ct = "VGbzB2i9WcgN3IGIulScAdk9XavKIvVmc0=0xmTrBONCYvFWGdutma=UvB2du9y53eUlwGdwU3cu"
key = "PUBLICATION"
n, L = len(key), len(ct)
rows = -(-L // n)
cols, pos = {}, 0
for c in sorted(range(n), key=lambda i: (key[i], i)):
    h = rows if c < L % n else rows - 1
    cols[c] = ct[pos:pos + h]
    pos += h
b64 = "".join(cols[c][r] for r in range(rows) for c in range(n) if r < len(cols[c]))
print(repr(base64.b64decode(b64).decode()))`,
  },
  {
    slug: 'pecan-coin-2025', name: 'Pecan+ coin 2025', year: 2025, picture: 349,
    lead: 'Hex around the edge, Base64 in the middle and six strange symbols.',
    coin: [
      { label: 'Ring', text: '57686f20646f65736e2774206c6f76652052432063617273' },
      { label: 'Text', text: 'anVzdCBnb3QgYSBU\nWFQsIHdlIG5lZWQg\nNCBSYWRpbyBDb250\ncm9sbGVkIGNhcnM=' },
    ],
    steps: [
      { title: 'The ring', body: [
        'It is ordinary text, written in hex.',
        { label: 'Decoded', text: 'Who doesn\'t love RC cars' },
        'There is no question mark at the end. That matters later.',
      ] },
      { title: 'The Base64', body: [
        { label: 'Decoded', text: 'just got a TXT, we need 4 Radio Controlled cars' },
        'TXT is a kind of DNS record. RC cars, and 4 of them, make RC4, which is a cipher.',
      ] },
      { title: 'The symbols', body: [
        'I read them as TRY at the top and DNS at the bottom. So ask for the TXT records of pecanplus.org:',
        { label: 'Command', text: 'nslookup -type=TXT pecanplus.org 8.8.8.8' },
        'One of them starts with <code>2025coin</code>.',
        { label: 'Record', text: record2025 },
      ] },
      { title: 'The record', body: [
        'Decode it from Base64, then decrypt it with RC4. The key is the sentence from the ring exactly as it is, without a question mark.',
      ] },
    ],
    prize: { kind: 'flag', text: '2025-ChallengeCoin-RC-Wins', from: 'Congratulations, you found the flag! Visit https://practice.pecanplus.org/?page=challenges&challenge=coin-2025 and enter the password: 2025-ChallengeCoin-RC-Wins' },
    python: `import base64

def rc4(key, data):
    S, j = list(range(256)), 0
    for i in range(256):
        j = (j + S[i] + key[i % len(key)]) % 256
        S[i], S[j] = S[j], S[i]
    i = j = 0
    out = bytearray()
    for b in data:
        i = (i + 1) % 256
        j = (j + S[i]) % 256
        S[i], S[j] = S[j], S[i]
        out.append(b ^ S[(S[i] + S[j]) % 256])
    return bytes(out)

ct = base64.b64decode("${record2025}")
print(rc4(b"Who doesn't love RC cars", ct).decode())`,
  },
  {
    slug: 'pecan-coin-2026', name: 'Pecan+ coin 2026', year: 2026,
    lead: 'A ring that shouts, three accented letters and a trail that leaves the coin.',
    coin: [
      { label: 'Ring', text: 'Shouting 16, unlock fifaworldcup 2026 vector 115_by_74_yards!' },
      { label: 'Top heading', text: '1250-127' },
      { label: 'Bottom heading', text: 'Ŕ Ä Ň' },
      { label: 'Text', text: 'ae61e6cfa581fabbdab1d611522879a7c742c27c385dcc9f4f61bdcab7cb0cf863e6d40acef6de53effbe69886c84eee64f210809b3b6459597d0d54b87899b5' },
    ],
    steps: [
      { title: 'The ring', body: [
        'Unlock points to a key, and vector to the starting value some ciphers need. Both are 16 characters long. Shouting means capitals. With small letters you get garbage.',
        { label: 'Key', text: 'FIFAWORLDCUP2026' },
        { label: 'Vector', text: '115_BY_74_YARDS!' },
      ] },
      { title: 'The headings', body: [
        '<code>1250-127</code> means: take the Windows-1250 number of each character, then subtract 127. Ŕ, Ä and Ň are 192, 196 and 210. That leaves 65, 69 and 83.',
        { label: 'Decoded', text: 'AES' },
      ] },
      { title: 'The hex', body: [
        'Decrypt it with AES-128 in CBC mode, using the key and vector from the ring.',
        { label: 'Decrypted', text: 'Take a look at ZWQ1ZjJiZGVjYmQ0YmQzNDlkMDk0MTJkMWZmNmE2ZmI=' },
        'The end of it is Base64 for <code>ed5f2bdecbd4bd349d09412d1ff6a6fb</code>. That is the MD5 of <code>DNS</code>.',
      ] },
      { title: 'Off the coin', body: [
        'Look up the TXT records of pecanplus.org. The one that starts with <code>2026coin</code> is Base64 again.',
        { label: 'Decoded', text: '"https://practice.pecanplus.org/?page=challenges&challenge=" + MD5(DecodedResultOf(MjB0aCBKdWx5IEZpbmFs))' },
        'The part in brackets decodes to <code>20th July Final</code>. Keep the spaces when you take the MD5.',
        { label: 'Address', text: 'https://practice.pecanplus.org/?page=challenges&challenge=ab42993277a542e37c30e0dad00644fa' },
      ] },
      { title: 'The picture', body: [
        'That page shows a picture. Its metadata has the last instructions:',
        { label: 'Metadata', text: 'MD5(Key & IV & date)\nAU date format\nremove spaces\nreplace the challenge querystring' },
        'In Australia the World Cup final was on 20 July 2026. Write the key and the vector in hex, with small letters, and add the date. Then take the MD5 of all of it.',
        { label: 'Key, vector and date', text: '46494641574f524c44435550323032363131355f42595f37345f59415244532120/07/2026' },
      ] },
    ],
    prize: { kind: 'last address', text: 'https://practice.pecanplus.org/?page=challenges&challenge=179fea3b73f3a6addc196ee5811700c7' },
    python: `import base64, hashlib
from Crypto.Cipher import AES

key, iv = b"FIFAWORLDCUP2026", b"115_BY_74_YARDS!"
ct = bytes.fromhex("ae61e6cfa581fabbdab1d611522879a7c742c27c385dcc9f4f61bdcab7cb0cf8"
                   "63e6d40acef6de53effbe69886c84eee64f210809b3b6459597d0d54b87899b5")
print(AES.new(key, AES.MODE_CBC, iv).decrypt(ct))
print(hashlib.md5(base64.b64decode("MjB0aCBKdWx5IEZpbmFs")).hexdigest())
print(hashlib.md5((key.hex() + iv.hex() + "20/07/2026").encode()).hexdigest())`,
    needs: 'pip install pycryptodome',
  },
];
