import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { COUPLE_GAMES } from '@couple-games/shared';
import {
  DEFAULT_BLOCK_TRANSFORM,
  UI_EDIT_ENABLED_STORAGE_KEY,
  UI_LAYOUTS_STORAGE_KEY,
  UI_PHONE_PRESET_STORAGE_KEY,
  UI_SYNC_ROOM_STORAGE_KEY,
  buildMergedLayoutsFile,
  exportLayoutsJson,
  getLocalLayouts,
  getMergedGameLayout,
  getPhonePreset,
  getSyncLayoutToRoom,
  getUiEditMode,
  hydrateFromServerLayouts,
  importLayoutsJson,
  isDefaultTransform,
  resetAllLayouts,
  resetBlockTransform,
  resetGameLayout,
  sanitizeGameLayout,
  sanitizeLayoutsFile,
  sanitizeTransform,
  setBlockTransform,
  setFullGameLayout,
  setPhonePreset,
  setSyncLayoutToRoom,
  setUiEditMode,
  type GameUiLayout,
  type UiBlockTransform,
} from '../uiLayoutStore';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe('uiLayoutStore', () => {
  const originalLocalStorage = globalThis.localStorage;

  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
    hydrateFromServerLayouts({ version: 1, updatedAt: 0, layouts: {} });
    resetAllLayouts();
  });

  afterEach(() => {
    hydrateFromServerLayouts({ version: 1, updatedAt: 0, layouts: {} });
    Object.defineProperty(globalThis, 'localStorage', {
      value: originalLocalStorage,
      configurable: true,
      writable: true,
    });
  });

  it('clamps out-of-range transform values (including scaleX/scaleY) and handles non-finite inputs safely', () => {
    const clamped = sanitizeTransform({
      dxPct: 240,
      dyPct: -195,
      scale: 4.2,
      scaleX: 3.1,
      scaleY: 0.15,
      opacity: -0.5,
      hidden: true,
      zIndex: 99,
    });

    expect(clamped).toEqual({
      dxPct: 90,
      dyPct: -90,
      scale: 1.5,
      scaleX: 1.8,
      scaleY: 0.5,
      opacity: 0.2,
      hidden: true,
      zIndex: 25,
    });

    const lowClamped = sanitizeTransform({
      dxPct: Number.NaN,
      dyPct: Number.POSITIVE_INFINITY,
      scale: 0.1,
      scaleX: Number.NaN,
      scaleY: Number.NEGATIVE_INFINITY,
      opacity: 2.5,
      hidden: false,
      zIndex: -20,
    });

    expect(lowClamped).toEqual({
      dxPct: 0,
      dyPct: 0,
      scale: 0.5,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      hidden: false,
      zIndex: -5,
    });

    expect(sanitizeTransform()).toEqual(DEFAULT_BLOCK_TRANSFORM);
    expect(isDefaultTransform(DEFAULT_BLOCK_TRANSFORM)).toBe(true);
    expect(isDefaultTransform({ ...DEFAULT_BLOCK_TRANSFORM, scaleX: 1.25 })).toBe(false);
    expect(isDefaultTransform({ ...DEFAULT_BLOCK_TRANSFORM, scaleY: 0.8 })).toBe(false);
  });

  it('merges layouts with strict priority: localStorage > roomSyncedLayout > server/bundled defaults', () => {
    // 1. Server / bundled default layer
    hydrateFromServerLayouts({
      version: 1,
      updatedAt: 100,
      layouts: {
        tienlen: {
          hand: sanitizeTransform({ dxPct: 0, dyPct: -4, scale: 0.9, opacity: 1, hidden: false, zIndex: 0 }),
          controls: sanitizeTransform({ dxPct: 5, dyPct: 2, scale: 1.0, opacity: 0.9, hidden: false, zIndex: 1 }),
          opponent: sanitizeTransform({ dxPct: -3, dyPct: 1, scale: 0.95, opacity: 1, hidden: false, zIndex: 0 }),
        },
      },
    });

    // 2. Room-synced layer from host
    const roomSynced: GameUiLayout = {
      hand: sanitizeTransform({ dxPct: 2, dyPct: -8, scale: 1.05, opacity: 1, hidden: false, zIndex: 2 }),
      controls: sanitizeTransform({ dxPct: 10, dyPct: -2, scale: 1.1, opacity: 0.85, hidden: false, zIndex: 3 }),
    };

    // 3. Local user override layer
    setBlockTransform('tienlen', 'hand', { dxPct: 12, scale: 1.2 });

    const merged = getMergedGameLayout('tienlen', roomSynced);
    // local beats room & bundled
    expect(merged.hand.dxPct).toBe(12);
    expect(merged.hand.scale).toBe(1.2);
    // room beats bundled
    expect(merged.controls.dxPct).toBe(10);
    expect(merged.controls.scale).toBe(1.1);
    // bundled applies when neither room nor local overrides
    expect(merged.opponent.dxPct).toBe(-3);
    expect(merged.opponent.scale).toBe(0.95);
  });

  it('supports resetBlockTransform, resetGameLayout, and resetAllLayouts cleanly', () => {
    setBlockTransform('chess', 'board', { dxPct: 8, scale: 0.92 });
    setBlockTransform('chess', 'sidebar', { dxPct: -6, opacity: 0.8 });
    setBlockTransform('caro', 'sidebar', { hidden: true });

    expect(Object.keys(getMergedGameLayout('chess'))).toEqual(['board', 'sidebar']);

    resetBlockTransform('chess', 'board');
    expect(getMergedGameLayout('chess').board).toBeUndefined();
    expect(getMergedGameLayout('chess').sidebar.dxPct).toBe(-6);

    resetGameLayout('chess');
    expect(getMergedGameLayout('chess')).toEqual({});
    expect(getMergedGameLayout('caro').sidebar.hidden).toBe(true);

    resetAllLayouts();
    expect(getMergedGameLayout('caro')).toEqual({});
    expect(buildMergedLayoutsFile().layouts).toEqual({});
  });

  it('round-trips JSON export/import preserving scaleX/scaleY, supports legacy JSON without scaleX/scaleY, and rejects malformed payloads', () => {
    setFullGameLayout('uno', {
      hand: sanitizeTransform({
        dxPct: 4.5,
        dyPct: -6.25,
        scale: 1.15,
        scaleX: 1.35,
        scaleY: 0.82,
        opacity: 0.95,
        hidden: false,
        zIndex: 2,
      }),
      controls: sanitizeTransform({
        dxPct: -10,
        dyPct: 3,
        scale: 0.85,
        scaleX: 1,
        scaleY: 1.4,
        opacity: 0.8,
        hidden: true,
        zIndex: 4,
      }),
    });

    const exported = exportLayoutsJson();
    resetAllLayouts();
    expect(getMergedGameLayout('uno')).toEqual({});

    const imported = importLayoutsJson(exported);
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.file.version).toBe(1);
      expect(imported.file.layouts.uno.hand.dxPct).toBe(4.5);
      expect(imported.file.layouts.uno.hand.scaleX).toBe(1.35);
      expect(imported.file.layouts.uno.hand.scaleY).toBe(0.82);
      expect(imported.file.layouts.uno.controls.scaleY).toBe(1.4);
      expect(imported.file.layouts.uno.controls.hidden).toBe(true);
    }

    const restored = getMergedGameLayout('uno');
    expect(restored.hand.scale).toBe(1.15);
    expect(restored.hand.scaleX).toBe(1.35);
    expect(restored.hand.scaleY).toBe(0.82);
    expect(restored.controls.hidden).toBe(true);

    // Backward compatibility: legacy JSON missing scaleX / scaleY defaults both to 1
    const legacyJson = JSON.stringify({
      version: 1,
      updatedAt: 12345,
      layouts: {
        tienlen: {
          hand: { dxPct: 2, dyPct: -5, scale: 1.1, opacity: 0.9, hidden: false, zIndex: 1 },
        },
      },
    });
    const legacyImported = importLayoutsJson(legacyJson);
    expect(legacyImported.ok).toBe(true);
    const legacyHand = getMergedGameLayout('tienlen').hand;
    expect(legacyHand.scale).toBe(1.1);
    expect(legacyHand.scaleX).toBe(1);
    expect(legacyHand.scaleY).toBe(1);

    // Invalid JSON syntax
    expect(importLayoutsJson('{ not valid json')).toEqual(
      expect.objectContaining({ ok: false }),
    );
    // Wrong schema version
    expect(importLayoutsJson(JSON.stringify({ version: 2, layouts: {} }))).toEqual(
      expect.objectContaining({ ok: false }),
    );
    // Non-object layouts
    expect(importLayoutsJson(JSON.stringify({ version: 1, layouts: [] }))).toEqual(
      expect.objectContaining({ ok: false }),
    );
  });

  it('persists edit mode, phone preset, and room-sync preferences in localStorage', () => {
    expect(getUiEditMode()).toBe(false);
    setUiEditMode(true);
    expect(getUiEditMode()).toBe(true);

    expect(getPhonePreset()).toBe('iphone14');
    setPhonePreset('iphonese');
    expect(getPhonePreset()).toBe('iphonese');

    expect(getSyncLayoutToRoom()).toBe(true);
    setSyncLayoutToRoom(false);
    expect(getSyncLayoutToRoom()).toBe(false);

    // Verify localStorage payload uses expected key
    setBlockTransform('baucua', 'dice', { scale: 1.25 });
    const raw = globalThis.localStorage.getItem(UI_LAYOUTS_STORAGE_KEY);
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw!).layouts.baucua.dice.scale).toBe(1.25);
  });

  it('persists independent scaleX vs scaleY stretching and prunes default resets cleanly', () => {
    setBlockTransform('tienlen', 'hand', { scaleX: 1.48 });
    expect(getMergedGameLayout('tienlen').hand).toEqual({
      ...DEFAULT_BLOCK_TRANSFORM,
      scaleX: 1.48,
      scaleY: 1,
      scale: 1,
    });

    // Mutating scaleY must preserve existing scaleX independently
    setBlockTransform('tienlen', 'hand', { scaleY: 0.72 });
    const stretched = getMergedGameLayout('tienlen').hand;
    expect(stretched.scaleX).toBe(1.48);
    expect(stretched.scaleY).toBe(0.72);
    expect(stretched.scale).toBe(1);

    // Persisted raw storage retains independent axes
    const localStored = getLocalLayouts().tienlen.hand;
    expect(localStored.scaleX).toBe(1.48);
    expect(localStored.scaleY).toBe(0.72);

    // Resetting both stretch axes back to 1:1 returns to default and prunes local override
    setBlockTransform('tienlen', 'hand', { scaleX: 1, scaleY: 1 });
    expect(getMergedGameLayout('tienlen').hand).toBeUndefined();
    expect(getLocalLayouts().tienlen).toBeUndefined();
  });

  it('rejects or clamps extreme, NaN, Infinity, and wrong-type transform values strictly within bounds', () => {
    const adversarial = {
      dxPct: Number.MAX_VALUE,
      dyPct: -Number.MAX_VALUE,
      scale: Number.POSITIVE_INFINITY,
      scaleX: Number.NEGATIVE_INFINITY,
      scaleY: '1.5' as unknown as number,
      opacity: Number.NaN,
      hidden: 1 as unknown as boolean,
      zIndex: Number.POSITIVE_INFINITY,
    } as Partial<UiBlockTransform>;

    const clean = sanitizeTransform(adversarial);
    expect(clean).toEqual({
      dxPct: 90,
      dyPct: -90,
      scale: 1,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      hidden: true,
      zIndex: 0,
    });
    for (const num of [
      clean.dxPct,
      clean.dyPct,
      clean.scale,
      clean.scaleX,
      clean.scaleY,
      clean.opacity,
      clean.zIndex,
    ]) {
      expect(Number.isFinite(num)).toBe(true);
    }

    // Direct setBlockTransform clamps extreme bounds cleanly
    setBlockTransform('cribbage', 'board', {
      dxPct: -999,
      dyPct: 999,
      scale: 0.01,
      scaleX: 9.9,
      scaleY: -4.2,
      opacity: 99,
      zIndex: 9999,
    });
    expect(getMergedGameLayout('cribbage').board).toEqual({
      dxPct: -90,
      dyPct: 90,
      scale: 0.5,
      scaleX: 1.8,
      scaleY: 0.5,
      opacity: 1,
      hidden: false,
      zIndex: 25,
    });

    // sanitizeGameLayout ignores non-object slots and empty slot names
    const sanitizedMap = sanitizeGameLayout({
      '': { dxPct: 10 },
      badArray: [1, 2, 3],
      badPrimitive: 'invalid',
      validSlot: { scaleX: 2.5, scaleY: 0.1, zIndex: -100 },
    });
    expect(Object.keys(sanitizedMap)).toEqual(['validSlot']);
    expect(sanitizedMap.validSlot.scaleX).toBe(1.8);
    expect(sanitizedMap.validSlot.scaleY).toBe(0.5);
    expect(sanitizedMap.validSlot.zIndex).toBe(-5);
  });

  it('maintains strict per-game layout isolation across the full 100-game catalog', () => {
    expect(COUPLE_GAMES.length).toBe(100);

    // Verify every single one of our 100 games isolates its own slots cleanly
    for (let idx = 0; idx < COUPLE_GAMES.length; idx++) {
      const game = COUPLE_GAMES[idx];
      const nextGame = COUPLE_GAMES[(idx + 1) % COUPLE_GAMES.length];
      const expectedScaleX = Math.round((0.7 + ((idx % 10) * 0.08)) * 100) / 100;
      const expectedScaleY = Math.round((1.4 - ((idx % 7) * 0.07)) * 100) / 100;

      setBlockTransform(game.id, 'board', {
        dxPct: (idx % 20) - 10,
        scaleX: expectedScaleX,
        scaleY: expectedScaleY,
      });

      const current = getMergedGameLayout(game.id);
      expect(current.board.scaleX).toBe(expectedScaleX);
      expect(current.board.scaleY).toBe(expectedScaleY);
      expect(getMergedGameLayout(nextGame.id).board).toBeUndefined();

      resetGameLayout(game.id);
      expect(getMergedGameLayout(game.id)).toEqual({});
    }

    // Verify simultaneous multi-game isolation across early, mid, and century-cap (#98-#100) games
    const sampleGames = [
      COUPLE_GAMES[0].id,
      COUPLE_GAMES[24].id,
      COUPLE_GAMES[49].id,
      COUPLE_GAMES[74].id,
      COUPLE_GAMES[97].id,
      COUPLE_GAMES[98].id,
      COUPLE_GAMES[99].id,
    ];
    sampleGames.forEach((gid, i) => {
      setBlockTransform(gid, 'controls', {
        dxPct: i * 4 - 12,
        scaleX: 1 + i * 0.05,
        scaleY: 1 - i * 0.04,
      });
    });

    resetGameLayout(sampleGames[3]);
    expect(getMergedGameLayout(sampleGames[3])).toEqual({});
    for (let i = 0; i < sampleGames.length; i++) {
      if (i === 3) continue;
      expect(getMergedGameLayout(sampleGames[i]).controls.dxPct).toBe(i * 4 - 12);
    }

    // Regression guard: ALL 100/100 COUPLE_GAMES layouts must survive sanitizeLayoutsFile & JSON round-trip without truncation
    resetAllLayouts();
    const allHundredLayouts: Record<string, GameUiLayout> = {};
    COUPLE_GAMES.forEach((g, idx) => {
      allHundredLayouts[g.id] = {
        board: sanitizeTransform({
          dxPct: (idx % 17) - 8,
          scaleX: 0.8 + (idx % 5) * 0.1,
          scaleY: 1.2 - (idx % 4) * 0.08,
        }),
      };
    });
    const sanitizedFile = sanitizeLayoutsFile({
      version: 1,
      updatedAt: 1700000000000,
      layouts: allHundredLayouts,
    });
    expect(sanitizedFile).not.toBeNull();
    expect(Object.keys(sanitizedFile!.layouts)).toHaveLength(100);
    expect(sanitizedFile!.layouts[COUPLE_GAMES[99].id].board).toEqual(
      allHundredLayouts[COUPLE_GAMES[99].id].board,
    );

    const importedAll = importLayoutsJson(JSON.stringify(sanitizedFile));
    expect(importedAll.ok).toBe(true);
    expect(Object.keys(getLocalLayouts())).toHaveLength(100);
    expect(getMergedGameLayout(COUPLE_GAMES[99].id).board).toEqual(
      allHundredLayouts[COUPLE_GAMES[99].id].board,
    );
  });

  it('recovers safely from corrupted or restricted localStorage without throwing', () => {
    const corruptPayloads = [
      '{truncated-json',
      'null',
      '42',
      '"not-an-object"',
      '[]',
      JSON.stringify({ version: 99, layouts: { tienlen: {} } }),
      JSON.stringify({ version: 1, layouts: 'broken' }),
    ];

    for (const payload of corruptPayloads) {
      globalThis.localStorage.setItem(UI_LAYOUTS_STORAGE_KEY, payload);
      expect(() => getLocalLayouts()).not.toThrow();
      expect(getLocalLayouts()).toEqual({});
      expect(getMergedGameLayout('tienlen')).toEqual({});
    }

    // Corrupted preference values fall back cleanly to safe defaults
    globalThis.localStorage.setItem(UI_EDIT_ENABLED_STORAGE_KEY, 'not-a-bool');
    globalThis.localStorage.setItem(UI_PHONE_PRESET_STORAGE_KEY, 'nokia3310');
    globalThis.localStorage.setItem(UI_SYNC_ROOM_STORAGE_KEY, 'random-string');
    expect(getUiEditMode()).toBe(false);
    expect(getPhonePreset()).toBe('iphone14');
    expect(getSyncLayoutToRoom()).toBe(true);

    // Subsequent writes recover cleanly over corrupted storage
    setBlockTransform('lanternsky', 'controls', { scaleX: 1.2, scaleY: 0.9 });
    expect(getMergedGameLayout('lanternsky').controls.scaleX).toBe(1.2);
    expect(getMergedGameLayout('lanternsky').controls.scaleY).toBe(0.9);

    // Throwing Storage (e.g. Safari Private Mode quota error) never crashes callers
    const throwingStorage: Storage = {
      length: 0,
      clear: () => {
        throw new Error('QuotaExceededError');
      },
      getItem: () => {
        throw new Error('SecurityError');
      },
      key: () => null,
      removeItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    Object.defineProperty(globalThis, 'localStorage', {
      value: throwingStorage,
      configurable: true,
      writable: true,
    });

    expect(() => getLocalLayouts()).not.toThrow();
    expect(getLocalLayouts()).toEqual({});
    expect(() => setBlockTransform('chess', 'board', { scaleX: 1.1 })).not.toThrow();
    expect(() => setUiEditMode(true)).not.toThrow();
    expect(() => setPhonePreset('iphonese')).not.toThrow();
    expect(() => setSyncLayoutToRoom(false)).not.toThrow();
    expect(getUiEditMode()).toBe(false);
    expect(getPhonePreset()).toBe('iphone14');
    expect(getSyncLayoutToRoom()).toBe(true);
  });
});
