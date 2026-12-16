/**
 * Pure, zero-dependency ISO/IEC 18004 QR Code encoder (Byte mode, ECC Level L, Versions 1–6).
 * Supports UTF-8 payloads up to 134 bytes (e.g. GitHub Pages P2P invite URLs) for instant offline
 * iPhone & Android camera scanning with zero external network calls.
 */

interface QrVersionSpec {
  version: number;
  size: number;
  totalDataCodewords: number;
  blocks: number;
  dataPerBlock: number;
  ecPerBlock: number;
  alignmentCenters: readonly number[];
  maxBytes: number;
}

// ISO/IEC 18004 Table 9 & Table E.1 (ECC Level L, Versions 1–6)
const QR_VERSIONS_L: readonly QrVersionSpec[] = [
  { version: 1, size: 21, totalDataCodewords: 19, blocks: 1, dataPerBlock: 19, ecPerBlock: 7, alignmentCenters: [], maxBytes: 17 },
  { version: 2, size: 25, totalDataCodewords: 34, blocks: 1, dataPerBlock: 34, ecPerBlock: 10, alignmentCenters: [6, 18], maxBytes: 32 },
  { version: 3, size: 29, totalDataCodewords: 55, blocks: 1, dataPerBlock: 55, ecPerBlock: 15, alignmentCenters: [6, 22], maxBytes: 53 },
  { version: 4, size: 33, totalDataCodewords: 80, blocks: 1, dataPerBlock: 80, ecPerBlock: 20, alignmentCenters: [6, 26], maxBytes: 78 },
  { version: 5, size: 37, totalDataCodewords: 108, blocks: 1, dataPerBlock: 108, ecPerBlock: 26, alignmentCenters: [6, 30], maxBytes: 106 },
  { version: 6, size: 41, totalDataCodewords: 136, blocks: 2, dataPerBlock: 68, ecPerBlock: 18, alignmentCenters: [6, 34], maxBytes: 134 },
] as const;

export const MAX_QR_BYTE_LENGTH = 134;

// GF(256) with primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11D)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x = (x << 1) ^ (x & 0x80 ? 0x11d : 0);
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

export function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function buildRsGenerator(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

export function computeReedSolomonEc(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = buildRsGenerator(ecCount);
  const rem = new Uint8Array(ecCount);

  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0];
    for (let j = 0; j < ecCount - 1; j++) {
      rem[j] = rem[j + 1];
    }
    rem[ecCount - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecCount; j++) {
        rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }

  return rem;
}

function encodeUtf8(text: string): Uint8Array {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(text);
  }
  // Fallback UTF-8 encoder for restricted runtimes
  const out: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code < 0x80) {
      out.push(code);
    } else if (code < 0x800) {
      out.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else {
      out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
  }
  return new Uint8Array(out);
}

function selectVersion(byteLength: number): QrVersionSpec {
  for (const spec of QR_VERSIONS_L) {
    if (byteLength <= spec.maxBytes) {
      return spec;
    }
  }
  throw new Error(`QR payload exceeds Version 6-L limit (${MAX_QR_BYTE_LENGTH} bytes): got ${byteLength}`);
}

function encodeDataCodewords(bytes: Uint8Array, spec: QrVersionSpec): Uint8Array {
  const bits: number[] = [];
  const pushBits = (value: number, width: number) => {
    for (let i = width - 1; i >= 0; i--) {
      bits.push((value >>> i) & 1);
    }
  };

  // Byte mode indicator (0100) + 8-bit character count (valid for Versions 1–9)
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (let i = 0; i < bytes.length; i++) {
    pushBits(bytes[i], 8);
  }

  const maxBits = spec.totalDataCodewords * 8;
  const terminatorLen = Math.min(4, maxBits - bits.length);
  for (let i = 0; i < terminatorLen; i++) {
    bits.push(0);
  }
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  const codewords = new Uint8Array(spec.totalDataCodewords);
  const usedBytes = bits.length / 8;
  for (let i = 0; i < usedBytes; i++) {
    let b = 0;
    for (let bit = 0; bit < 8; bit++) {
      b = (b << 1) | bits[i * 8 + bit];
    }
    codewords[i] = b;
  }

  // Alternating pad bytes 0xEC, 0x11
  let padToggle = 0;
  for (let i = usedBytes; i < spec.totalDataCodewords; i++) {
    codewords[i] = padToggle === 0 ? 0xec : 0x11;
    padToggle ^= 1;
  }

  return codewords;
}

function buildFinalBitStream(dataCodewords: Uint8Array, spec: QrVersionSpec): number[] {
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];

  for (let b = 0; b < spec.blocks; b++) {
    const start = b * spec.dataPerBlock;
    const block = dataCodewords.slice(start, start + spec.dataPerBlock);
    dataBlocks.push(block);
    ecBlocks.push(computeReedSolomonEc(block, spec.ecPerBlock));
  }

  const interleaved: number[] = [];
  for (let i = 0; i < spec.dataPerBlock; i++) {
    for (let b = 0; b < spec.blocks; b++) {
      interleaved.push(dataBlocks[b][i]);
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (let b = 0; b < spec.blocks; b++) {
      interleaved.push(ecBlocks[b][i]);
    }
  }

  const bits: number[] = [];
  for (let i = 0; i < interleaved.length; i++) {
    const byte = interleaved[i];
    for (let bit = 7; bit >= 0; bit--) {
      bits.push((byte >>> bit) & 1);
    }
  }
  return bits;
}

/**
 * Computes 15-bit format information for ECC Level L (01) and mask 0..7
 * using BCH(15,5) generator 0x537 and XOR mask 0x5412 (ISO/IEC 18004 Annex C).
 */
export function computeFormatBitsLevelL(maskPattern: number): number {
  const data = (0b01 << 3) | (maskPattern & 0b111);
  let rem = data << 10;
  for (let i = 14; i >= 10; i--) {
    if ((rem >>> i) & 1) {
      rem ^= 0x537 << (i - 10);
    }
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function createEmptyGrid(size: number): boolean[][] {
  return Array.from({ length: size }, () => Array<boolean>(size).fill(false));
}

function setFunctionModule(
  modules: boolean[][],
  isFunction: boolean[][],
  row: number,
  col: number,
  isDark: boolean,
): void {
  const size = modules.length;
  if (row < 0 || col < 0 || row >= size || col >= size) return;
  modules[row][col] = isDark;
  isFunction[row][col] = true;
}

function drawFinderPattern(
  modules: boolean[][],
  isFunction: boolean[][],
  centerRow: number,
  centerCol: number,
): void {
  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -4; dx <= 4; dx++) {
      const dist = Math.max(Math.abs(dx), Math.abs(dy));
      const isDark = dist !== 2 && dist !== 4;
      setFunctionModule(modules, isFunction, centerRow + dy, centerCol + dx, isDark);
    }
  }
}

function drawAlignmentPattern(
  modules: boolean[][],
  isFunction: boolean[][],
  centerRow: number,
  centerCol: number,
): void {
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const dist = Math.max(Math.abs(dx), Math.abs(dy));
      const isDark = dist !== 1;
      setFunctionModule(modules, isFunction, centerRow + dy, centerCol + dx, isDark);
    }
  }
}

function drawFormatInfo(
  modules: boolean[][],
  isFunction: boolean[][],
  maskPattern: number,
): void {
  const size = modules.length;
  const format = computeFormatBitsLevelL(maskPattern);
  const bitAt = (idxFromLsb: number): boolean => ((format >>> idxFromLsb) & 1) !== 0;

  // Copy 1: around top-left finder (MSB = bit 14 at (8,0) -> LSB = bit 0 at (0,8))
  for (let i = 0; i <= 5; i++) {
    setFunctionModule(modules, isFunction, 8, i, bitAt(14 - i));
  }
  setFunctionModule(modules, isFunction, 8, 7, bitAt(8));
  setFunctionModule(modules, isFunction, 8, 8, bitAt(7));
  setFunctionModule(modules, isFunction, 7, 8, bitAt(6));
  for (let i = 0; i <= 5; i++) {
    setFunctionModule(modules, isFunction, 5 - i, 8, bitAt(5 - i));
  }

  // Copy 2: bottom-left (bits 14..8) & top-right (bits 7..0)
  for (let i = 0; i <= 6; i++) {
    setFunctionModule(modules, isFunction, size - 1 - i, 8, bitAt(14 - i));
  }
  for (let i = 0; i <= 7; i++) {
    setFunctionModule(modules, isFunction, 8, size - 8 + i, bitAt(7 - i));
  }

  // Fixed dark module at (4 * version + 9, 8) = (size - 8, 8)
  setFunctionModule(modules, isFunction, size - 8, 8, true);
}

function drawFunctionPatterns(
  modules: boolean[][],
  isFunction: boolean[][],
  spec: QrVersionSpec,
): void {
  const size = spec.size;

  // 1. Timing patterns (row 6 & col 6)
  for (let i = 0; i < size; i++) {
    const isDark = i % 2 === 0;
    setFunctionModule(modules, isFunction, 6, i, isDark);
    setFunctionModule(modules, isFunction, i, 6, isDark);
  }

  // 2. Three 7x7 finder patterns + 1-module white separators
  drawFinderPattern(modules, isFunction, 3, 3);
  drawFinderPattern(modules, isFunction, 3, size - 4);
  drawFinderPattern(modules, isFunction, size - 4, 3);

  // 3. Alignment patterns (V2–V6), skipping overlaps with the 3 finder regions
  const centers = spec.alignmentCenters;
  for (let i = 0; i < centers.length; i++) {
    for (let j = 0; j < centers.length; j++) {
      const r = centers[i];
      const c = centers[j];
      const overlapsTopLeft = r <= 8 && c <= 8;
      const overlapsTopRight = r <= 8 && c >= size - 9;
      const overlapsBottomLeft = r >= size - 9 && c <= 8;
      if (overlapsTopLeft || overlapsTopRight || overlapsBottomLeft) continue;
      drawAlignmentPattern(modules, isFunction, r, c);
    }
  }

  // 4. Reserve format information modules (temporary mask 0; overwritten after best mask chosen)
  drawFormatInfo(modules, isFunction, 0);
}

function placeDataBits(
  modules: boolean[][],
  isFunction: boolean[][],
  bits: readonly number[],
): void {
  const size = modules.length;
  let bitIndex = 0;
  let goingUp = true;

  for (let rightCol = size - 1; rightCol >= 1; rightCol -= 2) {
    if (rightCol === 6) {
      rightCol = 5;
    }

    for (let step = 0; step < size; step++) {
      const row = goingUp ? size - 1 - step : step;
      for (let offset = 0; offset < 2; offset++) {
        const col = rightCol - offset;
        if (isFunction[row][col]) continue;
        modules[row][col] = bitIndex < bits.length ? bits[bitIndex] === 1 : false;
        bitIndex++;
      }
    }

    goingUp = !goingUp;
  }
}

function shouldFlipMask(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0:
      return (r + c) % 2 === 0;
    case 1:
      return r % 2 === 0;
    case 2:
      return c % 3 === 0;
    case 3:
      return (r + c) % 3 === 0;
    case 4:
      return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5:
      return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6:
      return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default:
      return false;
  }
}

function applyMaskClone(
  base: boolean[][],
  isFunction: boolean[][],
  mask: number,
): boolean[][] {
  const size = base.length;
  const out = createEmptyGrid(size);
  const fnClone = isFunction.map((row) => row.slice());
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const dark = base[r][c];
      out[r][c] = isFunction[r][c] ? dark : shouldFlipMask(mask, r, c) ? !dark : dark;
    }
  }
  drawFormatInfo(out, fnClone, mask);
  return out;
}

function scoreLineRuns(line: boolean[]): number {
  let penalty = 0;
  let runColor = line[0];
  let runLen = 1;
  for (let i = 1; i < line.length; i++) {
    if (line[i] === runColor) {
      runLen++;
    } else {
      if (runLen >= 5) penalty += 3 + (runLen - 5);
      runColor = line[i];
      runLen = 1;
    }
  }
  if (runLen >= 5) penalty += 3 + (runLen - 5);
  return penalty;
}

function countFinderLikePatterns(line: boolean[]): number {
  let count = 0;
  for (let i = 0; i <= line.length - 11; i++) {
    // 10111010000 or 00001011101
    const p1 =
      line[i] &&
      !line[i + 1] &&
      line[i + 2] &&
      line[i + 3] &&
      line[i + 4] &&
      !line[i + 5] &&
      line[i + 6] &&
      !line[i + 7] &&
      !line[i + 8] &&
      !line[i + 9] &&
      !line[i + 10];
    const p2 =
      !line[i] &&
      !line[i + 1] &&
      !line[i + 2] &&
      !line[i + 3] &&
      line[i + 4] &&
      !line[i + 5] &&
      line[i + 6] &&
      line[i + 7] &&
      line[i + 8] &&
      !line[i + 9] &&
      line[i + 10];
    if (p1 || p2) count++;
  }
  return count;
}

function evaluatePenalty(matrix: boolean[][]): number {
  const size = matrix.length;
  let penalty = 0;

  // Rule 1 & Rule 3 across rows and columns
  const colBuf = new Array<boolean>(size);
  for (let r = 0; r < size; r++) {
    penalty += scoreLineRuns(matrix[r]);
    penalty += countFinderLikePatterns(matrix[r]) * 40;
  }
  for (let c = 0; c < size; c++) {
    for (let r = 0; r < size; r++) colBuf[r] = matrix[r][c];
    penalty += scoreLineRuns(colBuf);
    penalty += countFinderLikePatterns(colBuf) * 40;
  }

  // Rule 2: 2x2 same-color blocks
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = matrix[r][c];
      if (v === matrix[r][c + 1] && v === matrix[r + 1][c] && v === matrix[r + 1][c + 1]) {
        penalty += 3;
      }
    }
  }

  // Rule 4: dark/light balance
  let darkCount = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (matrix[r][c]) darkCount++;
    }
  }
  const total = size * size;
  const pctDeviation = Math.abs((darkCount * 100) / total - 50);
  penalty += Math.floor(pctDeviation / 5) * 10;

  return penalty;
}

/**
 * Generates a valid ISO/IEC 18004 QR Code boolean matrix (`true` = dark module, `false` = light)
 * for any UTF-8 text up to 134 bytes (Versions 1–6, ECC Level L).
 */
export function generateQrMatrix(text: string): boolean[][] {
  const bytes = encodeUtf8(text);
  const spec = selectVersion(bytes.length);
  const dataCodewords = encodeDataCodewords(bytes, spec);
  const finalBits = buildFinalBitStream(dataCodewords, spec);

  const base = createEmptyGrid(spec.size);
  const isFunction = createEmptyGrid(spec.size);

  drawFunctionPatterns(base, isFunction, spec);
  placeDataBits(base, isFunction, finalBits);

  let bestMatrix: boolean[][] | null = null;
  let bestPenalty = Number.POSITIVE_INFINITY;

  for (let mask = 0; mask < 8; mask++) {
    const candidate = applyMaskClone(base, isFunction, mask);
    const penalty = evaluatePenalty(candidate);
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestMatrix = candidate;
    }
  }

  return bestMatrix ?? applyMaskClone(base, isFunction, 0);
}

/**
 * Builds a single crisp SVG `<path d="...">` string combining contiguous dark-module horizontal
 * runs for ultra-fast rendering with `shapeRendering="crispEdges"`.
 */
export function buildQrSvgPath(matrix: boolean[][], quietZone = 0): string {
  const parts: string[] = [];
  const size = matrix.length;
  for (let r = 0; r < size; r++) {
    const row = matrix[r];
    let c = 0;
    while (c < size) {
      if (!row[c]) {
        c++;
        continue;
      }
      const start = c;
      while (c < size && row[c]) c++;
      const run = c - start;
      parts.push(`M${start + quietZone} ${r + quietZone}h${run}v1h-${run}z`);
    }
  }
  return parts.join('');
}
