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

const GAME_EMOJI_MAP: Record<string, string> = {
  ...Object.fromEntries(COUPLE_GAMES.map((g) => [g.id, g.emoji])),
  'draw-guess': '🎨',
  'tien-len': '🎴',
  'xi-dach': '♠️',
  'couple-quiz': '💘',
  'connect-4': '🔴',
  'air-hockey': '🏒',
  'sam-loc': '⚡',
  'noi-tu': '🔤',
  'mau-binh': '🀄',
  'bai-cao': '🎴',
  'cat-te': '🃏',
  'xi-to': '♥️',
  'bai-tan': '⚔️',
  'tien-len-mb': '🎴',
  'crazy-8': '🎱',
  'card-war': '⚔️',
  'o-an-quan': '💎',
  'bau-cua': '🦀',
  'tai-xiu': '🎲',
  'snakes-ladders': '🐍',
  'dots-boxes': '🟦',
  'truth-or-dare': '🍾',
};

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
  const filteredBadges = summary.achievements.filter((b) => {
    if (badgeFilter === 'unlocked') return b.unlocked;
    if (badgeFilter === 'locked') return !b.unlocked;
    return true;
  });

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
        className="glass-panel-v3 rounded-3xl max-w-2xl w-full max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl border-2 animate-pop-in"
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
            aria-label="Đóng"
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
              <div className="h-2.5 w-full rounded-full bg-black/10 overflow-hidden flex shadow-inner">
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
                  ? `${GAME_EMOJI_MAP[summary.mostPlayedGame.gameId] ?? '🎮'} ${summary.mostPlayedGame.gameName}`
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

          {/* Section Switch Tabs */}
          <div
            style={{
              backgroundColor: 'var(--theme-bg, #FFF1F2)',
              borderColor: 'var(--theme-border, #FECDD3)',
            }}
            className="grid grid-cols-3 gap-1 p-1 rounded-2xl border text-xs font-extrabold"
          >
            {(
              [
                { id: 'achievements', label: 'Huy Hiệu', icon: Award },
                { id: 'history', label: `Lịch Sử (${summary.recentMatches.length})`, icon: History },
                { id: 'ranking', label: 'Xếp Hạng', icon: Crown },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--theme-surface, #FFFFFF)',
                          color: 'var(--theme-accent-from, #E11D48)',
                        }
                      : { color: 'var(--theme-muted-ink, #64748B)' }
                  }
                  className={`py-1.5 px-2 rounded-xl flex items-center justify-center gap-1 transition cursor-pointer ${
                    active ? 'shadow-xs' : 'hover:opacity-90'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Tab 1: 45 Couple Achievements Grid */}
          {tab === 'achievements' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1">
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
              </div>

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
                summary.recentMatches.map((match) => (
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
                        {GAME_EMOJI_MAP[match.gameId] ?? '🎮'}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-black flex items-center gap-1.5 truncate">
                          <span>{match.gameName}</span>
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

                    <div className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-amber-500/15 border border-amber-400/50 text-[11px] font-black text-amber-600">
                      <span>{getAvatarById(match.winnerAvatarId).emoji}</span>
                      <span className="max-w-[78px] truncate">{match.winnerName}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Tab 3: Player Ranking Table */}
          {tab === 'ranking' && (
            <div className="space-y-1.5">
              {summary.players.length === 0 ? (
                <div
                  style={{ color: 'var(--theme-muted-ink, #94A3B8)' }}
                  className="text-center py-6 text-xs font-bold"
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
          )}
        </div>

        {/* Pinned Footer with 2-Step Confirmation Reset */}
        <div
          style={{
            backgroundColor: 'var(--theme-bg, #FFF8F3)',
            borderColor: 'var(--theme-border, #FECDD3)',
          }}
          className="shrink-0 px-4 sm:px-6 py-2.5 sm:py-3 border-t flex items-center justify-between gap-2 flex-wrap"
        >
          {!confirmingReset ? (
            <button
              type="button"
              disabled={summary.totalMatches === 0}
              onClick={() => setConfirmingReset(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 font-extrabold text-xs disabled:opacity-40 transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Đặt lại bảng vàng
            </button>
          ) : (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-extrabold text-red-500">
                Xóa toàn bộ lịch sử &amp; huy hiệu?
              </span>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black text-xs transition cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Xác nhận xóa
              </button>
              <button
                type="button"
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
