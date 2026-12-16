import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MEMORY_CARD_EDITION_LABEL,
  MEMORY_CARD_HEIGHT,
  MEMORY_CARD_MAX_NAME_CHARS,
  MEMORY_CARD_WIDTH,
  buildMemoryCardFilename,
  downloadVictoryMemoryCardPng,
  formatMemoryCardDateStamp,
  renderVictoryMemoryCardDataUrl,
  sanitizeVictoryCanvasText,
  truncateVictoryLabel,
} from '../victoryCardPng';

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

function installMockCanvasDocument() {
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
    bezierCurveTo: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    scale: vi.fn(),
    rotate: vi.fn(),
    setLineDash: vi.fn(),
    measureText: vi.fn((t: string) => ({ width: Array.from(t).length * 10 })),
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
    toDataURL: vi.fn(() => 'data:image/png;base64,MOCK_VICTORY_PNG'),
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

describe('victoryCardPng utility', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('formats Vietnamese date stamps and deterministic PNG filenames cleanly', () => {
    const sampleDate = new Date(2026, 11, 16); // 16/12/2026
    expect(formatMemoryCardDateStamp(sampleDate)).toBe('16/12/2026');
    expect(buildMemoryCardFilename(sampleDate)).toBe('the-ky-niem-goc-game-hai-dua-2026-12-16.png');
    expect(MEMORY_CARD_WIDTH).toBe(1080);
    expect(MEMORY_CARD_HEIGHT).toBe(600);
    expect(MEMORY_CARD_EDITION_LABEL).toBe('Góc Game Hai Đứa · 100 Games');
  });

  it('gracefully returns null in headless Node without DOM canvas', () => {
    const url = renderVictoryMemoryCardDataUrl({
      coupleTitle: 'Vinh 💕 Ly',
      rankTitle: 'Tình Yêu Ngọt Ngào',
      rankEmoji: '💖',
      coupleLevel: 5,
      totalMatches: 24,
      winRate: 67,
      favoriteGameName: 'Cờ Caro 5 Ô',
      loveDays: 365,
      petSummary: '🐱 Mochi (Lv.4)',
    });
    expect(url).toBeNull();
  });

  it('renders 1080x600 PNG on mocked 2D Canvas without roundRect or non-zero shadowBlur', () => {
    const harness = installMockCanvasDocument();

    const res = downloadVictoryMemoryCardPng({
      coupleTitle: 'Anh Vinh 💕 Bé Ly',
      rankTitle: 'Cặp Đôi Trăm Năm',
      rankEmoji: '👑',
      coupleLevel: 50,
      totalMatches: 128,
      winRate: 78,
      favoriteGameName: 'Tiến Lên Miền Nam',
      loveDays: null,
      tournamentsWon: 12,
      dateStamp: '17/12/2026',
    });

    const stats = harness.getStats();
    expect(res.ok).toBe(true);
    expect(res.dataUrl).toBe('data:image/png;base64,MOCK_VICTORY_PNG');
    expect(stats.canvasWidth).toBe(1080);
    expect(stats.canvasHeight).toBe(600);
    expect(stats.roundRectCalled).toBe(false);
    expect(stats.maxShadowBlur).toBe(0);
    expect(stats.downloadClicked).toBe(true);
    expect(stats.lastDownloadFilename).toMatch(/^the-ky-niem-goc-game-hai-dua-\d{4}-\d{2}-\d{2}\.png$/);

    // Must feature 100 Games edition badge and ZERO stale 50-game wording
    expect(harness.drawnTexts.some((t) => t.includes('Góc Game Hai Đứa · 100 Games'))).toBe(true);
    expect(harness.drawnTexts.some((t) => t.includes('100 Trò Chơi'))).toBe(true);
    expect(harness.drawnTexts.some((t) => t.includes('50 Trò Chơi'))).toBe(false);
    expect(harness.drawnTexts.every((t) => !hasStrictTofu(t))).toBe(true);
  });

  it('safely ellipsizes >22-char Vietnamese nicknames, strips strict-tofu emojis, and guards non-finite stats', () => {
    const harness = installMockCanvasDocument();
    const tofuCard = String.fromCodePoint(0x1f0a1);
    const tofuBoba = String.fromCodePoint(0x1f9cb);
    const tofuHeartHands = String.fromCodePoint(0x1faf6);

    const longSingleName = `Nguyễn Hoàng Minh Khang Đẹp Trai Nhất Vũ Trụ ${tofuHeartHands}`;
    const truncatedSingle = truncateVictoryLabel(longSingleName, MEMORY_CARD_MAX_NAME_CHARS);
    expect(Array.from(truncatedSingle).length).toBeLessThanOrEqual(MEMORY_CARD_MAX_NAME_CHARS);
    expect(truncatedSingle.endsWith('…')).toBe(true);
    expect(hasStrictTofu(truncatedSingle)).toBe(false);
    expect(hasLoneSurrogate(truncatedSingle)).toBe(false);

    // Surrogate-pair safe truncation on repeated emoji
    const emojiOverflow = sanitizeVictoryCanvasText(`Anh ${'💖'.repeat(25)} ${tofuCard}`);
    const emojiTrunc = truncateVictoryLabel(emojiOverflow, 22);
    expect(Array.from(emojiTrunc).length).toBeLessThanOrEqual(22);
    expect(hasLoneSurrogate(emojiTrunc)).toBe(false);
    expect(hasStrictTofu(emojiTrunc)).toBe(false);

    const url = renderVictoryMemoryCardDataUrl({
      coupleTitle: `Nguyễn Hoàng Minh Khang Siêu Đáng Yêu ${tofuBoba} 💕 Trần Thị Ngọc Ánh Tuyệt Vời Nhất ${tofuHeartHands}`,
      rankTitle: `Huyền Thoại ${tofuCard} Trăm Năm`,
      rankEmoji: tofuHeartHands,
      coupleLevel: Number.NaN,
      totalMatches: Number.POSITIVE_INFINITY,
      winRate: Number.NaN,
      favoriteGameName: `Phỏm Tá Lả ${tofuCard}`,
      loveDays: -5,
      petSummary: `${tofuBoba} Trà Sữa Bé Bỏng Siêu Cấp`,
      tournamentsWon: Number.NaN,
    });

    expect(url).toBe('data:image/png;base64,MOCK_VICTORY_PNG');
    const stats = harness.getStats();
    expect(stats.roundRectCalled).toBe(false);
    expect(stats.maxShadowBlur).toBe(0);

    // Couple title line must ellipsize BOTH >22-char nicknames cleanly
    const coupleDrawn = harness.drawnTexts.find((t) => t.includes('💕') && t.includes('Nguyễn'));
    expect(coupleDrawn).toBeDefined();
    expect(coupleDrawn).toContain('…');
    const [leftName, rightName] = (coupleDrawn ?? '').split('💕').map((s) => s.trim());
    expect(Array.from(leftName).length).toBeLessThanOrEqual(MEMORY_CARD_MAX_NAME_CHARS);
    expect(Array.from(rightName).length).toBeLessThanOrEqual(MEMORY_CARD_MAX_NAME_CHARS);

    // ZERO strict-tofu emojis, ZERO lone surrogates, ZERO NaN/Infinity strings rendered
    for (const txt of harness.drawnTexts) {
      expect(hasStrictTofu(txt)).toBe(false);
      expect(hasLoneSurrogate(txt)).toBe(false);
      expect(txt).not.toContain('NaN');
      expect(txt).not.toContain('Infinity');
    }
  });
});
