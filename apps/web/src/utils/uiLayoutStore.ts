import { useCallback, useEffect, useMemo, useState } from 'react';
import bundledDefaultLayoutsRaw from '../config/defaultLayouts.json';

export interface UiBlockTransform {
  dxPct: number;
  dyPct: number;
  scale: number;
  scaleX: number;
  scaleY: number;
  opacity: number;
  hidden: boolean;
  zIndex: number;
}

export type GameUiLayout = Record<string, UiBlockTransform>;

export interface UiLayoutsFile {
  version: 1;
  updatedAt: number;
  layouts: Record<string, GameUiLayout>;
}

export type PhonePresetId = 'iphone14' | 'iphonese' | 'android' | 'full';

export interface PhonePresetMeta {
  id: PhonePresetId;
  label: string;
  shortLabel: string;
  width: number | null;
  height: number | null;
  notchStyle: 'island' | 'none' | 'punch';
}

export const PHONE_PRESETS: Record<PhonePresetId, PhonePresetMeta> = {
  iphone14: {
    id: 'iphone14',
    label: 'iPhone 14/15 (844×390)',
    shortLabel: '844×390',
    width: 844,
    height: 390,
    notchStyle: 'island',
  },
  iphonese: {
    id: 'iphonese',
    label: 'iPhone SE (667×375)',
    shortLabel: '667×375',
    width: 667,
    height: 375,
    notchStyle: 'none',
  },
  android: {
    id: 'android',
    label: 'Android (915×412)',
    shortLabel: '915×412',
    width: 915,
    height: 412,
    notchStyle: 'punch',
  },
  full: {
    id: 'full',
    label: 'Toàn màn hình',
    shortLabel: 'Full',
    width: null,
    height: null,
    notchStyle: 'none',
  },
};

export const DEFAULT_BLOCK_TRANSFORM: Readonly<UiBlockTransform> = {
  dxPct: 0,
  dyPct: 0,
  scale: 1,
  scaleX: 1,
  scaleY: 1,
  opacity: 1,
  hidden: false,
  zIndex: 0,
};

export const UI_LAYOUTS_STORAGE_KEY = 'gg2d_ui_layouts_v1';
export const UI_EDIT_ENABLED_STORAGE_KEY = 'gg2d_ui_edit_enabled_v1';
export const UI_PHONE_PRESET_STORAGE_KEY = 'gg2d_ui_phone_preset_v1';
export const UI_SYNC_ROOM_STORAGE_KEY = 'gg2d_ui_sync_room_v1';

const LAYOUT_CHANGE_EVENT = 'gg2d-ui-layout-change';
const EDIT_MODE_CHANGE_EVENT = 'gg2d-ui-edit-mode-change';
const PHONE_PRESET_CHANGE_EVENT = 'gg2d-ui-phone-preset-change';
const SYNC_ROOM_CHANGE_EVENT = 'gg2d-ui-sync-room-change';

export const DEFAULT_SLOT_LABELS: Record<string, string> = {
  header: 'Thanh Tiêu Đề',
  board: 'Bàn Chơi',
  hand: 'Bài Trên Tay',
  controls: 'Nút Thao Tác',
  sidebar: 'Bảng Điểm / Bên Phải',
  opponent: 'Khu Đối Thủ',
  dice: 'Xúc Xắc 3D',
  chat: 'Chat & Cảm Xúc',
  table: 'Sân Bài Giữa',
  spotlight: 'Thông Báo Bot',
  darewheel: 'Vòng Quay Hình Phạt',
};

function clamp(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function sanitizeTransform(input?: Partial<UiBlockTransform> | null): UiBlockTransform {
  const dxRaw = typeof input?.dxPct === 'number' ? input.dxPct : DEFAULT_BLOCK_TRANSFORM.dxPct;
  const dyRaw = typeof input?.dyPct === 'number' ? input.dyPct : DEFAULT_BLOCK_TRANSFORM.dyPct;
  const scaleRaw = typeof input?.scale === 'number' ? input.scale : DEFAULT_BLOCK_TRANSFORM.scale;
  const scaleXRaw = typeof input?.scaleX === 'number' ? input.scaleX : DEFAULT_BLOCK_TRANSFORM.scaleX;
  const scaleYRaw = typeof input?.scaleY === 'number' ? input.scaleY : DEFAULT_BLOCK_TRANSFORM.scaleY;
  const opacityRaw =
    typeof input?.opacity === 'number' ? input.opacity : DEFAULT_BLOCK_TRANSFORM.opacity;
  const zIndexRaw =
    typeof input?.zIndex === 'number' ? input.zIndex : DEFAULT_BLOCK_TRANSFORM.zIndex;

  return {
    dxPct: round2(clamp(dxRaw, -90, 90, DEFAULT_BLOCK_TRANSFORM.dxPct)),
    dyPct: round2(clamp(dyRaw, -90, 90, DEFAULT_BLOCK_TRANSFORM.dyPct)),
    scale: round2(clamp(scaleRaw, 0.5, 1.5, DEFAULT_BLOCK_TRANSFORM.scale)),
    scaleX: round2(clamp(scaleXRaw, 0.5, 1.8, DEFAULT_BLOCK_TRANSFORM.scaleX)),
    scaleY: round2(clamp(scaleYRaw, 0.5, 1.8, DEFAULT_BLOCK_TRANSFORM.scaleY)),
    opacity: round2(clamp(opacityRaw, 0.2, 1, DEFAULT_BLOCK_TRANSFORM.opacity)),
    hidden: Boolean(input?.hidden),
    zIndex: Math.round(clamp(zIndexRaw, -5, 25, DEFAULT_BLOCK_TRANSFORM.zIndex)),
  };
}

export function isDefaultTransform(t: UiBlockTransform): boolean {
  return (
    Math.abs(t.dxPct) < 0.01 &&
    Math.abs(t.dyPct) < 0.01 &&
    Math.abs(t.scale - 1) < 0.005 &&
    Math.abs((t.scaleX ?? 1) - 1) < 0.005 &&
    Math.abs((t.scaleY ?? 1) - 1) < 0.005 &&
    Math.abs(t.opacity - 1) < 0.005 &&
    !t.hidden &&
    t.zIndex === 0
  );
}

export function sanitizeGameLayout(raw: unknown): GameUiLayout {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: GameUiLayout = {};
  const entries = Object.entries(raw as Record<string, unknown>).slice(0, 32);
  for (const [slotId, val] of entries) {
    const cleanSlot = slotId.trim().slice(0, 48);
    if (!cleanSlot || !val || typeof val !== 'object' || Array.isArray(val)) continue;
    result[cleanSlot] = sanitizeTransform(val as Partial<UiBlockTransform>);
  }
  return result;
}

export function sanitizeLayoutsFile(raw: unknown): UiLayoutsFile | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (obj.version !== 1) return null;
  if (!obj.layouts || typeof obj.layouts !== 'object' || Array.isArray(obj.layouts)) return null;

  const layouts: Record<string, GameUiLayout> = {};
  const entries = Object.entries(obj.layouts as Record<string, unknown>).slice(0, 128);
  for (const [gameId, gameLayoutRaw] of entries) {
    const cleanGameId = gameId.trim().slice(0, 48);
    if (!cleanGameId) continue;
    const sanitized = sanitizeGameLayout(gameLayoutRaw);
    if (Object.keys(sanitized).length > 0) {
      layouts[cleanGameId] = sanitized;
    }
  }

  return {
    version: 1,
    updatedAt: typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : 0,
    layouts,
  };
}

function getStorage(): Storage | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Ignore restricted/private-mode storage errors
  }
  return null;
}

function broadcastEvent(name: string, detail?: unknown): void {
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent(name, { detail }));
    }
  } catch {
    // Ignore non-DOM test runtimes
  }
}

const BUNDLED_DEFAULT_LAYOUTS: Record<string, GameUiLayout> =
  sanitizeLayoutsFile(bundledDefaultLayoutsRaw)?.layouts ?? {};

let serverHydratedLayouts: Record<string, GameUiLayout> = {};

function cloneLayoutsMap(source: Record<string, GameUiLayout>): Record<string, GameUiLayout> {
  const out: Record<string, GameUiLayout> = {};
  for (const [gameId, layout] of Object.entries(source)) {
    const clonedGame: GameUiLayout = {};
    for (const [slotId, t] of Object.entries(layout)) {
      clonedGame[slotId] = { ...t };
    }
    out[gameId] = clonedGame;
  }
  return out;
}

export function getBundledDefaultLayouts(): Record<string, GameUiLayout> {
  const merged = cloneLayoutsMap(BUNDLED_DEFAULT_LAYOUTS);
  for (const [gameId, serverLayout] of Object.entries(serverHydratedLayouts)) {
    merged[gameId] = {
      ...(merged[gameId] ?? {}),
      ...sanitizeGameLayout(serverLayout),
    };
  }
  return merged;
}

export function getLocalLayouts(): Record<string, GameUiLayout> {
  const storage = getStorage();
  if (!storage) return {};
  try {
    const raw = storage.getItem(UI_LAYOUTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    const asFile = sanitizeLayoutsFile(parsed);
    if (asFile) return asFile.layouts;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const obj = parsed as Record<string, unknown>;
      // Never misparse a corrupted or future-version UiLayoutsFile envelope as a raw gameId map
      if ('version' in obj || 'layouts' in obj) return {};
      const map: Record<string, GameUiLayout> = {};
      for (const [gameId, gameRaw] of Object.entries(obj).slice(0, 128)) {
        const sanitized = sanitizeGameLayout(gameRaw);
        if (Object.keys(sanitized).length > 0) map[gameId] = sanitized;
      }
      return map;
    }
  } catch {
    return {};
  }
  return {};
}

function saveLocalLayouts(layouts: Record<string, GameUiLayout>): void {
  const storage = getStorage();
  if (storage) {
    try {
      const file: UiLayoutsFile = {
        version: 1,
        updatedAt: Date.now(),
        layouts,
      };
      storage.setItem(UI_LAYOUTS_STORAGE_KEY, JSON.stringify(file));
    } catch {
      // Ignore storage quota errors
    }
  }
  broadcastEvent(LAYOUT_CHANGE_EVENT, layouts);
}

/**
 * Merge priority: localStorage > roomSyncedLayout > server/bundled defaultLayouts.json > DEFAULT_BLOCK_TRANSFORM.
 */
export function getMergedGameLayout(
  gameId: string,
  roomSyncedLayout?: GameUiLayout,
): GameUiLayout {
  const defaults = getBundledDefaultLayouts()[gameId] ?? {};
  const room = roomSyncedLayout ? sanitizeGameLayout(roomSyncedLayout) : {};
  const local = getLocalLayouts()[gameId] ?? {};

  const merged: GameUiLayout = {};
  for (const [slotId, t] of Object.entries(defaults)) {
    merged[slotId] = sanitizeTransform(t);
  }
  for (const [slotId, t] of Object.entries(room)) {
    merged[slotId] = sanitizeTransform(t);
  }
  for (const [slotId, t] of Object.entries(local)) {
    merged[slotId] = sanitizeTransform(t);
  }
  return merged;
}

export function setBlockTransform(
  gameId: string,
  slotId: string,
  partial: Partial<UiBlockTransform>,
): GameUiLayout {
  const local = getLocalLayouts();
  const existingGame = { ...(local[gameId] ?? {}) };
  const base = existingGame[slotId] ?? getBundledDefaultLayouts()[gameId]?.[slotId] ?? DEFAULT_BLOCK_TRANSFORM;
  const nextTransform = sanitizeTransform({ ...base, ...partial });

  const bundledHasSlot = Boolean(getBundledDefaultLayouts()[gameId]?.[slotId]);
  if (isDefaultTransform(nextTransform) && !bundledHasSlot) {
    delete existingGame[slotId];
  } else {
    existingGame[slotId] = nextTransform;
  }

  if (Object.keys(existingGame).length === 0) {
    delete local[gameId];
  } else {
    local[gameId] = existingGame;
  }

  saveLocalLayouts(local);
  return getMergedGameLayout(gameId);
}

export function setFullGameLayout(gameId: string, layout: GameUiLayout): void {
  const local = getLocalLayouts();
  const sanitized = sanitizeGameLayout(layout);
  if (Object.keys(sanitized).length === 0) {
    delete local[gameId];
  } else {
    local[gameId] = sanitized;
  }
  saveLocalLayouts(local);
}

export function resetBlockTransform(gameId: string, slotId: string): void {
  const local = getLocalLayouts();
  const bundledHasSlot = Boolean(getBundledDefaultLayouts()[gameId]?.[slotId]);
  if (bundledHasSlot) {
    const existingGame = { ...(local[gameId] ?? {}) };
    existingGame[slotId] = { ...DEFAULT_BLOCK_TRANSFORM };
    local[gameId] = existingGame;
    saveLocalLayouts(local);
    return;
  }
  if (!local[gameId]) return;
  const nextGame = { ...local[gameId] };
  delete nextGame[slotId];
  if (Object.keys(nextGame).length === 0) {
    delete local[gameId];
  } else {
    local[gameId] = nextGame;
  }
  saveLocalLayouts(local);
}

export function resetGameLayout(gameId: string): void {
  const local = getLocalLayouts();
  delete local[gameId];
  saveLocalLayouts(local);
}

export function resetAllLayouts(): void {
  saveLocalLayouts({});
}

export function hydrateFromServerLayouts(file: UiLayoutsFile | null | undefined): void {
  const sanitized = sanitizeLayoutsFile(file);
  if (!sanitized) return;
  serverHydratedLayouts = cloneLayoutsMap(sanitized.layouts);
  broadcastEvent(LAYOUT_CHANGE_EVENT, serverHydratedLayouts);
}

export function buildMergedLayoutsFile(): UiLayoutsFile {
  const base = getBundledDefaultLayouts();
  const local = getLocalLayouts();
  const merged: Record<string, GameUiLayout> = cloneLayoutsMap(base);

  for (const [gameId, localGame] of Object.entries(local)) {
    const combined: GameUiLayout = { ...(merged[gameId] ?? {}) };
    for (const [slotId, t] of Object.entries(localGame)) {
      const clean = sanitizeTransform(t);
      if (isDefaultTransform(clean)) {
        delete combined[slotId];
      } else {
        combined[slotId] = clean;
      }
    }
    if (Object.keys(combined).length > 0) {
      merged[gameId] = combined;
    } else {
      delete merged[gameId];
    }
  }

  return {
    version: 1,
    updatedAt: Date.now(),
    layouts: merged,
  };
}

export function exportLayoutsJson(): string {
  return JSON.stringify(buildMergedLayoutsFile(), null, 2);
}

export function importLayoutsJson(
  raw: string,
): { ok: true; file: UiLayoutsFile } | { ok: false; error: string } {
  try {
    const parsed: unknown = JSON.parse(raw);
    const sanitized = sanitizeLayoutsFile(parsed);
    if (!sanitized) {
      return {
        ok: false,
        error: 'JSON không đúng định dạng UiLayoutsFile (cần version: 1 và object layouts).',
      };
    }
    saveLocalLayouts(sanitized.layouts);
    return { ok: true, file: sanitized };
  } catch {
    return { ok: false, error: 'Chuỗi JSON không hợp lệ, hãy kiểm tra lại cú pháp.' };
  }
}

export function isValidPhonePreset(value: unknown): value is PhonePresetId {
  return value === 'iphone14' || value === 'iphonese' || value === 'android' || value === 'full';
}

export function getUiEditMode(): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    return storage.getItem(UI_EDIT_ENABLED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setUiEditMode(enabled: boolean): void {
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(UI_EDIT_ENABLED_STORAGE_KEY, enabled ? 'true' : 'false');
    } catch {
      // Ignore storage errors
    }
  }
  broadcastEvent(EDIT_MODE_CHANGE_EVENT, enabled);
}

export function toggleUiEditMode(): boolean {
  const next = !getUiEditMode();
  setUiEditMode(next);
  return next;
}

export function getPhonePreset(): PhonePresetId {
  const storage = getStorage();
  if (!storage) return 'iphone14';
  try {
    const raw = storage.getItem(UI_PHONE_PRESET_STORAGE_KEY);
    return isValidPhonePreset(raw) ? raw : 'iphone14';
  } catch {
    return 'iphone14';
  }
}

export function setPhonePreset(preset: PhonePresetId): void {
  const safe: PhonePresetId = isValidPhonePreset(preset) ? preset : 'iphone14';
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(UI_PHONE_PRESET_STORAGE_KEY, safe);
    } catch {
      // Ignore storage errors
    }
  }
  broadcastEvent(PHONE_PRESET_CHANGE_EVENT, safe);
}

export function getSyncLayoutToRoom(): boolean {
  const storage = getStorage();
  if (!storage) return true;
  try {
    const raw = storage.getItem(UI_SYNC_ROOM_STORAGE_KEY);
    if (raw === null) return true;
    return raw !== 'false';
  } catch {
    return true;
  }
}

export function setSyncLayoutToRoom(enabled: boolean): void {
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(UI_SYNC_ROOM_STORAGE_KEY, enabled ? 'true' : 'false');
    } catch {
      // Ignore storage errors
    }
  }
  broadcastEvent(SYNC_ROOM_CHANGE_EVENT, enabled);
}

// ============================================================================
// React Hooks
// ============================================================================

export function useUiLayouts(): Record<string, GameUiLayout> {
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const bump = () => setVersion((v) => v + 1);
    const onStorage = (e: StorageEvent) => {
      if (e.key === UI_LAYOUTS_STORAGE_KEY) bump();
    };
    window.addEventListener(LAYOUT_CHANGE_EVENT, bump);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(LAYOUT_CHANGE_EVENT, bump);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  return useMemo(() => {
    void version;
    return buildMergedLayoutsFile().layouts;
  }, [version]);
}

export function useGameUiLayout(gameId: string, roomSyncedLayout?: GameUiLayout): GameUiLayout {
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const bump = () => setVersion((v) => v + 1);
    const onStorage = (e: StorageEvent) => {
      if (e.key === UI_LAYOUTS_STORAGE_KEY) bump();
    };
    window.addEventListener(LAYOUT_CHANGE_EVENT, bump);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(LAYOUT_CHANGE_EVENT, bump);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  return useMemo(() => {
    void version;
    return getMergedGameLayout(gameId, roomSyncedLayout);
  }, [gameId, roomSyncedLayout, version]);
}

export function useUiEditMode(): readonly [boolean, (enabled: boolean) => void] {
  const [enabled, setEnabledState] = useState<boolean>(() => getUiEditMode());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onCustom = (e: Event) => {
      const detail = (e as CustomEvent<boolean>).detail;
      setEnabledState(typeof detail === 'boolean' ? detail : getUiEditMode());
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === UI_EDIT_ENABLED_STORAGE_KEY) setEnabledState(getUiEditMode());
    };
    window.addEventListener(EDIT_MODE_CHANGE_EVENT, onCustom);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(EDIT_MODE_CHANGE_EVENT, onCustom);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const update = useCallback((next: boolean) => {
    setUiEditMode(next);
    setEnabledState(next);
  }, []);

  return [enabled, update] as const;
}

export function usePhonePreset(): readonly [PhonePresetId, (preset: PhonePresetId) => void] {
  const [preset, setPresetState] = useState<PhonePresetId>(() => getPhonePreset());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onCustom = (e: Event) => {
      const detail = (e as CustomEvent<PhonePresetId>).detail;
      setPresetState(isValidPhonePreset(detail) ? detail : getPhonePreset());
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === UI_PHONE_PRESET_STORAGE_KEY) setPresetState(getPhonePreset());
    };
    window.addEventListener(PHONE_PRESET_CHANGE_EVENT, onCustom);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(PHONE_PRESET_CHANGE_EVENT, onCustom);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const update = useCallback((next: PhonePresetId) => {
    setPhonePreset(next);
    setPresetState(isValidPhonePreset(next) ? next : 'iphone14');
  }, []);

  return [preset, update] as const;
}

export function useSyncLayoutToRoom(): readonly [boolean, (enabled: boolean) => void] {
  const [enabled, setEnabledState] = useState<boolean>(() => getSyncLayoutToRoom());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onCustom = (e: Event) => {
      const detail = (e as CustomEvent<boolean>).detail;
      setEnabledState(typeof detail === 'boolean' ? detail : getSyncLayoutToRoom());
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === UI_SYNC_ROOM_STORAGE_KEY) setEnabledState(getSyncLayoutToRoom());
    };
    window.addEventListener(SYNC_ROOM_CHANGE_EVENT, onCustom);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(SYNC_ROOM_CHANGE_EVENT, onCustom);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const update = useCallback((next: boolean) => {
    setSyncLayoutToRoom(next);
    setEnabledState(next);
  }, []);

  return [enabled, update] as const;
}

// ============================================================================
// DOM Discovery & Live CSS Individual Transform Applier
// ============================================================================

export interface DiscoveredSlot {
  slotId: string;
  label: string;
  element: HTMLElement;
}

function isInsideEditorChrome(el: HTMLElement): boolean {
  return Boolean(el.closest('[data-ui-editor-chrome="true"]'));
}

function hasSlotAncestorInside(el: HTMLElement, stageRoot: HTMLElement): boolean {
  let parent = el.parentElement;
  while (parent && parent !== stageRoot) {
    if (parent.hasAttribute('data-ui-slot')) return true;
    parent = parent.parentElement;
  }
  return false;
}

function isVisibleEnoughForEdit(el: HTMLElement): boolean {
  if (el.dataset.uiLayoutHidden === 'true') return true;
  const rect = el.getBoundingClientRect();
  if (rect.width < 12 || rect.height < 12) return false;
  const computed = typeof window !== 'undefined' ? window.getComputedStyle(el) : null;
  if (computed && computed.display === 'none') return false;
  return true;
}

export function discoverEditableSlots(stageRoot: HTMLElement): DiscoveredSlot[] {
  // PHASE 1 (READ-ONLY): Inspect fallback candidates before mutating any attributes
  const firstHeader = stageRoot.querySelector('header');
  const headerToTag =
    firstHeader instanceof HTMLElement &&
    !isInsideEditorChrome(firstHeader) &&
    !firstHeader.hasAttribute('data-ui-slot') &&
    !firstHeader.querySelector('[data-ui-slot]')
      ? firstHeader
      : null;

  const mainChildrenToTag: Array<{ el: HTMLElement; slotId: string; label: string }> = [];
  const mainEl = stageRoot.querySelector('main');
  if (mainEl instanceof HTMLElement && !isInsideEditorChrome(mainEl)) {
    const existingMainSlots = mainEl.querySelectorAll('[data-ui-slot]');
    if (existingMainSlots.length === 0) {
      let autoCount = 0;
      for (const child of Array.from(mainEl.children)) {
        if (autoCount >= 4) break;
        if (!(child instanceof HTMLElement)) continue;
        if (isInsideEditorChrome(child)) continue;
        if (child.tagName === 'CANVAS' || child.getAttribute('aria-hidden') === 'true') continue;
        const rect = child.getBoundingClientRect();
        if (rect.width < 24 || rect.height < 24) continue;
        autoCount += 1;
        const isAside = child.tagName === 'ASIDE';
        const autoSlotId = isAside ? 'sidebar' : autoCount === 1 ? 'board' : `section-${autoCount}`;
        const autoLabel = isAside
          ? DEFAULT_SLOT_LABELS.sidebar
          : autoCount === 1
            ? DEFAULT_SLOT_LABELS.board
            : `Khu Vực ${autoCount}`;
        mainChildrenToTag.push({ el: child, slotId: autoSlotId, label: autoLabel });
      }
    }
  }

  // PHASE 2 (WRITE-ONLY): Apply fallback data-ui-slot attributes in one batch
  if (headerToTag) {
    headerToTag.setAttribute('data-ui-slot', 'header');
    headerToTag.setAttribute('data-ui-label', DEFAULT_SLOT_LABELS.header);
  }
  for (const item of mainChildrenToTag) {
    item.el.setAttribute('data-ui-slot', item.slotId);
    item.el.setAttribute('data-ui-label', item.label);
  }

  // PHASE 3 (BATCHED READ-ONLY): Collect non-nested [data-ui-slot] candidates & measure visibility together
  const rawNodes = stageRoot.querySelectorAll('[data-ui-slot]');
  const candidates: HTMLElement[] = [];
  for (const node of Array.from(rawNodes)) {
    if (!(node instanceof HTMLElement)) continue;
    if (isInsideEditorChrome(node)) continue;
    if (hasSlotAncestorInside(node, stageRoot)) continue;
    candidates.push(node);
  }

  const visibility = candidates.map((el) => isVisibleEnoughForEdit(el));
  const usedIds = new Set<string>();
  const discovered: DiscoveredSlot[] = [];

  for (let i = 0; i < candidates.length; i++) {
    if (!visibility[i]) continue;
    const node = candidates[i];
    const baseId = node.getAttribute('data-ui-slot')?.trim();
    if (!baseId) continue;

    let slotId = baseId;
    if (usedIds.has(slotId)) {
      let suffix = 2;
      while (usedIds.has(`${baseId}-${suffix}`)) suffix += 1;
      slotId = `${baseId}-${suffix}`;
    }
    usedIds.add(slotId);

    const explicitLabel = node.getAttribute('data-ui-label')?.trim();
    const label = explicitLabel || DEFAULT_SLOT_LABELS[baseId] || baseId;
    discovered.push({ slotId, label, element: node });
  }

  return discovered;
}

function captureOriginalsIfNeeded(el: HTMLElement): void {
  if (el.dataset.uiLayoutManaged === 'true') return;
  el.dataset.uiLayoutManaged = 'true';
  el.dataset.uiOrigTranslate = el.style.translate || '';
  el.dataset.uiOrigScale = el.style.scale || '';
  el.dataset.uiOrigOpacity = el.style.opacity || '';
  el.dataset.uiOrigZIndex = el.style.zIndex || '';
  el.dataset.uiOrigVisibility = el.style.visibility || '';
  el.dataset.uiOrigPointerEvents = el.style.pointerEvents || '';
  el.dataset.uiOrigOutline = el.style.outline || '';
}

function restoreOriginals(el: HTMLElement): void {
  if (el.dataset.uiLayoutManaged !== 'true') return;
  el.style.translate = el.dataset.uiOrigTranslate ?? '';
  el.style.scale = el.dataset.uiOrigScale ?? '';
  el.style.opacity = el.dataset.uiOrigOpacity ?? '';
  el.style.zIndex = el.dataset.uiOrigZIndex ?? '';
  el.style.visibility = el.dataset.uiOrigVisibility ?? '';
  el.style.pointerEvents = el.dataset.uiOrigPointerEvents ?? '';
  el.style.outline = el.dataset.uiOrigOutline ?? '';
  delete el.dataset.uiLayoutHidden;
  delete el.dataset.uiLayoutManaged;
  delete el.dataset.uiOrigTranslate;
  delete el.dataset.uiOrigScale;
  delete el.dataset.uiOrigOpacity;
  delete el.dataset.uiOrigZIndex;
  delete el.dataset.uiOrigVisibility;
  delete el.dataset.uiOrigPointerEvents;
  delete el.dataset.uiOrigOutline;
}

/**
 * Pure write-only cleanup pass stripping any inline layout transforms managed by the HUD Editor.
 * Performs ZERO layout reads (no getBoundingClientRect / getComputedStyle).
 */
export function clearStageLayoutTransforms(stageRoot: HTMLElement): void {
  const managed = stageRoot.querySelectorAll('[data-ui-layout-managed="true"]');
  for (const node of Array.from(managed)) {
    if (node instanceof HTMLElement) {
      restoreOriginals(node);
    }
  }
}

function setStyleIfChanged(
  style: CSSStyleDeclaration,
  prop: 'translate' | 'scale' | 'zIndex' | 'opacity' | 'visibility' | 'pointerEvents' | 'outline',
  value: string,
): void {
  if (style[prop] !== value) {
    style[prop] = value;
  }
}

interface PendingSlotWrite {
  element: HTMLElement;
  transform: UiBlockTransform | null;
  origTranslate: string;
  origScale: string;
  origOpacity: string;
  origZIndex: string;
  origVisibility: string;
  origPointerEvents: string;
  origOutline: string;
  alreadyManaged: boolean;
}

export function applyLayoutToStage(
  stageRoot: HTMLElement,
  layout: GameUiLayout,
  isEditing: boolean,
): DiscoveredSlot[] {
  // Fast dormant short-circuit when not editing and no custom layout entries exist
  if (!isEditing && Object.keys(layout).length === 0) {
    clearStageLayoutTransforms(stageRoot);
    return [];
  }

  // =========================================================================
  // PASS 1 (READ-ONLY): Discover slots, measure stage once, snapshot originals
  // =========================================================================
  const slots = discoverEditableSlots(stageRoot);
  const clientW = stageRoot.clientWidth;
  const clientH = stageRoot.clientHeight;
  let stageW = clientW;
  let stageH = clientH;
  if (stageW <= 0 || stageH <= 0) {
    const stageRect = stageRoot.getBoundingClientRect();
    stageW = Math.max(1, clientW || stageRect.width);
    stageH = Math.max(1, clientH || stageRect.height);
  }

  const previouslyManaged = Array.from(
    stageRoot.querySelectorAll('[data-ui-layout-managed="true"]'),
  );
  const activeElements = new Set<HTMLElement>();
  const pendingWrites: PendingSlotWrite[] = [];

  for (const slot of slots) {
    const el = slot.element;
    activeElements.add(el);
    const rawTransform = layout[slot.slotId];
    const t = rawTransform ? sanitizeTransform(rawTransform) : null;
    const effective = t && !isDefaultTransform(t) ? t : null;
    const alreadyManaged = el.dataset.uiLayoutManaged === 'true';

    pendingWrites.push({
      element: el,
      transform: effective,
      alreadyManaged,
      origTranslate: alreadyManaged ? (el.dataset.uiOrigTranslate ?? '') : (el.style.translate || ''),
      origScale: alreadyManaged ? (el.dataset.uiOrigScale ?? '') : (el.style.scale || ''),
      origOpacity: alreadyManaged ? (el.dataset.uiOrigOpacity ?? '') : (el.style.opacity || ''),
      origZIndex: alreadyManaged ? (el.dataset.uiOrigZIndex ?? '') : (el.style.zIndex || ''),
      origVisibility: alreadyManaged ? (el.dataset.uiOrigVisibility ?? '') : (el.style.visibility || ''),
      origPointerEvents: alreadyManaged
        ? (el.dataset.uiOrigPointerEvents ?? '')
        : (el.style.pointerEvents || ''),
      origOutline: alreadyManaged ? (el.dataset.uiOrigOutline ?? '') : (el.style.outline || ''),
    });
  }

  // =========================================================================
  // PASS 2 (WRITE-ONLY): Apply all inline styles & dataset mutations in one batch
  // =========================================================================
  for (const item of pendingWrites) {
    const { element: el, transform: t } = item;
    if (!t) {
      if (item.alreadyManaged) restoreOriginals(el);
      continue;
    }

    if (!item.alreadyManaged) {
      captureOriginalsIfNeeded(el);
    }

    const tx = round2((t.dxPct / 100) * stageW);
    const ty = round2((t.dyPct / 100) * stageH);

    const effX = clamp(t.scale * t.scaleX, 0.4, 2.0, 1);
    const effY = clamp(t.scale * t.scaleY, 0.4, 2.0, 1);
    const isUnitScale = Math.abs(effX - 1) < 0.005 && Math.abs(effY - 1) < 0.005;

    // CSS individual translate/scale properties NEVER clobber Tailwind transform classes!
    setStyleIfChanged(
      el.style,
      'translate',
      Math.abs(tx) > 0.01 || Math.abs(ty) > 0.01 ? `${tx}px ${ty}px` : item.origTranslate,
    );
    setStyleIfChanged(
      el.style,
      'scale',
      isUnitScale ? item.origScale : `${effX.toFixed(3)} ${effY.toFixed(3)}`,
    );
    setStyleIfChanged(
      el.style,
      'zIndex',
      t.zIndex !== 0 ? String(20 + t.zIndex) : item.origZIndex,
    );

    if (t.hidden) {
      if (el.dataset.uiLayoutHidden !== 'true') el.dataset.uiLayoutHidden = 'true';
      if (isEditing) {
        setStyleIfChanged(el.style, 'opacity', '0.22');
        setStyleIfChanged(el.style, 'visibility', 'visible');
        setStyleIfChanged(el.style, 'pointerEvents', item.origPointerEvents);
        setStyleIfChanged(el.style, 'outline', '2px dashed rgba(251, 191, 36, 0.78)');
      } else {
        setStyleIfChanged(el.style, 'opacity', '0');
        setStyleIfChanged(el.style, 'visibility', 'hidden');
        setStyleIfChanged(el.style, 'pointerEvents', 'none');
        setStyleIfChanged(el.style, 'outline', item.origOutline);
      }
    } else {
      if (el.dataset.uiLayoutHidden !== undefined) delete el.dataset.uiLayoutHidden;
      setStyleIfChanged(el.style, 'visibility', item.origVisibility);
      setStyleIfChanged(el.style, 'pointerEvents', item.origPointerEvents);
      setStyleIfChanged(el.style, 'outline', item.origOutline);
      setStyleIfChanged(
        el.style,
        'opacity',
        Math.abs(t.opacity - 1) > 0.005 ? String(t.opacity) : item.origOpacity,
      );
    }
  }

  // Restore any previously managed element that is no longer in the active slot set
  for (const node of previouslyManaged) {
    if (node instanceof HTMLElement && !activeElements.has(node)) {
      restoreOriginals(node);
    }
  }

  return slots;
}
