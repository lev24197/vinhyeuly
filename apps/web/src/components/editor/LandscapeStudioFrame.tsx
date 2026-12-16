import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { GameId } from '@couple-games/shared';
import {
  Check,
  Grid,
  Monitor,
  Redo2,
  Save,
  Shield,
  Smartphone,
  Undo2,
} from 'lucide-react';
import {
  DEFAULT_BLOCK_TRANSFORM,
  PHONE_PRESETS,
  applyLayoutToStage,
  clearStageLayoutTransforms,
  sanitizeTransform,
  setBlockTransform,
  setFullGameLayout,
  useGameUiLayout,
  usePhonePreset,
  useSyncLayoutToRoom,
  useUiEditMode,
  type DiscoveredSlot,
  type GameUiLayout,
  type PhonePresetId,
} from '../../utils/uiLayoutStore';
import type { ResizeMode } from './UiLayoutEditorOverlay';

const loadEditorOverlayModule = () => import('./UiLayoutEditorOverlay');

const LazyUiLayoutEditorOverlay = lazy(() =>
  loadEditorOverlayModule().then((m) => ({ default: m.UiLayoutEditorOverlay })),
);

const LazySelectedBlockInspector = lazy(() =>
  loadEditorOverlayModule().then((m) => ({ default: m.SelectedBlockInspector })),
);

const LazySaveDefaultsModal = lazy(() =>
  loadEditorOverlayModule().then((m) => ({ default: m.SaveDefaultsModal })),
);

export interface LandscapeStudioFrameProps {
  gameId: GameId;
  roomSyncedLayout?: GameUiLayout;
  serverAvailable: boolean;
  onSyncLayoutToRoom?: (layout: GameUiLayout) => void;
  children: ReactNode;
}

const PRESET_IDS: readonly PhonePresetId[] = ['iphone14', 'iphonese', 'android', 'full'];

function cloneGameLayout(layout: GameUiLayout): GameUiLayout {
  const out: GameUiLayout = {};
  for (const [k, v] of Object.entries(layout)) {
    out[k] = { ...v };
  }
  return out;
}

function detectDesktopViewport(): { isDesktop: boolean; width: number; height: number } {
  if (typeof window === 'undefined') {
    return { isDesktop: false, width: 844, height: 390 };
  }
  const width = window.innerWidth;
  const height = window.innerHeight;
  return {
    isDesktop: width >= 960 && height >= 560,
    width,
    height,
  };
}

function nodeTouchesUiSlot(node: Node): boolean {
  if (node.nodeType !== 1) return false;
  const el = node as Element;
  if (el.getAttribute?.('data-ui-editor-chrome') === 'true') return false;
  if (el.closest?.('[data-ui-editor-chrome="true"]')) return false;
  if (el.matches?.('[data-ui-slot]')) return true;
  return Boolean(el.querySelector?.('[data-ui-slot]'));
}

function recordTouchesUiSlot(rec: MutationRecord): boolean {
  const target = rec.target as Element | null;
  if (target && target.closest?.('[data-ui-editor-chrome="true"]')) return false;
  for (let i = 0; i < rec.addedNodes.length; i++) {
    if (nodeTouchesUiSlot(rec.addedNodes[i])) return true;
  }
  for (let i = 0; i < rec.removedNodes.length; i++) {
    if (nodeTouchesUiSlot(rec.removedNodes[i])) return true;
  }
  return false;
}

export function LandscapeStudioFrame({
  gameId,
  roomSyncedLayout,
  serverAvailable,
  onSyncLayoutToRoom,
  children,
}: LandscapeStudioFrameProps) {
  const [isEditing, setIsEditing] = useUiEditMode();
  const [phonePreset, setPhonePreset] = usePhonePreset();
  const [syncToRoom] = useSyncLayoutToRoom();
  const layout = useGameUiLayout(gameId, roomSyncedLayout);

  const [viewport, setViewport] = useState(detectDesktopViewport);
  const [snapGrid, setSnapGrid] = useState(true);
  const [showSafeArea, setShowSafeArea] = useState(true);
  const [resizeMode, setResizeMode] = useState<ResizeMode>('uniform');
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [discoveredSlots, setDiscoveredSlots] = useState<DiscoveredSlot[]>([]);
  const [measureVersion, setMeasureVersion] = useState(0);

  // Per-game Undo / Redo history stacks
  const [undoStack, setUndoStack] = useState<GameUiLayout[]>([]);
  const [redoStack, setRedoStack] = useState<GameUiLayout[]>([]);

  const stageRef = useRef<HTMLDivElement>(null);
  const layoutRef = useRef(layout);
  layoutRef.current = layout;

  const isEditingRef = useRef(isEditing);
  isEditingRef.current = isEditing;

  const hadAppliedTransformsRef = useRef(false);
  const roomSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hasCustomLayout = Object.keys(layout).length > 0;
  const needsLayoutTracking = isEditing || hasCustomLayout;

  // Track desktop vs mobile viewport dynamically only while editing (desktop bezel emulator)
  useEffect(() => {
    if (!isEditing || typeof window === 'undefined') return;
    setViewport(detectDesktopViewport());
    const onResize = () => setViewport(detectDesktopViewport());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [isEditing]);

  // Reset undo/redo & selection cleanly when switching games
  useEffect(() => {
    setUndoStack([]);
    setRedoStack([]);
    setSelectedSlotId(null);
  }, [gameId]);

  useEffect(() => {
    return () => {
      if (roomSyncTimerRef.current) clearTimeout(roomSyncTimerRef.current);
    };
  }, []);

  const scheduleRoomSync = useCallback(
    (nextLayout: GameUiLayout) => {
      if (!syncToRoom || !onSyncLayoutToRoom) return;
      if (roomSyncTimerRef.current) clearTimeout(roomSyncTimerRef.current);
      roomSyncTimerRef.current = setTimeout(() => {
        roomSyncTimerRef.current = null;
        onSyncLayoutToRoom(nextLayout);
      }, 280);
    },
    [syncToRoom, onSyncLayoutToRoom],
  );

  const pushUndoSnapshot = useCallback(() => {
    setUndoStack((prev) => [...prev.slice(-29), cloneGameLayout(layoutRef.current)]);
    setRedoStack([]);
  }, []);

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const previous = prev[prev.length - 1];
      setRedoStack((r) => [...r.slice(-29), cloneGameLayout(layoutRef.current)]);
      setFullGameLayout(gameId, previous);
      scheduleRoomSync(previous);
      return prev.slice(0, -1);
    });
  }, [gameId, scheduleRoomSync]);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const restored = prev[prev.length - 1];
      setUndoStack((u) => [...u.slice(-29), cloneGameLayout(layoutRef.current)]);
      setFullGameLayout(gameId, restored);
      scheduleRoomSync(restored);
      return prev.slice(0, -1);
    });
  }, [gameId, scheduleRoomSync]);

  const handleAfterMutate = useCallback(
    (nextLayout: GameUiLayout) => {
      scheduleRoomSync(nextLayout);
      setMeasureVersion((v) => v + 1);
    },
    [scheduleRoomSync],
  );

  // Keyboard shortcuts while editing (Undo/Redo, Escape, Arrow Nudge)
  useEffect(() => {
    if (!isEditing || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTextInput =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (isTextInput) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (e.key === 'Escape') {
        if (showSaveModal) setShowSaveModal(false);
        else if (selectedSlotId) setSelectedSlotId(null);
        else setIsEditing(false);
        return;
      }
      if (
        selectedSlotId &&
        (e.key === 'ArrowLeft' ||
          e.key === 'ArrowRight' ||
          e.key === 'ArrowUp' ||
          e.key === 'ArrowDown')
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 2 : 0.5;
        const cur = sanitizeTransform(layoutRef.current[selectedSlotId] ?? DEFAULT_BLOCK_TRANSFORM);
        pushUndoSnapshot();
        const updated = setBlockTransform(gameId, selectedSlotId, {
          dxPct: cur.dxPct + (e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0),
          dyPct: cur.dyPct + (e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0),
        });
        handleAfterMutate(updated);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isEditing,
    showSaveModal,
    selectedSlotId,
    gameId,
    handleUndo,
    handleRedo,
    pushUndoSnapshot,
    handleAfterMutate,
    setIsEditing,
  ]);

  // Apply layout to stage ONLY when editing or a custom layout exists; otherwise stay 100% dormant
  const applyNow = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const editing = isEditingRef.current;
    const currentLayout = layoutRef.current;
    const hasCustom = Object.keys(currentLayout).length > 0;

    if (!editing && !hasCustom) {
      if (hadAppliedTransformsRef.current) {
        clearStageLayoutTransforms(stage);
        hadAppliedTransformsRef.current = false;
      }
      return;
    }

    const found = applyLayoutToStage(stage, currentLayout, editing);
    hadAppliedTransformsRef.current = hasCustom;
    if (editing) {
      setDiscoveredSlots(found);
      setMeasureVersion((v) => v + 1);
    }
  }, []);

  useEffect(() => {
    if (!needsLayoutTracking) {
      if (hadAppliedTransformsRef.current && stageRef.current) {
        clearStageLayoutTransforms(stageRef.current);
        hadAppliedTransformsRef.current = false;
      }
      return;
    }

    applyNow();
    const raf = window.requestAnimationFrame(applyNow);
    return () => window.cancelAnimationFrame(raf);
  }, [applyNow, needsLayoutTracking, layout, isEditing, phonePreset, gameId]);

  useEffect(() => {
    if (!needsLayoutTracking) return;
    const stage = stageRef.current;
    if (!stage) return;

    let rafId: number | null = null;
    const scheduleApply = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        applyNow();
      });
    };

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleApply) : null;
    ro?.observe(stage);

    const mo =
      typeof MutationObserver !== 'undefined'
        ? new MutationObserver((records) => {
            for (const rec of records) {
              if (recordTouchesUiSlot(rec)) {
                scheduleApply();
                break;
              }
            }
          })
        : null;
    mo?.observe(stage, { childList: true, subtree: true });

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      mo?.disconnect();
    };
  }, [applyNow, needsLayoutTracking]);

  const activePresetMeta = PHONE_PRESETS[phonePreset];
  const isDesktopEmulated = Boolean(
    isEditing &&
      viewport.isDesktop &&
      phonePreset !== 'full' &&
      activePresetMeta.width &&
      activePresetMeta.height,
  );

  // Auto-scale desktop phone bezel so it fits comfortably inside any desktop window with zero scroll
  const frameScale = useMemo(() => {
    if (!isDesktopEmulated || !activePresetMeta.width || !activePresetMeta.height) return 1;
    const availW = Math.max(320, viewport.width - 40);
    // Reserve ~44px top studio bar + ~92px bottom inspector dock + padding
    const availH = Math.max(240, viewport.height - 156);
    const bezelW = activePresetMeta.width + 28;
    const bezelH = activePresetMeta.height + 24;
    return Math.min(1.15, availW / bezelW, availH / bezelH);
  }, [isDesktopEmulated, activePresetMeta, viewport]);

  return (
    <div
      data-ui-studio-mode={isEditing ? (isDesktopEmulated ? 'desktop-emulator' : 'mobile-inline') : 'play'}
      className={
        isDesktopEmulated
          ? 'relative h-[100dvh] w-full overflow-hidden bg-[#090D16] flex flex-col select-none'
          : 'relative h-[100dvh] w-full overflow-hidden'
      }
    >
      {/* Scope 100dvh game containers to the emulated landscape phone height on desktop */}
      {isDesktopEmulated && (
        <style>{`
          [data-ui-studio-mode="desktop-emulator"] [data-ui-stage-root="true"] .h-\\[100dvh\\] {
            height: 100% !important;
          }
          [data-ui-studio-mode="desktop-emulator"] [data-ui-stage-root="true"] .min-h-\\[100dvh\\] {
            min-height: 100% !important;
          }
          [data-ui-studio-mode="desktop-emulator"] [data-ui-stage-root="true"] .max-h-\\[100dvh\\] {
            max-height: 100% !important;
          }
        `}</style>
      )}
      {/* Desktop Top Studio Bar */}
      {isDesktopEmulated && (
        <div
          role="toolbar"
          aria-label="Thanh công cụ chỉnh sửa giao diện HUD"
          data-ui-editor-chrome="true"
          className="shrink-0 h-11 px-3 bg-slate-950/95 border-b border-white/15 flex items-center justify-between gap-2 text-slate-100 z-[65]"
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-indigo-500/25 border border-indigo-400/40 text-indigo-100 font-black text-[11px] shrink-0">
              <Smartphone className="w-3.5 h-3.5 text-amber-300" />
              HUD Studio
            </span>

            {/* Phone Presets */}
            <div className="flex items-center gap-1 bg-white/6 p-0.5 rounded-xl border border-white/10">
              {PRESET_IDS.map((pid) => {
                const meta = PHONE_PRESETS[pid];
                const active = phonePreset === pid;
                return (
                  <button
                    key={pid}
                    type="button"
                    aria-pressed={active}
                    aria-label={`Chọn khung giả lập ${meta.label}`}
                    onClick={() => setPhonePreset(pid)}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-extrabold transition cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-gradient-to-r from-amber-400 to-rose-400 text-slate-950 shadow-xs'
                        : 'text-slate-300 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {pid === 'full' ? (
                      <Monitor className="w-3 h-3" />
                    ) : (
                      <Smartphone className="w-3 h-3" />
                    )}
                    <span>{meta.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowSafeArea((v) => !v)}
              aria-pressed={showSafeArea}
              aria-label="Bật hoặc tắt khung vùng an toàn Safe Area"
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-extrabold cursor-pointer ${
                showSafeArea
                  ? 'bg-sky-500/25 border-sky-400/50 text-sky-100'
                  : 'bg-white/8 border-white/15 text-slate-300 hover:bg-white/15'
              }`}
            >
              <Shield className="w-3 h-3" />
              Safe Area
            </button>

            <button
              type="button"
              onClick={() => setSnapGrid((v) => !v)}
              aria-pressed={snapGrid}
              aria-label="Bật hoặc tắt lưới nam châm 8px"
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-extrabold cursor-pointer ${
                snapGrid
                  ? 'bg-fuchsia-500/25 border-fuchsia-400/50 text-fuchsia-100'
                  : 'bg-white/8 border-white/15 text-slate-300 hover:bg-white/15'
              }`}
            >
              <Grid className="w-3 h-3" />
              Lưới 8px
            </button>

            <button
              type="button"
              disabled={undoStack.length === 0}
              onClick={handleUndo}
              title="Hoàn tác (Ctrl+Z)"
              aria-label="Hoàn tác thay đổi bố cục (Ctrl+Z)"
              className="p-1.5 rounded-lg bg-white/8 hover:bg-white/18 disabled:opacity-35 border border-white/15 text-slate-100 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              disabled={redoStack.length === 0}
              onClick={handleRedo}
              title="Làm lại (Ctrl+Shift+Z)"
              aria-label="Làm lại thay đổi bố cục (Ctrl+Shift+Z)"
              className="p-1.5 rounded-lg bg-white/8 hover:bg-white/18 disabled:opacity-35 border border-white/15 text-slate-100 cursor-pointer"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              aria-label="Mở hộp thoại lưu và xuất bố cục HUD mặc định"
              onClick={() => setShowSaveModal(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[11px] cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Lưu Mặc Định
            </button>

            <button
              type="button"
              aria-label="Hoàn tất và thoát chế độ chỉnh sửa HUD"
              onClick={() => setIsEditing(false)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-black text-[11px] cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Xong
            </button>
          </div>
        </div>
      )}

      {/* Mobile / Fullscreen Compact Floating Studio Toolbar */}
      {isEditing && !isDesktopEmulated && (
        <div
          role="toolbar"
          aria-label="Thanh công cụ chỉnh sửa HUD di động"
          data-ui-editor-chrome="true"
          className="fixed top-1.5 right-1.5 z-[64] inline-flex items-center gap-1 rounded-full bg-slate-950/96 border border-white/25 shadow-xl px-1.5 py-1 text-slate-100"
        >
          {viewport.isDesktop && (
            <button
              type="button"
              onClick={() => setPhonePreset('iphone14')}
              title="Bật khung giả lập điện thoại ngang 844×390"
              aria-label="Bật khung giả lập điện thoại ngang 844×390"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-500/35 border border-indigo-300/50 text-indigo-100 text-[10px] font-black cursor-pointer"
            >
              <Smartphone className="w-3 h-3" />
              844×390
            </button>
          )}
          <button
            type="button"
            onClick={() => setSnapGrid((v) => !v)}
            aria-pressed={snapGrid}
            title="Bật/tắt lưới nam châm 8px"
            aria-label="Bật hoặc tắt lưới nam châm 8px"
            className={`p-1 rounded-full border cursor-pointer ${
              snapGrid
                ? 'bg-fuchsia-500/30 border-fuchsia-300/50 text-fuchsia-100'
                : 'bg-white/10 border-white/15 text-slate-300'
            }`}
          >
            <Grid className="w-3 h-3" />
          </button>
          <button
            type="button"
            disabled={undoStack.length === 0}
            onClick={handleUndo}
            title="Hoàn tác"
            aria-label="Hoàn tác thay đổi bố cục"
            className="p-1 rounded-full bg-white/10 disabled:opacity-35 text-slate-100 cursor-pointer"
          >
            <Undo2 className="w-3 h-3" />
          </button>
          <button
            type="button"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
            title="Làm lại"
            aria-label="Làm lại thay đổi bố cục"
            className="p-1 rounded-full bg-white/10 disabled:opacity-35 text-slate-100 cursor-pointer"
          >
            <Redo2 className="w-3 h-3" />
          </button>
          <button
            type="button"
            aria-label="Mở hộp thoại lưu và xuất bố cục HUD"
            onClick={() => setShowSaveModal(true)}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black text-[10px] cursor-pointer"
          >
            <Save className="w-3 h-3" />
            Lưu
          </button>
          <button
            type="button"
            aria-label="Hoàn tất và thoát chế độ chỉnh sửa HUD"
            onClick={() => setIsEditing(false)}
            className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-emerald-500 text-white font-black text-[10px] cursor-pointer"
          >
            <Check className="w-3 h-3" />
            Xong
          </button>
        </div>
      )}

      {/* Center Stage Wrapper (ALWAYS keeps {children} in the exact same tree slot so games NEVER remount!) */}
      <div
        className={
          isDesktopEmulated
            ? 'flex-1 min-h-0 flex items-center justify-center p-2 overflow-hidden relative'
            : 'h-full w-full relative overflow-hidden'
        }
      >
        <div
          style={
            isDesktopEmulated && activePresetMeta.width && activePresetMeta.height
              ? {
                  width: activePresetMeta.width + 24,
                  height: activePresetMeta.height + 20,
                  transform: `scale(${frameScale})`,
                  transformOrigin: 'center center',
                }
              : undefined
          }
          className={
            isDesktopEmulated
              ? 'relative shrink-0 rounded-[34px] bg-gradient-to-b from-slate-700 via-slate-800 to-slate-900 p-[10px_12px] shadow-[0_24px_70px_rgba(0,0,0,0.75)] ring-1 ring-white/20 flex items-center justify-center'
              : 'h-full w-full relative'
          }
        >
          {/* Side physical phone hardware button details in Desktop Emulator */}
          {isDesktopEmulated && (
            <>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-[3px] left-24 w-12 h-[3px] rounded-t bg-slate-500/80"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-[3px] left-32 w-16 h-[3px] rounded-b bg-slate-500/80"
              />
            </>
          )}

          {/* Actual Game Viewport Stage Root */}
          <div
            ref={stageRef}
            data-ui-stage-root="true"
            style={
              isDesktopEmulated && activePresetMeta.width && activePresetMeta.height
                ? {
                    width: activePresetMeta.width,
                    height: activePresetMeta.height,
                    transform: 'translateZ(0)',
                  }
                : undefined
            }
            className={
              isDesktopEmulated
                ? 'relative rounded-[24px] overflow-hidden bg-slate-950 ring-1 ring-black/70'
                : 'relative h-full w-full overflow-hidden'
            }
          >
            {children}

            {/* Realistic Dynamic Island / Punch-Hole Safe-Area Overlay (Desktop Emulator) */}
            {isDesktopEmulated && showSafeArea && (
              <div
                data-ui-editor-chrome="true"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-[54]"
              >
                <div className="absolute inset-y-2 left-[42px] right-[42px] rounded-xl border border-dashed border-sky-400/45" />
                {activePresetMeta.notchStyle === 'island' && (
                  <div className="absolute left-2.5 top-1/2 -translate-y-1/2 w-[26px] h-[94px] rounded-full bg-black/92 border border-white/15 shadow-lg flex flex-col items-center justify-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-800 ring-1 ring-sky-400/35" />
                  </div>
                )}
                {activePresetMeta.notchStyle === 'punch' && (
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-black/92 border border-white/20" />
                )}
                <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 w-28 h-1 rounded-full bg-white/40" />
              </div>
            )}

            {/* Interactive Drag / Resize / Stretch / Alignment Guide Overlay (Lazy-loaded on Edit) */}
            {isEditing && (
              <Suspense fallback={null}>
                <LazyUiLayoutEditorOverlay
                  gameId={gameId}
                  stageRef={stageRef}
                  slots={discoveredSlots}
                  layout={layout}
                  snapGrid={snapGrid}
                  resizeMode={resizeMode}
                  selectedSlotId={selectedSlotId}
                  onSelectSlot={setSelectedSlotId}
                  onBeforeMutate={pushUndoSnapshot}
                  onAfterMutate={handleAfterMutate}
                  measureVersion={measureVersion}
                />
              </Suspense>
            )}
          </div>
        </div>
      </div>

      {/* Selected Block Inspector + Hidden Blocks Recovery Bar (Lazy-loaded on Edit) */}
      {isEditing && (
        <Suspense fallback={null}>
          <LazySelectedBlockInspector
            gameId={gameId}
            slots={discoveredSlots}
            layout={layout}
            selectedSlotId={selectedSlotId}
            resizeMode={resizeMode}
            onChangeResizeMode={setResizeMode}
            onSelectSlot={setSelectedSlotId}
            onBeforeMutate={pushUndoSnapshot}
            onAfterMutate={handleAfterMutate}
            dockedMode={isDesktopEmulated ? 'desktop-dock' : 'mobile-floating'}
          />
        </Suspense>
      )}

      {/* 3-Way Global Default Persistence Modal (Lazy-loaded only when opened) */}
      {showSaveModal && (
        <Suspense fallback={null}>
          <LazySaveDefaultsModal
            open={showSaveModal}
            gameId={gameId}
            layout={layout}
            serverAvailable={serverAvailable}
            onSyncLayoutToRoom={onSyncLayoutToRoom}
            onLayoutChanged={() => {
              applyNow();
              setMeasureVersion((v) => v + 1);
            }}
            onClose={() => setShowSaveModal(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
