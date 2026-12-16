import { useEffect, useMemo, useState } from 'react';
import { COUPLE_GAMES } from '@couple-games/shared';
import {
  BookOpen,
  Calendar,
  Crown,
  Download,
  Eye,
  EyeOff,
  Flame,
  Gamepad2,
  Heart,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { getCoupleRankInfo, loadCoupleProgress } from '../utils/coupleProgress';
import { getPetSpeciesMeta, loadCouplePet } from '../utils/couplePetStore';
import { computeLoveStats, loadLoveMemory } from '../utils/loveMemory';
import { getScoreboardSummary, loadScoreboard } from '../utils/scoreboard';
import { loadTournament } from '../utils/tournamentStore';
import {
  downloadVictoryMemoryCardPng,
  renderVictoryMemoryCardDataUrl,
  type VictoryMemoryCardOptions,
} from '../utils/victoryCardPng';
import { soundManager, triggerHaptic } from '../utils/sound';

export interface MatchScrapbookModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerName: string;
  isDark?: boolean;
}

function formatMatchTimestamp(ts: number): string {
  const date = new Date(ts);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  if (sameDay) {
    return `Hôm nay ${hh}:${mm}`;
  }
  const dd = String(date.getDate()).padStart(2, '0');
  const mo = String(date.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mo} · ${hh}:${mm}`;
}

type ScrapbookMatchFilter = 'all' | 'wins' | 'explore';

export function MatchScrapbookModal({
  isOpen,
  onClose,
  playerName,
  isDark = false,
}: MatchScrapbookModalProps) {
  const [downloadToast, setDownloadToast] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState<boolean>(true);
  const [matchFilter, setMatchFilter] = useState<ScrapbookMatchFilter>('all');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!downloadToast) return;
    const t = window.setTimeout(() => setDownloadToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [downloadToast]);

  // Snapshot all local couple stats cleanly each time the modal opens
  const scrapbookData = useMemo(() => {
    if (!isOpen) return null;
    const scoreboard = loadScoreboard();
    const summary = getScoreboardSummary(scoreboard);
    const progress = loadCoupleProgress();
    const rank = getCoupleRankInfo(progress.xp);
    const pet = loadCouplePet();
    const petSpecies = getPetSpeciesMeta(pet.species);
    const tournament = loadTournament();
    const loveMemory = loadLoveMemory();
    const loveStats = computeLoveStats(loveMemory.startDate);

    const totalMatches = Math.max(summary.totalMatches, progress.totalMatches);
    const humanPlayerStat =
      summary.players.find(
        (p) => !p.isBot && p.name.toLowerCase() === playerName.trim().toLowerCase()
      ) ?? summary.players.find((p) => !p.isBot);

    const winRate =
      humanPlayerStat && humanPlayerStat.gamesPlayed > 0
        ? humanPlayerStat.winRate
        : progress.totalMatches > 0
        ? Math.min(100, Math.round((progress.totalWins / progress.totalMatches) * 100))
        : 0;

    const coupleTitle =
      loveMemory.partnerA && loveMemory.partnerB
        ? `${loveMemory.partnerA} 💕 ${loveMemory.partnerB}`
        : playerName.trim() || 'Hai Đứa Mình';

    const favoriteGameName = summary.mostPlayedGame?.gameName ?? 'Đang khám phá';
    const petBadge = pet.adopted ? `${petSpecies.emoji} ${pet.name} (Lv.${pet.level})` : null;

    const cardOptions: VictoryMemoryCardOptions = {
      coupleTitle,
      rankTitle: rank.title,
      rankEmoji: rank.emoji,
      coupleLevel: rank.level,
      totalMatches,
      winRate,
      favoriteGameName,
      loveDays: loveStats?.daysTogether ?? null,
      petSummary: petBadge,
      tournamentsWon: progress.totalTournamentsWon,
    };

    return {
      summary,
      progress,
      rank,
      pet,
      petSpecies,
      petBadge,
      tournament,
      loveStats,
      totalMatches,
      winRate,
      coupleTitle,
      favoriteGameName,
      cardOptions,
    };
  }, [isOpen, playerName]);

  // Render live 1080×600 Canvas PNG preview thumbnail when opened
  useEffect(() => {
    if (!isOpen || !scrapbookData) {
      setPreviewUrl(null);
      return;
    }
    const url = renderVictoryMemoryCardDataUrl(scrapbookData.cardOptions);
    setPreviewUrl(url);
  }, [isOpen, scrapbookData]);

  if (!isOpen || !scrapbookData) return null;

  const {
    summary,
    progress,
    rank,
    petBadge,
    tournament,
    loveStats,
    totalMatches,
    winRate,
    favoriteGameName,
    cardOptions,
  } = scrapbookData;

  const handleDownloadCard = () => {
    const res = downloadVictoryMemoryCardPng(cardOptions);
    if (res.ok) {
      soundManager.playWin();
      triggerHaptic('success');
      setDownloadToast('📸 Đã tải Thẻ Kỷ Niệm PNG (1080×600) thành công!');
    } else {
      soundManager.playAlert();
      setDownloadToast('Không thể xuất ảnh trên trình duyệt này.');
    }
  };

  const modalShellClass = isDark
    ? 'bg-slate-900 border-pink-300/35 text-slate-50'
    : 'bg-[#FFFDFB] border-rose-200 text-[#2D1B2E]';
  const cardClass = isDark
    ? 'bg-slate-800/95 border-white/15 text-slate-100'
    : 'bg-rose-50/75 border-rose-200/90 text-[#2D1B2E]';
  const mutedTextClass = isDark ? 'text-slate-300' : 'text-slate-600';

  const topGames = summary.games.slice(0, 5);
  const maxGamePlays = Math.max(1, topGames[0]?.playCount ?? 1);
  const totalCatalogGames = COUPLE_GAMES.filter((g) => g.status === 'available').length;
  const normalizedPlayer = playerName.trim().toLowerCase();
  const isVictoryMemory = (m: (typeof summary.recentMatches)[number]) => {
    const winner = (m.winnerName ?? '').trim();
    if (!winner) return false;
    const lowerWinner = winner.toLowerCase();
    if (lowerWinner.includes('hòa') || lowerWinner.includes('bot')) return false;
    if (normalizedPlayer && lowerWinner === normalizedPlayer) return true;
    const matchedParticipant = m.participants?.find((p) => p.name === winner);
    return matchedParticipant ? !matchedParticipant.isBot : true;
  };
  const allRecentMatches = summary.recentMatches.slice(0, 16);
  const victoryCount = allRecentMatches.filter(isVictoryMemory).length;
  const exploreCount = allRecentMatches.length - victoryCount;
  const filteredMatches = allRecentMatches.filter((m) => {
    if (matchFilter === 'wins') return isVictoryMemory(m);
    if (matchFilter === 'explore') return !isVictoryMemory(m);
    return true;
  });

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/75 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Nhật Ký Hẹn Hò và Thẻ Kỷ Niệm"
      data-scrapbook-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full max-w-3xl max-h-[92dvh] rounded-3xl border-2 shadow-2xl flex flex-col overflow-hidden ${modalShellClass}`}
      >
        {/* Header */}
        <div
          className={`shrink-0 px-4 py-2.5 sm:py-3 [@media(max-height:500px)]:py-2 border-b flex items-center justify-between gap-2 ${
            isDark
              ? 'border-white/12 bg-gradient-to-r from-rose-500/20 via-pink-500/15 to-amber-500/20'
              : 'border-rose-200/80 bg-gradient-to-r from-rose-50 via-pink-50 to-amber-50'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-rose-500 to-amber-500 text-white flex items-center justify-center shadow-sm shrink-0">
              <BookOpen className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="font-black text-sm sm:text-base truncate leading-tight">
                📖 Nhật Ký Hẹn Hò &amp; Thẻ Kỷ Niệm Đôi Ta
              </h2>
              <p className={`text-[11px] font-semibold truncate ${mutedTextClass}`}>
                Lưu giữ thành tích {totalCatalogGames} trò chơi và tải Thẻ Kỷ Niệm PNG siêu đẹp gửi người thương!
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-xl border cursor-pointer shrink-0 ${
              isDark
                ? 'bg-white/10 hover:bg-white/20 border-white/15 text-white'
                : 'bg-white hover:bg-rose-50 border-rose-200 text-slate-600'
            }`}
            aria-label="Đóng nhật ký hẹn hò và thẻ kỷ niệm"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 [@media(max-height:500px)]:p-2.5 space-y-3 [@media(max-height:500px)]:space-y-2">
          {downloadToast && (
            <div
              role="status"
              className="anim-tile-pop px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-xs font-black text-center shadow-sm"
            >
              {downloadToast}
            </div>
          )}

          {/* 2-Column Landscape Responsive Body */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
            {/* Left Column: Summary Stats + PNG Card Preview & Export */}
            <div className="md:col-span-6 space-y-2.5">
              {/* 4 Quick Stat Chips */}
              <div className="grid grid-cols-2 gap-2">
                <div className={`rounded-2xl border p-2.5 ${cardClass}`}>
                  <div className={`text-[10px] font-extrabold uppercase flex items-center gap-1 ${mutedTextClass}`}>
                    <Gamepad2 className="w-3 h-3 text-rose-500" />
                    Tổng Ván Chơi
                  </div>
                  <div className="text-lg font-black tabular-nums mt-0.5">{totalMatches} ván</div>
                  <div className={`text-[10px] font-semibold ${mutedTextClass}`}>
                    Đã thử {summary.uniqueGamesPlayed.length}/{totalCatalogGames} trò chơi
                  </div>
                </div>

                <div className={`rounded-2xl border p-2.5 ${cardClass}`}>
                  <div className={`text-[10px] font-extrabold uppercase flex items-center gap-1 ${mutedTextClass}`}>
                    <Trophy className="w-3 h-3 text-amber-500" />
                    Tỉ Lệ Thắng
                  </div>
                  <div className="text-lg font-black tabular-nums mt-0.5">{winRate}%</div>
                  <div className={`text-[10px] font-semibold truncate ${mutedTextClass}`}>
                    Mê nhất: {favoriteGameName}
                  </div>
                </div>

                <div className={`rounded-2xl border p-2.5 ${cardClass}`}>
                  <div className={`text-[10px] font-extrabold uppercase flex items-center gap-1 ${mutedTextClass}`}>
                    <Heart className="w-3 h-3 text-pink-500" />
                    Cấp Tình Yêu
                  </div>
                  <div className="text-base font-black leading-tight mt-0.5">
                    {rank.emoji} Lv.{rank.level}
                  </div>
                  <div className={`text-[10px] font-semibold truncate ${mutedTextClass}`}>
                    {rank.title}
                  </div>
                </div>

                <div className={`rounded-2xl border p-2.5 ${cardClass}`}>
                  <div className={`text-[10px] font-extrabold uppercase flex items-center gap-1 ${mutedTextClass}`}>
                    <Sparkles className="w-3 h-3 text-indigo-500" />
                    Đồng Hành
                  </div>
                  <div className="text-sm font-black leading-tight mt-0.5 truncate">
                    {petBadge ?? '🐾 Chưa nuôi bé'}
                  </div>
                  <div className={`text-[10px] font-semibold truncate ${mutedTextClass}`}>
                    {loveStats
                      ? `💕 ${loveStats.daysTogether} ngày bên nhau`
                      : `🏆 ${progress.totalTournamentsWon} Cúp Hai Đứa`}
                  </div>
                </div>
              </div>

              {/* Live PNG Memory Card Preview + 1-Tap Export CTA */}
              <div
                className={`rounded-2xl border p-2.5 space-y-2 ${
                  isDark
                    ? 'bg-gradient-to-br from-rose-950/60 via-slate-800/95 to-purple-950/60 border-rose-400/35'
                    : 'bg-gradient-to-br from-rose-50 via-white to-amber-50 border-rose-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-black">
                  <span className="truncate">📸 Xem Trước Thẻ Kỷ Niệm (1080×600)</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className={`text-[10px] font-bold hidden sm:inline ${mutedTextClass}`}>
                      Offline PNG
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowPreview((prev) => !prev)}
                      aria-expanded={showPreview}
                      aria-label={
                        showPreview
                          ? 'Ẩn xem trước Thẻ Kỷ Niệm PNG'
                          : 'Hiện xem trước Thẻ Kỷ Niệm PNG'
                      }
                      data-scrapbook-preview-toggle="true"
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-extrabold transition cursor-pointer ${
                        isDark
                          ? 'bg-slate-800/90 border-white/15 text-slate-200 hover:bg-slate-700'
                          : 'bg-white border-rose-200 text-rose-800 hover:bg-rose-50'
                      }`}
                    >
                      {showPreview ? (
                        <EyeOff className="w-3 h-3 shrink-0" />
                      ) : (
                        <Eye className="w-3 h-3 shrink-0" />
                      )}
                      <span>{showPreview ? 'Ẩn ảnh' : 'Xem ảnh'}</span>
                    </button>
                  </div>
                </div>

                {showPreview && (
                  previewUrl ? (
                    <img
                      src={previewUrl}
                      alt="Xem trước Thẻ Kỷ Niệm Đôi Ta"
                      className="w-full aspect-[1080/600] rounded-xl border border-amber-300/50 shadow-md block object-cover"
                    />
                  ) : (
                    <div className="w-full aspect-[1080/600] rounded-xl bg-slate-800/60 flex items-center justify-center text-xs font-bold text-slate-300">
                      Đang tạo Thẻ Kỷ Niệm...
                    </div>
                  )
                )}

                <button
                  type="button"
                  onClick={handleDownloadCard}
                  aria-label="Tải Thẻ Kỷ Niệm PNG độ phân giải 1080x600"
                  data-scrapbook-download="true"
                  className="arcade-btn-3d w-full py-2.5 px-4 rounded-2xl bg-gradient-to-r from-rose-500 via-pink-500 to-amber-500 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>📸 Tải Thẻ Kỷ Niệm PNG</span>
                </button>
              </div>

              {/* Active / Finished Tournament Strip (if present) */}
              {tournament && (
                <div
                  className={`rounded-2xl border px-3 py-2 flex items-center justify-between gap-2 text-xs ${
                    isDark
                      ? 'bg-amber-500/15 border-amber-400/35 text-amber-100'
                      : 'bg-amber-50 border-amber-200 text-amber-950'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-black truncate">🏆 {tournament.title}</div>
                    <div className="text-[11px] font-bold opacity-90 truncate">
                      {tournament.player1Name} {tournament.p1Wins} – {tournament.p2Wins}{' '}
                      {tournament.player2Name}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black shrink-0">
                    {tournament.status === 'finished' ? 'Đã trao Cúp' : 'Đang đấu'}
                  </span>
                </div>
              )}
            </div>

            {/* Right Column: Top Played Games + Recent Match Timeline */}
            <div className="md:col-span-6 space-y-2.5">
              {/* Top Played Games Breakdown */}
              <div className={`rounded-2xl border p-3 space-y-2 ${cardClass}`}>
                <div className="flex items-center justify-between">
                  <h3 className="font-black text-xs sm:text-sm">⭐ Top Trò Hai Đứa Chơi Nhiều Nhất</h3>
                  <span className={`text-[10px] font-extrabold ${mutedTextClass}`}>
                    {totalCatalogGames} trò chơi
                  </span>
                </div>

                {topGames.length === 0 ? (
                  <p className={`text-xs font-semibold py-2 ${mutedTextClass}`}>
                    Chưa có ván nào được ghi lại — hãy chọn một trò bất kỳ trong {totalCatalogGames} game để mở trang đầu tiên cho cuốn nhật ký nhé! ✨
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {topGames.map((g, idx) => {
                      const pct = Math.max(12, Math.round((g.playCount / maxGamePlays) * 100));
                      return (
                        <div key={g.gameId} className="space-y-0.5">
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span className="truncate">
                              #{idx + 1} · {g.gameName}
                            </span>
                            <span
                              className={`tabular-nums shrink-0 ml-2 font-black ${
                                isDark ? 'text-rose-300' : 'text-rose-600'
                              }`}
                            >
                              {g.playCount} ván
                            </span>
                          </div>
                          <div
                            className={`h-2 rounded-full overflow-hidden ${
                              isDark ? 'bg-slate-900' : 'bg-rose-100'
                            }`}
                          >
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-rose-500 via-pink-500 to-amber-400"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Recent Matches Timeline + Live Stats Bar & Filter Pills */}
              <div className={`rounded-2xl border p-3 space-y-2 ${cardClass}`}>
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <h3 className="font-black text-xs sm:text-sm flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-rose-500" />
                    Nhật Ký Các Trận Gần Đây
                  </h3>
                  <div
                    data-scrapbook-stats-bar="true"
                    className={`inline-flex items-center gap-2 text-[10px] font-extrabold ${mutedTextClass}`}
                  >
                    <span>Tổng kỷ niệm: {totalMatches}</span>
                    <span
                      className={`inline-flex items-center gap-0.5 ${
                        isDark ? 'text-amber-300' : 'text-amber-700'
                      }`}
                    >
                      <Flame className="w-3 h-3" />
                      Chuỗi thắng: {summary.bestStreakOverall}
                    </span>
                  </div>
                </div>

                {/* Compact Scrapbook Filter Pills */}
                <div
                  role="group"
                  aria-label="Lọc nhật ký trận đấu"
                  className="flex flex-wrap items-center gap-1.5"
                >
                  {(
                    [
                      {
                        id: 'all',
                        label: `Tất cả (${allRecentMatches.length})`,
                        ariaLabel: `Lọc kỷ niệm: Tất cả (${allRecentMatches.length} trận)`,
                      },
                      {
                        id: 'wins',
                        label: `🏆 Chiến Thắng (${victoryCount})`,
                        ariaLabel: `Lọc kỷ niệm: Chiến Thắng (${victoryCount} trận)`,
                      },
                      {
                        id: 'explore',
                        label: `💫 Trải Nghiệm (${exploreCount})`,
                        ariaLabel: `Lọc kỷ niệm: Trải Nghiệm (${exploreCount} trận)`,
                      },
                    ] as const
                  ).map((f) => {
                    const active = matchFilter === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        data-scrapbook-filter={f.id}
                        aria-pressed={active}
                        aria-label={f.ariaLabel}
                        onClick={() => setMatchFilter(f.id)}
                        className={`px-2.5 py-1 rounded-full border text-[10px] font-black transition cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-gradient-to-r from-rose-500 to-amber-500 border-amber-300 text-white shadow-xs'
                            : isDark
                              ? 'bg-slate-900 border-white/15 text-slate-200 hover:border-rose-400/50'
                              : 'bg-white border-rose-200 text-slate-700 hover:bg-rose-50'
                        }`}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>

                {filteredMatches.length === 0 ? (
                  <div
                    className={`rounded-xl border border-dashed p-3 text-center text-xs font-semibold ${
                      isDark
                        ? 'border-white/15 text-slate-400'
                        : 'border-rose-200 text-slate-500'
                    }`}
                  >
                    {allRecentMatches.length === 0
                      ? '🎉 Hoàn thành 1 ván game cùng nhau để ghi dấu kỷ niệm đầu tiên tại đây!'
                      : 'Chưa có kỷ niệm nào thuộc mục lọc này — thử chọn "Tất cả" nhé!'}
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-52 overflow-y-auto pr-0.5">
                    {filteredMatches.map((m) => (
                      <div
                        key={m.matchKey}
                        className={`rounded-xl border px-2.5 py-1.5 flex items-center justify-between gap-2 ${
                          isDark
                            ? 'bg-slate-900/75 border-white/10'
                            : 'bg-white border-rose-100'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-black truncate flex items-center gap-1">
                            <span>{m.gameName}</span>
                            {m.winnerName && (
                              <span
                                className={`inline-flex items-center gap-0.5 text-[10px] font-extrabold shrink-0 ${
                                  isDark ? 'text-amber-300' : 'text-amber-700'
                                }`}
                              >
                                <Crown className="w-3 h-3" />
                                {m.winnerName}
                              </span>
                            )}
                          </div>
                          {m.summary && (
                            <p className={`text-[10px] font-semibold truncate ${mutedTextClass}`}>
                              {m.summary}
                            </p>
                          )}
                        </div>
                        <span className={`text-[10px] font-bold shrink-0 tabular-nums ${mutedTextClass}`}>
                          {formatMatchTimestamp(m.timestamp)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
