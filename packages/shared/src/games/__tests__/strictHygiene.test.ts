import { describe, expect, it } from 'vitest';
import {
  ALL_GAME_IDS,
  COUPLE_GAMES,
  MEMORY_CARD_SYMBOLS,
  createGameState,
  getRegisteredGameIds,
  type CreatePlayerInput,
  type RngProvider,
} from '../../index.js';

/**
 * Returns any strict-tofu code points found in `text`:
 * - 0x1F000..0x1F09F (Mahjong / Domino tile blocks)
 * - 0x1F0A0..0x1F0CE (Playing-card code points; excludes 0x1F0CF Joker)
 * - 0x1F9C0..0x1F9FF (Unicode 10-12 supplemental tofu block)
 * - >= 0x1FA00       (Unicode 12+/13+ extended tofu block)
 */
function findStrictTofuCodePoints(text: string): string[] {
  const hits: string[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp === undefined) continue;
    const isMahjongOrDomino = cp >= 0x1f000 && cp <= 0x1f09f;
    const isPlayingCardFace = cp >= 0x1f0a0 && cp <= 0x1f0ce;
    const isHighSupplemental = cp >= 0x1f9c0 && cp <= 0x1f9ff;
    const isExtended12Plus = cp >= 0x1fa00;
    if (isMahjongOrDomino || isPlayingCardFace || isHighSupplemental || isExtended12Plus) {
      hits.push(`U+${cp.toString(16).toUpperCase()}(${ch})`);
    }
  }
  return hits;
}

function createSeededRng(seed: number): RngProvider {
  let s = seed >>> 0;
  let tick = 1_700_000_000_000;
  const nextFloat = (): number => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
  return {
    nextFloat,
    rollDie(): number {
      return 1 + Math.floor(nextFloat() * 6);
    },
    now(): number {
      tick += 1000;
      return tick;
    },
  };
}

const TWO_PLAYERS: CreatePlayerInput[] = [
  { id: 'p1', name: 'Bé Gấu', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'p2', name: 'Bé Mèo', avatarId: 'cat', color: '#0EA5E9', isBot: true },
];

describe('Permanent 100-Game Studio CI Strict Hygiene Guard', () => {
  it('enforces exact 100-game registry parity, metadata completeness, and 0 strict-tofu emojis', () => {
    const registeredIds = getRegisteredGameIds();

    expect(ALL_GAME_IDS).toHaveLength(100);
    expect(COUPLE_GAMES).toHaveLength(100);
    expect(registeredIds).toHaveLength(100);

    const allSet = new Set(ALL_GAME_IDS);
    const metaSet = new Set(COUPLE_GAMES.map((g) => g.id));
    const regSet = new Set(registeredIds);

    expect(allSet.size).toBe(100);
    expect(metaSet.size).toBe(100);
    expect(regSet.size).toBe(100);

    for (const id of ALL_GAME_IDS) {
      expect(metaSet.has(id)).toBe(true);
      expect(regSet.has(id)).toBe(true);
    }

    const tofuViolations: string[] = [];

    for (const meta of COUPLE_GAMES) {
      expect(meta.status).toBe('available');
      expect(meta.name.trim().length).toBeGreaterThan(0);
      expect(meta.subtitle.trim().length).toBeGreaterThan(0);
      expect(meta.description.trim().length).toBeGreaterThan(0);
      expect(meta.emoji.trim().length).toBeGreaterThan(0);
      expect(meta.tags.length).toBeGreaterThan(0);
      expect(meta.minPlayers).toBeGreaterThanOrEqual(2);
      expect(meta.maxPlayers).toBeGreaterThanOrEqual(meta.minPlayers);

      const fields: Array<[string, string]> = [
        ['emoji', meta.emoji],
        ['name', meta.name],
        ['subtitle', meta.subtitle],
        ['description', meta.description],
        ...meta.tags.map((t, i): [string, string] => [`tags[${i}]`, t]),
      ];

      for (const [field, value] of fields) {
        const hits = findStrictTofuCodePoints(value);
        if (hits.length > 0) {
          tofuViolations.push(`${meta.id}.${field}: ${hits.join(', ')}`);
        }
      }
    }

    expect(tofuViolations).toEqual([]);
  });

  it('verifies Memory card symbols contain 0 strict-tofu glyphs', () => {
    const violations: string[] = [];
    for (const sym of MEMORY_CARD_SYMBOLS) {
      const hits = findStrictTofuCodePoints(`${sym.emoji} ${sym.label}`);
      if (hits.length > 0) {
        violations.push(`pair#${sym.pairId}: ${hits.join(', ')}`);
      }
    }
    expect(violations).toEqual([]);
  });

  it('initializes all 100/100 games cleanly with 0 strict-tofu emojis in initial statusText, banners, logs, and tile/card icons', () => {
    const violations: string[] = [];

    for (let idx = 0; idx < ALL_GAME_IDS.length; idx += 1) {
      const gameId = ALL_GAME_IDS[idx];
      const state = createGameState(gameId, TWO_PLAYERS, undefined, createSeededRng(500 + idx));
      expect(state).toBeTruthy();

      const rec = state as unknown as Record<string, unknown>;

      // Check top-level user-facing text fields when present
      for (const key of ['statusText', 'lastBanner', 'lastEvent', 'message', 'prompt'] as const) {
        const val = rec[key];
        if (typeof val === 'string') {
          const hits = findStrictTofuCodePoints(val);
          if (hits.length > 0) {
            violations.push(`${gameId}.${key}: ${hits.join(', ')}`);
          }
        }
      }

      // Check initial logs[] entries when present
      if (Array.isArray(rec.logs)) {
        for (let i = 0; i < rec.logs.length; i += 1) {
          const entry = rec.logs[i] as Record<string, unknown> | null;
          if (!entry || typeof entry !== 'object') continue;
          for (const field of ['emoji', 'message'] as const) {
            const val = entry[field];
            if (typeof val === 'string') {
              const hits = findStrictTofuCodePoints(val);
              if (hits.length > 0) {
                violations.push(`${gameId}.logs[${i}].${field}: ${hits.join(', ')}`);
              }
            }
          }
        }
      }

      // Check card/tile/icon arrays when present (e.g., Memory cards, Pikachu Connect tiles)
      for (const arrKey of ['cards', 'tiles', 'board'] as const) {
        const arr = rec[arrKey];
        if (!Array.isArray(arr)) continue;
        for (let i = 0; i < arr.length; i += 1) {
          const item = arr[i];
          if (item && typeof item === 'object') {
            const obj = item as Record<string, unknown>;
            for (const iconKey of ['emoji', 'icon', 'symbol'] as const) {
              const val = obj[iconKey];
              if (typeof val === 'string') {
                const hits = findStrictTofuCodePoints(val);
                if (hits.length > 0) {
                  violations.push(`${gameId}.${arrKey}[${i}].${iconKey}: ${hits.join(', ')}`);
                }
              }
            }
          }
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
