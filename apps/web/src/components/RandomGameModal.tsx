import { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import type { CoupleGameMeta, GameId } from '@couple-games/shared';
import { Clock, Dices, Sparkles, Users, X } from 'lucide-react';
import { soundManager, triggerHaptic } from '../utils/sound';
import { GameCoverArt } from './shared';

export interface RandomGameModalProps {
  open: boolean;
  games: CoupleGameMeta[];
  onClose: () => void;
  onCreateRoomForGame: (gameId: GameId) => void;
  onQuickBotForGame: (gameId: GameId) => void;
}

export type CoupleMoodId = 'all' | 'quick3m' | 'brain' | 'couple' | 'arcade60';

interface MoodOption {
  id: CoupleMoodId;
  emoji: string;
  label: string;
  tagline: string;
}

const MOOD_OPTIONS: readonly MoodOption[] = [
  {
    id: 'all',
    emoji: '🎲',
    label: 'Bất Kỳ',
    tagline: 'Quay ngẫu nhiên 3 tựa game hấp dẫn từ toàn bộ kho trò chơi!',
  },
  {
    id: 'quick3m',
    emoji: '⚡',
    label: 'Nhanh 3 Phút',
    tagline: 'Gọn lẹ, kịch tính tức thì — chơi ván ngắn thư giãn ngay!',
  },
  {
    id: 'brain',
    emoji: '♟️',
    label: 'Đấu Trí Căng Não',
    tagline: 'Chiến thuật sắc bén, tính nước cờ & giải đố cực cuốn!',
  },
  {
    id: 'couple',
    emoji: '💕',
    label: 'Ngọt Ngào Cặp Đôi',
    tagline: 'Lãng mạn, hiểu ý nhau & tạo kỷ niệm siêu dễ thương!',
  },
  {
    id: 'arcade60',
    emoji: '🔥',
    label: 'Xả Stress 60fps',
    tagline: 'Tốc độ 60fps mượt mà, phản xạ bùng nổ cười thả ga!',
  },
] as const;

const QUICK_GAME_IDS = new Set<string>([
  'baucua',
  'taixiu',
  'xocdia',
  'cardwar',
  'baicao',
  'lieng',
  'reactionduel',
  'whackamole',
  'flappyduel',
  'colormatch',
  'rpsls',
  'mathduel',
  'fruitninja',
  'pinball',
  'basketball',
  'doodlejump',
  'crossyroad',
  'plinko',
  'miniracer',
  'heartcatcher',
  'stacktower',
  'farkle',
  'darts',
  'archeryduel',
  'bowling2d',
  'tanks2d',
  'airhockey',
  'pong',
  'minisoccer',
  'snakebattle',
  'suikaduel',
  'rhythmtap',
  'simonsays',
  'spaceinvaders',
  'minigolf',
  'typinglove',
  'wordscramble',
  'brickbreaker',
]);

const BRAIN_EXTRA_IDS = new Set<string>([
  'poker',
  'maubinh',
  'phom',
  'catte',
  'xito',
  'ginrummy',
  'hearts',
  'spades',
  'cribbage',
  'solitaireduel',
  'wordle',
  'sudokuduel',
  'mastermind',
  'nonogram',
  'minesweeper',
  'game2048',
  'slidingpuzzle',
  'pikachuconnect',
  'tetrisduel',
  'vietriddles',
  'liarsdice',
  'mahjongsol',
]);

const COUPLE_EXTRA_IDS = new Set<string>([
  'monopoly',
  'ludo',
  'snakesladders',
  'oanquan',
  'drawguess',
  'memory',
  'noitu',
  'hangman',
  'vietriddles',
  'archeryduel',
  'heartcatcher',
  'lanternsky',
]);

// Crisp decelerating 600ms shuffle cadence
const SHUFFLE_STEPS_MS: readonly number[] = [65, 65, 75, 85, 110, 145];

function matchesMood(game: CoupleGameMeta, mood: CoupleMoodId): boolean {
  if (mood === 'all') return true;
  if (mood === 'quick3m') {
    if (QUICK_GAME_IDS.has(game.id)) return true;
    const minMatch = /(\d+)/.exec(game.durationLabel);
    return minMatch !== null && Number(minMatch[1]) <= 4;
  }
  if (mood === 'brain') {
    return game.category === 'board' || BRAIN_EXTRA_IDS.has(game.id);
  }
  if (mood === 'couple') {
    return game.category === 'couple' || COUPLE_EXTRA_IDS.has(game.id);
  }
  return game.category === 'arcade';
}

function pickUniqueThree(
  pool: readonly CoupleGameMeta[],
  avoidIds: ReadonlySet<string>,
  diversifyCategories = false,
): CoupleGameMeta[] {
  if (pool.length <= 3) return [...pool];

  const fresh = pool.filter((g) => !avoidIds.has(g.id));
  const source = fresh.length >= 3 ? [...fresh] : [...pool];

  // Fisher-Yates shuffle across the source pool
  for (let i = source.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = source[i];
    source[i] = source[j];
    source[j] = tmp;
  }

  if (!diversifyCategories) {
    return source.slice(0, 3);
  }

  // Prefer 3 distinct categories when browsing all 100 games for maximum variety
  const picked: CoupleGameMeta[] = [];
  const usedCats = new Set<string>();
  for (const g of source) {
    if (!usedCats.has(g.category)) {
      picked.push(g);
      usedCats.add(g.category);
      if (picked.length === 3) return picked;
    }
  }
  for (const g of source) {
    if (!picked.some((p) => p.id === g.id)) {
      picked.push(g);
      if (picked.length === 3) break;
    }
  }
  return picked;
}

export function RandomGameModal({
  open,
  games,
  onClose,
  onCreateRoomForGame,
  onQuickBotForGame,
}: RandomGameModalProps) {
  const [mood, setMood] = useState<CoupleMoodId>('all');
  const [isShuffling, setIsShuffling] = useState(false);
  const [recommendations, setRecommendations] = useState<CoupleGameMeta[]>([]);
  const [spinNonce, setSpinNonce] = useState(0);

  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const lastTripletIdsRef = useRef<Set<string>>(new Set());

  const availableGames = useMemo(
    () => games.filter((g) => g.status === 'available'),
    [games],
  );

  const moodCounts = useMemo(() => {
    const counts: Record<CoupleMoodId, number> = {
      all: availableGames.length,
      quick3m: 0,
      brain: 0,
      couple: 0,
      arcade60: 0,
    };
    for (const g of availableGames) {
      if (matchesMood(g, 'quick3m')) counts.quick3m++;
      if (matchesMood(g, 'brain')) counts.brain++;
      if (matchesMood(g, 'couple')) counts.couple++;
      if (matchesMood(g, 'arcade60')) counts.arcade60++;
    }
    return counts;
  }, [availableGames]);

  const candidates = useMemo(
    () => availableGames.filter((g) => matchesMood(g, mood)),
    [availableGames, mood],
  );

  const clearShuffleTimers = () => {
    for (const tid of timersRef.current) {
      clearTimeout(tid);
    }
    timersRef.current = [];
  };

  // Run crisp decelerating 3-card Matchmaker spin on open, mood change, or re-spin
  useEffect(() => {
    if (!open) {
      clearShuffleTimers();
      setIsShuffling(false);
      return;
    }

    clearShuffleTimers();

    if (candidates.length === 0) {
      setRecommendations([]);
      setIsShuffling(false);
      return;
    }

    if (candidates.length <= 3) {
      setRecommendations(candidates);
      lastTripletIdsRef.current = new Set(candidates.map((g) => g.id));
      setIsShuffling(false);
      return;
    }

    const diversify = mood === 'all';
    const finalPick = pickUniqueThree(candidates, lastTripletIdsRef.current, diversify);
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    if (prefersReducedMotion) {
      setRecommendations(finalPick);
      lastTripletIdsRef.current = new Set(finalPick.map((g) => g.id));
      setIsShuffling(false);
      soundManager.playWin();
      return;
    }

    setIsShuffling(true);

    let elapsed = 0;
    SHUFFLE_STEPS_MS.forEach((stepMs, idx) => {
      elapsed += stepMs;
      const isFinal = idx === SHUFFLE_STEPS_MS.length - 1;
      const tid = setTimeout(() => {
        if (isFinal) {
          setRecommendations(finalPick);
          lastTripletIdsRef.current = new Set(finalPick.map((g) => g.id));
          setIsShuffling(false);
          soundManager.playWin();
          triggerHaptic('success');
          try {
            confetti({
              particleCount: 55,
              spread: 68,
              origin: { y: 0.56 },
              colors: [
                finalPick[0]?.accentFrom ?? '#FF6B8B',
                finalPick[1]?.accentTo ?? '#FBBF24',
                '#38BDF8',
                '#EC4899',
              ],
            });
          } catch {
            // ignore in non-canvas environments
          }
        } else {
          setRecommendations(pickUniqueThree(candidates, new Set(), diversify));
          soundManager.playStone();
        }
      }, elapsed);
      timersRef.current.push(tid);
    });

    return () => clearShuffleTimers();
  }, [open, candidates, mood, spinNonce]);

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

  const activeMoodMeta = MOOD_OPTIONS.find((m) => m.id === mood) ?? MOOD_OPTIONS[0];

  const handleSelectMood = (nextMood: CoupleMoodId) => {
    triggerHaptic('light');
    if (nextMood === mood) {
      setSpinNonce((n) => n + 1);
      return;
    }
    setMood(nextMood);
  };

  const handleSpinAgain = () => {
    triggerHaptic('light');
    setSpinNonce((n) => n + 1);
  };

  const handleInstantPlay = (gameId: GameId) => {
    if (isShuffling) return;
    soundManager.playCard();
    triggerHaptic('light');
    onClose();
    onQuickBotForGame(gameId);
  };

  const handleCreateRoom = (gameId: GameId) => {
    if (isShuffling) return;
    soundManager.playCard();
    triggerHaptic('light');
    onClose();
    onCreateRoomForGame(gameId);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Hôm Nay Chơi Gì — Ghép Tâm Trạng Cặp Đôi"
      data-matchmaker-modal="true"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: 'var(--theme-surface, #FFFFFF)',
          color: 'var(--theme-ink, #2D1B2E)',
          borderColor: 'var(--theme-border, #FECDD3)',
        }}
        className="rounded-3xl max-w-3xl w-full max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl border-2 animate-pop-in"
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
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center text-white shadow-xs shrink-0 text-sm"
            >
              🎭
            </span>
            <div className="min-w-0">
              <h2 className="font-black text-sm sm:text-base leading-tight truncate">
                🎭 Ghép Tâm Trạng · Hôm Nay Chơi Gì?
              </h2>
              <p
                style={{ color: 'var(--theme-muted-ink, #64748B)' }}
                className="hidden sm:block [@media(max-height:500px)]:hidden text-[11px] font-bold truncate"
              >
                {activeMoodMeta.tagline}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng ghép tâm trạng chọn game"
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

        {/* 5 Couple Mood Filter Pills */}
        <div className="shrink-0 px-3 sm:px-5 pt-2 pb-1 [@media(max-height:500px)]:pt-1.5 flex items-center gap-1.5 overflow-x-auto">
          {MOOD_OPTIONS.map((opt) => {
            const count = moodCounts[opt.id];
            const active = mood === opt.id;
            const displayLabel =
              opt.id === 'all' ? `${opt.label} (${count} trò)` : `${opt.label} (${count})`;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={count === 0}
                data-mood-filter={opt.id}
                aria-pressed={active}
                onClick={() => handleSelectMood(opt.id)}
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
                className="px-2.5 py-1.5 rounded-xl border text-[11px] font-black inline-flex items-center gap-1 whitespace-nowrap shrink-0 disabled:opacity-40 cursor-pointer transition shadow-xs"
              >
                <span aria-hidden="true">{opt.emoji}</span>
                <span>{displayLabel}</span>
              </button>
            );
          })}
        </div>

        {/* 3 Curated Recommendation Cards with Bespoke <GameCoverArt /> Mini-Previews */}
        <div className="flex-1 min-h-0 px-3 sm:px-5 py-2 [@media(max-height:500px)]:py-1.5 overflow-y-auto">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider">
              <Sparkles
                className={`w-3.5 h-3.5 text-amber-500 shrink-0 ${
                  isShuffling ? 'animate-spin' : ''
                }`}
              />
              <span style={{ color: 'var(--theme-accent-from, #FF6B8B)' }}>
                {isShuffling
                  ? 'Đang ghép 3 trò hợp gu nhất...'
                  : `3 Gợi Ý Tuyệt Nhất · ${activeMoodMeta.emoji} ${activeMoodMeta.label}`}
              </span>
            </div>
            <span
              style={{ color: 'var(--theme-muted-ink, #64748B)' }}
              className="text-[10.5px] font-bold shrink-0"
            >
              {candidates.length} trò phù hợp
            </span>
          </div>

          {recommendations.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-2.5">
              {recommendations.map((game, idx) => (
                <div
                  key={`${game.id}-${idx}`}
                  data-matchmaker-card={game.id}
                  style={{
                    backgroundColor: 'var(--theme-bg, #FFF8F3)',
                    borderColor:
                      idx === 0
                        ? 'var(--theme-accent-from, #FF6B8B)'
                        : 'var(--theme-border, #FECDD3)',
                  }}
                  className={`rounded-2xl border-2 overflow-hidden flex flex-col justify-between transition-transform duration-150 ${
                    isShuffling ? 'scale-[0.98] opacity-90' : 'scale-100 opacity-100'
                  }`}
                >
                  {/* Bespoke Illustrated Cover Preview */}
                  <div className="relative w-full h-20 sm:h-24 [@media(max-height:500px)]:h-16 overflow-hidden">
                    <GameCoverArt
                      gameId={game.id}
                      accentFrom={game.accentFrom}
                      accentTo={game.accentTo}
                      className="w-full h-full"
                    />
                    <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-slate-950/80 border border-amber-300/70 text-[10px] font-black text-amber-200 leading-none">
                      {idx === 0 ? '⭐ Hợp Nhất' : `#${idx + 1} Gợi Ý`}
                    </span>
                    <span className="absolute bottom-1.5 right-1.5 w-7 h-7 rounded-xl bg-slate-950/80 border border-white/40 flex items-center justify-center text-base leading-none shadow-xs">
                      {game.emoji}
                    </span>
                  </div>

                  {/* Card Details + 1-Tap Play CTA */}
                  <div className="p-2 sm:p-2.5 flex-1 flex flex-col justify-between gap-2">
                    <div className="space-y-0.5 min-w-0">
                      <h3 className="font-black text-xs sm:text-sm leading-tight truncate">
                        {game.name}
                      </h3>
                      <p
                        style={{ color: 'var(--theme-muted-ink, #64748B)' }}
                        className="text-[10.5px] font-bold truncate"
                      >
                        {game.subtitle}
                      </p>
                      <div
                        style={{ color: 'var(--theme-muted-ink, #64748B)' }}
                        className="flex items-center gap-2 text-[10px] font-bold pt-0.5"
                      >
                        <span className="inline-flex items-center gap-0.5">
                          <Users className="w-3 h-3 shrink-0" />
                          {game.playersLabel}
                        </span>
                        <span className="inline-flex items-center gap-0.5">
                          <Clock className="w-3 h-3 shrink-0" />
                          {game.durationLabel}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isShuffling}
                        data-matchmaker-play={game.id}
                        onClick={() => handleInstantPlay(game.id)}
                        style={{
                          background:
                            'linear-gradient(90deg, var(--theme-accent-from, #FF6B8B), var(--theme-accent-to, #FF9A76))',
                        }}
                        className="arcade-btn-3d flex-1 py-1.5 px-2 rounded-xl text-white font-black text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        <span aria-hidden="true">🚀</span>
                        <span>Chơi Ngay</span>
                      </button>
                      <button
                        type="button"
                        disabled={isShuffling}
                        title={`Tạo phòng online chơi ${game.name}`}
                        aria-label={`Tạo phòng online chơi ${game.name}`}
                        onClick={() => handleCreateRoom(game.id)}
                        style={{
                          backgroundColor: 'var(--theme-surface, #FFFFFF)',
                          borderColor: 'var(--theme-border, #FECDD3)',
                          color: 'var(--theme-ink, #2D1B2E)',
                        }}
                        className="py-1.5 px-2 rounded-xl border font-black text-[11px] hover:opacity-85 disabled:opacity-50 cursor-pointer shrink-0"
                      >
                        👥
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div
              style={{ color: 'var(--theme-muted-ink, #64748B)' }}
              className="text-center py-6 text-xs font-bold"
            >
              Chưa có trò chơi khả dụng cho tâm trạng này.
            </div>
          )}
        </div>

        {/* Compact Bottom Re-Spin Bar */}
        <div
          style={{ borderColor: 'var(--theme-border, #FECDD3)' }}
          className="shrink-0 px-3 sm:px-5 py-2 sm:py-2.5 [@media(max-height:500px)]:py-1.5 border-t flex items-center justify-between gap-2"
        >
          <span
            style={{ color: 'var(--theme-muted-ink, #64748B)' }}
            className="text-[10.5px] sm:text-xs font-bold truncate"
          >
            💡 Bấm <strong className="font-black">🚀 Chơi Ngay</strong> để đấu liền hoặc{' '}
            <strong className="font-black">👥</strong> để tạo phòng mời người thương!
          </span>

          <button
            type="button"
            disabled={candidates.length <= 3}
            data-matchmaker-spin="true"
            onClick={handleSpinAgain}
            style={{
              backgroundColor: 'var(--theme-bg, #FFF8F3)',
              borderColor: 'var(--theme-accent-from, #FF6B8B)',
              color: 'var(--theme-accent-from, #FF6B8B)',
            }}
            className="py-1.5 px-3 rounded-xl border-2 font-black text-[11px] sm:text-xs hover:opacity-85 active:scale-[0.98] disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap shrink-0"
          >
            <Dices className={`w-3.5 h-3.5 shrink-0 ${isShuffling ? 'animate-spin' : ''}`} />
            <span>{isShuffling ? 'Đang quay...' : 'Quay 3 Trò Khác'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
