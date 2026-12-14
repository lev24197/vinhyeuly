import { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import type { CoupleGameMeta, GameCategory, GameId } from '@couple-games/shared';
import { Bot, Clock, Dices, Gamepad2, Sparkles, Users, X } from 'lucide-react';
import { soundManager } from '../utils/sound';
import { GameCoverArt } from './shared';

export interface RandomGameModalProps {
  open: boolean;
  games: CoupleGameMeta[];
  onClose: () => void;
  onCreateRoomForGame: (gameId: GameId) => void;
  onQuickBotForGame: (gameId: GameId) => void;
}

type ModalCategoryFilter = 'all' | GameCategory;

// Decelerating slot-shuffle intervals: 55ms -> 90ms -> 150ms -> 230ms
const SHUFFLE_INTERVALS_MS: readonly number[] = [
  55, 55, 55, 55, 55, 55,
  90, 90, 90, 90,
  150, 150, 150,
  230, 230,
];

const CATEGORY_TABS: ReadonlyArray<{
  id: ModalCategoryFilter;
  emoji: string;
  label: string;
}> = [
  { id: 'all', emoji: '✨', label: 'Tất cả' },
  { id: 'card', emoji: '🃏', label: 'Game Bài' },
  { id: 'board', emoji: '♟️', label: 'Cờ' },
  { id: 'folk', emoji: '🎲', label: 'Dân Gian 3D' },
  { id: 'arcade', emoji: '🕹️', label: 'Arcade' },
  { id: 'couple', emoji: '💕', label: 'Cặp Đôi' },
];

export function RandomGameModal({
  open,
  games,
  onClose,
  onCreateRoomForGame,
  onQuickBotForGame,
}: RandomGameModalProps) {
  const [category, setCategory] = useState<ModalCategoryFilter>('all');
  const [isShuffling, setIsShuffling] = useState(false);
  const [displayIndex, setDisplayIndex] = useState(0);
  const [pickedGame, setPickedGame] = useState<CoupleGameMeta | null>(null);
  const [spinNonce, setSpinNonce] = useState(0);

  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const lastPickedIdRef = useRef<GameId | null>(null);

  const availableGames = useMemo(
    () => games.filter((g) => g.status === 'available'),
    [games]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<ModalCategoryFilter, number> = {
      all: availableGames.length,
      card: 0,
      board: 0,
      folk: 0,
      arcade: 0,
      couple: 0,
    };
    for (const g of availableGames) {
      counts[g.category] = (counts[g.category] ?? 0) + 1;
    }
    return counts;
  }, [availableGames]);

  const candidates = useMemo(() => {
    if (category === 'all') return availableGames;
    return availableGames.filter((g) => g.category === category);
  }, [availableGames, category]);

  const clearShuffleTimers = () => {
    for (const tid of timersRef.current) {
      clearTimeout(tid);
    }
    timersRef.current = [];
  };

  // Start a smooth decelerating slot-shuffle reel whenever modal opens, category changes, or user re-rolls
  useEffect(() => {
    if (!open) {
      clearShuffleTimers();
      setIsShuffling(false);
      return;
    }

    clearShuffleTimers();

    if (candidates.length === 0) {
      setPickedGame(null);
      setIsShuffling(false);
      return;
    }

    if (candidates.length === 1) {
      setDisplayIndex(0);
      setPickedGame(candidates[0]);
      lastPickedIdRef.current = candidates[0].id;
      setIsShuffling(false);
      return;
    }

    // Choose the final landing game upfront (avoid immediate repeat when possible)
    let targetIdx = Math.floor(Math.random() * candidates.length);
    if (
      lastPickedIdRef.current &&
      candidates[targetIdx].id === lastPickedIdRef.current
    ) {
      targetIdx = (targetIdx + 1 + Math.floor(Math.random() * (candidates.length - 1))) % candidates.length;
    }

    setPickedGame(null);
    setIsShuffling(true);

    let elapsed = 0;
    let cursor = Math.floor(Math.random() * candidates.length);

    SHUFFLE_INTERVALS_MS.forEach((stepMs, stepIdx) => {
      elapsed += stepMs;
      const isFinalStep = stepIdx === SHUFFLE_INTERVALS_MS.length - 1;

      if (isFinalStep) {
        const finalIdx = targetIdx;
        const tid = setTimeout(() => {
          const winner = candidates[finalIdx];
          setDisplayIndex(finalIdx);
          setPickedGame(winner);
          lastPickedIdRef.current = winner.id;
          setIsShuffling(false);
          soundManager.playWin();
          try {
            confetti({
              particleCount: 75,
              spread: 72,
              origin: { y: 0.56 },
              colors: [winner.accentFrom, winner.accentTo, '#FBBF24', '#FF6B8B', '#38BDF8'],
            });
          } catch {
            // ignore in environments without canvas
          }
        }, elapsed);
        timersRef.current.push(tid);
      } else {
        // Advance reel cursor smoothly without stuttering on same card twice
        cursor = (cursor + 1 + (stepIdx % 2)) % candidates.length;
        if (stepIdx === SHUFFLE_INTERVALS_MS.length - 2 && cursor === targetIdx) {
          cursor = (cursor + 1) % candidates.length;
        }
        const frameIdx = cursor;
        const tid = setTimeout(() => {
          setDisplayIndex(frameIdx);
          soundManager.playStone();
        }, elapsed);
        timersRef.current.push(tid);
      }
    });

    return () => clearShuffleTimers();
  }, [open, candidates, spinNonce]);

  // Escape key dismissal
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const activeGame =
    pickedGame ?? candidates[displayIndex % Math.max(1, candidates.length)] ?? null;
  const prevPreview =
    candidates.length > 1
      ? candidates[(displayIndex - 1 + candidates.length) % candidates.length]
      : null;
  const nextPreview =
    candidates.length > 1 ? candidates[(displayIndex + 1) % candidates.length] : null;

  const handleCategoryChange = (nextCat: ModalCategoryFilter) => {
    if (nextCat === category) {
      setSpinNonce((n) => n + 1);
      return;
    }
    setCategory(nextCat);
  };

  const handleReroll = () => {
    setSpinNonce((n) => n + 1);
  };

  const handleCreateRoom = () => {
    if (!activeGame || isShuffling) return;
    onClose();
    onCreateRoomForGame(activeGame.id);
  };

  const handleQuickBot = () => {
    if (!activeGame || isShuffling) return;
    onClose();
    onQuickBotForGame(activeGame.id);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: 'var(--theme-surface, #FFFFFF)',
          color: 'var(--theme-ink, #2D1B2E)',
          borderColor: 'var(--theme-border, #FECDD3)',
        }}
        className="glass-panel-v3 rounded-3xl max-w-xl w-full max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl border-2 animate-pop-in"
      >
        {/* Compact Modal Header */}
        <div
          style={{
            borderColor: 'var(--theme-border, #FECDD3)',
            backgroundColor: 'var(--theme-bg, #FFF8F3)',
          }}
          className="shrink-0 px-3 sm:px-5 py-2 sm:py-3 [@media(max-height:500px)]:py-1.5 border-b flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              style={{
                background:
                  'linear-gradient(135deg, var(--theme-accent-from, #FF6B8B), var(--theme-accent-to, #FF9A76))',
              }}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center text-white shadow-xs shrink-0"
            >
              <Dices className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="font-black text-sm sm:text-base leading-tight truncate">
                🎲 Hôm Nay Chơi Gì?
              </h2>
              <p
                style={{ color: 'var(--theme-muted-ink, #64748B)' }}
                className="hidden sm:block [@media(max-height:500px)]:hidden text-[11px] font-bold truncate"
              >
                Để định mệnh chọn 1 trong {availableGames.length} trò chơi cho hai bạn!
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng chọn game ngẫu nhiên"
            style={{
              backgroundColor: 'var(--theme-surface, #FFFFFF)',
              borderColor: 'var(--theme-border, #FECDD3)',
              color: 'var(--theme-ink, #2D1B2E)',
            }}
            className="p-1.5 rounded-xl border hover:opacity-80 transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category Filter Pills */}
        <div className="shrink-0 px-3 sm:px-5 pt-2 [@media(max-height:500px)]:pt-1.5 flex items-center gap-1 sm:gap-1.5 overflow-x-auto">
          {CATEGORY_TABS.map((tab) => {
            const count = categoryCounts[tab.id];
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                disabled={count === 0}
                onClick={() => handleCategoryChange(tab.id)}
                style={
                  active
                    ? {
                        background:
                          'linear-gradient(90deg, var(--theme-accent-from, #FF6B8B), var(--theme-accent-to, #FF9A76))',
                        color: '#FFFFFF',
                        borderColor: 'transparent',
                      }
                    : {
                        backgroundColor: 'var(--theme-bg, #FFF8F3)',
                        color: 'var(--theme-ink, #2D1B2E)',
                        borderColor: 'var(--theme-border, #FECDD3)',
                      }
                }
                className="px-2 sm:px-2.5 py-1 rounded-xl border text-[11px] font-black inline-flex items-center gap-1 whitespace-nowrap shrink-0 disabled:opacity-40 cursor-pointer transition"
              >
                <span>{tab.emoji}</span>
                <span>{tab.label}</span>
                <span className={active ? 'opacity-90' : 'opacity-60'}>({count})</span>
              </button>
            );
          })}
        </div>

        {/* Slot-Shuffle Reel & Picked Game Spotlight */}
        <div className="flex-1 min-h-0 px-3 sm:px-5 py-2 sm:py-3 [@media(max-height:500px)]:py-1.5 flex flex-col justify-center overflow-y-auto">
          {activeGame ? (
            <div
              style={{
                backgroundColor: 'var(--theme-bg, #FFF8F3)',
                borderColor: isShuffling
                  ? 'var(--theme-accent-from, #FF6B8B)'
                  : 'var(--theme-border, #FECDD3)',
              }}
              className={`rounded-2xl border-2 p-2.5 sm:p-4 [@media(max-height:500px)]:p-2.5 relative overflow-hidden transition-all ${
                isShuffling ? 'shadow-md' : 'shadow-sm'
              }`}
            >
              {/* Status Ribbon + Neighboring Slot Peek */}
              <div className="flex items-center justify-between gap-2 mb-1.5 sm:mb-2">
                <div className="inline-flex items-center gap-1 text-[10px] sm:text-xs font-black uppercase tracking-wider">
                  <Sparkles
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isShuffling ? 'animate-spin text-amber-500' : 'text-amber-500'
                    }`}
                  />
                  <span style={{ color: 'var(--theme-accent-from, #FF6B8B)' }}>
                    {isShuffling ? 'Đang xáo bài định mệnh...' : '🎉 Hôm nay mình chơi:'}
                  </span>
                </div>

                {prevPreview && nextPreview && (
                  <div
                    style={{ color: 'var(--theme-muted-ink, #64748B)' }}
                    className="flex items-center gap-1 text-xs opacity-60 shrink-0"
                    aria-hidden="true"
                  >
                    <span>{prevPreview.emoji}</span>
                    <span>•</span>
                    <span>{nextPreview.emoji}</span>
                  </div>
                )}
              </div>

              {/* Horizontal Game Spotlight Card with GameCoverArt (fits effortlessly inside 844x390 & 667x375) */}
              <div className="flex items-center gap-3 sm:gap-4">
                <div
                  className={`relative w-24 h-20 sm:w-32 sm:h-24 [@media(max-height:500px)]:w-20 [@media(max-height:500px)]:h-16 rounded-2xl overflow-hidden shadow-md border-2 border-white/50 shrink-0 transition-transform duration-150 ${
                    isShuffling ? 'scale-95 rotate-2' : 'scale-100 rotate-0 shimmer-foil'
                  }`}
                >
                  <GameCoverArt
                    gameId={activeGame.id}
                    accentFrom={activeGame.accentFrom}
                    accentTo={activeGame.accentTo}
                    className="w-full h-full"
                  />
                  <span className="absolute bottom-1 right-1 w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-black/35 backdrop-blur-xs border border-white/30 flex items-center justify-center text-lg sm:text-xl shadow-xs">
                    {activeGame.emoji}
                  </span>
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <h3 className="font-black text-base sm:text-xl leading-tight truncate">
                      {activeGame.name}
                    </h3>
                    <span
                      style={{ color: 'var(--theme-accent-from, #FF6B8B)' }}
                      className="text-[11px] sm:text-xs font-extrabold truncate"
                    >
                      {activeGame.subtitle}
                    </span>
                  </div>

                  <div
                    style={{ color: 'var(--theme-muted-ink, #64748B)' }}
                    className="flex items-center gap-3 text-[11px] sm:text-xs font-bold flex-wrap"
                  >
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 shrink-0" />
                      {activeGame.playersLabel}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      {activeGame.durationLabel}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 flex-wrap pt-0.5">
                    {activeGame.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        style={{
                          backgroundColor: 'var(--theme-surface, #FFFFFF)',
                          borderColor: 'var(--theme-border, #FECDD3)',
                          color: 'var(--theme-ink, #2D1B2E)',
                        }}
                        className="text-[10px] font-extrabold px-2 py-0.5 rounded-lg border whitespace-nowrap"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div
              style={{ color: 'var(--theme-muted-ink, #64748B)' }}
              className="text-center py-6 text-xs font-bold"
            >
              Chưa có trò chơi khả dụng trong mục này.
            </div>
          )}
        </div>

        {/* Bottom 3 Clear Action Buttons */}
        <div
          style={{ borderColor: 'var(--theme-border, #FECDD3)' }}
          className="shrink-0 px-3 sm:px-5 pb-2.5 sm:pb-4 pt-2 [@media(max-height:500px)]:pb-2 [@media(max-height:500px)]:pt-1.5 border-t grid grid-cols-3 gap-1.5 sm:gap-2"
        >
          <button
            type="button"
            disabled={isShuffling || !activeGame}
            onClick={handleCreateRoom}
            style={{
              background:
                'linear-gradient(90deg, var(--theme-accent-from, #FF6B8B), var(--theme-accent-to, #FF9A76))',
            }}
            className="arcade-btn-3d py-2 sm:py-2.5 px-2 rounded-xl text-white font-black text-[11px] sm:text-xs disabled:opacity-50 inline-flex items-center justify-center gap-1 cursor-pointer transition whitespace-nowrap"
          >
            <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Tạo Phòng Online</span>
          </button>

          <button
            type="button"
            disabled={isShuffling || !activeGame}
            onClick={handleQuickBot}
            style={{
              backgroundColor: 'var(--theme-bg, #FFF8F3)',
              borderColor: 'var(--theme-border, #FECDD3)',
              color: 'var(--theme-ink, #2D1B2E)',
            }}
            className="py-2 sm:py-2.5 px-2 rounded-xl border font-black text-[11px] sm:text-xs hover:opacity-85 active:scale-[0.98] disabled:opacity-50 inline-flex items-center justify-center gap-1 cursor-pointer transition whitespace-nowrap"
          >
            <Bot className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Đấu Bot / 1 Máy</span>
          </button>

          <button
            type="button"
            disabled={candidates.length < 2}
            onClick={handleReroll}
            style={{
              backgroundColor: 'var(--theme-bg, #FFF8F3)',
              borderColor: 'var(--theme-accent-from, #FF6B8B)',
              color: 'var(--theme-accent-from, #FF6B8B)',
            }}
            className="py-2 sm:py-2.5 px-2 rounded-xl border-2 font-black text-[11px] sm:text-xs hover:opacity-85 active:scale-[0.98] disabled:opacity-40 inline-flex items-center justify-center gap-1 cursor-pointer transition whitespace-nowrap"
          >
            <Dices className={`w-3.5 h-3.5 shrink-0 ${isShuffling ? 'animate-spin' : ''}`} />
            <span className="truncate">{isShuffling ? 'Đang chọn...' : 'Chọn Lại'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
