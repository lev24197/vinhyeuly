import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_BLOCK_TRANSFORM,
  UI_LAYOUTS_STORAGE_KEY,
  buildMergedLayoutsFile,
  exportLayoutsJson,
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
  sanitizeTransform,
  setBlockTransform,
  setFullGameLayout,
  setPhonePreset,
  setSyncLayoutToRoom,
  setUiEditMode,
  type GameUiLayout,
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
});
