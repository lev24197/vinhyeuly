import { useEffect, useMemo, useState } from 'react';
import { COUPLE_GAMES, getAvatarById } from '@couple-games/shared';
import {
  Award,
  Crown,
  Flame,
  Gamepad2,
  Heart,
  History,
  Lock,
  RotateCcw,
  Search,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import {
  getScoreboardSummary,
  loadScoreboard,
  resetScoreboard,
  type ScoreboardData,
} from '../utils/scoreboard';

export interface ScoreboardModalProps {
  open?: boolean;
  onClose: () => void;
  data?: ScoreboardData;
  onReset?: () => void;
}

const LEGACY_GAME_ID_ALIAS: Record<string, string> = {
  'draw-guess': 'drawguess',
  'tien-len': 'tienlen',
  'xi-dach': 'xidach',
  'couple-quiz': 'couplequiz',
  'connect-4': 'connect4',
  'air-hockey': 'airhockey',
  'sam-loc': 'samloc',
  'noi-tu': 'noitu',
  'mau-binh': 'maubinh',
  'bai-cao': 'baicao',
  'cat-te': 'catte',
  'xi-to': 'xito',
  'bai-tan': 'baitan',
  'tien-len-mb': 'tienlenmb',
  'crazy-8': 'crazy8',
  'card-war': 'cardwar',
  'o-an-quan': 'oanquan',
  'bau-cua': 'baucua',
  'tai-xiu': 'taixiu',
  'snakes-ladders': 'snakesladders',
  'dots-boxes': 'dotsboxes',
  'truth-or-dare': 'truthordare',
  'mini-soccer': 'minisoccer',
  'tetris-duel': 'tetrisduel',
  'bubble-shooter': 'bubbleshooter',
  'love-match': 'lovematch',
  'snake-battle': 'snakebattle',
  'suika-duel': 'suikaduel',
  'rhythm-tap': 'rhythmtap',
  'whack-a-mole': 'whackamole',
  'flappy-duel': 'flappyduel',
  'simon-says': 'simonsays',
  'reaction-duel': 'reactionduel',
  'brick-breaker': 'brickbreaker',
  'math-duel': 'mathduel',
  'sudoku-duel': 'sudokuduel',
  'archery-duel': 'archeryduel',
  'heart-catcher': 'heartcatcher',
  'sliding-puzzle': 'slidingpuzzle',
  'jungle-showdown': 'jungleshowdown',
  'love-story': 'lovestory',
  'hex-connect': 'hexconnect',
  'space-invaders': 'spaceinvaders',
  'this-or-that': 'thisorthat',
  'mini-go': 'minigo',
  'stack-tower': 'stacktower',
  'mini-golf': 'minigolf',
  'word-scramble': 'wordscramble',
  'bowling-2d': 'bowling2d',
  'tanks-2d': 'tanks2d',
  'color-match': 'colormatch',
  'pikachu-connect': 'pikachuconnect',
  'mini-racer': 'miniracer',
  'typing-love': 'typinglove',
  'fruit-ninja': 'fruitninja',
  'gin-rummy': 'ginrummy',
  'xoc-dia': 'xocdia',
  'liars-dice': 'liarsdice',
  'solitaire-duel': 'solitaireduel',
  'nine-men-morris': 'ninemenmorris',
  'doodle-jump': 'doodlejump',
  'viet-riddles': 'vietriddles',
  'mahjong-sol': 'mahjongsol',
  'crossy-road': 'crossyroad',
  'lantern-sky': 'lanternsky',
};

const GAME_META_BY_ID = new Map(COUPLE_GAMES.map((g) => [g.id as string, g]));

function normalizeGameId(rawId: string): string {
  const lower = rawId.trim().toLowerCase();
  if (GAME_META_BY_ID.has(lower)) return lower;
  const aliased = LEGACY_GAME_ID_ALIAS[lower];
  if (aliased && GAME_META_BY_ID.has(aliased)) return aliased;
  const compact = lower.replace(/[-_\s]+/g, '');
  if (GAME_META_BY_ID.has(compact)) return compact;
  return lower;
}

function resolveGameDisplay(
  gameId: string,
  fallbackName?: string,
): { canonicalId: string; emoji: string; name: string } {
  const canonicalId = normalizeGameId(gameId);
  const meta = GAME_META_BY_ID.get(canonicalId);
  if (meta) {
    return { canonicalId, emoji: meta.emoji, name: meta.name };
  }
  const cleanFallback = fallbackName && fallbackName.trim() ? fallbackName.trim() : gameId;
  return { canonicalId, emoji: '🎮', name: cleanFallback };
}

const MASTERY_CATEGORIES = [
  { id: 'card', emoji: '🃏', label: 'Bài' },
  { id: 'board', emoji: '♟️', label: 'Cờ' },
  { id: 'folk', emoji: '🎲', label: 'Dân Gian' },
  { id: 'arcade', emoji: '🕹️', label: 'Arcade' },
  { id: 'couple', emoji: '💕', label: 'Cặp Đôi' },
] as const;

interface JourneyMilestone {
  label: string;
  emoji: string;
  pillClass: string;
  useWhiteText?: boolean;
}

function getJourneyMilestone(distinctCount: number, totalGames: number): JourneyMilestone {
  if (totalGames > 0 && distinctCount >= totalGames) {
    return {
      label: 'Vô Địch 100/100!',
      emoji: '👑',
      pillClass: 'bg-gradient-to-r from-amber-500 to-rose-500 border-transparent shadow-xs',
      useWhiteText: true,
    };
  }
  if (distinctCount >= 80) {
    return {
      label: 'Huyền Thoại 80+',
      emoji: '🌟',
      pillClass: 'bg-amber-500/20 border-amber-400/60',
    };
  }
  if (distinctCount >= 50) {
    return {
      label: 'Đại Sư 50+',
      emoji: '🔥',
      pillClass: 'bg-rose-500/20 border-rose-400/60',
    };
  }
  if (distinctCount >= 25) {
    return {
      label: 'Nhà Thám Hiểm 25+',
      emoji: '🚀',
      pillClass: 'bg-emerald-500/20 border-emerald-400/60',
    };
  }
  return {
    label: 'Mới Khởi Hành',
    emoji: '✨',
    pillClass: 'bg-sky-500/15 border-sky-400/50',
  };
}

function normalizeVietnameseSearch(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

function formatMatchTime(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return '';
  }
}

export function ScoreboardModal({
  open = true,
  onClose,
  data,
  onReset,
}: ScoreboardModalProps) {
  const [localData, setLocalData] = useState<ScoreboardData>(() => data ?? loadScoreboard());
  const [tab, setTab] = useState<'achievements' | 'history' | 'ranking'>('achievements');
  const [badgeFilter, setBadgeFilter] = useState<'all' | 'unlocked' | 'locked'>('all');
  const [badgeQuery, setBadgeQuery] = useState('');
  const [confirmingReset, setConfirmingReset] = useState(false);

  useEffect(() => {
    if (data) {
      setLocalData(data);
    } else if (open) {
      setLocalData(loadScoreboard());
    }
  }, [data, open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const summary = useMemo(() => getScoreboardSummary(localData), [localData]);
  const totalCatalogGames = COUPLE_GAMES.length;
  const totalAvailableGames = useMemo(
    () => COUPLE_GAMES.filter((g) => g.status === 'available').length,
    [],
  );
  const distinctCatalogGamesCount = useMemo(() => {
    const played = new Set<string>();
    for (const m of localData.matches) {
      const canonical = normalizeGameId(m.gameId);
      if (GAME_META_BY_ID.has(canonical)) {
        played.add(canonical);
      }
    }
    return Math.min(totalCatalogGames, played.size);
  }, [localData.matches, totalCatalogGames]);
  const top5Games = useMemo(() => {
    const counts = new Map<string, { gameId: string; emoji: string; gameName: string; count: number }>();
    for (const m of localData.matches) {
      const resolved = resolveGameDisplay(m.gameId, m.gameName);
      const existing = counts.get(resolved.canonicalId);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(resolved.canonicalId, {
          gameId: resolved.canonicalId,
          emoji: resolved.emoji,
          gameName: resolved.name,
          count: 1,
        });
      }
    }
    return Array.from(counts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [localData.matches]);

  const categoryMastery = useMemo(() => {
    const playedCanonicalIds = new Set<string>();
    for (const m of localData.matches) {
      playedCanonicalIds.add(normalizeGameId(m.gameId));
    }
    const available = COUPLE_GAMES.filter((g) => g.status === 'available');
    return MASTERY_CATEGORIES.map((cat) => {
      const catGames = available.filter((g) => g.category === cat.id);
      const played = catGames.filter((g) => playedCanonicalIds.has(g.id)).length;
      return {
        ...cat,
        played,
        total: catGames.length,
      };
    });
  }, [localData.matches]);

  if (!open) return null;

  const handleConfirmReset = () => {
    const empty = resetScoreboard();
    setLocalData(empty);
    setConfirmingReset(false);
    onReset?.();
  };

  const h2h = summary.headToHead;
  const h2hTotal = h2h ? Math.max(1, h2h.winsA + h2h.winsB) : 1;
  const h2hPctA = h2h ? Math.round((h2h.winsA / h2hTotal) * 100) : 50;
  const leaderWinRate = h2h
    ? Math.max(h2h.playerA.winRate, h2h.playerB.winRate)
    : summary.players[0]?.winRate ?? 0;
  const normalizedBadgeQuery = normalizeVietnameseSearch(badgeQuery);
  const filteredBadges = summary.achievements.filter((b) => {
    if (badgeFilter === 'unlocked' && !b.unlocked) return false;
    if (badgeFilter === 'locked' && b.unlocked) return false;
    if (!normalizedBadgeQuery) return true;
    return normalizeVietnameseSearch(`${b.title} ${b.description} ${b.id}`).includes(
      normalizedBadgeQuery,
    );
  });
  const topGameMaxCount = top5Games[0]?.count ?? 1;
  const distinctGamesCount = Math.max(
    distinctCatalogGamesCount,
    Math.min(totalCatalogGames, summary.uniqueGamesPlayed.length),
  );
  const distinctGamesPct = Math.min(
    100,
    Math.round((distinctGamesCount / Math.max(1, totalCatalogGames)) * 100),
  );
  const journeyMilestone = getJourneyMilestone(distinctGamesCount, totalCatalogGames);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Bảng vàng và thành tựu cặp đôi"
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: 'var(--theme-surface, #FFFFFF)',
          color: 'var(--theme-ink, #2D1B2E)',
          borderColor: 'var(--theme-border, #FECDD3)',
        }}
        className="rounded-3xl max-w-2xl w-full max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl border-2 animate-pop-in"
      >
        {/* Pinned Modal Header */}
        <div
          style={{
            backgroundColor: 'var(--theme-bg, #FFF8F3)',
            borderColor: 'var(--theme-border, #FECDD3)',
          }}
          className="shrink-0 px-4 sm:px-6 py-2.5 sm:py-3.5 [@media(max-height:500px)]:py-2 border-b flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-2xl bg-gradient-to-br from-amber-400 to-rose-500 flex items-center justify-center text-white shadow-sm shrink-0">
              <Trophy className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-black text-sm sm:text-lg truncate leading-tight">
                Bảng Vàng Cặp Đôi
              </h2>
              <p
                style={{ color: 'var(--theme-muted-ink, #64748B)' }}
                className="text-[11px] font-bold truncate"
              >
                {summary.totalMatches} trận đã đấu • {summary.unlockedAchievementCount}/
                {summary.achievements.length} huy hiệu
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng vàng cặp đôi"
            style={{
              backgroundColor: 'var(--theme-surface, #FFFFFF)',
              borderColor: 'var(--theme-border, #FECDD3)',
              color: 'var(--theme-ink, #2D1B2E)',
            }}
            className="p-1.5 sm:p-2 rounded-xl border hover:opacity-80 transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-5 [@media(max-height:500px)]:p-3 space-y-3 sm:space-y-4">
          {/* Couple Head-to-Head Rivalry Banner */}
          {h2h ? (
            <div
              style={{
                backgroundColor: 'var(--theme-bg, #FFF5F7)',
                borderColor: 'var(--theme-border, #FECDD3)',
              }}
              className="rounded-2xl border-2 p-3 sm:p-4 space-y-2"
            >
              <div
                style={{ color: 'var(--theme-accent-from, #E11D48)' }}
                className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider"
              >
                <span className="inline-flex items-center gap-1">
                  <Heart className="w-3.5 h-3.5 fill-current" />
                  Đối Đầu Tình Yêu
                </span>
                <span>
                  {h2h.isDirectShared
                    ? `${h2h.sharedMatches} trận chung`
                    : 'Tổng số trận thắng'}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-2xl sm:text-3xl leading-none">
                    {getAvatarById(h2h.playerA.avatarId).emoji}
                  </span>
                  <div className="min-w-0">
                    <div className="font-black text-xs sm:text-sm truncate">
                      {h2h.playerA.name}
                    </div>
                    <div
                      style={{ color: 'var(--theme-muted-ink, #64748B)' }}
                      className="text-[10px] font-bold"
                    >
                      {h2h.playerA.winRate}% thắng
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    backgroundColor: 'var(--theme-surface, #FFFFFF)',
                    borderColor: 'var(--theme-border, #FECDD3)',
                  }}
                  className="shrink-0 px-3 py-1 rounded-2xl border shadow-xs text-center"
                >
                  <span className="text-lg sm:text-2xl font-black text-rose-500">
                    {h2h.winsA}
                  </span>
                  <span className="mx-1.5 text-sm sm:text-base font-black opacity-40">—</span>
                  <span className="text-lg sm:text-2xl font-black text-amber-500">
                    {h2h.winsB}
                  </span>
                  <span className="ml-1 text-sm">💕</span>
                </div>

                <div className="flex items-center gap-2 min-w-0 text-right">
                  <div className="min-w-0">
                    <div className="font-black text-xs sm:text-sm truncate">
                      {h2h.playerB.name}
                    </div>
                    <div
                      style={{ color: 'var(--theme-muted-ink, #64748B)' }}
                      className="text-[10px] font-bold"
                    >
                      {h2h.playerB.winRate}% thắng
                    </div>
                  </div>
                  <span className="text-2xl sm:text-3xl leading-none">
                    {getAvatarById(h2h.playerB.avatarId).emoji}
                  </span>
                </div>
              </div>

              {/* Dual-color Rivalry Progress Bar */}
              <div
                style={{ backgroundColor: 'var(--theme-border, rgba(15, 23, 42, 0.12))' }}
                className="h-2.5 w-full rounded-full overflow-hidden flex shadow-inner"
              >
                <div
                  style={{ width: `${h2hPctA}%` }}
                  className="h-full bg-gradient-to-r from-[#FF6B8B] to-[#FB7185] transition-all duration-500"
                />
                <div
                  style={{ width: `${100 - h2hPctA}%` }}
                  className="h-full bg-gradient-to-r from-[#FBBF24] to-[#F97316] transition-all duration-500"
                />
              </div>
            </div>
          ) : (
            <div
              style={{
                backgroundColor: 'var(--theme-bg, #FFF8F3)',
                borderColor: 'var(--theme-border, #FECDD3)',
              }}
              className="rounded-2xl border border-dashed p-3.5 text-center space-y-1"
            >
              <div className="text-xl">💕</div>
              <div className="font-black text-sm">
                {summary.totalMatches === 0
                  ? 'Chưa có trận đấu nào được ghi nhận'
                  : 'Mời người thương vào chơi để mở khóa Bảng Đối Đầu!'}
              </div>
              <p
                style={{ color: 'var(--theme-muted-ink, #64748B)' }}
                className="text-xs font-semibold"
              >
                Hoàn thành các ván game để tự động lưu lịch sử, chuỗi thắng và mở khóa {summary.achievements.length} huy hiệu cặp đôi.
              </p>
            </div>
          )}

          {/* Quick Overview Metric Pills */}
          <div className="grid grid-cols-3 gap-2">
            <div
              style={{
                backgroundColor: 'var(--theme-bg, #FFF9F6)',
                borderColor: 'var(--theme-border, #FECDD3)',
              }}
              className="rounded-2xl border p-2 sm:p-2.5 text-center"
            >
              <div className="inline-flex items-center gap-1 text-[10px] font-extrabold text-rose-500 uppercase">
                <Flame className="w-3 h-3" /> Chuỗi Cao Nhất
              </div>
              <div className="font-black text-sm sm:text-lg mt-0.5">
                {summary.bestStreakOverall} trận
              </div>
            </div>
            <div
              style={{
                backgroundColor: 'var(--theme-bg, #FFF9F6)',
                borderColor: 'var(--theme-border, #FECDD3)',
              }}
              className="rounded-2xl border p-2 sm:p-2.5 text-center"
            >
              <div className="inline-flex items-center gap-1 text-[10px] font-extrabold text-amber-500 uppercase">
                <Gamepad2 className="w-3 h-3" /> Chơi Nhiều Nhất
              </div>
              <div className="font-black text-xs sm:text-sm mt-1 truncate">
                {summary.mostPlayedGame
                  ? (() => {
                      const disp = resolveGameDisplay(
                        summary.mostPlayedGame.gameId,
                        summary.mostPlayedGame.gameName,
                      );
                      return `${disp.emoji} ${disp.name}`;
                    })()
                  : 'Chưa có'}
              </div>
            </div>
            <div
              style={{
                backgroundColor: 'var(--theme-bg, #FFF9F6)',
                borderColor: 'var(--theme-border, #FECDD3)',
              }}
              className="rounded-2xl border p-2 sm:p-2.5 text-center"
            >
              <div className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-500 uppercase">
                <Award className="w-3 h-3" /> Huy Hiệu
              </div>
              <div className="font-black text-sm sm:text-lg mt-0.5">
                {summary.unlockedAchievementCount}/{summary.achievements.length}
              </div>
            </div>
          </div>

          {/* 100-Game Mastery Discovery Journey Progress Card */}
          <section
            data-scoreboard-journey="true"
            aria-label={`Hành trình khám phá ${totalCatalogGames} trò chơi`}
            style={{
              backgroundColor: 'var(--theme-bg, #FFF8F3)',
              borderColor: 'var(--theme-border, #FECDD3)',
            }}
            className="rounded-2xl border-2 p-2.5 sm:p-3.5 space-y-2"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="min-w-0">
                <div className="font-black text-xs sm:text-sm leading-tight flex items-center gap-1.5">
                  <span aria-hidden="true">🏆</span>
                  <span className="truncate">
                    Hành Trình Khám Phá {totalCatalogGames} Trò Chơi
                  </span>
                </div>
                <p
                  style={{ color: 'var(--theme-muted-ink, #5A465C)' }}
                  className="text-[11px] font-bold mt-0.5"
                >
                  {distinctGamesCount}/{totalCatalogGames} trò đã trải nghiệm · {distinctGamesPct}%
                </p>
              </div>

              <span
                data-scoreboard-journey-milestone="true"
                style={
                  journeyMilestone.useWhiteText
                    ? { color: '#FFFFFF' }
                    : { color: 'var(--theme-ink, #2D1B2E)' }
                }
                className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10.5px] font-black whitespace-nowrap ${journeyMilestone.pillClass}`}
              >
                <span aria-hidden="true">{journeyMilestone.emoji}</span>
                <span>{journeyMilestone.label}</span>
              </span>
            </div>

            <div
              role="progressbar"
              aria-valuenow={distinctGamesCount}
              aria-valuemin={0}
              aria-valuemax={totalCatalogGames}
              aria-label={`Tiến độ khám phá trò chơi: ${distinctGamesCount} trên ${totalCatalogGames} trò (${distinctGamesPct}%)`}
              style={{ backgroundColor: 'var(--theme-border, rgba(15, 23, 42, 0.12))' }}
              className="h-2.5 w-full rounded-full overflow-hidden shadow-inner"
            >
              <div
                style={{
                  width: `${distinctGamesCount > 0 ? Math.max(4, distinctGamesPct) : 0}%`,
                  background:
                    'linear-gradient(90deg, var(--theme-accent-from, #FF6B8B), #F59E0B, #10B981)',
                }}
                className="h-full rounded-full transition-all duration-500"
              />
            </div>

            <div
              style={{ color: 'var(--theme-muted-ink, #5A465C)' }}
              className="flex items-center justify-between text-[9.5px] font-extrabold px-0.5"
            >
              <span>0</span>
              <span className={distinctGamesCount >= 25 ? 'text-emerald-500 font-black' : ''}>
                25
              </span>
              <span className={distinctGamesCount >= 50 ? 'text-rose-500 font-black' : ''}>
                50
              </span>
              <span className={distinctGamesCount >= 80 ? 'text-amber-500 font-black' : ''}>
                80
              </span>
              <span
                className={
                  distinctGamesCount >= totalCatalogGames ? 'text-amber-500 font-black' : ''
                }
              >
                {totalCatalogGames} 👑
              </span>
            </div>
          </section>

          {/* Section Switch Tabs */}
          <div
            role="tablist"
            aria-label="Chuyển mục bảng vàng cặp đôi"
            style={{
              backgroundColor: 'var(--theme-bg, #FFF1F2)',
              borderColor: 'var(--theme-border, #FECDD3)',
            }}
            className="grid grid-cols-3 gap-1 p-1 rounded-2xl border text-xs font-extrabold"
          >
            {(
              [
                { id: 'achievements', label: 'Huy Hiệu', ariaLabel: 'Xem danh sách 100 huy hiệu cặp đôi', icon: Award },
                { id: 'history', label: `Lịch Sử (${summary.recentMatches.length})`, ariaLabel: 'Xem lịch sử các trận đấu gần đây', icon: History },
                { id: 'ranking', label: 'Xếp Hạng', ariaLabel: 'Xem thống kê đối đầu và xếp hạng người chơi', icon: Crown },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={item.ariaLabel}
                  onClick={() => setTab(item.id)}
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--theme-surface, #FFFFFF)',
                          color: 'var(--theme-accent-from, #E11D48)',
                        }
                      : { color: 'var(--theme-muted-ink, #5A465C)' }
                  }
                  className={`py-1.5 px-2 rounded-xl flex items-center justify-center gap-1 transition cursor-pointer ${
                    active ? 'shadow-xs' : 'hover:opacity-90'
                  }`}
                >
                  <Icon aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Tab 1: 100 Couple Achievements Grid + Fast Search */}
          {tab === 'achievements' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div
                  role="group"
                  aria-label="Lọc trạng thái huy hiệu"
                  className="flex items-center gap-1 flex-wrap"
                >
                  {(
                    [
                      { id: 'all', label: `Tất cả (${summary.achievements.length})` },
                      { id: 'unlocked', label: `Đã mở (${summary.unlockedAchievementCount})` },
                      {
                        id: 'locked',
                        label: `Chưa mở (${summary.achievements.length - summary.unlockedAchievementCount})`,
                      },
                    ] as const
                  ).map((f) => {
                    const active = badgeFilter === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        aria-pressed={active}
                        aria-label={`Lọc huy hiệu: ${f.label}`}
                        onClick={() => setBadgeFilter(f.id)}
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
                        className="px-2.5 py-1 rounded-xl border text-[10px] font-black cursor-pointer transition"
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>

                {/* Compact 100-Badge Instant Search */}
                <div className="relative flex-1 min-w-[165px] max-w-[240px]">
                  <Search
                    style={{ color: 'var(--theme-muted-ink, #64748B)' }}
                    className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  />
                  <input
                    type="search"
                    value={badgeQuery}
                    onChange={(e) => setBadgeQuery(e.target.value)}
                    placeholder={`Tìm trong ${summary.achievements.length} huy hiệu...`}
                    aria-label="Tìm kiếm huy hiệu"
                    data-badge-search="true"
                    style={{
                      backgroundColor: 'var(--theme-bg, #FFF8F3)',
                      color: 'var(--theme-ink, #2D1B2E)',
                      borderColor: 'var(--theme-border, #FECDD3)',
                    }}
                    className="w-full pl-7 pr-6 py-1 rounded-xl border text-[11px] font-bold focus:outline-none focus:ring-2 focus:ring-rose-400/50"
                  />
                  {badgeQuery && (
                    <button
                      type="button"
                      onClick={() => setBadgeQuery('')}
                      aria-label="Xóa tìm kiếm huy hiệu"
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 rounded-md opacity-70 hover:opacity-100 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              {filteredBadges.length === 0 ? (
                <div
                  style={{
                    backgroundColor: 'var(--theme-bg, #FFF8F3)',
                    borderColor: 'var(--theme-border, #FECDD3)',
                    color: 'var(--theme-muted-ink, #64748B)',
                  }}
                  className="rounded-2xl border border-dashed py-6 px-4 text-center text-xs font-bold space-y-1.5"
                >
                  <div>Không tìm thấy huy hiệu khớp “{badgeQuery}”.</div>
                  {badgeQuery && (
                    <button
                      type="button"
                      onClick={() => setBadgeQuery('')}
                      style={{ color: 'var(--theme-accent-from, #E11D48)' }}
                      className="underline font-black cursor-pointer"
                    >
                      Hiện lại tất cả huy hiệu
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {filteredBadges.map((badge) => (
                    <div
                      key={badge.id}
                      style={
                        badge.unlocked
                          ? {
                              backgroundColor: 'var(--theme-bg, #FFFBEB)',
                              borderColor: '#F59E0B',
                              color: 'var(--theme-ink, #2D1B2E)',
                            }
                          : {
                              backgroundColor: 'var(--theme-bg, #F8FAFC)',
                              borderColor: 'var(--theme-border, #E2E8F0)',
                              color: 'var(--theme-ink, #2D1B2E)',
                            }
                      }
                      className={`rounded-2xl p-2.5 border-2 transition ${
                        badge.unlocked ? 'shadow-xs shimmer-foil' : 'opacity-75'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <span
                          className={`text-xl sm:text-2xl leading-none ${
                            badge.unlocked ? '' : 'grayscale opacity-70'
                          }`}
                        >
                          {badge.emoji}
                        </span>
                        {badge.unlocked ? (
                          <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-emerald-500 text-white">
                            Mở khóa ✓
                          </span>
                        ) : (
                          <Lock
                            style={{ color: 'var(--theme-muted-ink, #94A3B8)' }}
                            className="w-3.5 h-3.5"
                          />
                        )}
                      </div>
                      <div className="font-black text-xs mt-1.5 leading-snug">{badge.title}</div>
                      <div
                        style={{ color: 'var(--theme-muted-ink, #64748B)' }}
                        className="text-[10px] font-semibold mt-0.5 leading-snug"
                      >
                        {badge.description}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Recent 20 Match History */}
          {tab === 'history' && (
            <div className="space-y-1.5">
              {summary.recentMatches.length === 0 ? (
                <div
                  style={{ color: 'var(--theme-muted-ink, #94A3B8)' }}
                  className="text-center py-6 text-xs font-bold"
                >
                  Lịch sử trận đấu đang trống. Chơi một ván để lưu kỷ niệm nhé!
                </div>
              ) : (
                summary.recentMatches.map((match) => {
                  const matchDisp = resolveGameDisplay(match.gameId, match.gameName);
                  return (
                  <div
                    key={match.matchKey}
                    style={{
                      backgroundColor: 'var(--theme-bg, #FFFDFB)',
                      borderColor: 'var(--theme-border, #FCE7F3)',
                    }}
                    className="rounded-2xl border px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        style={{
                          backgroundColor: 'var(--theme-surface, #FFFFFF)',
                          borderColor: 'var(--theme-border, #FCE7F3)',
                        }}
                        className="w-8 h-8 rounded-xl border flex items-center justify-center text-base shrink-0"
                      >
                        {matchDisp.emoji}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-black flex items-center gap-1.5 truncate">
                          <span>{matchDisp.name}</span>
                          <span
                            style={{ color: 'var(--theme-muted-ink, #94A3B8)' }}
                            className="text-[10px] font-bold"
                          >
                            • {formatMatchTime(match.timestamp)}
                          </span>
                        </div>
                        <div
                          style={{ color: 'var(--theme-muted-ink, #64748B)' }}
                          className="text-[11px] font-semibold truncate"
                        >
                          {match.summary || `${match.winnerName} giành chiến thắng`}
                        </div>
                      </div>
                    </div>

                    <div
                      style={{ color: 'var(--theme-ink, #2D1B2E)' }}
                      className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-amber-500/20 border border-amber-400/60 text-[11px] font-black"
                    >
                      <span aria-hidden="true">{getAvatarById(match.winnerAvatarId).emoji}</span>
                      <span className="max-w-[78px] truncate">{match.winnerName}</span>
                    </div>
                  </div>
                  );
                })
              )}
            </div>
          )}

          {/* Tab 3: Head-to-Head Summary Banner + Player Ranking Table */}
          {tab === 'ranking' && (
            <div className="space-y-3">
              {/* Head-to-Head Analytics Summary Banner */}
              <div
                data-scoreboard-h2h="true"
                style={{
                  backgroundColor: 'var(--theme-bg, #FFF8F3)',
                  borderColor: 'var(--theme-border, #FECDD3)',
                }}
                className="rounded-2xl border-2 p-3 sm:p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div
                    style={{ color: 'var(--theme-accent-from, #E11D48)' }}
                    className="text-[11px] font-black uppercase tracking-wider"
                  >
                    ⚔️ Thống Kê Đối Đầu Hai Đứa
                  </div>
                  <span
                    style={{ color: 'var(--theme-muted-ink, #64748B)' }}
                    className="text-[10.5px] font-extrabold"
                  >
                    {summary.totalMatches} trận tổng cộng
                  </span>
                </div>

                {/* 3 Key Head-to-Head Stat Tiles */}
                <div className="grid grid-cols-3 gap-2">
                  <div
                    style={{
                      backgroundColor: 'var(--theme-surface, #FFFFFF)',
                      borderColor: 'var(--theme-border, #FECDD3)',
                    }}
                    className="rounded-xl border p-2 text-center"
                  >
                    <div
                      style={{ color: 'var(--theme-muted-ink, #64748B)' }}
                      className="text-[9.5px] font-black uppercase"
                    >
                      🏆 Tỉ Lệ Thắng
                    </div>
                    <div className="font-black text-sm sm:text-base text-rose-500 mt-0.5">
                      {leaderWinRate}%
                    </div>
                  </div>
                  <div
                    style={{
                      backgroundColor: 'var(--theme-surface, #FFFFFF)',
                      borderColor: 'var(--theme-border, #FECDD3)',
                    }}
                    className="rounded-xl border p-2 text-center"
                  >
                    <div
                      style={{ color: 'var(--theme-muted-ink, #64748B)' }}
                      className="text-[9.5px] font-black uppercase"
                    >
                      🔥 Chuỗi Dài Nhất
                    </div>
                    <div className="font-black text-sm sm:text-base text-amber-500 mt-0.5">
                      {summary.bestStreakOverall} trận
                    </div>
                  </div>
                  <div
                    style={{
                      backgroundColor: 'var(--theme-surface, #FFFFFF)',
                      borderColor: 'var(--theme-border, #FECDD3)',
                    }}
                    className="rounded-xl border p-2 text-center"
                  >
                    <div
                      style={{ color: 'var(--theme-muted-ink, #64748B)' }}
                      className="text-[9.5px] font-black uppercase"
                    >
                      🎯 Đã Trải Nghiệm
                    </div>
                    <div className="font-black text-sm sm:text-base text-emerald-500 mt-0.5">
                      {distinctGamesCount}/{totalAvailableGames}
                    </div>
                    <div
                      style={{ backgroundColor: 'var(--theme-border, rgba(15, 23, 42, 0.12))' }}
                      className="h-1.5 w-full rounded-full overflow-hidden mt-1"
                    >
                      <div
                        style={{ width: `${distinctGamesPct}%` }}
                        className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all"
                      />
                    </div>
                  </div>
                </div>

                {/* 5-Pill Category Mastery Strip */}
                <div
                  data-scoreboard-category-mastery="true"
                  className="flex flex-wrap items-center gap-1.5 pt-0.5"
                >
                  {categoryMastery.map((cat) => (
                    <span
                      key={cat.id}
                      style={{
                        backgroundColor: 'var(--theme-surface, #FFFFFF)',
                        borderColor:
                          cat.played > 0
                            ? 'var(--theme-accent-from, #FF6B8B)'
                            : 'var(--theme-border, #FECDD3)',
                        color: 'var(--theme-ink, #2D1B2E)',
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-black whitespace-nowrap"
                    >
                      <span aria-hidden="true">{cat.emoji}</span>
                      <span>{cat.label}</span>
                      <span
                        style={{
                          color:
                            cat.played > 0
                              ? 'var(--theme-accent-from, #E11D48)'
                              : 'var(--theme-muted-ink, #64748B)',
                        }}
                      >
                        {cat.played}/{cat.total}
                      </span>
                    </span>
                  ))}
                </div>

                {/* Top 5 Most-Played Games with Visual Progress Bars */}
                <div className="space-y-1.5 pt-0.5">
                  <div
                    style={{ color: 'var(--theme-muted-ink, #64748B)' }}
                    className="text-[10px] font-black uppercase tracking-wider"
                  >
                    🌟 Top 5 Trò Chơi Yêu Thích Nhất
                  </div>
                  {top5Games.length === 0 ? (
                    <div
                      style={{ color: 'var(--theme-muted-ink, #94A3B8)' }}
                      className="text-[11px] font-semibold italic py-1"
                    >
                      Hoàn thành các trận đấu để mở khóa Top 5 trò chơi yêu thích của hai đứa!
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {top5Games.map((g, i) => {
                        const pct = Math.max(12, Math.round((g.count / topGameMaxCount) * 100));
                        return (
                          <div key={g.gameId} className="space-y-0.5">
                            <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold">
                              <span className="truncate">
                                #{i + 1} {g.emoji} {g.gameName}
                              </span>
                              <span
                                style={{ color: 'var(--theme-accent-from, #E11D48)' }}
                                className="shrink-0 font-black"
                              >
                                {g.count} trận
                              </span>
                            </div>
                            <div
                              style={{ backgroundColor: 'var(--theme-border, rgba(15, 23, 42, 0.12))' }}
                              className="h-2 w-full rounded-full overflow-hidden"
                            >
                              <div
                                style={{
                                  width: `${pct}%`,
                                  background:
                                    'linear-gradient(90deg, var(--theme-accent-from, #FF6B8B), var(--theme-accent-to, #F59E0B))',
                                }}
                                className="h-full rounded-full transition-all duration-300"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                {summary.players.length === 0 ? (
                  <div
                    style={{ color: 'var(--theme-muted-ink, #94A3B8)' }}
                    className="text-center py-4 text-xs font-bold"
                  >
                    Chưa có dữ liệu xếp hạng người chơi.
                  </div>
                ) : (
                  summary.players.map((p, idx) => (
                    <div
                      key={p.key}
                      style={{
                        backgroundColor: 'var(--theme-bg, #FFFDFB)',
                        borderColor: idx === 0 ? '#F59E0B' : 'var(--theme-border, #FCE7F3)',
                      }}
                      className="rounded-2xl px-3 py-2 border flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-6 text-center font-black text-xs shrink-0">
                          {idx === 0 ? '👑' : `#${idx + 1}`}
                        </span>
                        <span className="text-lg leading-none">
                          {getAvatarById(p.avatarId).emoji}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-black truncate flex items-center gap-1">
                            {p.name}
                            {p.isBot && (
                              <span
                                style={{
                                  backgroundColor: 'var(--theme-surface, #F1F5F9)',
                                  color: 'var(--theme-muted-ink, #64748B)',
                                }}
                                className="text-[9px] font-extrabold px-1.5 py-0.2 rounded-md"
                              >
                                BOT
                              </span>
                            )}
                          </div>
                          <div
                            style={{ color: 'var(--theme-muted-ink, #64748B)' }}
                            className="text-[10px] font-semibold"
                          >
                            {p.wins}/{p.gamesPlayed} trận thắng ({p.winRate}%)
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center gap-1.5 text-[11px] font-black">
                        {p.currentStreak >= 2 && (
                          <span className="px-2 py-0.5 rounded-lg bg-orange-500/20 text-orange-500">
                            🔥 {p.currentStreak}
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-lg bg-rose-500/15 text-rose-500">
                          🏆 {p.wins}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Pinned Footer with 2-Step Confirmation Reset */}
        <div
          style={{
            backgroundColor: 'var(--theme-bg, #FFF8F3)',
            borderColor: 'var(--theme-border, #FECDD3)',
          }}
          className="shrink-0 px-4 sm:px-6 py-2.5 sm:py-3 [@media(max-height:500px)]:py-2 border-t flex items-center justify-between gap-2 flex-wrap"
        >
          {!confirmingReset ? (
            <button
              type="button"
              aria-label="Đặt lại toàn bộ bảng vàng và huy hiệu"
              disabled={summary.totalMatches === 0}
              onClick={() => setConfirmingReset(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 font-extrabold text-xs disabled:opacity-40 transition cursor-pointer"
            >
              <Trash2 aria-hidden="true" className="w-3.5 h-3.5" />
              Đặt lại bảng vàng
            </button>
          ) : (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-extrabold text-red-500">
                Xóa toàn bộ lịch sử &amp; huy hiệu?
              </span>
              <button
                type="button"
                aria-label="Xác nhận xóa toàn bộ lịch sử và huy hiệu"
                onClick={handleConfirmReset}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black text-xs transition cursor-pointer"
              >
                <RotateCcw aria-hidden="true" className="w-3 h-3" />
                Xác nhận xóa
              </button>
              <button
                type="button"
                aria-label="Hủy thao tác đặt lại bảng vàng"
                onClick={() => setConfirmingReset(false)}
                style={{
                  backgroundColor: 'var(--theme-surface, #FFFFFF)',
                  color: 'var(--theme-ink, #2D1B2E)',
                  borderColor: 'var(--theme-border, #CBD5E1)',
                }}
                className="px-2.5 py-1 rounded-xl border font-bold text-xs transition cursor-pointer"
              >
                Hủy
              </button>
            </div>
          )}

          <button
            type="button"
            aria-label="Đóng bảng vàng cặp đôi"
            onClick={onClose}
            style={{
              background:
                'linear-gradient(90deg, var(--theme-accent-from, #FF6B8B), var(--theme-accent-to, #FF8E72))',
            }}
            className="arcade-btn-3d px-4 py-1.5 rounded-xl text-white font-black text-xs cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
