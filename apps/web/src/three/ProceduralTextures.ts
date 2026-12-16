import { CanvasTexture, LinearFilter, RepeatWrapping, SRGBColorSpace } from 'three';

export type FeltVariant =
  | 'emerald'
  | 'crimson'
  | 'sapphire'
  | 'purple'
  | 'casino_emerald'
  | 'casino_crimson'
  | 'casino_sapphire'
  | 'casino_purple'
  | 'wood_royal'
  | 'ocean_radar'
  | 'neon_arena'
  | 'pastel_sakura';

export type WoodTone = 'walnut' | 'maple' | 'mahogany';
export type MarbleTone = 'ivory' | 'obsidian' | 'rose';

export interface TexturedPBRPair {
  map: CanvasTexture;
  bumpMap: CanvasTexture;
}

const textureCache = new Map<string, CanvasTexture>();

function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function finalizeTexture(
  key: string,
  canvas: HTMLCanvasElement,
  options?: { srgb?: boolean; repeat?: [number, number] },
): CanvasTexture {
  const texture = new CanvasTexture(canvas);
  if (options?.srgb !== false) {
    texture.colorSpace = SRGBColorSpace;
  }
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  if (options?.repeat) {
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
    texture.repeat.set(options.repeat[0], options.repeat[1]);
  }
  texture.userData.sharedCache = true;
  texture.needsUpdate = true;
  textureCache.set(key, texture);
  return texture;
}

function seededNoise(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const FELT_PALETTES: Record<string, { base: string; center: string; accent: string; grain: number }> = {
  emerald: { base: '#064E3B', center: '#0D7A5C', accent: '#FBBF24', grain: 14 },
  crimson: { base: '#4C0519', center: '#881337', accent: '#FDE68A', grain: 14 },
  sapphire: { base: '#0C244A', center: '#1D4ED8', accent: '#7DD3FC', grain: 12 },
  purple: { base: '#241142', center: '#4C1D95', accent: '#F472B6', grain: 13 },
  ocean_radar: { base: '#07223B', center: '#0E4870', accent: '#38BDF8', grain: 10 },
  neon_arena: { base: '#09091F', center: '#1E1B4B', accent: '#22D3EE', grain: 9 },
  pastel_sakura: { base: '#5B2340', center: '#9D466D', accent: '#FBCFE8', grain: 11 },
};

function normalizeFeltKey(variant: FeltVariant): string {
  if (variant.startsWith('casino_')) return variant.slice('casino_'.length);
  return variant;
}

export function getCasinoFeltTexture(variant: FeltVariant = 'emerald'): TexturedPBRPair {
  const normalized = normalizeFeltKey(variant);
  if (normalized === 'wood_royal') {
    return getWoodBoardTexture('walnut');
  }

  const mapKey = `felt:map:${normalized}`;
  const bumpKey = 'felt:bump:shared';

  let map = textureCache.get(mapKey);
  if (!map) {
    const palette = FELT_PALETTES[normalized] ?? FELT_PALETTES.emerald;
    const size = 256;
    const canvas = createCanvas(size, size);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(size / 2, size / 2, 16, size / 2, size / 2, size * 0.72);
      grad.addColorStop(0, palette.center);
      grad.addColorStop(1, palette.base);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      // Subtle woven fabric threads
      const rand = seededNoise(normalized.length * 101 + 37);
      for (let i = 0; i < 3600; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const bright = rand() > 0.5;
        ctx.fillStyle = bright
          ? `rgba(255, 255, 255, ${(rand() * 0.045).toFixed(3)})`
          : `rgba(0, 0, 0, ${(rand() * 0.06).toFixed(3)})`;
        ctx.fillRect(x, y, rand() > 0.5 ? 2 : 1, 1);
      }

      // Subtle diamond lattice embroidery for luxury feel
      ctx.strokeStyle = `${palette.accent}18`;
      ctx.lineWidth = 1;
      const step = 32;
      for (let x = 0; x <= size; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + size, size);
        ctx.moveTo(x, 0);
        ctx.lineTo(x - size, size);
        ctx.stroke();
      }
    }
    map = finalizeTexture(mapKey, canvas, { srgb: true, repeat: [2, 2] });
  }

  let bumpMap = textureCache.get(bumpKey);
  if (!bumpMap) {
    const size = 256;
    const canvas = createCanvas(size, size);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, size, size);
      const rand = seededNoise(99173);
      for (let i = 0; i < 6500; i++) {
        const v = Math.floor(105 + rand() * 48);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(rand() * size, rand() * size, 2, 1);
      }
    }
    bumpMap = finalizeTexture(bumpKey, canvas, { srgb: false, repeat: [3, 3] });
  }

  return { map, bumpMap };
}

export function getWoodBoardTexture(tone: WoodTone = 'walnut'): TexturedPBRPair {
  const mapKey = `wood:map:${tone}`;
  const bumpKey = `wood:bump:${tone}`;

  let map = textureCache.get(mapKey);
  if (!map) {
    const size = 256;
    const canvas = createCanvas(size, size);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const tones: Record<WoodTone, [string, string, string]> = {
        walnut: ['#5A3219', '#42220F', '#754424'],
        maple: ['#DFC29A', '#C8A372', '#EFD9B7'],
        mahogany: ['#611F1B', '#3E110E', '#7D2C26'],
      };
      const [base, dark, light] = tones[tone];
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, size, size);

      const rand = seededNoise(tone === 'walnut' ? 41 : tone === 'maple' ? 83 : 127);
      for (let y = 0; y < size; y += 2) {
        const wave = Math.sin(y * 0.09) * 6;
        ctx.strokeStyle = rand() > 0.45 ? dark : light;
        ctx.globalAlpha = 0.14 + rand() * 0.16;
        ctx.lineWidth = 1 + rand() * 1.8;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(
          size * 0.33,
          y + wave + (rand() - 0.5) * 4,
          size * 0.66,
          y - wave + (rand() - 0.5) * 4,
          size,
          y,
        );
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    map = finalizeTexture(mapKey, canvas, { srgb: true, repeat: [2, 2] });
  }

  let bumpMap = textureCache.get(bumpKey);
  if (!bumpMap) {
    const size = 256;
    const canvas = createCanvas(size, size);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, size, size);
      const rand = seededNoise(509);
      for (let y = 0; y < size; y += 3) {
        const v = Math.floor(110 + rand() * 38);
        ctx.strokeStyle = `rgb(${v},${v},${v})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(size, y + (rand() - 0.5) * 3);
        ctx.stroke();
      }
    }
    bumpMap = finalizeTexture(bumpKey, canvas, { srgb: false, repeat: [2, 2] });
  }

  return { map, bumpMap };
}

export function getMarbleTexture(tone: MarbleTone = 'ivory'): CanvasTexture {
  const key = `marble:${tone}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const palette: Record<MarbleTone, { bg: string; veinA: string; veinB: string }> = {
      ivory: { bg: '#F7F3EA', veinA: 'rgba(180, 162, 138, 0.28)', veinB: 'rgba(215, 198, 174, 0.22)' },
      obsidian: { bg: '#1F2430', veinA: 'rgba(148, 163, 184, 0.22)', veinB: 'rgba(248, 250, 252, 0.12)' },
      rose: { bg: '#FDF2F4', veinA: 'rgba(244, 114, 182, 0.22)', veinB: 'rgba(251, 191, 36, 0.16)' },
    };
    const p = palette[tone];
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, size, size);

    const rand = seededNoise(tone.length * 61);
    for (let v = 0; v < 14; v++) {
      ctx.strokeStyle = v % 2 === 0 ? p.veinA : p.veinB;
      ctx.lineWidth = 0.8 + rand() * 2.2;
      ctx.beginPath();
      let x = rand() * size;
      let y = 0;
      ctx.moveTo(x, y);
      for (let step = 1; step <= 10; step++) {
        x += (rand() - 0.45) * 36;
        y = (step / 10) * size;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  return finalizeTexture(key, canvas, { srgb: true, repeat: [1, 1] });
}

export function getGoldTrimTexture(): CanvasTexture {
  const key = 'gold:trim';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = createCanvas(256, 64);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 256, 64);
    grad.addColorStop(0, '#B45309');
    grad.addColorStop(0.28, '#FDE68A');
    grad.addColorStop(0.55, '#D97706');
    grad.addColorStop(0.8, '#FEF3C7');
    grad.addColorStop(1, '#92400E');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 64);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    for (let y = 2; y < 64; y += 3) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
  }
  return finalizeTexture(key, canvas, { srgb: true, repeat: [2, 1] });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const PIP_COORDS: Record<number, Array<[number, number]>> = {
  1: [[0.5, 0.5]],
  2: [
    [0.27, 0.27],
    [0.73, 0.73],
  ],
  3: [
    [0.26, 0.26],
    [0.5, 0.5],
    [0.74, 0.74],
  ],
  4: [
    [0.27, 0.27],
    [0.73, 0.27],
    [0.27, 0.73],
    [0.73, 0.73],
  ],
  5: [
    [0.26, 0.26],
    [0.74, 0.26],
    [0.5, 0.5],
    [0.26, 0.74],
    [0.74, 0.74],
  ],
  6: [
    [0.27, 0.24],
    [0.73, 0.24],
    [0.27, 0.5],
    [0.73, 0.5],
    [0.27, 0.76],
    [0.73, 0.76],
  ],
};

/**
 * Returns 6 cached ivory-and-gold Dice Pip CanvasTextures for face values 1..6 (indices 0..5).
 */
export function getDicePipFaceTextures(): CanvasTexture[] {
  const textures: CanvasTexture[] = [];
  for (let face = 1; face <= 6; face++) {
    const key = `dice:pip:${face}`;
    let tex = textureCache.get(key);
    if (!tex) {
      const size = 256;
      const canvas = createCanvas(size, size);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        // Outer warm ivory bevel
        const bg = ctx.createLinearGradient(0, 0, size, size);
        bg.addColorStop(0, '#FFFDF9');
        bg.addColorStop(0.55, '#F8F1E3');
        bg.addColorStop(1, '#E8DAC1');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, size, size);

        // Recessed inner rounded face
        drawRoundedRect(ctx, 16, 16, size - 32, size - 32, 34);
        const faceGrad = ctx.createRadialGradient(size * 0.38, size * 0.32, 10, size / 2, size / 2, size * 0.6);
        faceGrad.addColorStop(0, '#FFFFFF');
        faceGrad.addColorStop(1, '#F3E9D8');
        ctx.fillStyle = faceGrad;
        ctx.fill();
        ctx.lineWidth = 5;
        ctx.strokeStyle = 'rgba(180, 142, 92, 0.35)';
        ctx.stroke();

        const isRed = face === 1 || face === 4;
        const radius = face === 1 ? 30 : 21;
        const coords = PIP_COORDS[face];

        for (const [nx, ny] of coords) {
          const cx = nx * size;
          const cy = ny * size;

          // Recessed halo
          ctx.beginPath();
          ctx.arc(cx, cy, radius + 3, 0, Math.PI * 2);
          ctx.fillStyle = isRed ? 'rgba(225, 29, 72, 0.14)' : 'rgba(30, 27, 46, 0.14)';
          ctx.fill();

          // Pip body
          const pipGrad = ctx.createRadialGradient(
            cx - radius * 0.25,
            cy - radius * 0.25,
            2,
            cx,
            cy,
            radius,
          );
          if (isRed) {
            pipGrad.addColorStop(0, '#FB7185');
            pipGrad.addColorStop(0.45, '#E11D48');
            pipGrad.addColorStop(1, '#881337');
          } else {
            pipGrad.addColorStop(0, '#475569');
            pipGrad.addColorStop(0.45, '#1E1B2E');
            pipGrad.addColorStop(1, '#09090F');
          }
          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.fillStyle = pipGrad;
          ctx.fill();

          // Specular highlight dot
          ctx.beginPath();
          ctx.arc(cx - radius * 0.3, cy - radius * 0.3, radius * 0.22, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
          ctx.fill();
        }
      }
      tex = finalizeTexture(key, canvas, { srgb: true });
    }
    textures.push(tex);
  }
  return textures;
}

export interface BauCuaMeta {
  index: number;
  label: string;
  accent: string;
  bgTint: string;
}

export const BAUCUA_SYMBOLS: readonly BauCuaMeta[] = [
  { index: 0, label: 'BẦU', accent: '#15803D', bgTint: '#ECFDF5' },
  { index: 1, label: 'CUA', accent: '#DC2626', bgTint: '#FEF2F2' },
  { index: 2, label: 'TÔM', accent: '#EA580C', bgTint: '#FFF7ED' },
  { index: 3, label: 'CÁ', accent: '#0284C7', bgTint: '#F0F9FF' },
  { index: 4, label: 'GÀ', accent: '#CA8A04', bgTint: '#FEFCE8' },
  { index: 5, label: 'NAI', accent: '#92400E', bgTint: '#FFFBEB' },
] as const;

function drawBauCuaArtwork(ctx: CanvasRenderingContext2D, index: number): void {
  ctx.save();
  ctx.translate(128, 108);

  if (index === 0) {
    // BẦU (Jade Gourd)
    ctx.fillStyle = '#16A34A';
    ctx.strokeStyle = '#14532D';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 20, 38, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(0, -18, 24, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Stem & leaf
    ctx.strokeStyle = '#713F12';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -39);
    ctx.quadraticCurveTo(6, -54, 16, -52);
    ctx.stroke();

    ctx.fillStyle = '#4ADE80';
    ctx.beginPath();
    ctx.ellipse(-18, -42, 14, 7, -0.45, 0, Math.PI * 2);
    ctx.fill();

    // Highlight
    ctx.fillStyle = 'rgba(255,255,255,0.38)';
    ctx.beginPath();
    ctx.ellipse(-14, 14, 9, 15, -0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (index === 1) {
    // CUA (Crimson Crab)
    ctx.strokeStyle = '#991B1B';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    // Legs
    for (const side of [-1, 1]) {
      for (const offsetY of [-4, 10, 24]) {
        ctx.beginPath();
        ctx.moveTo(side * 34, offsetY);
        ctx.lineTo(side * 54, offsetY + 6);
        ctx.lineTo(side * 60, offsetY + 18);
        ctx.stroke();
      }
      // Pincer arms
      ctx.beginPath();
      ctx.moveTo(side * 24, -18);
      ctx.quadraticCurveTo(side * 48, -32, side * 40, -50);
      ctx.stroke();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(side * 38, -48, 13, side > 0 ? 0.3 : 1.1, side > 0 ? 5.2 : 6.0);
      ctx.lineTo(side * 38, -48);
      ctx.closePath();
      ctx.fill();
    }
    // Shell
    ctx.fillStyle = '#DC2626';
    ctx.strokeStyle = '#7F1D1D';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 8, 38, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Eyes
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(side * 12, -22, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#18181B';
      ctx.beginPath();
      ctx.arc(side * 12, -22, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (index === 2) {
    // TÔM (Coral Shrimp)
    ctx.fillStyle = '#F97316';
    ctx.strokeStyle = '#9A3412';
    ctx.lineWidth = 4;
    // Curved segmented body
    ctx.beginPath();
    ctx.arc(4, 2, 36, -Math.PI * 0.85, Math.PI * 0.6, false);
    ctx.arc(8, 6, 16, Math.PI * 0.6, -Math.PI * 0.85, true);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Tail fan
    ctx.fillStyle = '#EA580C';
    ctx.beginPath();
    ctx.moveTo(-14, 34);
    ctx.lineTo(-40, 44);
    ctx.lineTo(-26, 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Whiskers
    ctx.strokeStyle = '#C2410C';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-22, -24);
    ctx.quadraticCurveTo(-52, -48, -14, -56);
    ctx.moveTo(-18, -28);
    ctx.quadraticCurveTo(-54, -22, -48, 8);
    ctx.stroke();
    // Eye
    ctx.fillStyle = '#18181B';
    ctx.beginPath();
    ctx.arc(-18, -16, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (index === 3) {
    // CÁ (Sapphire Gold Carp)
    ctx.fillStyle = '#0284C7';
    ctx.strokeStyle = '#0C4A6E';
    ctx.lineWidth = 4;
    // Tail fin
    ctx.beginPath();
    ctx.moveTo(32, 0);
    ctx.lineTo(58, -24);
    ctx.lineTo(50, 0);
    ctx.lineTo(58, 24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Body
    ctx.beginPath();
    ctx.ellipse(-6, 0, 44, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Dorsal & belly gold accents
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.moveTo(-20, -24);
    ctx.quadraticCurveTo(2, -44, 20, -18);
    ctx.closePath();
    ctx.fill();
    // Scales
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2.5;
    for (const sx of [-6, 8, 20]) {
      ctx.beginPath();
      ctx.arc(sx, 0, 10, -0.9, 0.9);
      ctx.stroke();
    }
    // Eye
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-30, -5, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(-31, -5, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (index === 4) {
    // GÀ (Golden Rooster)
    // Tail plumes
    ctx.fillStyle = '#B45309';
    ctx.beginPath();
    ctx.ellipse(32, -8, 18, 28, 0.55, 0, Math.PI * 2);
    ctx.fill();
    // Body
    ctx.fillStyle = '#F59E0B';
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(2, 16, 34, 24, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Neck & head
    ctx.beginPath();
    ctx.arc(-20, -16, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Ruby comb
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.arc(-26, -34, 7, 0, Math.PI * 2);
    ctx.arc(-16, -36, 7.5, 0, Math.PI * 2);
    ctx.arc(-7, -32, 6, 0, Math.PI * 2);
    ctx.fill();
    // Beak
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.moveTo(-36, -18);
    ctx.lineTo(-52, -12);
    ctx.lineTo(-35, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Eye
    ctx.fillStyle = '#18181B';
    ctx.beginPath();
    ctx.arc(-24, -18, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // NAI (Golden-Sienna Stag)
    // Antlers
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 12, -24);
      ctx.lineTo(side * 26, -50);
      ctx.moveTo(side * 20, -39);
      ctx.lineTo(side * 36, -42);
      ctx.moveTo(side * 17, -34);
      ctx.lineTo(side * 8, -48);
      ctx.stroke();
    }
    // Ears
    ctx.fillStyle = '#B45309';
    ctx.beginPath();
    ctx.ellipse(-28, -14, 13, 7, -0.4, 0, Math.PI * 2);
    ctx.ellipse(28, -14, 13, 7, 0.4, 0, Math.PI * 2);
    ctx.fill();
    // Head
    ctx.fillStyle = '#D97706';
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 6, 26, 32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Snout
    ctx.fillStyle = '#FEF3C7';
    ctx.beginPath();
    ctx.ellipse(0, 22, 13, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#451A03';
    ctx.beginPath();
    ctx.ellipse(0, 19, 6, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Eyes
    ctx.fillStyle = '#18181B';
    ctx.beginPath();
    ctx.arc(-11, 0, 4, 0, Math.PI * 2);
    ctx.arc(11, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Returns 6 cached Bầu Cua face CanvasTextures for indices 0..5:
 * [0: Bầu, 1: Cua, 2: Tôm, 3: Cá, 4: Gà, 5: Nai]
 */
export function getBauCuaFaceTextures(): CanvasTexture[] {
  return BAUCUA_SYMBOLS.map((meta) => {
    const key = `dice:baucua:${meta.index}`;
    let tex = textureCache.get(key);
    if (!tex) {
      const size = 256;
      const canvas = createCanvas(size, size);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        // Festive parchment background
        ctx.fillStyle = '#FDF6E3';
        ctx.fillRect(0, 0, size, size);

        // Outer gold border
        drawRoundedRect(ctx, 10, 10, size - 20, size - 20, 24);
        ctx.fillStyle = meta.bgTint;
        ctx.fill();
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#D97706';
        ctx.stroke();

        // Inner hairline accent
        drawRoundedRect(ctx, 20, 20, size - 40, size - 40, 16);
        ctx.lineWidth = 2;
        ctx.strokeStyle = `${meta.accent}55`;
        ctx.stroke();

        // Crisp vector artwork
        drawBauCuaArtwork(ctx, meta.index);

        // Vietnamese label ribbon at bottom
        drawRoundedRect(ctx, 44, 186, size - 88, 42, 14);
        ctx.fillStyle = meta.accent;
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 28px "Be Vietnam Pro", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(meta.label, size / 2, 208);
      }
      tex = finalizeTexture(key, canvas, { srgb: true });
    }
    return tex;
  });
}

export function getMiniCardTexture(
  rank: string,
  suit: '♠' | '♥' | '♦' | '♣',
  faceDown = false,
): CanvasTexture {
  const key = faceDown ? 'minicard:back' : `minicard:${rank}:${suit}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const w = 128;
  const h = 180;
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    if (faceDown) {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#881337');
      grad.addColorStop(0.5, '#BE123C');
      grad.addColorStop(1, '#4C0519');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      drawRoundedRect(ctx, 9, 9, w - 18, h - 18, 10);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#FDE68A';
      ctx.stroke();

      // Gold diamond centerpiece
      ctx.fillStyle = '#FDE68A';
      ctx.beginPath();
      ctx.moveTo(w / 2, h / 2 - 22);
      ctx.lineTo(w / 2 + 16, h / 2);
      ctx.lineTo(w / 2, h / 2 + 22);
      ctx.lineTo(w / 2 - 16, h / 2);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = '#FFFDF9';
      ctx.fillRect(0, 0, w, h);
      drawRoundedRect(ctx, 6, 6, w - 12, h - 12, 10);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#E2C98A';
      ctx.stroke();

      const isRed = suit === '♥' || suit === '♦';
      ctx.fillStyle = isRed ? '#DC2626' : '#18181B';
      ctx.font = '800 26px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(rank, 14, 14);
      ctx.font = '700 22px system-ui, sans-serif';
      ctx.fillText(suit, 15, 42);

      ctx.font = '700 58px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(suit, w / 2, h / 2 + 6);
    }
  }
  return finalizeTexture(key, canvas, { srgb: true });
}

export function getSoftParticleTexture(): CanvasTexture {
  const key = 'particle:bokeh';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 64;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.72)');
    grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.14)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  return finalizeTexture(key, canvas, { srgb: true });
}

export function getDiscLabelTexture(
  label: string,
  bgHex: string,
  fgHex: string,
  rimHex: string,
): CanvasTexture {
  const key = `disclabel:${label}:${bgHex}:${fgHex}:${rimHex}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 128;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, size, size);

    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 54, 0, Math.PI * 2);
    ctx.lineWidth = 5;
    ctx.strokeStyle = rimHex;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 46, 0, Math.PI * 2);
    ctx.lineWidth = 2;
    ctx.strokeStyle = `${fgHex}55`;
    ctx.stroke();

    ctx.fillStyle = fgHex;
    ctx.font = `800 ${label.length > 2 ? 32 : 46}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, size / 2, size / 2 + 2);
  }
  return finalizeTexture(key, canvas, { srgb: true });
}

/**
 * Explicitly disposes every cached procedural CanvasTexture and resets the cache.
 */
export function disposeProceduralTextureCache(): void {
  for (const tex of textureCache.values()) {
    tex.dispose();
  }
  textureCache.clear();
}
