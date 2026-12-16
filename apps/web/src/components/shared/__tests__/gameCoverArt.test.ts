import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { COUPLE_GAMES } from '@couple-games/shared';
import { GameCoverArt } from '../GameCoverArt';

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
const GAME_COVER_ART_PATH = resolve(THIS_DIR, '../GameCoverArt.tsx');
const GAME_COVER_ART_SOURCE = readFileSync(GAME_COVER_ART_PATH, 'utf8');
const GPU_BLUR_CLASS_RE = new RegExp(['backdrop', 'blur'].join('-'));
const GLASS_PANEL_CLASS_RE = new RegExp(['glass', 'panel'].join('-'));

/**
 * Windows GDI / Segoe UI Emoji strict tofu forbidden Unicode ranges:
 * - 0x1F000..0x1F0CE (Mahjong / Domino / Playing Card glyphs)
 * - 0x1F9C0..0x1F9FF (Supplemental Symbols & Pictographs tail)
 * - >= 0x1FA00 (Extended-A+ symbols)
 */
function findStrictTofu(text: string): Array<{ char: string; hex: string }> {
  const hits: Array<{ char: string; hex: string }> = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp === undefined) continue;
    if (
      (cp >= 0x1f000 && cp <= 0x1f0ce) ||
      (cp >= 0x1f9c0 && cp <= 0x1f9ff) ||
      cp >= 0x1fa00
    ) {
      hits.push({ char: ch, hex: `U+${cp.toString(16).toUpperCase()}` });
    }
  }
  return hits;
}

/**
 * Extracts the bespoke artwork fragment rendered by renderGameArtwork(gameId)
 * after the shared gradient defs, base rects, and 4 corner sparkles, normalizing
 * any React useId() prefixes.
 */
function extractArtworkBody(svgHtml: string): string {
  const normalized = svgHtml
    .replace(/id="(bg|glow)-[^"]+"/g, 'id="$1-UID"')
    .replace(/url\(#(bg|glow)-[^)]+\)/g, 'url(#$1-UID)');

  const marker = 'cx="286" cy="112"';
  const markerIdx = normalized.indexOf(marker);
  if (markerIdx === -1) return normalized;
  const afterMarker = normalized.indexOf('</circle>', markerIdx);
  const svgEnd = normalized.lastIndexOf('</svg>');
  if (afterMarker === -1 || svgEnd === -1) return normalized;
  return normalized.slice(afterMarker + '</circle>'.length, svgEnd).trim();
}

describe('GameCoverArt 100/100 Coverage, SSR Integrity & Hygiene Guard', () => {
  it('defines an explicit COVER_PALETTES entry and bespoke switch case for all 100/100 COUPLE_GAMES', () => {
    expect(COUPLE_GAMES.length).toBeGreaterThanOrEqual(100);

    const paletteStart = GAME_COVER_ART_SOURCE.indexOf('const COVER_PALETTES');
    const paletteEnd = GAME_COVER_ART_SOURCE.indexOf('function MiniCardSvg');
    expect(paletteStart).toBeGreaterThan(-1);
    expect(paletteEnd).toBeGreaterThan(paletteStart);

    const paletteBlock = GAME_COVER_ART_SOURCE.slice(paletteStart, paletteEnd);
    const paletteIds = [...paletteBlock.matchAll(/^\s+([a-z0-9_]+):\s*\{/gm)].map((m) => m[1]);
    const paletteSet = new Set(paletteIds);

    const switchStart = GAME_COVER_ART_SOURCE.indexOf('function renderGameArtwork');
    const switchEnd = GAME_COVER_ART_SOURCE.indexOf('export function GameCoverArt');
    expect(switchStart).toBeGreaterThan(-1);
    expect(switchEnd).toBeGreaterThan(switchStart);

    const switchBlock = GAME_COVER_ART_SOURCE.slice(switchStart, switchEnd);
    const caseIds = [...switchBlock.matchAll(/case\s+'([a-z0-9_]+)':/g)].map((m) => m[1]);
    const caseSet = new Set(caseIds);

    const gameIds = COUPLE_GAMES.map((g) => g.id);
    const gameIdSet = new Set<string>(gameIds);

    // Zero missing palettes, zero missing switch cases
    const missingPalettes = gameIds.filter((id) => !paletteSet.has(id));
    const missingCases = gameIds.filter((id) => !caseSet.has(id));
    expect(missingPalettes).toEqual([]);
    expect(missingCases).toEqual([]);

    // Zero duplicate entries and zero orphaned/stale keys
    expect(paletteIds.length).toBe(paletteSet.size);
    expect(caseIds.length).toBe(caseSet.size);
    const extraPalettes = paletteIds.filter((id) => !gameIdSet.has(id));
    const extraCases = caseIds.filter((id) => !gameIdSet.has(id));
    expect(extraPalettes).toEqual([]);
    expect(extraCases).toEqual([]);
  });

  it('has ZERO strict-tofu glyphs, ZERO GPU backdrop blur classes, ZERO frosted glass panels, and ZERO SVG Gaussian blur in source', () => {
    expect(findStrictTofu(GAME_COVER_ART_SOURCE)).toEqual([]);
    expect(GAME_COVER_ART_SOURCE).not.toMatch(GPU_BLUR_CLASS_RE);
    expect(GAME_COVER_ART_SOURCE).not.toMatch(/backdrop-filter/);
    expect(GAME_COVER_ART_SOURCE).not.toMatch(GLASS_PANEL_CLASS_RE);
    expect(GAME_COVER_ART_SOURCE).not.toMatch(/feGaussianBlur/);
  });

  it('SSR-renders all 100/100 games to valid bespoke SVGs with zero fallback collisions, zero tofu, and zero React warnings', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    try {
      const fallbackHtml = renderToStaticMarkup(
        createElement(GameCoverArt, {
          gameId: '__unknown_fallback__',
          accentFrom: '#FF6B8B',
          accentTo: '#F97316',
        }),
      );
      expect(fallbackHtml).toContain('<svg');
      expect(fallbackHtml).toContain('viewBox="0 0 320 140"');
      expect(fallbackHtml).toContain('</svg>');

      const fallbackArtwork = extractArtworkBody(fallbackHtml);
      expect(fallbackArtwork.length).toBeGreaterThan(40);

      const seenArtworkByHash = new Map<string, string>();
      const fallbackCollisions: string[] = [];
      const duplicateArtworks: Array<[string, string]> = [];
      const tofuByGame: Record<string, Array<{ char: string; hex: string }>> = {};

      for (const game of COUPLE_GAMES) {
        const html = renderToStaticMarkup(
          createElement(GameCoverArt, {
            gameId: game.id,
            accentFrom: game.accentFrom,
            accentTo: game.accentTo,
          }),
        );

        expect(html, `Invalid SVG wrapper for ${game.id}`).toContain('<svg');
        expect(html, `Missing viewBox for ${game.id}`).toContain('viewBox="0 0 320 140"');
        expect(html, `Unclosed SVG for ${game.id}`).toContain('</svg>');
        expect(html, `GPU blur class leaked into ${game.id}`).not.toMatch(GPU_BLUR_CLASS_RE);

        const tofu = findStrictTofu(html);
        if (tofu.length > 0) {
          tofuByGame[game.id] = tofu;
        }

        const artwork = extractArtworkBody(html);
        expect(artwork.length, `Empty artwork for ${game.id}`).toBeGreaterThan(60);

        if (artwork === fallbackArtwork) {
          fallbackCollisions.push(game.id);
        }

        const prev = seenArtworkByHash.get(artwork);
        if (prev) {
          duplicateArtworks.push([prev, game.id]);
        } else {
          seenArtworkByHash.set(artwork, game.id);
        }
      }

      expect(fallbackCollisions).toEqual([]);
      expect(duplicateArtworks).toEqual([]);
      expect(tofuByGame).toEqual({});
      expect(seenArtworkByHash.size).toBe(COUPLE_GAMES.length);
      expect(errorSpy).not.toHaveBeenCalled();
      expect(warnSpy).not.toHaveBeenCalled();
    } finally {
      errorSpy.mockRestore();
      warnSpy.mockRestore();
    }
  });
});
