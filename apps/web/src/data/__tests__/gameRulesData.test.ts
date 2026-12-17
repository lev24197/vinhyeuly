import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { COUPLE_GAMES, type GameId } from '@couple-games/shared';
import {
  GAME_RULES_BY_ID,
  VALID_RULES_DIAGRAM_KINDS,
  getGameRules,
} from '../gameRulesData';
import {
  OPEN_GAME_RULES_EVENT,
  openGameRulesGuide,
  type OpenGameRulesEventDetail,
} from '../../utils/gameRulesEvent';

const PLACEHOLDER_RE = /\b(?:TODO|TBD|FIXME|LOREM|IPSUM|PLACEHOLDER)\b/i;
const VALID_KIND_SET = new Set<string>(VALID_RULES_DIAGRAM_KINDS);

function findStrictTofuChars(text: string): string[] {
  const hits: string[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (
      cp === 0xfffd ||
      cp === 0x25af ||
      (cp >= 0x1f000 && cp <= 0x1f0ce) ||
      (cp >= 0x1f9c0 && cp <= 0x1f9ff) ||
      cp >= 0x1fa00
    ) {
      hits.push(`${ch} (U+${cp.toString(16).toUpperCase()})`);
    }
  }
  return hits;
}

describe('100/100 Illustrated Game Rules Guide Permanent CI Guard (gameRulesData)', () => {
  it('covers 100% of COUPLE_GAMES (exact 100/100 keys) with matching gameId and valid diagramKind', () => {
    expect(COUPLE_GAMES).toHaveLength(100);
    const catalogIds = new Set(COUPLE_GAMES.map((g) => g.id));
    const rulesKeys = Object.keys(GAME_RULES_BY_ID);

    expect(rulesKeys).toHaveLength(COUPLE_GAMES.length);

    const missing: string[] = [];
    const mismatched: string[] = [];
    const badDiagram: string[] = [];

    for (const game of COUPLE_GAMES) {
      const entry = GAME_RULES_BY_ID[game.id];
      if (!entry) {
        missing.push(game.id);
        continue;
      }
      if (entry.gameId !== game.id) {
        mismatched.push(`${game.id} -> ${entry.gameId}`);
      }
      if (!VALID_KIND_SET.has(entry.diagramKind)) {
        badDiagram.push(`${game.id}: ${String(entry.diagramKind)}`);
      }
      expect(getGameRules(game.id)).toBe(entry);
    }

    const extraKeys = rulesKeys.filter((k) => !catalogIds.has(k as GameId));
    expect(missing).toEqual([]);
    expect(extraKeys).toEqual([]);
    expect(mismatched).toEqual([]);
    expect(badDiagram).toEqual([]);
  });

  it('enforces complete Vietnamese copy, 3 visual callouts, 3-4 steps, 2 tips, zero placeholders, and STRICT zero tofu across all 100/100 entries', () => {
    const violations: string[] = [];
    const tofuHits: string[] = [];

    const checkText = (ctx: string, val: unknown) => {
      if (typeof val !== 'string' || val.trim().length < 2) {
        violations.push(`${ctx}: empty or too short`);
        return;
      }
      if (PLACEHOLDER_RE.test(val)) {
        violations.push(`${ctx}: contains placeholder (${val})`);
      }
      const tofu = findStrictTofuChars(val);
      if (tofu.length > 0) {
        tofuHits.push(`${ctx}: ${tofu.join(', ')}`);
      }
    };

    for (const game of COUPLE_GAMES) {
      const entry = GAME_RULES_BY_ID[game.id];
      if (!entry) continue;

      checkText(`${game.id}.visualCaption`, entry.visualCaption);
      checkText(`${game.id}.winConditionBadge`, entry.winConditionBadge);
      checkText(`${game.id}.goal`, entry.goal);
      checkText(`${game.id}.mobileControl`, entry.mobileControl);
      checkText(`${game.id}.desktopControl`, entry.desktopControl);

      if (!Array.isArray(entry.visualCallouts) || entry.visualCallouts.length !== 3) {
        violations.push(`${game.id}.visualCallouts: must have exactly 3 items`);
      } else {
        entry.visualCallouts.forEach((c, idx) => {
          checkText(`${game.id}.visualCallouts[${idx}].badge`, c.badge);
          checkText(`${game.id}.visualCallouts[${idx}].caption`, c.caption);
        });
      }

      if (!Array.isArray(entry.steps) || entry.steps.length < 3 || entry.steps.length > 4) {
        violations.push(`${game.id}.steps: must have 3 or 4 items`);
      } else {
        entry.steps.forEach((step, idx) => {
          if (typeof step.icon !== 'string' || step.icon.trim().length === 0) {
            violations.push(`${game.id}.steps[${idx}].icon: empty`);
          } else {
            const tofu = findStrictTofuChars(step.icon);
            if (tofu.length > 0) {
              tofuHits.push(`${game.id}.steps[${idx}].icon: ${tofu.join(', ')}`);
            }
          }
          checkText(`${game.id}.steps[${idx}].title`, step.title);
          checkText(`${game.id}.steps[${idx}].detail`, step.detail);
        });
      }

      if (!Array.isArray(entry.tips) || entry.tips.length !== 2) {
        violations.push(`${game.id}.tips: must have exactly 2 items`);
      } else {
        entry.tips.forEach((tip, idx) => {
          checkText(`${game.id}.tips[${idx}]`, tip);
        });
      }
    }

    expect(violations).toEqual([]);
    expect(tofuHits).toEqual([]);
  });

  it('dispatches openGameRulesGuide() safely via OPEN_GAME_RULES_EVENT without throwing in SSR or browser', () => {
    // Node/SSR safe when window is undefined
    const origWindow = globalThis.window;
    if (typeof origWindow === 'undefined') {
      expect(() => openGameRulesGuide('monopoly')).not.toThrow();
    }

    const dispatched: Array<CustomEvent<OpenGameRulesEventDetail>> = [];
    const mockWindow = {
      dispatchEvent: vi.fn((evt: Event) => {
        dispatched.push(evt as CustomEvent<OpenGameRulesEventDetail>);
        return true;
      }),
    };
    Object.defineProperty(globalThis, 'window', {
      value: mockWindow,
      configurable: true,
      writable: true,
    });
    try {
      openGameRulesGuide('lanternsky');
      expect(mockWindow.dispatchEvent).toHaveBeenCalledTimes(1);
      expect(dispatched[0]?.type).toBe(OPEN_GAME_RULES_EVENT);
      expect(dispatched[0]?.detail).toEqual({ gameId: 'lanternsky' });
    } finally {
      Object.defineProperty(globalThis, 'window', {
        value: origWindow,
        configurable: true,
        writable: true,
      });
    }
  });

  it('wires ALL 100/100 *Game.tsx components in apps/web/src/components/ to openGameRulesGuide(<gameId>)', () => {
    const thisDir = dirname(fileURLToPath(import.meta.url));
    const componentsDir = resolve(thisDir, '../../components');

    const gameFiles: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name !== '__tests__') walk(full);
        } else if (entry.name.endsWith('Game.tsx')) {
          gameFiles.push(full);
        }
      }
    };
    walk(componentsDir);

    expect(gameFiles).toHaveLength(COUPLE_GAMES.length);

    const unwiredFiles: string[] = [];
    const wiredGameIds = new Set<string>();
    for (const file of gameFiles) {
      const src = readFileSync(file, 'utf8');
      const matches = [...src.matchAll(/openGameRulesGuide\(\s*['"]([a-z0-9]+)['"]\s*\)/g)];
      if (matches.length === 0) {
        unwiredFiles.push(relative(componentsDir, file).replace(/\\/g, '/'));
      } else {
        for (const m of matches) {
          if (m[1]) wiredGameIds.add(m[1]);
        }
      }
    }

    const missingIds = COUPLE_GAMES.map((g) => g.id).filter((id) => !wiredGameIds.has(id));
    expect(unwiredFiles).toEqual([]);
    expect(missingIds).toEqual([]);
  });
});
