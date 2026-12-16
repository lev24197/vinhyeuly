import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_BUCKET_ITEMS, toggleBucketItem } from '../bucketListStore';
import { adoptCouplePet } from '../couplePetStore';
import { saveSelectedAvatarFrame } from '../avatarFrames';
import { saveLoveMemory } from '../loveMemory';
import { recordMatchResult, resetScoreboard } from '../scoreboard';
import {
  PASSPORT_EDITION_LABEL,
  PASSPORT_HEIGHT,
  PASSPORT_MAX_NAME_CHARS,
  PASSPORT_STYLES,
  PASSPORT_WIDTH,
  collectCouplePassportData,
  downloadCouplePassportPng,
  formatPassportBadgeRatio,
  formatPassportDaysLabel,
  renderCouplePassportPngDataUrl,
  sanitizePassportCanvasText,
  truncatePassportName,
  type CouplePassportData,
} from '../couplePassportPng';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

function hasStrictTofu(text: string): boolean {
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp === undefined) continue;
    if (
      (cp >= 0x1f000 && cp <= 0x1f0ce) ||
      (cp >= 0x1f9c0 && cp <= 0x1f9ff) ||
      cp >= 0x1fa00
    ) {
      return true;
    }
  }
  return false;
}

function hasLoneSurrogate(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = text.charCodeAt(i + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return true;
      i++;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return true;
    }
  }
  return false;
}

function installMockPassportDocument() {
  const drawnTexts: string[] = [];
  let roundRectCalled = false;
  let maxShadowBlur = 0;
  let currentShadowBlur = 0;
  let downloadClicked = false;
  let lastDownloadFilename = '';

  const gradient = {
    addColorStop: vi.fn(),
  };

  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    get shadowBlur() {
      return currentShadowBlur;
    },
    set shadowBlur(v: number) {
      currentShadowBlur = v;
      if (v > maxShadowBlur) maxShadowBlur = v;
    },
    createLinearGradient: vi.fn(() => gradient),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    setLineDash: vi.fn(),
    measureText: vi.fn((t: string) => ({ width: Array.from(t).length * 9 })),
    fillText: vi.fn((text: string) => {
      drawnTexts.push(String(text));
    }),
    roundRect: vi.fn(() => {
      roundRectCalled = true;
      throw new Error('ctx.roundRect is banned for iOS 15 Safari compatibility');
    }),
  };

  const mockCanvas = {
    width: 0,
    height: 0,
    getContext: vi.fn(() => ctx),
    toDataURL: vi.fn(() => 'data:image/png;base64,MOCK_PASSPORT_PNG'),
  };

  const mockAnchor = {
    href: '',
    download: '',
    style: {} as Record<string, string>,
    click: vi.fn(() => {
      downloadClicked = true;
      lastDownloadFilename = mockAnchor.download;
    }),
  };

  const mockDoc = {
    createElement: vi.fn((tag: string) => (tag === 'canvas' ? mockCanvas : mockAnchor)),
    body: {
      appendChild: vi.fn(),
      removeChild: vi.fn(),
    },
  };

  vi.stubGlobal('document', mockDoc);

  return {
    drawnTexts,
    getStats: () => ({
      roundRectCalled,
      maxShadowBlur,
      downloadClicked,
      lastDownloadFilename,
      canvasWidth: mockCanvas.width,
      canvasHeight: mockCanvas.height,
    }),
  };
}

describe('couplePassportPng (1080x600 Couple Gaming Passport)', () => {
  const originalStorage = globalThis.localStorage;

  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
    resetScoreboard();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Object.defineProperty(globalThis, 'localStorage', {
      value: originalStorage,
      configurable: true,
      writable: true,
    });
  });

  it('aggregates live couple stats, top 3 games, pet, bucket list & frame cleanly', () => {
    expect(PASSPORT_WIDTH).toBe(1080);
    expect(PASSPORT_HEIGHT).toBe(600);
    expect(PASSPORT_EDITION_LABEL).toBe('Góc Game Hai Đứa · 100 Games');
    expect(PASSPORT_STYLES.map((s) => s.id)).toEqual(['peach', 'midnight', 'sunset']);

    saveLoveMemory({ partnerA: 'Vinh', partnerB: 'Ly', startDate: '2025-01-01' });
    saveSelectedAvatarFrame('gold');
    adoptCouplePet('mochi_cat', 'Mochi');
    toggleBucketItem('travel_dalat');

    const now = new Date(2026, 0, 1, 12, 0, 0); // 366 days inclusive
    ['chess', 'chess', 'minisoccer', 'wordle'].forEach((id, idx) => {
      recordMatchResult({
        matchKey: `pass_m_${idx}`,
        gameId: id,
        gameName: id === 'chess' ? 'Cờ Vua 3D' : id === 'minisoccer' ? 'Bóng Đá Mini' : 'Đoán Từ',
        winnerName: 'Vinh',
        winnerAvatarId: 'bear',
        participants: [
          { name: 'Vinh', avatarId: 'bear', isBot: false },
          { name: 'Ly', avatarId: 'bunny', isBot: false },
        ],
        summary: 'Win',
        timestamp: now.getTime() - idx * 1000,
      });
    });

    const data = collectCouplePassportData({
      playerName: 'Anh Vinh',
      avatarId: 'bear',
      style: 'midnight',
      now,
    });

    expect(data.partnerA).toBe('Anh Vinh');
    expect(data.partnerB).toBe('Ly');
    expect(data.daysTogether).toBe(366);
    expect(data.frameName).toBe('Khung Hoàng Kim');
    expect(data.totalMatches).toBe(4);
    expect(data.topGames).toHaveLength(3);
    expect(data.topGames[0].gameId).toBe('chess');
    expect(data.topGames[0].playCount).toBe(2);
    expect(data.petLabel).toContain('Mochi');
    expect(data.bucketCompleted).toBe(1);
    expect(data.bucketTotal).toBe(DEFAULT_BUCKET_ITEMS.length);
    expect(data.totalBadges).toBeGreaterThanOrEqual(100);
    expect(data.style).toBe('midnight');
  });

  it('formats days together and badge ratios safely across edge cases', () => {
    expect(formatPassportDaysLabel(null)).toContain('Đang viết tiếp');
    expect(formatPassportDaysLabel(100)).toContain('100');
    expect(formatPassportBadgeRatio(12, 100)).toBe('12/100');
    expect(formatPassportBadgeRatio(100, 100)).toBe('100/100');
    expect(formatPassportBadgeRatio(150, 100)).toBe('100/100');
    expect(formatPassportBadgeRatio(Number.NaN, Number.NaN)).toBe('0/100');
  });

  it('renders all 3 passport styles on mocked 2D Canvas with zero roundRect, zero shadowBlur & 100 Games footer', () => {
    const sampleData: CouplePassportData = {
      partnerA: 'Anh Vinh',
      partnerB: 'Bé Ly',
      avatarA: { emoji: '🐻', color: '#F59E0B', bgColor: '#FEF3C7' },
      avatarB: { emoji: '🐰', color: '#EC4899', bgColor: '#FCE7F3' },
      frameName: 'Khung Hoàng Kim',
      frameEmoji: '👑',
      frameSwatchColor: '#F59E0B',
      daysTogether: 520,
      loveLevel: 50,
      loveRankTitle: 'Tri Kỷ Trăm Năm',
      loveXp: 35000,
      unlockedBadges: 100,
      totalBadges: 100,
      totalMatches: 256,
      petLabel: '🐱 Mochi · Lv.10',
      bucketCompleted: 18,
      bucketTotal: 20,
      topGames: [
        { gameId: 'tienlen', gameName: 'Tiến Lên Miền Nam', playCount: 48 },
        { gameId: 'caro', gameName: 'Cờ Caro 5 Ô', playCount: 35 },
        { gameId: 'cribbage', gameName: 'Cribbage 121', playCount: 22 },
      ],
      passportNumber: 'GG2D-2026-8888',
      issuedDate: '17/12/2026',
      style: 'peach',
    };

    for (const styleMeta of PASSPORT_STYLES) {
      const harness = installMockPassportDocument();
      const url = renderCouplePassportPngDataUrl({ ...sampleData, style: styleMeta.id });
      const stats = harness.getStats();

      expect(url).toBe('data:image/png;base64,MOCK_PASSPORT_PNG');
      expect(stats.canvasWidth).toBe(1080);
      expect(stats.canvasHeight).toBe(600);
      expect(stats.roundRectCalled).toBe(false);
      expect(stats.maxShadowBlur).toBe(0);
      expect(harness.drawnTexts.some((t) => t.includes('Góc Game Hai Đứa · 100 Games'))).toBe(true);
      expect(harness.drawnTexts).toContain('100/100');
      expect(harness.drawnTexts.every((t) => !hasStrictTofu(t))).toBe(true);
    }

    const dlHarness = installMockPassportDocument();
    const res = downloadCouplePassportPng(sampleData);
    expect(res).toEqual({ ok: true, filename: 'ho-chieu-tinh-yeu-gg2d-2026-8888.png' });
    expect(dlHarness.getStats().downloadClicked).toBe(true);
    expect(dlHarness.getStats().lastDownloadFilename).toBe('ho-chieu-tinh-yeu-gg2d-2026-8888.png');
  });

  it('ellipsizes >22-char Vietnamese nicknames, strips strict-tofu emojis, and handles 100/100 badges without throwing', () => {
    const tofuMahjong = String.fromCodePoint(0x1f004);
    const tofuBoba = String.fromCodePoint(0x1f9cb);
    const tofuPinkHeart = String.fromCodePoint(0x1fa77);

    const longA = `Nguyễn Hoàng Minh Khang Siêu Dễ Thương ${tofuBoba}`;
    const longB = `Trần Thị Phương Thảo Ngọt Ngào Nhất Quả Đất ${tofuPinkHeart}`;

    saveLoveMemory({ partnerA: longA, partnerB: longB, startDate: '2024-02-14' });
    const collected = collectCouplePassportData({
      playerName: longA,
      avatarId: 'bear',
      style: 'sunset',
      now: new Date(2026, 11, 17),
    });

    expect(Array.from(collected.partnerA).length).toBeLessThanOrEqual(PASSPORT_MAX_NAME_CHARS);
    expect(Array.from(collected.partnerB).length).toBeLessThanOrEqual(PASSPORT_MAX_NAME_CHARS);
    expect(collected.partnerA.endsWith('…')).toBe(true);
    expect(collected.partnerB.endsWith('…')).toBe(true);
    expect(hasStrictTofu(collected.partnerA)).toBe(false);
    expect(hasStrictTofu(collected.partnerB)).toBe(false);

    // Also verify direct renderCouplePassportPngDataUrl with un-truncated names + tofu + 100/100 + NaN fields
    const harness = installMockPassportDocument();
    const url = renderCouplePassportPngDataUrl({
      ...collected,
      partnerA: longA,
      partnerB: longB,
      avatarA: { emoji: tofuMahjong, color: '#F59E0B', bgColor: '#FEF3C7' },
      avatarB: { emoji: tofuPinkHeart, color: '#EC4899', bgColor: '#FCE7F3' },
      frameEmoji: tofuBoba,
      frameName: `Khung ${tofuPinkHeart} Tuyệt Đẹp`,
      loveRankTitle: `Vua ${tofuMahjong} Tình Yêu`,
      loveLevel: Number.NaN,
      loveXp: Number.POSITIVE_INFINITY,
      unlockedBadges: 100,
      totalBadges: 100,
      totalMatches: Number.NaN,
      petLabel: `${tofuBoba} Trà Sữa Bé Bỏng · Lv.9`,
      topGames: [
        { gameId: 'maubinh', gameName: `Mậu Binh ${tofuMahjong} Siêu Đỉnh`, playCount: 100 },
      ],
    });

    expect(url).toBe('data:image/png;base64,MOCK_PASSPORT_PNG');
    expect(harness.getStats().roundRectCalled).toBe(false);
    expect(harness.getStats().maxShadowBlur).toBe(0);
    expect(harness.drawnTexts).toContain('100/100');
    expect(sanitizePassportCanvasText(`${tofuMahjong} Mậu Binh ${tofuPinkHeart}`)).toBe('Mậu Binh');
    expect(truncatePassportName(`Anh ${'💖'.repeat(25)}`, 22).endsWith('…')).toBe(true);

    for (const txt of harness.drawnTexts) {
      expect(hasStrictTofu(txt)).toBe(false);
      expect(hasLoneSurrogate(txt)).toBe(false);
      expect(txt).not.toContain('NaN');
      expect(txt).not.toContain('Infinity');
    }
  });
});
