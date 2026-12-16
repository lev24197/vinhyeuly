import { describe, expect, it } from 'vitest';
import {
  MAX_QR_BYTE_LENGTH,
  buildQrSvgPath,
  computeFormatBitsLevelL,
  computeReedSolomonEc,
  generateQrMatrix,
  gfMul,
} from '../qrCodeSvg';

function assertFinderAt(matrix: boolean[][], top: number, left: number): void {
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 7; c++) {
      const dist = Math.max(Math.abs(r - 3), Math.abs(c - 3));
      const expected = dist !== 2;
      expect(matrix[top + r][left + c]).toBe(expected);
    }
  }
}

function assertTimingPatterns(matrix: boolean[][]): void {
  const size = matrix.length;
  for (let i = 8; i < size - 8; i++) {
    const expected = i % 2 === 0;
    expect(matrix[6][i]).toBe(expected);
    expect(matrix[i][6]).toBe(expected);
  }
}

describe('qrCodeSvg (ISO/IEC 18004 Byte-mode ECC Level L, V1–V6)', () => {
  it('selects exact matrix sizes for Versions 1–6 (21, 25, 29, 33, 37, 41)', () => {
    expect(generateQrMatrix('HI').length).toBe(21); // V1 (<=17 bytes)
    expect(generateQrMatrix('A'.repeat(17)).length).toBe(21); // V1 boundary
    expect(generateQrMatrix('A'.repeat(18)).length).toBe(25); // V2 (18..32 bytes)
    expect(generateQrMatrix('A'.repeat(33)).length).toBe(29); // V3 (33..53 bytes)
    expect(generateQrMatrix('A'.repeat(54)).length).toBe(33); // V4 (54..78 bytes)
    expect(generateQrMatrix('A'.repeat(79)).length).toBe(37); // V5 (79..106 bytes)
    expect(generateQrMatrix('A'.repeat(107)).length).toBe(41); // V6 (107..134 bytes)
    expect(generateQrMatrix('A'.repeat(MAX_QR_BYTE_LENGTH)).length).toBe(41);
  });

  it('produces exact ISO/IEC 18004 BCH(15,5) format bits for ECC Level L', () => {
    // Verified golden values from ISO/IEC 18004 Annex C Table C.1
    expect(computeFormatBitsLevelL(0)).toBe(0x77c4);
    expect(computeFormatBitsLevelL(1)).toBe(0x72f3);
    expect(computeFormatBitsLevelL(2)).toBe(0x7daa);
    expect(computeFormatBitsLevelL(3)).toBe(0x789d);
  });

  it('computes mathematically valid GF(256) Reed-Solomon ECC with zero syndromes', () => {
    const data = new Uint8Array([32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17, 236, 17, 236]);
    const ec = computeReedSolomonEc(data, 7);
    expect(ec.length).toBe(7);

    // Every codeword polynomial evaluated at alpha^k (k = 0..6) must equal 0 in GF(256)
    const codeword = new Uint8Array(data.length + ec.length);
    codeword.set(data, 0);
    codeword.set(ec, data.length);

    let root = 1;
    for (let k = 0; k < 7; k++) {
      let syndrome = 0;
      for (let i = 0; i < codeword.length; i++) {
        syndrome = gfMul(syndrome, root) ^ codeword[i];
      }
      expect(syndrome).toBe(0);
      root = gfMul(root, 2);
    }
  });

  it('encodes real GitHub Pages invite URL with exact 3 finders, separators, timing, dark module & SVG path', () => {
    const inviteUrl = 'https://lev24197.github.io/vinhyeuly/?invite=528&mode=p2p';
    const matrix = generateQrMatrix(inviteUrl);

    // 57 ASCII bytes -> Version 4-L (33x33)
    expect(matrix.length).toBe(33);
    expect(matrix.every((row) => row.length === 33)).toBe(true);

    // 3 exact 7x7 finder patterns
    assertFinderAt(matrix, 0, 0);
    assertFinderAt(matrix, 0, 26);
    assertFinderAt(matrix, 26, 0);

    // White separators around top-left finder
    for (let i = 0; i < 8; i++) {
      expect(matrix[7][i]).toBe(false);
      expect(matrix[i][7]).toBe(false);
    }

    // Alternating timing patterns
    assertTimingPatterns(matrix);

    // Fixed dark module at (size - 8, 8) = (25, 8)
    expect(matrix[25][8]).toBe(true);

    // Alignment pattern centered at (26, 26) for V4
    expect(matrix[26][26]).toBe(true);
    expect(matrix[25][26]).toBe(false);
    expect(matrix[24][26]).toBe(true);

    // Format info copies match identically
    for (let i = 0; i <= 5; i++) {
      expect(matrix[8][i]).toBe(matrix[32 - i][8]);
    }
    expect(matrix[8][7]).toBe(matrix[26][8]);

    // Compact SVG path generation with quiet zone
    const path = buildQrSvgPath(matrix, 4);
    expect(path.startsWith('M4 4h7v1h-7z')).toBe(true);
    expect(path.length).toBeGreaterThan(200);
  });

  it('handles Version 6 multi-block (2-block interleaved) payloads cleanly', () => {
    const longUrl =
      'https://lev24197.github.io/vinhyeuly/?invite=999&mode=p2p&game=monopoly&host=VinhYeuLy2026Forever&ref=qr&v=390';
    expect(longUrl.length).toBeGreaterThan(106);
    expect(longUrl.length).toBeLessThanOrEqual(134);
    const matrix = generateQrMatrix(longUrl);
    expect(matrix.length).toBe(41);
    assertFinderAt(matrix, 0, 0);
    assertFinderAt(matrix, 0, 34);
    assertFinderAt(matrix, 34, 0);
    assertTimingPatterns(matrix);
    expect(matrix[33][8]).toBe(true); // dark module (4*6+9, 8)
  });

  it('round-trip decodes Version 4 invite URL directly from the final masked matrix', () => {
    const inviteUrl = 'https://lev24197.github.io/vinhyeuly/?invite=528&mode=p2p';
    const matrix = generateQrMatrix(inviteUrl);
    const size = matrix.length; // 33 (V4)

    // 1. Read 15-bit format info from Copy 1 around top-left finder
    let fmt = 0;
    const fmtCoords: Array<[number, number]> = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
    ];
    for (const [r, c] of fmtCoords) {
      fmt = (fmt << 1) | (matrix[r][c] ? 1 : 0);
    }
    const unmaskedFmt = fmt ^ 0x5412;
    const eccBits = (unmaskedFmt >>> 13) & 0b11;
    const mask = (unmaskedFmt >>> 10) & 0b111;
    expect(eccBits).toBe(0b01); // ECC Level L
    expect(computeFormatBitsLevelL(mask)).toBe(fmt);

    // 2. Rebuild function mask for V4 (alignment center at 26,26)
    const isFn = (r: number, c: number): boolean => {
      if (r <= 8 && c <= 8) return true; // top-left finder + format
      if (r <= 8 && c >= size - 8) return true; // top-right finder + format
      if (r >= size - 8 && c <= 8) return true; // bottom-left finder + format + dark module
      if (r === 6 || c === 6) return true; // timing
      if (r >= 24 && r <= 28 && c >= 24 && c <= 28) return true; // alignment (26,26)
      return false;
    };
    const flip = (r: number, c: number): boolean => {
      switch (mask) {
        case 0: return (r + c) % 2 === 0;
        case 1: return r % 2 === 0;
        case 2: return c % 3 === 0;
        case 3: return (r + c) % 3 === 0;
        case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
        case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
        case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
        case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
        default: return false;
      }
    };

    // 3. Zig-zag extract bits & unmask
    const bits: number[] = [];
    let goingUp = true;
    for (let rightCol = size - 1; rightCol >= 1; rightCol -= 2) {
      if (rightCol === 6) rightCol = 5;
      for (let step = 0; step < size; step++) {
        const r = goingUp ? size - 1 - step : step;
        for (let off = 0; off < 2; off++) {
          const c = rightCol - off;
          if (isFn(r, c)) continue;
          const v = matrix[r][c] !== flip(r, c);
          bits.push(v ? 1 : 0);
        }
      }
      goingUp = !goingUp;
    }

    // 4. Convert 100 codewords (80 data + 20 EC) & verify ALL 20 Reed-Solomon syndromes === 0!
    const codewords = new Uint8Array(100);
    for (let i = 0; i < 100; i++) {
      let b = 0;
      for (let k = 0; k < 8; k++) b = (b << 1) | bits[i * 8 + k];
      codewords[i] = b;
    }
    let root = 1;
    for (let k = 0; k < 20; k++) {
      let syndrome = 0;
      for (let i = 0; i < 100; i++) syndrome = gfMul(syndrome, root) ^ codewords[i];
      expect(syndrome).toBe(0);
      root = gfMul(root, 2);
    }

    // 5. Decode Byte-mode header + exact payload text
    const mode = (codewords[0] >>> 4) & 0xf;
    const len = ((codewords[0] & 0xf) << 4) | ((codewords[1] >>> 4) & 0xf);
    expect(mode).toBe(0b0100);
    expect(len).toBe(inviteUrl.length);
    const decodedBytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      decodedBytes[i] = ((codewords[i + 1] & 0xf) << 4) | ((codewords[i + 2] >>> 4) & 0xf);
    }
    expect(new TextDecoder().decode(decodedBytes)).toBe(inviteUrl);
  });
});
