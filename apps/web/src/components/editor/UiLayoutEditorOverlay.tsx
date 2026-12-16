import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type { GameId } from '@couple-games/shared';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  CloudUpload,
  Copy,
  Download,
  Eye,
  EyeOff,
  HardDrive,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  DEFAULT_BLOCK_TRANSFORM,
  buildMergedLayoutsFile,
  exportLayoutsJson,
  hydrateFromServerLayouts,
  importLayoutsJson,
  resetAllLayouts,
  resetBlockTransform,
  resetGameLayout,
  sanitizeTransform,
  setBlockTransform,
  useSyncLayoutToRoom,
  type DiscoveredSlot,
  type GameUiLayout,
  type UiBlockTransform,
} from '../../utils/uiLayoutStore';
import {
  clearGithubToken,
  loadGithubToken,
  pushDefaultLayoutsToGithub,
  saveGithubToken,
  saveServerDefaultLayouts,
} from '../../utils/githubLayoutSync';

export interface SlotOverlayBox {
  slotId: string;
  label: string;
  leftPct: number;
  topPct: number;
  widthPct: number;
  heightPct: number;
  pixelWidth: number;
  pixelHeight: number;
}

export type ResizeMode = 'uniform' | 'stretch';

export interface UiLayoutEditorOverlayProps {
  gameId: GameId;
  stageRef: React.RefObject<HTMLDivElement | null>;
  slots: DiscoveredSlot[];
  layout: GameUiLayout;
  snapGrid: boolean;
  resizeMode: ResizeMode;
  selectedSlotId: string | null;
  onSelectSlot: (slotId: string | null) => void;
  onBeforeMutate: () => void;
  onAfterMutate: (nextLayout: GameUiLayout) => void;
  measureVersion: number;
}

type DragKind =
  | 'move'
  | 'resize'
  | 'stretch-right'
  | 'stretch-left'
  | 'stretch-bottom'
  | 'stretch-top';

interface DragState {
  kind: DragKind;
  slotId: string;
  startClientX: number;
  startClientY: number;
  stageW: number;
  stageH: number;
  logicalW: number;
  logicalH: number;
  startTransform: UiBlockTransform;
  boxCenterXPct: number;
  boxCenterYPct: number;
  startBoxPxW: number;
  startBoxPxH: number;
}

function formatScaleBadge(transform: UiBlockTransform): string | null {
  const effX = Math.min(2, Math.max(0.4, transform.scale * transform.scaleX));
  const effY = Math.min(2, Math.max(0.4, transform.scale * transform.scaleY));
  const stretched =
    Math.abs(transform.scaleX - 1) >= 0.01 || Math.abs(transform.scaleY - 1) >= 0.01;
  if (stretched) {
    return `${Math.round(effX * 100)}%×${Math.round(effY * 100)}%`;
  }
  if (Math.abs(transform.scale - 1) >= 0.01) {
    return `${Math.round(effX * 100)}%`;
  }
  return null;
}

export function UiLayoutEditorOverlay({
  gameId,
  stageRef,
  slots,
  layout,
  snapGrid,
  resizeMode,
  selectedSlotId,
  onSelectSlot,
  onBeforeMutate,
  onAfterMutate,
  measureVersion,
}: UiLayoutEditorOverlayProps) {
  const [boxes, setBoxes] = useState<SlotOverlayBox[]>([]);
  const [snapGuideX, setSnapGuideX] = useState(false);
  const [snapGuideY, setSnapGuideY] = useState(false);
  const dragRef = useRef<DragState | null>(null);

  const measureBoxes = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) {
      setBoxes([]);
      return;
    }
    const stageRect = stage.getBoundingClientRect();
    if (stageRect.width < 10 || stageRect.height < 10) return;

    const next: SlotOverlayBox[] = [];
    for (const slot of slots) {
      if (!slot.element.isConnected) continue;
      const rect = slot.element.getBoundingClientRect();
      if (rect.width < 6 || rect.height < 6) continue;
      next.push({
        slotId: slot.slotId,
        label: slot.label,
        leftPct: ((rect.left - stageRect.left) / stageRect.width) * 100,
        topPct: ((rect.top - stageRect.top) / stageRect.height) * 100,
        widthPct: (rect.width / stageRect.width) * 100,
        heightPct: (rect.height / stageRect.height) * 100,
        pixelWidth: rect.width,
        pixelHeight: rect.height,
      });
    }
    setBoxes(next);
  }, [stageRef, slots]);

  useEffect(() => {
    const raf = window.requestAnimationFrame(measureBoxes);
    return () => window.cancelAnimationFrame(raf);
  }, [measureBoxes, layout, measureVersion]);

  const startDrag = (
    e: ReactPointerEvent<HTMLElement>,
    box: SlotOverlayBox,
    kind: DragKind,
  ) => {
    e.stopPropagation();
    e.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;

    const stageRect = stage.getBoundingClientRect();
    if (stageRect.width < 10 || stageRect.height < 10) return;

    onSelectSlot(box.slotId);
    onBeforeMutate();

    const currentTransform = sanitizeTransform(layout[box.slotId] ?? DEFAULT_BLOCK_TRANSFORM);
    dragRef.current = {
      kind,
      slotId: box.slotId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      stageW: stageRect.width,
      stageH: stageRect.height,
      logicalW: Math.max(1, stage.clientWidth || stageRect.width),
      logicalH: Math.max(1, stage.clientHeight || stageRect.height),
      startTransform: currentTransform,
      boxCenterXPct: box.leftPct + box.widthPct / 2,
      boxCenterYPct: box.topPct + box.heightPct / 2,
      startBoxPxW: box.pixelWidth,
      startBoxPxH: box.pixelHeight,
    };

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer events in tests
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    e.stopPropagation();

    if (drag.kind === 'move') {
      const rawDeltaX = ((e.clientX - drag.startClientX) / drag.stageW) * 100;
      const rawDeltaY = ((e.clientY - drag.startClientY) / drag.stageH) * 100;

      let nextDx = drag.startTransform.dxPct + rawDeltaX;
      let nextDy = drag.startTransform.dyPct + rawDeltaY;

      // Optional 8px magnetic snap grid in logical phone pixels
      if (snapGrid) {
        const pxX = Math.round(((nextDx / 100) * drag.logicalW) / 8) * 8;
        const pxY = Math.round(((nextDy / 100) * drag.logicalH) / 8) * 8;
        nextDx = (pxX / drag.logicalW) * 100;
        nextDy = (pxY / drag.logicalH) * 100;
      }

      // Magnetic pink Center X / Center Y alignment guides
      const liveCenterX = drag.boxCenterXPct + (nextDx - drag.startTransform.dxPct);
      const liveCenterY = drag.boxCenterYPct + (nextDy - drag.startTransform.dyPct);
      let snappedX = false;
      let snappedY = false;

      if (Math.abs(liveCenterX - 50) <= 1.6) {
        nextDx += 50 - liveCenterX;
        snappedX = true;
      }
      if (Math.abs(liveCenterY - 50) <= 2.2) {
        nextDy += 50 - liveCenterY;
        snappedY = true;
      }

      setSnapGuideX(snappedX);
      setSnapGuideY(snappedY);

      const updated = setBlockTransform(gameId, drag.slotId, {
        dxPct: nextDx,
        dyPct: nextDy,
      });
      onAfterMutate(updated);
    } else if (drag.kind === 'stretch-right' || drag.kind === 'stretch-left') {
      const sign = drag.kind === 'stretch-right' ? 1 : -1;
      const deltaPxX = (e.clientX - drag.startClientX) * sign;
      const deltaScaleX =
        (2 * deltaPxX * drag.startTransform.scaleX) / Math.max(48, drag.startBoxPxW);
      const updated = setBlockTransform(gameId, drag.slotId, {
        scaleX: drag.startTransform.scaleX + deltaScaleX,
      });
      onAfterMutate(updated);
    } else if (drag.kind === 'stretch-bottom' || drag.kind === 'stretch-top') {
      const sign = drag.kind === 'stretch-bottom' ? 1 : -1;
      const deltaPxY = (e.clientY - drag.startClientY) * sign;
      const deltaScaleY =
        (2 * deltaPxY * drag.startTransform.scaleY) / Math.max(40, drag.startBoxPxH);
      const updated = setBlockTransform(gameId, drag.slotId, {
        scaleY: drag.startTransform.scaleY + deltaScaleY,
      });
      onAfterMutate(updated);
    } else {
      const deltaPxX = e.clientX - drag.startClientX;
      const deltaPxY = e.clientY - drag.startClientY;
      if (resizeMode === 'stretch' || e.shiftKey) {
        const deltaScaleX =
          (2 * deltaPxX * drag.startTransform.scaleX) / Math.max(48, drag.startBoxPxW);
        const deltaScaleY =
          (2 * deltaPxY * drag.startTransform.scaleY) / Math.max(40, drag.startBoxPxH);
        const updated = setBlockTransform(gameId, drag.slotId, {
          scaleX: drag.startTransform.scaleX + deltaScaleX,
          scaleY: drag.startTransform.scaleY + deltaScaleY,
        });
        onAfterMutate(updated);
      } else {
        const scaleDelta =
          (deltaPxX / Math.max(48, drag.startBoxPxW) + deltaPxY / Math.max(48, drag.startBoxPxH)) *
          0.55;
        const nextScale = drag.startTransform.scale + scaleDelta;
        const updated = setBlockTransform(gameId, drag.slotId, {
          scale: nextScale,
        });
        onAfterMutate(updated);
      }
    }
  };

  const finishDrag = (e: ReactPointerEvent<HTMLElement>) => {
    if (!dragRef.current) return;
    e.stopPropagation();
    dragRef.current = null;
    setSnapGuideX(false);
    setSnapGuideY(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore release errors
    }
  };

  return (
    <div
      data-ui-editor-chrome="true"
      data-ui-editor-overlay="true"
      onClick={() => onSelectSlot(null)}
      className="absolute inset-0 z-[55] select-none touch-none"
      style={{
        backgroundImage: snapGrid
          ? 'radial-gradient(circle, rgba(255,255,255,0.16) 1px, transparent 1px)'
          : undefined,
        backgroundSize: snapGrid ? '8px 8px' : undefined,
      }}
    >
      {/* Magnetic Pink Center X / Center Y Alignment Guides */}
      {snapGuideX && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-[2px] bg-pink-500 shadow-[0_0_10px_rgba(236,72,153,0.95)] z-[58]"
        />
      )}
      {snapGuideY && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-[2px] bg-pink-500 shadow-[0_0_10px_rgba(236,72,153,0.95)] z-[58]"
        />
      )}

      {/* Draggable & Resizable Bounding Boxes for Every Discovered Block */}
      {boxes.map((box) => {
        const isSelected = selectedSlotId === box.slotId;
        const transform = sanitizeTransform(layout[box.slotId] ?? DEFAULT_BLOCK_TRANSFORM);
        const isHidden = transform.hidden;
        const scaleBadge = formatScaleBadge(transform);

        return (
          <div
            key={box.slotId}
            role="button"
            tabIndex={0}
            aria-label={`Chọn và kéo thả khối ${box.label}`}
            aria-pressed={isSelected}
            data-ui-editor-box={box.slotId}
            onPointerDown={(e) => startDrag(e, box, 'move')}
            onPointerMove={handlePointerMove}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                onSelectSlot(box.slotId);
              }
            }}
            onClick={(e) => {
              e.stopPropagation();
              onSelectSlot(box.slotId);
            }}
            style={{
              left: `${box.leftPct}%`,
              top: `${box.topPct}%`,
              width: `${box.widthPct}%`,
              height: `${box.heightPct}%`,
            }}
            className={`absolute rounded-lg transition-colors cursor-grab active:cursor-grabbing ${
              isSelected
                ? 'border-2 border-amber-400 bg-amber-400/12 shadow-[0_0_0_1px_rgba(15,23,42,0.85),0_0_16px_rgba(251,191,36,0.45)] z-[57]'
                : isHidden
                  ? 'border-2 border-dashed border-rose-400/80 bg-rose-950/25 z-[56]'
                  : 'border border-dashed border-sky-300/85 bg-sky-400/8 hover:bg-sky-400/16 hover:border-amber-300 z-[56]'
            }`}
          >
            {/* Vietnamese Label Pill */}
            <div
              className={`pointer-events-none absolute top-0.5 left-0.5 max-w-[calc(100%-6px)] inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[9px] font-black leading-none truncate shadow-sm ${
                isSelected
                  ? 'bg-amber-400 text-slate-950'
                  : isHidden
                    ? 'bg-rose-600/95 text-white'
                    : 'bg-slate-950/88 text-sky-100 border border-sky-300/40'
              }`}
            >
              <span className="truncate">{box.label}</span>
              {isHidden && <span className="shrink-0 opacity-90">(Ẩn)</span>}
              {!isHidden && scaleBadge && (
                <span className="shrink-0 opacity-90">{scaleBadge}</span>
              )}
            </div>

            {/* 4 Sleek Cyan Edge Stretch Handles (generous >= 24px touch hit target) */}
            {isSelected && (
              <>
                <button
                  type="button"
                  data-ui-stretch-handle="right"
                  aria-label={`Kéo giãn ngang cạnh phải ${box.label}`}
                  title="Kéo giãn chiều rộng (50%–180%)"
                  onPointerDown={(e) => startDrag(e, box, 'stretch-right')}
                  onPointerMove={handlePointerMove}
                  onPointerUp={finishDrag}
                  onPointerCancel={finishDrag}
                  onClick={(e) => e.stopPropagation()}
                  className="absolute top-1/2 -right-3 -translate-y-1/2 w-6 h-8 flex items-center justify-center cursor-ew-resize z-[59]"
                >
                  <span className="w-1.5 h-5 rounded-full bg-cyan-400 border border-slate-950 shadow-[0_0_8px_rgba(34,211,238,0.85)]" />
                </button>

                <button
                  type="button"
                  data-ui-stretch-handle="left"
                  aria-label={`Kéo giãn ngang cạnh trái ${box.label}`}
                  title="Kéo giãn chiều rộng (50%–180%)"
                  onPointerDown={(e) => startDrag(e, box, 'stretch-left')}
                  onPointerMove={handlePointerMove}
                  onPointerUp={finishDrag}
                  onPointerCancel={finishDrag}
                  onClick={(e) => e.stopPropagation()}
                  className="absolute top-1/2 -left-3 -translate-y-1/2 w-6 h-8 flex items-center justify-center cursor-ew-resize z-[59]"
                >
                  <span className="w-1.5 h-5 rounded-full bg-cyan-400 border border-slate-950 shadow-[0_0_8px_rgba(34,211,238,0.85)]" />
                </button>

                <button
                  type="button"
                  data-ui-stretch-handle="bottom"
                  aria-label={`Kéo giãn dọc cạnh dưới ${box.label}`}
                  title="Kéo giãn chiều cao (50%–180%)"
                  onPointerDown={(e) => startDrag(e, box, 'stretch-bottom')}
                  onPointerMove={handlePointerMove}
                  onPointerUp={finishDrag}
                  onPointerCancel={finishDrag}
                  onClick={(e) => e.stopPropagation()}
                  className="absolute left-1/2 -bottom-3 -translate-x-1/2 w-8 h-6 flex items-center justify-center cursor-ns-resize z-[59]"
                >
                  <span className="w-5 h-1.5 rounded-full bg-cyan-400 border border-slate-950 shadow-[0_0_8px_rgba(34,211,238,0.85)]" />
                </button>

                <button
                  type="button"
                  data-ui-stretch-handle="top"
                  aria-label={`Kéo giãn dọc cạnh trên ${box.label}`}
                  title="Kéo giãn chiều cao (50%–180%)"
                  onPointerDown={(e) => startDrag(e, box, 'stretch-top')}
                  onPointerMove={handlePointerMove}
                  onPointerUp={finishDrag}
                  onPointerCancel={finishDrag}
                  onClick={(e) => e.stopPropagation()}
                  className="absolute left-1/2 -top-3 -translate-x-1/2 w-8 h-6 flex items-center justify-center cursor-ns-resize z-[59]"
                >
                  <span className="w-5 h-1.5 rounded-full bg-cyan-400 border border-slate-950 shadow-[0_0_8px_rgba(34,211,238,0.85)]" />
                </button>

                {/* Golden Bottom-Right Corner Handle (Uniform or Stretch when stretch mode / Shift) */}
                <button
                  type="button"
                  data-ui-corner-handle="true"
                  aria-label={
                    resizeMode === 'stretch'
                      ? `Kéo góc để kéo giãn ngang dọc tự do ${box.label}`
                      : `Kéo góc để thu phóng theo tỷ lệ ${box.label}`
                  }
                  title={
                    resizeMode === 'stretch'
                      ? 'Kéo góc để giãn ngang & dọc tự do (50%–180%)'
                      : 'Kéo góc để phóng to thu nhỏ theo tỷ lệ (giữ Shift để kéo giãn tự do)'
                  }
                  onPointerDown={(e) => startDrag(e, box, 'resize')}
                  onPointerMove={handlePointerMove}
                  onPointerUp={finishDrag}
                  onPointerCancel={finishDrag}
                  onClick={(e) => e.stopPropagation()}
                  className={`absolute -bottom-2 -right-2 w-4.5 h-4.5 rounded-full border-2 border-slate-950 shadow-lg cursor-nwse-resize flex items-center justify-center z-[60] ${
                    resizeMode === 'stretch'
                      ? 'bg-gradient-to-br from-cyan-300 to-amber-400'
                      : 'bg-gradient-to-br from-amber-300 to-amber-500'
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-950/80" />
                </button>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ============================================================================
// Selected Block Inspector + Hidden Blocks Recovery Bar
// ============================================================================

export interface SelectedBlockInspectorProps {
  gameId: GameId;
  slots: DiscoveredSlot[];
  layout: GameUiLayout;
  selectedSlotId: string | null;
  resizeMode: ResizeMode;
  onChangeResizeMode: (mode: ResizeMode) => void;
  onSelectSlot: (slotId: string | null) => void;
  onBeforeMutate: () => void;
  onAfterMutate: (nextLayout: GameUiLayout) => void;
  dockedMode: 'desktop-dock' | 'mobile-floating';
}

export function SelectedBlockInspector({
  gameId,
  slots,
  layout,
  selectedSlotId,
  resizeMode,
  onChangeResizeMode,
  onSelectSlot,
  onBeforeMutate,
  onAfterMutate,
  dockedMode,
}: SelectedBlockInspectorProps) {
  const [collapsed, setCollapsed] = useState(false);

  const selectedSlot = useMemo(
    () => slots.find((s) => s.slotId === selectedSlotId) ?? null,
    [slots, selectedSlotId],
  );

  const hiddenSlots = useMemo(() => {
    const out: Array<{ slotId: string; label: string }> = [];
    for (const [slotId, t] of Object.entries(layout)) {
      if (t?.hidden) {
        const match = slots.find((s) => s.slotId === slotId);
        out.push({ slotId, label: match?.label ?? slotId });
      }
    }
    return out;
  }, [layout, slots]);

  const currentTransform = selectedSlot
    ? sanitizeTransform(layout[selectedSlot.slotId] ?? DEFAULT_BLOCK_TRANSFORM)
    : DEFAULT_BLOCK_TRANSFORM;

  const updateSelected = (partial: Partial<UiBlockTransform>, recordUndo = false) => {
    if (!selectedSlot) return;
    if (recordUndo) onBeforeMutate();
    const updated = setBlockTransform(gameId, selectedSlot.slotId, partial);
    onAfterMutate(updated);
  };

  const handleResetSelected = () => {
    if (!selectedSlot) return;
    onBeforeMutate();
    resetBlockTransform(gameId, selectedSlot.slotId);
    const nextLayout: GameUiLayout = { ...layout };
    delete nextLayout[selectedSlot.slotId];
    onAfterMutate(nextLayout);
  };

  const isMobile = dockedMode === 'mobile-floating';

  return (
    <div
      data-ui-editor-chrome="true"
      className={
        isMobile
          ? 'fixed bottom-1.5 left-1/2 -translate-x-1/2 z-[62] w-[min(calc(100%-12px),560px)] rounded-2xl bg-slate-950/96 border border-white/20 shadow-2xl px-2.5 py-1.5 text-slate-100'
          : 'shrink-0 bg-slate-950/95 border-t border-white/15 px-3 py-2 text-slate-100'
      }
    >
      {/* Hidden Blocks Recovery Strip */}
      {hiddenSlots.length > 0 && (
        <div className="mb-1.5 flex items-center gap-1.5 flex-wrap text-[10px]">
          <span className="font-black text-amber-300 shrink-0">Khối đang ẩn:</span>
          {hiddenSlots.map((item) => (
            <button
              key={item.slotId}
              type="button"
              aria-label={`Hiện lại khối ${item.label}`}
              onClick={() => {
                onBeforeMutate();
                const updated = setBlockTransform(gameId, item.slotId, { hidden: false });
                onAfterMutate(updated);
                onSelectSlot(item.slotId);
              }}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/20 hover:bg-amber-400/35 border border-amber-300/50 text-amber-100 font-bold cursor-pointer"
            >
              <Eye className="w-3 h-3" />
              Hiện {item.label}
            </button>
          ))}
        </div>
      )}

      {/* Inspector Header + Collapse Toggle */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          {selectedSlot ? (
            <>
              <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
              <span className="text-[11px] font-black text-amber-200 truncate">
                {selectedSlot.label}
              </span>
              {formatScaleBadge(currentTransform) && (
                <span
                  data-ui-inspector-scale="true"
                  className="px-1.5 py-0.5 rounded-md bg-cyan-500/20 border border-cyan-400/40 text-[9px] font-black text-cyan-200 shrink-0"
                >
                  {formatScaleBadge(currentTransform)}
                </span>
              )}
              <span className="hidden sm:inline text-[10px] font-bold text-slate-400 shrink-0">
                X {currentTransform.dxPct > 0 ? `+${currentTransform.dxPct}` : currentTransform.dxPct}% ·
                Y {currentTransform.dyPct > 0 ? `+${currentTransform.dyPct}` : currentTransform.dyPct}% ·
                Z {currentTransform.zIndex}
              </span>
            </>
          ) : (
            <span className="text-[11px] font-bold text-slate-300 truncate">
              Chạm vào bất kỳ khối khung xanh nào để kéo thả, thu phóng, chỉnh mờ hoặc ẩn/hiện ({slots.length} khối)
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {!selectedSlot && slots.length > 0 && (
            <div className="hidden md:flex items-center gap-1">
              {slots.slice(0, 5).map((s) => (
                <button
                  key={s.slotId}
                  type="button"
                  onClick={() => onSelectSlot(s.slotId)}
                  className="px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-bold text-sky-100 cursor-pointer"
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}
          {isMobile && selectedSlot && (
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? 'Mở rộng bảng chỉnh khối' : 'Thu gọn bảng chỉnh khối'}
              className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer"
            >
              {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>
      </div>

      {/* Selected Block Controls */}
      {selectedSlot && (!isMobile || !collapsed) && (
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-bold">
          {/* Uniform vs Stretch Mode Toggle Pill */}
          <div className="inline-flex items-center rounded-lg bg-white/8 border border-white/15 p-0.5 shrink-0">
            <button
              type="button"
              data-ui-resize-mode="uniform"
              aria-label="Chế độ thu phóng giữ nguyên tỷ lệ"
              aria-pressed={resizeMode === 'uniform'}
              onClick={() => onChangeResizeMode('uniform')}
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold transition cursor-pointer whitespace-nowrap ${
                resizeMode === 'uniform'
                  ? 'bg-amber-400 text-slate-950 shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              🔒 Tỷ lệ
            </button>
            <button
              type="button"
              data-ui-resize-mode="stretch"
              aria-label="Chế độ kéo giãn ngang dọc độc lập"
              aria-pressed={resizeMode === 'stretch'}
              onClick={() => onChangeResizeMode('stretch')}
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold transition cursor-pointer whitespace-nowrap ${
                resizeMode === 'stretch'
                  ? 'bg-cyan-400 text-slate-950 shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              ↔️ Kéo giãn
            </button>
          </div>

          {resizeMode === 'uniform' ? (
            /* Uniform Scale Slider 50%-150% */
            <label className="inline-flex items-center gap-1">
              <span className="text-slate-300 whitespace-nowrap">
                Cỡ {Math.round(currentTransform.scale * 100)}%
              </span>
              <input
                type="range"
                aria-label="Chỉnh cỡ tỷ lệ"
                min={50}
                max={150}
                step={2}
                value={Math.round(currentTransform.scale * 100)}
                onPointerDown={onBeforeMutate}
                onChange={(e) => updateSelected({ scale: Number(e.target.value) / 100 })}
                className="w-16 sm:w-22 accent-amber-400 cursor-pointer"
              />
            </label>
          ) : (
            /* Independent Stretch Sliders: Width (scaleX) & Height (scaleY) 50%-180% + 1:1 Reset */
            <>
              <label className="inline-flex items-center gap-1">
                <span className="text-cyan-200 whitespace-nowrap">
                  Rộng {Math.round(currentTransform.scaleX * 100)}%
                </span>
                <input
                  type="range"
                  aria-label="Kéo giãn chiều rộng"
                  min={50}
                  max={180}
                  step={2}
                  value={Math.round(currentTransform.scaleX * 100)}
                  onPointerDown={onBeforeMutate}
                  onChange={(e) => updateSelected({ scaleX: Number(e.target.value) / 100 })}
                  className="w-14 sm:w-18 accent-cyan-400 cursor-pointer"
                />
              </label>

              <label className="inline-flex items-center gap-1">
                <span className="text-cyan-200 whitespace-nowrap">
                  Cao {Math.round(currentTransform.scaleY * 100)}%
                </span>
                <input
                  type="range"
                  aria-label="Kéo giãn chiều cao"
                  min={50}
                  max={180}
                  step={2}
                  value={Math.round(currentTransform.scaleY * 100)}
                  onPointerDown={onBeforeMutate}
                  onChange={(e) => updateSelected({ scaleY: Number(e.target.value) / 100 })}
                  className="w-14 sm:w-18 accent-cyan-400 cursor-pointer"
                />
              </label>

              <button
                type="button"
                data-ui-reset-aspect="true"
                aria-label={`Đặt lại tỷ lệ ngang dọc 1:1 cho ${selectedSlot.label}`}
                onClick={() => updateSelected({ scaleX: 1, scaleY: 1 }, true)}
                title="Đặt lại kéo giãn ngang/dọc về tỷ lệ 1:1"
                className="px-1.5 py-0.5 rounded-md bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/45 text-cyan-100 font-black text-[10px] cursor-pointer"
              >
                1:1
              </button>
            </>
          )}

          {/* Opacity Slider 20%-100% */}
          <label className="inline-flex items-center gap-1">
            <span className="text-slate-300 whitespace-nowrap">
              Mờ {Math.round(currentTransform.opacity * 100)}%
            </span>
            <input
              type="range"
              aria-label="Chỉnh độ mờ"
              min={20}
              max={100}
              step={5}
              value={Math.round(currentTransform.opacity * 100)}
              onPointerDown={onBeforeMutate}
              onChange={(e) => updateSelected({ opacity: Number(e.target.value) / 100 })}
              className="w-14 sm:w-18 accent-sky-400 cursor-pointer"
            />
          </label>

          {/* Action Buttons: Hide/Show, Layer Up/Down, Reset Block */}
          <div className="flex items-center gap-1 ml-auto">
            <button
              type="button"
              aria-label={
                currentTransform.hidden
                  ? `Hiện khối ${selectedSlot.label}`
                  : `Ẩn khối ${selectedSlot.label}`
              }
              aria-pressed={currentTransform.hidden}
              onClick={() => updateSelected({ hidden: !currentTransform.hidden }, true)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border cursor-pointer ${
                currentTransform.hidden
                  ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-100'
                  : 'bg-white/10 hover:bg-white/20 border-white/15 text-slate-100'
              }`}
            >
              {currentTransform.hidden ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              <span>{currentTransform.hidden ? 'Hiện' : 'Ẩn'}</span>
            </button>

            <button
              type="button"
              aria-label={`Đưa khối ${selectedSlot.label} lên tầng trên`}
              onClick={() => updateSelected({ zIndex: currentTransform.zIndex + 1 }, true)}
              title="Đưa lên tầng trên"
              className="inline-flex items-center gap-0.5 px-1.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-slate-100 cursor-pointer"
            >
              <ArrowUp className="w-3 h-3" />
              <span className="hidden sm:inline">Lên</span>
            </button>

            <button
              type="button"
              aria-label={`Đẩy khối ${selectedSlot.label} xuống tầng dưới`}
              onClick={() => updateSelected({ zIndex: currentTransform.zIndex - 1 }, true)}
              title="Đẩy xuống tầng dưới"
              className="inline-flex items-center gap-0.5 px-1.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-slate-100 cursor-pointer"
            >
              <ArrowDown className="w-3 h-3" />
              <span className="hidden sm:inline">Xuống</span>
            </button>

            <button
              type="button"
              aria-label={`Đặt lại vị trí và kích thước khối ${selectedSlot.label}`}
              onClick={handleResetSelected}
              title="Đặt lại vị trí & kích thước khối này"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/25 hover:bg-rose-500/40 border border-rose-400/40 text-rose-100 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Đặt lại</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 3-Way Global Default Persistence Modal ("💾 Lưu Mặc Định")
// ============================================================================

export interface SaveDefaultsModalProps {
  open: boolean;
  gameId: GameId;
  layout: GameUiLayout;
  serverAvailable: boolean;
  onSyncLayoutToRoom?: (layout: GameUiLayout) => void;
  onLayoutChanged: () => void;
  onClose: () => void;
}

export function SaveDefaultsModal({
  open,
  gameId,
  layout,
  serverAvailable,
  onSyncLayoutToRoom,
  onLayoutChanged,
  onClose,
}: SaveDefaultsModalProps) {
  const [syncToRoom, setSyncToRoom] = useSyncLayoutToRoom();
  const [showGithubPanel, setShowGithubPanel] = useState(false);
  const [showImportPanel, setShowImportPanel] = useState(false);
  const [githubToken, setGithubToken] = useState(() => loadGithubToken());
  const [importText, setImportText] = useState('');
  const [busyAction, setBusyAction] = useState<'server' | 'github' | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    kind: 'ok' | 'err';
    text: string;
    link?: string;
  } | null>(null);

  useEffect(() => {
    if (!open || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  if (!open) return null;

  const handleSaveLocal = () => {
    if (syncToRoom && onSyncLayoutToRoom) {
      onSyncLayoutToRoom(layout);
    }
    setStatusBanner({
      kind: 'ok',
      text: syncToRoom && onSyncLayoutToRoom
        ? 'Đã lưu bố cục cục bộ & đồng bộ sang phòng Online cho người thương!'
        : 'Đã lưu bố cục trên trình duyệt này (tự động giữ nguyên khi tải lại trang)!',
    });
  };

  const handleSaveToServer = async () => {
    setBusyAction('server');
    setStatusBanner(null);
    const merged = buildMergedLayoutsFile();
    const res = await saveServerDefaultLayouts(merged);
    setBusyAction(null);
    if (res.ok && res.data) {
      hydrateFromServerLayouts(res.data);
      onLayoutChanged();
      setStatusBanner({ kind: 'ok', text: res.message });
    } else {
      setStatusBanner({ kind: 'err', text: res.message });
    }
  };

  const handlePushGithub = async () => {
    saveGithubToken(githubToken);
    setBusyAction('github');
    setStatusBanner(null);
    const merged = buildMergedLayoutsFile();
    const res = await pushDefaultLayoutsToGithub({
      token: githubToken,
      file: merged,
    });
    setBusyAction(null);
    setStatusBanner({
      kind: res.ok ? 'ok' : 'err',
      text: res.message,
      link: res.commitUrl,
    });
  };

  const handleCopyJson = async () => {
    const json = exportLayoutsJson();
    try {
      await navigator.clipboard.writeText(json);
      setStatusBanner({ kind: 'ok', text: 'Đã sao chép toàn bộ JSON bố cục vào bộ nhớ tạm!' });
    } catch {
      setStatusBanner({ kind: 'err', text: 'Trình duyệt chặn Clipboard — hãy dùng nút Tải file JSON.' });
    }
  };

  const handleDownloadJson = () => {
    const json = `${exportLayoutsJson()}\n`;
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'defaultLayouts.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setStatusBanner({
      kind: 'ok',
      text: 'Đã tải xuống defaultLayouts.json (chép vào apps/web/src/config/ để làm mặc định mã nguồn)!',
    });
  };

  const handleImportJson = () => {
    const res = importLayoutsJson(importText);
    if (res.ok) {
      onSyncLayoutToRoom?.(res.file.layouts[gameId] ?? {});
      onLayoutChanged();
      setShowImportPanel(false);
      setImportText('');
      setStatusBanner({
        kind: 'ok',
        text: `Đã nhập bố cục thành công cho ${Object.keys(res.file.layouts).length} trò chơi!`,
      });
    } else {
      setStatusBanner({ kind: 'err', text: res.error });
    }
  };

  return (
    <div
      data-ui-editor-chrome="true"
      role="dialog"
      aria-modal="true"
      aria-label="Lưu và xuất bố cục HUD mặc định"
      onClick={onClose}
      className="fixed inset-0 z-[70] bg-slate-950/82 flex items-center justify-center p-2.5 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-slate-900 border border-white/20 shadow-2xl p-3.5 sm:p-4 text-slate-100 space-y-3"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Save className="w-4 h-4 text-amber-400 shrink-0" />
            <h3 className="font-black text-sm text-white truncate">
              Lưu Bố Cục HUD Mặc Định
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại lưu bố cục"
            className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Status Toast */}
        {statusBanner && (
          <div
            className={`rounded-xl px-3 py-2 text-[11px] font-bold border ${
              statusBanner.kind === 'ok'
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-100'
                : 'bg-rose-500/20 border-rose-400/50 text-rose-100'
            }`}
          >
            <p>{statusBanner.text}</p>
            {statusBanner.link && (
              <a
                href={statusBanner.link}
                target="_blank"
                rel="noreferrer"
                className="underline text-amber-300 mt-1 inline-block"
              >
                Xem commit trên GitHub →
              </a>
            )}
          </div>
        )}

        {/* Path 1: Local Save + Online Room Sync */}
        <div className="rounded-xl bg-white/6 border border-white/12 p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold text-white">1. Lưu cục bộ &amp; Đồng bộ phòng</div>
              <div className="text-[10px] text-slate-300">
                Mọi thao tác kéo thả đã tự động lưu trên trình duyệt này.
              </div>
            </div>
            <button
              type="button"
              aria-label="Lưu bố cục cục bộ ngay"
              onClick={handleSaveLocal}
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-black text-[11px] cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Lưu Ngay
            </button>
          </div>

          <label className="flex items-center gap-2 text-[11px] font-semibold text-sky-100 cursor-pointer pt-1 border-t border-white/10">
            <input
              type="checkbox"
              checked={syncToRoom}
              onChange={(e) => {
                setSyncToRoom(e.target.checked);
                if (e.target.checked && onSyncLayoutToRoom) {
                  onSyncLayoutToRoom(layout);
                }
              }}
              className="accent-sky-400 cursor-pointer"
            />
            <span>Đồng bộ bố cục cho người thương trong phòng Online</span>
          </label>
        </div>

        {/* Path 2: Write Directly to Local/Node Server Source File */}
        {serverAvailable && (
          <div className="rounded-xl bg-indigo-500/12 border border-indigo-400/35 p-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-indigo-100">
                2. Ghi thẳng làm mặc định mã nguồn
              </div>
              <div className="text-[10px] text-indigo-200/80">
                Cập nhật trực tiếp <code>defaultLayouts.json</code> qua máy chủ Node.
              </div>
            </div>
            <button
              type="button"
              aria-label="Ghi bố cục mặc định lên máy chủ"
              disabled={busyAction !== null}
              onClick={() => void handleSaveToServer()}
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 disabled:opacity-50 text-white font-black text-[11px] cursor-pointer"
            >
              <HardDrive className="w-3.5 h-3.5" />
              {busyAction === 'server' ? 'Đang ghi...' : 'Ghi Mặc Định'}
            </button>
          </div>
        )}

        {/* Path 3: Push Directly to GitHub Pages Repo */}
        <div className="rounded-xl bg-amber-500/10 border border-amber-400/35 p-2.5 space-y-2">
          <button
            type="button"
            aria-expanded={showGithubPanel}
            aria-label="Mở hoặc đóng mục đẩy bố cục mặc định lên GitHub Pages"
            onClick={() => setShowGithubPanel((v) => !v)}
            className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <CloudUpload className="w-4 h-4 text-amber-300 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-amber-100">
                  {serverAvailable ? '3.' : '2.'} Đẩy Làm Mặc Định Lên GitHub Pages
                </div>
                <div className="text-[10px] text-amber-200/80 truncate">
                  Commit <code>defaultLayouts.json</code> vào <code>lev24197/vinhyeuly</code>
                </div>
              </div>
            </div>
            {showGithubPanel ? (
              <ChevronUp className="w-4 h-4 text-amber-200 shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-amber-200 shrink-0" />
            )}
          </button>

          {showGithubPanel && (
            <div className="space-y-2 pt-1.5 border-t border-amber-300/20">
              <input
                type="password"
                aria-label="Nhập GitHub Personal Access Token"
                value={githubToken}
                onChange={(e) => setGithubToken(e.target.value)}
                placeholder="GitHub PAT (ghp_... quyền Contents: Read & Write)"
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-amber-300/35 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
              />
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  aria-label="Xóa GitHub token đã lưu"
                  onClick={() => {
                    clearGithubToken();
                    setGithubToken('');
                  }}
                  className="text-[10px] font-bold text-slate-400 hover:text-rose-300 cursor-pointer"
                >
                  Xóa token đã lưu
                </button>
                <button
                  type="button"
                  aria-label="Đẩy tệp bố cục mặc định lên GitHub Pages"
                  disabled={busyAction !== null || !githubToken.trim()}
                  onClick={() => void handlePushGithub()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 disabled:opacity-50 text-slate-950 font-black text-[11px] cursor-pointer"
                >
                  <CloudUpload className="w-3.5 h-3.5" />
                  {busyAction === 'github' ? 'Đang đẩy...' : 'Đẩy Lên GitHub'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* JSON Export / Import / Download & Reset Utilities */}
        <div className="space-y-2 pt-1 border-t border-white/12">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              aria-label="Sao chép JSON bố cục HUD vào bộ nhớ tạm"
              onClick={() => void handleCopyJson()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-[11px] font-bold text-slate-100 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy JSON
            </button>
            <button
              type="button"
              aria-expanded={showImportPanel}
              aria-label="Mở hoặc đóng khung nhập JSON bố cục HUD"
              onClick={() => setShowImportPanel((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-[11px] font-bold text-slate-100 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Nhập JSON
            </button>
            <button
              type="button"
              aria-label="Tải xuống tệp defaultLayouts.json"
              onClick={handleDownloadJson}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-[11px] font-bold text-slate-100 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Tải defaultLayouts.json
            </button>
          </div>

          {showImportPanel && (
            <div className="space-y-1.5">
              <textarea
                rows={4}
                aria-label="Dán chuỗi JSON bố cục HUD để nhập"
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder='Dán chuỗi JSON {"version": 1, "layouts": { ... }}'
                className="w-full p-2 rounded-lg bg-slate-950 border border-white/20 text-[11px] font-mono text-slate-100 focus:outline-none focus:border-sky-400"
              />
              <button
                type="button"
                aria-label="Áp dụng chuỗi JSON bố cục HUD"
                onClick={handleImportJson}
                className="px-3 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-[11px] cursor-pointer"
              >
                Áp Dụng JSON
              </button>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1 text-[10px]">
            <button
              type="button"
              aria-label={`Đặt lại bố cục mặc định cho trò chơi ${gameId}`}
              onClick={() => {
                resetGameLayout(gameId);
                onLayoutChanged();
                onSyncLayoutToRoom?.({});
                setStatusBanner({ kind: 'ok', text: `Đã đặt lại bố cục gốc cho game "${gameId}".` });
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 font-bold cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Đặt lại game này
            </button>
            <button
              type="button"
              aria-label="Đặt lại toàn bộ bố cục HUD của mọi trò chơi về mặc định"
              onClick={() => {
                resetAllLayouts();
                onLayoutChanged();
                onSyncLayoutToRoom?.({});
                setStatusBanner({ kind: 'ok', text: 'Đã xóa toàn bộ tùy chỉnh cục bộ về mặc định.' });
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/8 hover:bg-rose-500/25 text-slate-300 hover:text-rose-200 font-bold cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              Đặt lại tất cả
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
