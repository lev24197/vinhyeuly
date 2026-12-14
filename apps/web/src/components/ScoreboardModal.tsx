import { useEffect, useMemo, useState } from 'react';
import { getAvatarById } from '@couple-games/shared';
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
  monopoly: '🏝️',
  caro: '💝',
  tienlen: '🎴',
  ludo: '🦄',
  drawguess: '🎨',
  'draw-guess': '🎨',
  lieng: '🃏',
  phom: '🂡',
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

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2D1B2E]/55 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl max-w-2xl w-full max-h-[90dvh] overflow-y-auto shadow-2xl border-2 border-rose-200 animate-pop-in text-[#2D1B2E]"
      >
        {/* Sticky Modal Header */}
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-xs px-4 sm:px-6 py-3 sm:py-4 border-b border-rose-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-2xl bg-gradient-to-br from-amber-300 to-rose-400 flex items-center justify-center text-white shadow-sm shrink-0">
              <Trophy className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-black text-base sm:text-lg text-[#2D1B2E] truncate">
                🏆 Bảng Vàng Cặp Đôi
              </h2>
              <p className="text-[11px] font-bold text-slate-400 truncate">
                {summary.totalMatches} trận đã đấu • {summary.unlockedAchievementCount}/
                {summary.achievements.length} huy hiệu
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng vàng"
            className="p-2 rounded-xl hover:bg-rose-50 text-slate-500 hover:text-rose-600 transition cursor-pointer"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          {/* Couple Head-to-Head Rivalry Banner */}
          {h2h ? (
            <div className="rounded-2xl bg-gradient-to-r from-[#FFF0F4] via-[#FFF8F1] to-[#FFF0F4] border-2 border-rose-200/80 p-3.5 sm:p-4 space-y-2.5">
              <div className="flex items-center justify-between text-[11px] font-black text-rose-500 uppercase tracking-wider">
                <span className="inline-flex items-center gap-1">
                  <Heart className="w-3.5 h-3.5 fill-rose-500" />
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
                    <div className="text-[10px] font-bold text-slate-500">
                      {h2h.playerA.winRate}% thắng
                    </div>
                  </div>
                </div>

                <div className="shrink-0 px-3 py-1 rounded-2xl bg-white border border-rose-200 shadow-xs text-center">
                  <span className="text-lg sm:text-2xl font-black text-rose-500">
                    {h2h.winsA}
                  </span>
                  <span className="mx-1.5 text-sm sm:text-base font-black text-slate-300">—</span>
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
                    <div className="text-[10px] font-bold text-slate-500">
                      {h2h.playerB.winRate}% thắng
                    </div>
                  </div>
                  <span className="text-2xl sm:text-3xl leading-none">
                    {getAvatarById(h2h.playerB.avatarId).emoji}
                  </span>
                </div>
              </div>

              {/* Dual-color Rivalry Progress Bar */}
              <div className="h-2.5 w-full rounded-full bg-rose-100 overflow-hidden flex shadow-inner">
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
            <div className="rounded-2xl bg-[#FFF8F3] border border-dashed border-rose-200 p-4 text-center space-y-1">
              <div className="text-2xl">💕</div>
              <div className="font-black text-sm text-[#2D1B2E]">
                {summary.totalMatches === 0
                  ? 'Chưa có trận đấu nào được ghi nhận'
                  : 'Mời người thương vào chơi để mở khóa Bảng Đối Đầu!'}
              </div>
              <p className="text-xs font-semibold text-slate-500">
                Hoàn thành các ván game để tự động lưu lịch sử, chuỗi thắng và mở khóa huy hiệu cặp đôi.
              </p>
            </div>
          )}

          {/* Quick Overview Metric Pills */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl bg-[#FFF9F6] border border-rose-100 p-2.5 text-center">
              <div className="inline-flex items-center gap-1 text-[10px] font-extrabold text-rose-500 uppercase">
                <Flame className="w-3 h-3" /> Chuỗi Cao Nhất
              </div>
              <div className="font-black text-base sm:text-lg text-[#2D1B2E] mt-0.5">
                {summary.bestStreakOverall} trận
              </div>
            </div>
            <div className="rounded-2xl bg-[#FFF9F6] border border-rose-100 p-2.5 text-center">
              <div className="inline-flex items-center gap-1 text-[10px] font-extrabold text-amber-600 uppercase">
                <Gamepad2 className="w-3 h-3" /> Chơi Nhiều Nhất
              </div>
              <div className="font-black text-xs sm:text-sm text-[#2D1B2E] mt-1 truncate">
                {summary.mostPlayedGame
                  ? `${GAME_EMOJI_MAP[summary.mostPlayedGame.gameId] ?? '🎮'} ${summary.mostPlayedGame.gameName}`
                  : 'Chưa có'}
              </div>
            </div>
            <div className="rounded-2xl bg-[#FFF9F6] border border-rose-100 p-2.5 text-center">
              <div className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-600 uppercase">
                <Award className="w-3 h-3" /> Huy Hiệu
              </div>
              <div className="font-black text-base sm:text-lg text-[#2D1B2E] mt-0.5">
                {summary.unlockedAchievementCount}/{summary.achievements.length}
              </div>
            </div>
          </div>

          {/* Section Switch Tabs */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-rose-50/80 border border-rose-100 text-xs font-extrabold">
            <button
              type="button"
              onClick={() => setTab('achievements')}
              className={`py-1.5 px-2 rounded-xl flex items-center justify-center gap-1 transition cursor-pointer ${
                tab === 'achievements'
                  ? 'bg-white text-rose-600 shadow-xs'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              Huy Hiệu
            </button>
            <button
              type="button"
              onClick={() => setTab('history')}
              className={`py-1.5 px-2 rounded-xl flex items-center justify-center gap-1 transition cursor-pointer ${
                tab === 'history'
                  ? 'bg-white text-rose-600 shadow-xs'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              Lịch Sử ({summary.recentMatches.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('ranking')}
              className={`py-1.5 px-2 rounded-xl flex items-center justify-center gap-1 transition cursor-pointer ${
                tab === 'ranking'
                  ? 'bg-white text-rose-600 shadow-xs'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <Crown className="w-3.5 h-3.5" />
              Xếp Hạng
            </button>
          </div>

          {/* Tab 1: Couple Achievements Grid */}
          {tab === 'achievements' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {summary.achievements.map((badge) => (
                <div
                  key={badge.id}
                  className={`rounded-2xl p-2.5 sm:p-3 border transition ${
                    badge.unlocked
                      ? 'bg-gradient-to-br from-amber-50/90 via-white to-rose-50/70 border-amber-300 shadow-xs'
                      : 'bg-slate-50/80 border-slate-200/80 opacity-65'
                  }`}
                >
                  <div className="flex items-start justify-between gap-1">
                    <span
                      className={`text-xl sm:text-2xl leading-none ${
                        badge.unlocked ? '' : 'grayscale'
                      }`}
                    >
                      {badge.emoji}
                    </span>
                    {badge.unlocked ? (
                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                        Mở khóa ✓
                      </span>
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-slate-400" />
                    )}
                  </div>
                  <div className="font-black text-xs text-[#2D1B2E] mt-1.5 leading-snug">
                    {badge.title}
                  </div>
                  <div className="text-[10px] font-semibold text-slate-500 mt-0.5 leading-snug">
                    {badge.description}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Tab 2: Recent 20 Match History */}
          {tab === 'history' && (
            <div className="space-y-1.5">
              {summary.recentMatches.length === 0 ? (
                <div className="text-center py-6 text-xs font-bold text-slate-400">
                  Lịch sử trận đấu đang trống. Chơi một ván để lưu kỷ niệm nhé!
                </div>
              ) : (
                summary.recentMatches.map((match) => (
                  <div
                    key={match.matchKey}
                    className="rounded-2xl bg-[#FFFDFB] border border-rose-100 px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center text-base shrink-0">
                        {GAME_EMOJI_MAP[match.gameId] ?? '🎮'}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-black text-[#2D1B2E] flex items-center gap-1.5 truncate">
                          <span>{match.gameName}</span>
                          <span className="text-[10px] font-bold text-slate-400">
                            • {formatMatchTime(match.timestamp)}
                          </span>
                        </div>
                        <div className="text-[11px] font-semibold text-slate-500 truncate">
                          {match.summary || `${match.winnerName} giành chiến thắng`}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-black text-amber-800">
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
                <div className="text-center py-6 text-xs font-bold text-slate-400">
                  Chưa có dữ liệu xếp hạng người chơi.
                </div>
              ) : (
                summary.players.map((p, idx) => (
                  <div
                    key={p.key}
                    className={`rounded-2xl px-3 py-2 border flex items-center justify-between gap-2 ${
                      idx === 0
                        ? 'bg-amber-50/70 border-amber-200'
                        : 'bg-[#FFFDFB] border-rose-100'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-6 text-center font-black text-xs shrink-0">
                        {idx === 0 ? '👑' : `#${idx + 1}`}
                      </span>
                      <span className="text-lg leading-none">
                        {getAvatarById(p.avatarId).emoji}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-black text-[#2D1B2E] truncate flex items-center gap-1">
                          {p.name}
                          {p.isBot && (
                            <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded-md bg-slate-100 text-slate-500">
                              BOT
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] font-semibold text-slate-500">
                          {p.wins}/{p.gamesPlayed} trận thắng ({p.winRate}%)
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center gap-1.5 text-[11px] font-black">
                      {p.currentStreak >= 2 && (
                        <span className="px-2 py-0.5 rounded-lg bg-orange-100 text-orange-700">
                          🔥 {p.currentStreak}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-lg bg-rose-100 text-rose-600">
                        🏆 {p.wins}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Footer with 2-Step Confirmation Reset */}
          <div className="pt-2 border-t border-rose-100 flex items-center justify-between gap-2 flex-wrap">
            {!confirmingReset ? (
              <button
                type="button"
                disabled={summary.totalMatches === 0}
                onClick={() => setConfirmingReset(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 font-extrabold text-xs disabled:opacity-40 transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Đặt lại bảng vàng
              </button>
            ) : (
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-extrabold text-red-600">
                  Xóa toàn bộ lịch sử & huy hiệu?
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
                  className="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs transition cursor-pointer"
                >
                  Hủy
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white font-black text-xs shadow-xs hover:brightness-105 transition cursor-pointer"
            >
              Đóng
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
