import { describe, expect, it } from 'vitest';
import {
  MEMORY_CARD_HEIGHT,
  MEMORY_CARD_WIDTH,
  buildMemoryCardFilename,
  formatMemoryCardDateStamp,
  renderVictoryMemoryCardDataUrl,
} from '../victoryCardPng';

describe('victoryCardPng utility', () => {
  it('formats Vietnamese date stamps and deterministic PNG filenames cleanly', () => {
    const sampleDate = new Date(2026, 11, 16); // 16/12/2026
    expect(formatMemoryCardDateStamp(sampleDate)).toBe('16/12/2026');
    expect(buildMemoryCardFilename(sampleDate)).toBe('the-ky-niem-goc-game-hai-dua-2026-12-16.png');
    expect(MEMORY_CARD_WIDTH).toBe(1080);
    expect(MEMORY_CARD_HEIGHT).toBe(600);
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
});
