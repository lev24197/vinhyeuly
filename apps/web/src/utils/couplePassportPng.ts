import { getAvatarById } from '@couple-games/shared';
import { getAvatarFrameById, loadSelectedAvatarFrame } from './avatarFrames';
import { loadBucketList } from './bucketListStore';
import { PET_SPECIES_LIST, loadCouplePet } from './couplePetStore';
import { getCoupleRankInfo, loadCoupleProgress } from './coupleProgress';
import { computeLoveStats, loadLoveMemory } from './loveMemory';
import { getScoreboardSummary, loadScoreboard } from './scoreboard';

export type PassportThemeStyle = 'peach' | 'midnight' | 'sunset';

export interface PassportStyleMeta {
  id: PassportThemeStyle;
  emoji: string;
  label: string;
}

export const PASSPORT_STYLES: readonly PassportStyleMeta[] = [
  { id: 'peach', emoji: '🌸', label: 'Hồng Đào' },
  { id: 'midnight', emoji: '🌌', label: 'Đêm Sao' },
  { id: 'sunset', emoji: '🌅', label: 'Hoàng Hôn' },
] as const;

export const PASSPORT_WIDTH = 1080;
export const PASSPORT_HEIGHT = 600;
export const PASSPORT_EDITION_LABEL = 'Góc Game Hai Đứa · 100 Games';
export const PASSPORT_MAX_NAME_CHARS = 22;

function isStrictTofuCodePoint(cp: number): boolean {
  return (
    (cp >= 0x1f000 && cp <= 0x1f0ce) ||
    (cp >= 0x1f9c0 && cp <= 0x1f9ff) ||
    cp >= 0x1fa00
  );
}

/**
 * Strips strict-tofu emoji codepoints on Canvas text so exported PNGs render cleanly
 * without blank tofu boxes on iOS Safari & Desktop browsers.
 */
export function sanitizePassportCanvasText(text: string): string {
  if (!text) return '';
  let out = '';
  let prevStripped = false;
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp === undefined) continue;
    if (isStrictTofuCodePoint(cp)) {
      prevStripped = true;
      continue;
    }
    if (prevStripped && (cp === 0xfe0f || cp === 0xfe0e || cp === 0x200d)) {
      continue;
    }
    prevStripped = false;
    out += ch;
  }
  return out.replace(/\s{2,}/g, ' ').trim();
}

/**
 * Codepoint-safe Vietnamese nickname truncation with ellipsis (max 22 chars by default).
 */
export function truncatePassportName(
  name: string,
  maxChars: number = PASSPORT_MAX_NAME_CHARS,
): string {
  const clean = sanitizePassportCanvasText(name);
  const chars = Array.from(clean);
  if (chars.length <= maxChars) return clean;
  const limit = Math.max(1, maxChars - 1);
  return `${chars.slice(0, limit).join('').trimEnd()}…`;
}

function toSafeNonNegInt(value: unknown, fallback = 0): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.floor(num));
}

export interface CouplePassportTopGame {
  gameId: string;
  gameName: string;
  playCount: number;
}

export interface CouplePassportData {
  partnerA: string;
  partnerB: string;
  avatarA: { emoji: string; color: string; bgColor: string };
  avatarB: { emoji: string; color: string; bgColor: string };
  frameName: string;
  frameEmoji: string;
  frameSwatchColor: string;
  daysTogether: number | null;
  loveLevel: number;
  loveRankTitle: string;
  loveXp: number;
  unlockedBadges: number;
  totalBadges: number;
  totalMatches: number;
  petLabel: string;
  bucketCompleted: number;
  bucketTotal: number;
  topGames: CouplePassportTopGame[];
  passportNumber: string;
  issuedDate: string;
  style: PassportThemeStyle;
}

export interface CollectPassportInput {
  playerName: string;
  avatarId: string;
  style?: PassportThemeStyle;
  now?: Date;
}

function readLegacyLoveCounterStartDate(): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem('gg2d_love_counter_v1');
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { startDate?: unknown };
    return typeof parsed?.startDate === 'string' ? parsed.startDate : null;
  } catch {
    return null;
  }
}

export function formatPassportDateVn(now: Date = new Date()): string {
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatPassportDaysLabel(daysTogether: number | null): string {
  if (daysTogether === null || !Number.isFinite(daysTogether) || daysTogether < 1) {
    return 'Đang viết tiếp hành trình 💕';
  }
  return `${daysTogether.toLocaleString('vi-VN')} Ngày Bên Nhau 💕`;
}

export function formatPassportBadgeRatio(unlocked: number, total: number): string {
  const safeTotal = Number.isFinite(total) ? Math.max(1, Math.floor(total)) : 100;
  const safeUnlocked = Number.isFinite(unlocked)
    ? Math.max(0, Math.min(safeTotal, Math.floor(unlocked)))
    : 0;
  return `${safeUnlocked}/${safeTotal}`;
}

export function collectCouplePassportData({
  playerName,
  avatarId,
  style = 'peach',
  now = new Date(),
}: CollectPassportInput): CouplePassportData {
  const memory = loadLoveMemory();
  const startDate = memory.startDate ?? readLegacyLoveCounterStartDate();
  const loveStats = computeLoveStats(startDate, now);

  const partnerA =
    truncatePassportName(playerName || memory.partnerA || 'Anh Vinh', PASSPORT_MAX_NAME_CHARS) ||
    'Anh Vinh';
  const partnerB =
    truncatePassportName(memory.partnerB || 'Người Thương', PASSPORT_MAX_NAME_CHARS) ||
    'Người Thương';

  const avA = getAvatarById(avatarId);
  const avB = getAvatarById(avatarId === 'bunny' ? 'bear' : 'bunny');

  const frame = getAvatarFrameById(loadSelectedAvatarFrame());

  const sb = loadScoreboard();
  const summary = getScoreboardSummary(sb);
  const progress = loadCoupleProgress(now);
  const rank = getCoupleRankInfo(progress.xp);

  const pet = loadCouplePet();
  const petSpecies = PET_SPECIES_LIST.find((s) => s.id === pet.species) ?? PET_SPECIES_LIST[0];
  const petLabel = pet.adopted
    ? sanitizePassportCanvasText(`${petSpecies.emoji} ${pet.name} · Lv.${pet.level}`)
    : '🥚 Chưa nhận nuôi';

  const bucketItems = loadBucketList();
  const bucketCompleted = bucketItems.filter((item) => item.completed).length;

  const topGames: CouplePassportTopGame[] = summary.games.slice(0, 3).map((g) => ({
    gameId: g.gameId,
    gameName: sanitizePassportCanvasText(g.gameName) || g.gameId,
    playCount: g.playCount,
  }));

  const codeSeed = (partnerA.length * 37 + partnerB.length * 19 + summary.totalMatches * 7 + rank.level * 13) % 9000 + 1000;

  return {
    partnerA,
    partnerB,
    avatarA: { emoji: avA.emoji, color: avA.color, bgColor: avA.bgColor },
    avatarB: { emoji: avB.emoji, color: avB.color, bgColor: avB.bgColor },
    frameName: frame.name,
    frameEmoji: frame.emoji,
    frameSwatchColor: frame.swatchColor,
    daysTogether: loveStats ? loveStats.daysTogether : null,
    loveLevel: rank.level,
    loveRankTitle: rank.title,
    loveXp: progress.xp,
    unlockedBadges: summary.unlockedAchievementCount,
    totalBadges: summary.achievements.length,
    totalMatches: summary.totalMatches,
    petLabel,
    bucketCompleted,
    bucketTotal: bucketItems.length,
    topGames,
    passportNumber: `GG2D-${now.getFullYear()}-${codeSeed}`,
    issuedDate: formatPassportDateVn(now),
    style,
  };
}

/** Safari-safe rounded rectangle path (ZERO ctx.roundRect dependency). */
function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, w * 0.5, h * 0.5));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function truncateCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  const clean = sanitizePassportCanvasText(text);
  if (ctx.measureText(clean).width <= maxWidth) return clean;
  const chars = Array.from(clean);
  while (chars.length > 1 && ctx.measureText(`${chars.join('').trimEnd()}…`).width > maxWidth) {
    chars.pop();
  }
  return `${chars.join('').trimEnd()}…`;
}

interface PassportPalette {
  bgStart: string;
  bgMid: string;
  bgEnd: string;
  headerBg: string;
  cardBg: string;
  cardBorder: string;
  ink: string;
  mutedInk: string;
  gold: string;
  accent: string;
  pillBg: string;
  pillInk: string;
}

const PASSPORT_PALETTES: Record<PassportThemeStyle, PassportPalette> = {
  peach: {
    bgStart: '#FFF6F0',
    bgMid: '#FFEAEF',
    bgEnd: '#FFF1E0',
    headerBg: '#9F1239',
    cardBg: '#FFFFFF',
    cardBorder: '#FDA4AF',
    ink: '#2D1B2E',
    mutedInk: '#6B4E62',
    gold: '#D97706',
    accent: '#E11D48',
    pillBg: '#FFE4E6',
    pillInk: '#9F1239',
  },
  midnight: {
    bgStart: '#140D28',
    bgMid: '#231545',
    bgEnd: '#10223A',
    headerBg: '#3B1266',
    cardBg: '#1F173B',
    cardBorder: '#8B5CF6',
    ink: '#F8F4FF',
    mutedInk: '#C4B5FD',
    gold: '#FACC15',
    accent: '#F472B6',
    pillBg: '#31205A',
    pillInk: '#FEF08A',
  },
  sunset: {
    bgStart: '#FFF7ED',
    bgMid: '#FFEDD5',
    bgEnd: '#FFE4E6',
    headerBg: '#9A3412',
    cardBg: '#FFFFFF',
    cardBorder: '#FDBA74',
    ink: '#2E1610',
    mutedInk: '#7C4A38',
    gold: '#D97706',
    accent: '#EA580C',
    pillBg: '#FFEDD5',
    pillInk: '#9A3412',
  },
};

/**
 * Pure offline Canvas 2D renderer generating a 1080x600 Couple Gaming Passport PNG data URL.
 * Zero external URLs, zero blur filters, and Safari-safe quadratic corner arcs.
 */
export function renderCouplePassportPngDataUrl(data: CouplePassportData): string {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = PASSPORT_WIDTH;
  canvas.height = PASSPORT_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const pal = PASSPORT_PALETTES[data.style] ?? PASSPORT_PALETTES.peach;
  const fontStack = '"Be Vietnam Pro", "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';

  // 1. Soft Luxury Passport Gradient Background
  const bgGrad = ctx.createLinearGradient(0, 0, PASSPORT_WIDTH, PASSPORT_HEIGHT);
  bgGrad.addColorStop(0, pal.bgStart);
  bgGrad.addColorStop(0.55, pal.bgMid);
  bgGrad.addColorStop(1, pal.bgEnd);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, PASSPORT_WIDTH, PASSPORT_HEIGHT);

  // Subtle decorative ambient circles (pure flat alpha fills)
  ctx.save();
  ctx.globalAlpha = data.style === 'midnight' ? 0.16 : 0.22;
  ctx.fillStyle = pal.accent;
  ctx.beginPath();
  ctx.arc(1020, 90, 140, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pal.gold;
  ctx.beginPath();
  ctx.arc(80, 560, 130, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. Outer Passport Security Frame + Inner Dashed Guilloché Line
  traceRoundedRect(ctx, 18, 18, PASSPORT_WIDTH - 36, PASSPORT_HEIGHT - 36, 28);
  ctx.lineWidth = 4;
  ctx.strokeStyle = pal.gold;
  ctx.stroke();

  ctx.save();
  ctx.setLineDash([8, 6]);
  traceRoundedRect(ctx, 28, 28, PASSPORT_WIDTH - 56, PASSPORT_HEIGHT - 56, 22);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = pal.cardBorder;
  ctx.stroke();
  ctx.restore();

  // 3. Top Official Passport Header Ribbon
  traceRoundedRect(ctx, 40, 40, PASSPORT_WIDTH - 80, 72, 18);
  ctx.fillStyle = pal.headerBg;
  ctx.fill();

  ctx.fillStyle = '#FEF08A';
  ctx.font = `900 24px ${fontStack}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('🎫 HỘ CHIẾU TÌNH YÊU · GÓC GAME HAI ĐỨA', 66, 76);

  ctx.fillStyle = '#FFE4E6';
  ctx.font = `700 15px ${fontStack}`;
  ctx.textAlign = 'right';
  const safePassportNum = sanitizePassportCanvasText(data.passportNumber) || 'GG2D-2026-1000';
  const safeIssuedDate = sanitizePassportCanvasText(data.issuedDate) || formatPassportDateVn();
  ctx.fillText(`SỐ: ${safePassportNum}   |   ${safeIssuedDate}`, PASSPORT_WIDTH - 66, 76);

  // 4. Left Identity Card (Avatars + Active Frame + Couple Names + Days + Rank)
  traceRoundedRect(ctx, 44, 130, 448, 308, 22);
  ctx.fillStyle = pal.cardBg;
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = pal.cardBorder;
  ctx.stroke();

  // Draw Partner A & Partner B avatars with active Avatar Frame ring
  const drawFramedAvatar = (
    cx: number,
    cy: number,
    av: { emoji: string; bgColor: string },
    ringColor: string,
    fallbackEmoji: string,
  ) => {
    ctx.beginPath();
    ctx.arc(cx, cy, 50, 0, Math.PI * 2);
    ctx.fillStyle = ringColor;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, 43, 0, Math.PI * 2);
    ctx.fillStyle = av.bgColor;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    ctx.font = `44px ${fontStack}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const safeEmoji = sanitizePassportCanvasText(av.emoji) || fallbackEmoji;
    ctx.fillText(safeEmoji, cx, cy + 3);
  };

  drawFramedAvatar(188, 206, data.avatarA, data.frameSwatchColor, '🐻');
  drawFramedAvatar(348, 206, data.avatarB, data.frameSwatchColor, '🐰');

  // Heart connector between avatars
  ctx.beginPath();
  ctx.arc(268, 206, 22, 0, Math.PI * 2);
  ctx.fillStyle = pal.accent;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#FEF08A';
  ctx.stroke();
  ctx.font = `20px ${fontStack}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('💕', 268, 208);

  // Couple Names (each clamped to <= 22 chars with ellipsis & strict-tofu stripped)
  const safePartnerA =
    truncatePassportName(data.partnerA || 'Anh Vinh', PASSPORT_MAX_NAME_CHARS) || 'Anh Vinh';
  const safePartnerB =
    truncatePassportName(data.partnerB || 'Người Thương', PASSPORT_MAX_NAME_CHARS) || 'Người Thương';
  ctx.fillStyle = pal.ink;
  ctx.font = `900 28px ${fontStack}`;
  ctx.textAlign = 'center';
  const coupleLine = truncateCanvasText(ctx, `${safePartnerA}  ♥  ${safePartnerB}`, 408);
  ctx.fillText(coupleLine, 268, 290, 412);

  // Days Together Pill
  traceRoundedRect(ctx, 74, 314, 388, 42, 21);
  ctx.fillStyle = pal.pillBg;
  ctx.fill();
  ctx.fillStyle = pal.pillInk;
  ctx.font = `800 18px ${fontStack}`;
  ctx.fillText(truncateCanvasText(ctx, formatPassportDaysLabel(data.daysTogether), 360), 268, 336, 364);

  // Rank + Level + Frame Footer
  const safeLoveLevel = Math.max(1, toSafeNonNegInt(data.loveLevel, 1));
  const safeLoveXp = toSafeNonNegInt(data.loveXp, 0);
  const safeRankTitle = sanitizePassportCanvasText(data.loveRankTitle) || 'Tình Yêu Ngọt Ngào';
  const safeFrameEmoji = sanitizePassportCanvasText(data.frameEmoji) || '✨';
  const safeFrameName = sanitizePassportCanvasText(data.frameName) || 'Khung Mặc Định';
  ctx.fillStyle = pal.mutedInk;
  ctx.font = `700 15px ${fontStack}`;
  ctx.fillText(
    truncateCanvasText(
      ctx,
      `💖 Lv.${safeLoveLevel} · ${safeRankTitle} (${safeLoveXp.toLocaleString('vi-VN')} XP)`,
      412,
    ),
    268,
    384,
    416,
  );
  ctx.font = `700 13.5px ${fontStack}`;
  ctx.fillText(
    truncateCanvasText(ctx, `${safeFrameEmoji} ${safeFrameName}`, 412),
    268,
    412,
    416,
  );

  // 5. Right 2x2 Official Visa Stat Cards
  const safeTotalMatches = toSafeNonNegInt(data.totalMatches, 0);
  const safeBucketCompleted = toSafeNonNegInt(data.bucketCompleted, 0);
  const safeBucketTotal = Math.max(safeBucketCompleted, toSafeNonNegInt(data.bucketTotal, 0));
  const safePetLabel = sanitizePassportCanvasText(data.petLabel) || '🥚 Chưa nhận nuôi';
  const statBoxes = [
    {
      x: 514,
      y: 130,
      icon: '🏆',
      label: 'HUY HIỆU ĐÔI TA',
      value: formatPassportBadgeRatio(data.unlockedBadges, data.totalBadges),
      sub: '100 Huy Hiệu Century',
    },
    {
      x: 784,
      y: 130,
      icon: '🎮',
      label: 'TỔNG SỐ VÁN CHƠI',
      value: `${safeTotalMatches.toLocaleString('vi-VN')} ván`,
      sub: 'Kỷ niệm bên nhau',
    },
    {
      x: 514,
      y: 292,
      icon: '🐾',
      label: 'THÚ CƯNG ĐỒNG HÀNH',
      value: safePetLabel,
      sub: 'Chăm sóc mỗi ngày',
    },
    {
      x: 784,
      y: 292,
      icon: '🗺️',
      label: 'ƯỚC MƠ ĐÃ CHINH PHỤC',
      value: `${safeBucketCompleted}/${safeBucketTotal}`,
      sub: 'Couple Bucket List',
    },
  ];

  for (const box of statBoxes) {
    traceRoundedRect(ctx, box.x, box.y, 252, 146, 20);
    ctx.fillStyle = pal.cardBg;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = pal.cardBorder;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = pal.mutedInk;
    ctx.font = `800 13px ${fontStack}`;
    ctx.fillText(`${box.icon} ${box.label}`, box.x + 18, box.y + 34);

    ctx.fillStyle = pal.ink;
    ctx.font = `900 24px ${fontStack}`;
    ctx.fillText(truncateCanvasText(ctx, box.value, 216), box.x + 18, box.y + 82);

    ctx.fillStyle = pal.accent;
    ctx.font = `700 13.5px ${fontStack}`;
    ctx.fillText(box.sub, box.x + 18, box.y + 118);
  }

  // 6. Bottom Visa Strip: Top 3 Most-Played Games
  traceRoundedRect(ctx, 44, 452, PASSPORT_WIDTH - 88, 94, 20);
  ctx.fillStyle = pal.cardBg;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = pal.cardBorder;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = pal.gold;
  ctx.font = `900 14px ${fontStack}`;
  ctx.fillText('🌟 TOP 3 TRÒ CHƠI YÊU THÍCH NHẤT CỦA HAI ĐỨA', 68, 478);

  if (data.topGames.length === 0) {
    ctx.fillStyle = pal.mutedInk;
    ctx.font = `700 16px ${fontStack}`;
    ctx.fillText(
      'Hãy chơi những ván đầu tiên để khắc dấu kỷ niệm vào Hộ Chiếu Tình Yêu nhé! ✨',
      68,
      516,
    );
  } else {
    const medals = ['🥇', '🥈', '🥉'];
    data.topGames.slice(0, 3).forEach((game, idx) => {
      const gx = 68 + idx * 314;
      const safeName = sanitizePassportCanvasText(game.gameName) || game.gameId;
      const safePlays = toSafeNonNegInt(game.playCount, 0);
      traceRoundedRect(ctx, gx, 496, 298, 36, 12);
      ctx.fillStyle = pal.pillBg;
      ctx.fill();
      ctx.fillStyle = pal.pillInk;
      ctx.font = `800 15px ${fontStack}`;
      ctx.fillText(
        truncateCanvasText(ctx, `${medals[idx]} ${safeName} (${safePlays} ván)`, 274),
        gx + 14,
        515,
      );
    });
  }

  // 7. Official Edition Footer Stamp
  ctx.fillStyle = pal.mutedInk;
  ctx.font = `800 12px ${fontStack}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    `♥ ${PASSPORT_EDITION_LABEL} · Hộ Chiếu Tình Yêu Chính Thức ♥`,
    PASSPORT_WIDTH / 2,
    561,
  );

  // 8. Official Tilted Golden Circular Stamp ("CẶP ĐÔI CHÍNH THỨC")
  ctx.save();
  ctx.translate(454, 166);
  ctx.rotate(-0.19);
  ctx.globalAlpha = 0.9;

  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = pal.gold;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 48, 0, Math.PI * 2);
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = pal.gold;
  ctx.stroke();

  ctx.fillStyle = pal.gold;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 11px ${fontStack}`;
  ctx.fillText('★ CHỨNG NHẬN ★', 0, -18);
  ctx.font = `900 13px ${fontStack}`;
  ctx.fillText('CẶP ĐÔI', 0, 0);
  ctx.fillText('CHÍNH THỨC', 0, 16);
  ctx.restore();

  try {
    return canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}

export function downloadCouplePassportPng(data: CouplePassportData): {
  ok: boolean;
  filename: string;
} {
  const filename = `ho-chieu-tinh-yeu-${data.passportNumber.toLowerCase()}.png`;
  const dataUrl = renderCouplePassportPngDataUrl(data);
  if (!dataUrl || typeof document === 'undefined') {
    return { ok: false, filename };
  }

  try {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return { ok: true, filename };
  } catch {
    return { ok: false, filename };
  }
}
