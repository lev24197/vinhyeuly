export interface VictoryMemoryCardOptions {
  coupleTitle: string;
  rankTitle: string;
  rankEmoji: string;
  coupleLevel: number;
  totalMatches: number;
  winRate: number;
  favoriteGameName: string;
  loveDays: number | null;
  petSummary?: string | null;
  tournamentsWon?: number;
  dateStamp?: string;
}

export const MEMORY_CARD_WIDTH = 1080;
export const MEMORY_CARD_HEIGHT = 600;

export function formatMemoryCardDateStamp(date: Date = new Date()): string {
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const y = date.getFullYear();
  return `${d}/${m}/${y}`;
}

export function buildMemoryCardFilename(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `the-ky-niem-goc-game-hai-dua-${y}-${m}-${d}.png`;
}

function truncateText(text: string, maxChars: number): string {
  const clean = text.trim();
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, Math.max(1, maxChars - 1))}…`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawDecorativeHeart(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  fillStyle: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(size / 20, size / 20);
  ctx.fillStyle = fillStyle;
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.bezierCurveTo(-12, 0, -12, -10, -5, -10);
  ctx.bezierCurveTo(-1.8, -10, 0, -7.2, 0, -5);
  ctx.bezierCurveTo(0, -7.2, 1.8, -10, 5, -10);
  ctx.bezierCurveTo(12, -10, 12, 0, 0, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Pure Canvas 2D renderer generating a 1080×600 romantic Couple Memory Postcard PNG Data URL.
 * Zero external assets or network requests — works 100% offline in PWA mode.
 */
export function renderVictoryMemoryCardDataUrl(
  opts: VictoryMemoryCardOptions
): string | null {
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = MEMORY_CARD_WIDTH;
  canvas.height = MEMORY_CARD_HEIGHT;

  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return null;

  const W = MEMORY_CARD_WIDTH;
  const H = MEMORY_CARD_HEIGHT;

  // 1. Rich Twilight-Sakura Romantic Gradient Backdrop
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#1E1033');
  bg.addColorStop(0.48, '#4C184D');
  bg.addColorStop(1, '#9D174D');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Warm soft bokeh orbs (pure solid alpha fills)
  const orbs = [
    { x: 140, y: 110, r: 150, color: 'rgba(251, 113, 133, 0.14)' },
    { x: 940, y: 120, r: 170, color: 'rgba(251, 191, 36, 0.13)' },
    { x: 540, y: 540, r: 240, color: 'rgba(244, 114, 182, 0.15)' },
    { x: 960, y: 500, r: 130, color: 'rgba(129, 140, 248, 0.12)' },
  ];
  for (const orb of orbs) {
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, orb.r, 0, Math.PI * 2);
    ctx.fillStyle = orb.color;
    ctx.fill();
  }

  // Twinkling decorative stars & subtle hearts
  const sparkles = [
    [92, 92, 4],
    [168, 224, 3],
    [986, 84, 4],
    [932, 232, 3],
    [220, 492, 3],
    [872, 512, 4],
  ];
  ctx.fillStyle = 'rgba(254, 240, 138, 0.65)';
  for (const [sx, sy, sr] of sparkles) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Ornate Double Champagne-Gold Postcard Border
  drawRoundedRect(ctx, 22, 22, W - 44, H - 44, 32);
  ctx.strokeStyle = '#FCD34D';
  ctx.lineWidth = 4;
  ctx.stroke();

  drawRoundedRect(ctx, 36, 36, W - 72, H - 72, 24);
  ctx.strokeStyle = 'rgba(254, 243, 199, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([8, 6]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Corner Hearts
  drawDecorativeHeart(ctx, 64, 64, 18, '#FDA4AF');
  drawDecorativeHeart(ctx, W - 64, 64, 18, '#FDE047');
  drawDecorativeHeart(ctx, 64, H - 64, 16, '#FDE047');
  drawDecorativeHeart(ctx, W - 64, H - 64, 16, '#FDA4AF');

  // 3. Top Header Ribbon + Date Stamp
  const dateLabel = opts.dateStamp?.trim() || formatMemoryCardDateStamp();
  drawRoundedRect(ctx, 98, 56, 454, 38, 19);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = '#FEF3C7';
  ctx.font = '800 16px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('GÓC GAME HAI ĐỨA  ·  THẺ KỶ NIỆM ĐÔI TA', 118, 76);

  drawRoundedRect(ctx, W - 266, 56, 168, 38, 19);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
  ctx.fill();
  ctx.fillStyle = '#FDE68A';
  ctx.font = '800 16px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`📅 ${dateLabel}`, W - 182, 76);

  // 4. Center Hero: Couple Title + Rank Badge + Love Counter
  const coupleLabel = truncateText(opts.coupleTitle || 'Hai Đứa Mình', 30);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 50px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(coupleLabel, W / 2, 164);

  // Couple Rank Pill
  const safeLevel = Math.max(1, Math.floor(Number(opts.coupleLevel) || 1));
  const rankText = `${opts.rankEmoji || '💖'} ${truncateText(opts.rankTitle || 'Tình Yêu Ngọt Ngào', 28)}  ·  Lv.${safeLevel}`;
  drawRoundedRect(ctx, W / 2 - 260, 210, 520, 48, 24);
  const rankGrad = ctx.createLinearGradient(W / 2 - 260, 210, W / 2 + 260, 258);
  rankGrad.addColorStop(0, '#F43F5E');
  rankGrad.addColorStop(0.5, '#EC4899');
  rankGrad.addColorStop(1, '#F59E0B');
  ctx.fillStyle = rankGrad;
  ctx.fill();
  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 22px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(rankText, W / 2, 235);

  // Love Counter Subtitle
  const loveLine =
    typeof opts.loveDays === 'number' && opts.loveDays > 0
      ? `💕 Đã đồng hành bên nhau ${opts.loveDays.toLocaleString('vi-VN')} ngày ngọt ngào 💕`
      : '✨ Bộ Sưu Tập 50 Trò Chơi Lãng Mạn Dành Riêng Cho Hai Đứa ✨';
  ctx.fillStyle = '#FBCFE8';
  ctx.font = '700 20px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText(loveLine, W / 2, 294);

  // 5. Four Crisp Stat Cards
  const safeMatches = Math.max(0, Math.floor(Number(opts.totalMatches) || 0));
  const safeWinRate = Math.max(0, Math.min(100, Math.round(Number(opts.winRate) || 0)));
  const favGame = truncateText(opts.favoriteGameName || 'Đang khám phá', 18);
  const fourthLabel = opts.petSummary ? 'THÚ CƯNG ĐÔI' : 'CÚP HAI ĐỨA';
  const fourthValue = opts.petSummary
    ? truncateText(opts.petSummary, 18)
    : `🏆 ${Math.max(0, Math.floor(Number(opts.tournamentsWon) || 0))} Cúp`;

  const statCards = [
    { label: 'TỔNG VÁN CHƠI', value: `${safeMatches} ván`, accent: '#FDA4AF' },
    { label: 'TỈ LỆ THẮNG', value: `${safeWinRate}%`, accent: '#FDE047' },
    { label: 'TRÒ YÊU THÍCH', value: favGame, accent: '#7DD3FC' },
    { label: fourthLabel, value: fourthValue, accent: '#C4B5FD' },
  ];

  const cardW = 216;
  const cardH = 132;
  const gap = 22;
  const totalRowW = statCards.length * cardW + (statCards.length - 1) * gap;
  const startX = (W - totalRowW) / 2;
  const startY = 342;

  statCards.forEach((card, idx) => {
    const cx = startX + idx * (cardW + gap);
    drawRoundedRect(ctx, cx, startY, cardW, cardH, 22);
    ctx.fillStyle = 'rgba(15, 10, 30, 0.56)';
    ctx.fill();
    ctx.strokeStyle = card.accent;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Accent bar at top of card
    drawRoundedRect(ctx, cx + 26, startY + 14, cardW - 52, 5, 3);
    ctx.fillStyle = card.accent;
    ctx.fill();

    // Label
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '800 13px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(card.label, cx + cardW / 2, startY + 46, cardW - 24);

    // Value
    ctx.fillStyle = '#FFFFFF';
    const fontSize = card.value.length > 11 ? 21 : 28;
    ctx.font = `900 ${fontSize}px system-ui, -apple-system, Segoe UI, sans-serif`;
    ctx.fillText(card.value, cx + cardW / 2, startY + 92, cardW - 24);
  });

  // 6. Footer Signature
  ctx.fillStyle = 'rgba(254, 243, 199, 0.85)';
  ctx.font = '700 16px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    '♥ Lưu giữ từng tiếng cười & chiến thắng đáng yêu cùng Góc Game Hai Đứa ♥',
    W / 2,
    H - 58
  );

  try {
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

export function downloadVictoryMemoryCardPng(opts: VictoryMemoryCardOptions): {
  ok: boolean;
  dataUrl: string | null;
  filename: string;
} {
  const filename = buildMemoryCardFilename();
  const dataUrl = renderVictoryMemoryCardDataUrl(opts);
  if (!dataUrl || typeof document === 'undefined') {
    return { ok: false, dataUrl: null, filename };
  }

  try {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return { ok: true, dataUrl, filename };
  } catch {
    return { ok: false, dataUrl, filename };
  }
}
