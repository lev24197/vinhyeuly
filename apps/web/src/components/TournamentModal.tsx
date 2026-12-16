import { useEffect, useMemo, useState } from 'react';
import { COUPLE_GAMES, getGameMeta, type GameId } from '@couple-games/shared';
import {
  Check,
  Crown,
  Dices,
  Gift,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { soundManager } from '../utils/sound';
import {
  TOURNAMENT_STAKE_PRESETS,
  clearTournament,
  createTournament,
  getNextTournamentGameId,
  getRequiredGamesCount,
  useTournament,
  type TournamentFormat,
} from '../utils/tournamentStore';

export interface TournamentModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerName: string;
  isDark?: boolean;
  onLaunchTournamentGame: (gameId: GameId) => void;
}

interface TournamentCupPreset {
  id: string;
  label: string;
  format?: TournamentFormat;
  gameIds?: readonly GameId[];
  isRandom?: boolean;
}

const TOURNAMENT_CUP_PRESETS: readonly TournamentCupPreset[] = [
  {
    id: 'classic',
    label: '🏆 Cúp Kinh Điển (3 môn)',
    format: 'bo3',
    gameIds: ['caro', 'tienlen', 'airhockey'],
  },
  {
    id: 'card_pro',
    label: '🃏 Cúp Bài Thủ (5 môn)',
    format: 'bo5',
    gameIds: ['tienlen', 'samloc', 'ginrummy', 'hearts', 'poker'],
  },
  {
    id: 'arcade_60',
    label: '🕹️ Cúp 60fps Siêu Tốc (3 môn)',
    format: 'bo3',
    gameIds: ['fruitninja', 'miniracer', 'stacktower'],
  },
  {
    id: 'couple_love',
    label: '💕 Cúp Hiểu Nhau (3 môn)',
    format: 'bo3',
    gameIds: ['couplequiz', 'thisorthat', 'lanternsky'],
  },
  {
    id: 'random_100',
    label: '🎲 Ngẫu Nhiên từ 100 Trò',
    isRandom: true,
  },
] as const;

const POPULAR_PICKS: readonly GameId[] = [
  'caro',
  'tienlen',
  'oanquan',
  'uno',
  'crazy8',
  'chess',
  'hangman',
  'game2048',
  'baucua',
  'taixiu',
  'airhockey',
  'pong',
  'billiards',
  'dotsboxes',
  'truthordare',
  'couplequiz',
  'noitu',
  'memory',
];

function pickRandomDistinctGames(count: number): GameId[] {
  const available = COUPLE_GAMES.filter((g) => g.status === 'available').map((g) => g.id);
  const pool = [...new Set([...POPULAR_PICKS.filter((id) => available.includes(id)), ...available])];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool.slice(0, count);
}

export function TournamentModal({
  isOpen,
  onClose,
  playerName,
  isDark = false,
  onLaunchTournamentGame,
}: TournamentModalProps) {
  const tournament = useTournament();
  const [format, setFormat] = useState<TournamentFormat>('bo3');
  const [selectedGames, setSelectedGames] = useState<GameId[]>(() => ['caro', 'oanquan', 'uno']);
  const [partnerName, setPartnerName] = useState('Người thương / Bot');
  const [stakeDare, setStakeDare] = useState<string>(TOURNAMENT_STAKE_PRESETS[0]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const requiredCount = getRequiredGamesCount(format);

  useEffect(() => {
    if (!isOpen) {
      setConfirmClear(false);
    }
  }, [isOpen]);

  // Adjust selected list cleanly when switching between BO3 (3 games) and BO5 (5 games)
  useEffect(() => {
    setSelectedGames((prev) => {
      if (prev.length === requiredCount) return prev;
      if (prev.length > requiredCount) return prev.slice(0, requiredCount);
      const next = [...prev];
      const extras = pickRandomDistinctGames(requiredCount + 3);
      for (const id of extras) {
        if (next.length >= requiredCount) break;
        if (!next.includes(id)) next.push(id);
      }
      return next;
    });
  }, [requiredCount]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const filteredGames = useMemo(() => {
    const q = searchQuery
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd');
    const available = COUPLE_GAMES.filter((g) => g.status === 'available');
    if (!q) return available;
    return available.filter((g) => {
      const hay = `${g.name} ${g.subtitle} ${g.id}`
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd');
      return hay.includes(q);
    });
  }, [searchQuery]);

  if (!isOpen) return null;

  const toggleGameSelection = (gameId: GameId) => {
    soundManager.playStone();
    setActivePresetId(null);
    setSelectedGames((prev) => {
      if (prev.includes(gameId)) {
        return prev.filter((id) => id !== gameId);
      }
      if (prev.length >= requiredCount) {
        return [...prev.slice(1), gameId];
      }
      return [...prev, gameId];
    });
  };

  const handleRandomizeGames = () => {
    soundManager.playDice();
    setActivePresetId('random_100');
    setSelectedGames(pickRandomDistinctGames(requiredCount));
  };

  const handleApplyCupPreset = (preset: TournamentCupPreset) => {
    if (preset.isRandom) {
      handleRandomizeGames();
      return;
    }
    soundManager.playCard();
    setActivePresetId(preset.id);
    if (preset.format) {
      setFormat(preset.format);
    }
    if (preset.gameIds) {
      setSelectedGames([...preset.gameIds]);
    }
  };

  const handleStartCup = () => {
    if (selectedGames.length < requiredCount) return;
    soundManager.playWin();
    createTournament({
      format,
      gameIds: selectedGames,
      player1Name: playerName || 'Bạn',
      player2Name: partnerName.trim() || 'Người thương / Bot',
      stakeDare: stakeDare.trim() || TOURNAMENT_STAKE_PRESETS[0],
    });
  };

  const handleLaunchNext = () => {
    const nextGameId = getNextTournamentGameId(tournament);
    if (!nextGameId) return;
    soundManager.playCard();
    onClose();
    onLaunchTournamentGame(nextGameId);
  };

  const handleStartFresh = () => {
    soundManager.playStone();
    clearTournament();
    setConfirmClear(false);
  };

  const nextGameId = getNextTournamentGameId(tournament);
  const nextGameMeta = nextGameId ? getGameMeta(nextGameId) : null;

  const modalShellClass = isDark
    ? 'bg-slate-900 border-amber-300/35 text-slate-50'
    : 'bg-[#FFFDFB] border-rose-200 text-[#2D1B2E]';
  const subtleCardClass = isDark
    ? 'bg-slate-800/90 border-white/12 text-slate-100'
    : 'bg-rose-50/75 border-rose-200/80 text-[#2D1B2E]';
  const mutedTextClass = isDark ? 'text-slate-300' : 'text-slate-600';
  const inputClass = isDark
    ? 'bg-slate-950 border-white/20 text-white placeholder:text-slate-400 focus:border-amber-300'
    : 'bg-white border-rose-200 text-[#2D1B2E] placeholder:text-slate-400 focus:border-rose-400';

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/70 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Cúp Hai Đứa BO3 / BO5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full max-w-2xl max-h-[90dvh] rounded-3xl border-2 shadow-2xl flex flex-col overflow-hidden ${modalShellClass}`}
      >
        {/* Header */}
        <div
          className={`shrink-0 px-4 py-2.5 sm:py-3 border-b flex items-center justify-between gap-2 ${
            isDark
              ? 'border-white/12 bg-gradient-to-r from-amber-500/20 via-rose-500/15 to-purple-500/20'
              : 'border-rose-200/80 bg-gradient-to-r from-amber-50 via-rose-50 to-pink-50'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-rose-500 text-white flex items-center justify-center shadow-sm shrink-0">
              <Trophy className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="font-black text-sm sm:text-base truncate leading-tight">
                🏆 Cúp Hai Đứa (BO3 / BO5)
              </h2>
              <p className={`text-[11px] font-semibold truncate ${mutedTextClass}`}>
                Đấu giải liên hoàn nhiều trò chơi kèm kèo thưởng siêu vui!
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
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 space-y-3">
          {!tournament ? (
            <>
              {/* Row 1: Format + Rival Name */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className={`rounded-2xl border p-2.5 space-y-1.5 ${subtleCardClass}`}>
                  <div className="text-[11px] font-black uppercase tracking-wider text-rose-500">
                    1. Thể thức tranh cúp
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        soundManager.playStone();
                        setFormat('bo3');
                      }}
                      className={`py-2 px-2 rounded-xl border-2 text-xs font-black transition cursor-pointer ${
                        format === 'bo3'
                          ? 'bg-gradient-to-r from-rose-500 to-amber-500 border-amber-200 text-white shadow-sm'
                          : isDark
                            ? 'bg-slate-900 border-white/15 text-slate-200 hover:border-amber-300/50'
                            : 'bg-white border-rose-200 text-[#2D1B2E] hover:border-rose-400'
                      }`}
                    >
                      BO3 · Chạm 2
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundManager.playStone();
                        setFormat('bo5');
                      }}
                      className={`py-2 px-2 rounded-xl border-2 text-xs font-black transition cursor-pointer ${
                        format === 'bo5'
                          ? 'bg-gradient-to-r from-purple-500 to-rose-500 border-amber-200 text-white shadow-sm'
                          : isDark
                            ? 'bg-slate-900 border-white/15 text-slate-200 hover:border-amber-300/50'
                            : 'bg-white border-rose-200 text-[#2D1B2E] hover:border-rose-400'
                      }`}
                    >
                      BO5 · Chạm 3
                    </button>
                  </div>
                </div>

                <div className={`rounded-2xl border p-2.5 space-y-1.5 ${subtleCardClass}`}>
                  <div className="text-[11px] font-black uppercase tracking-wider text-rose-500">
                    2. Tên đối thủ tranh cúp
                  </div>
                  <input
                    type="text"
                    value={partnerName}
                    onChange={(e) => setPartnerName(e.target.value)}
                    maxLength={24}
                    placeholder="Tên người thương hoặc Bot..."
                    className={`w-full px-3 py-1.5 rounded-xl border text-xs sm:text-sm font-bold focus:outline-none ${inputClass}`}
                  />
                </div>
              </div>

              {/* Row 2: Select 3 or 5 Games */}
              <div className={`rounded-2xl border p-2.5 space-y-2 ${subtleCardClass}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-black uppercase tracking-wider text-rose-500">
                      3. Chọn {requiredCount} trò chơi ({selectedGames.length}/{requiredCount})
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleRandomizeGames}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-amber-950 font-black text-[11px] shadow-xs hover:brightness-105 cursor-pointer"
                  >
                    <Dices className="w-3.5 h-3.5" />
                    <span>Chọn Ngẫu Nhiên {requiredCount} Game Đỉnh</span>
                  </button>
                </div>

                {/* 5 Curated 1-Tap Couple Cup Presets */}
                <div className="space-y-1">
                  <div className={`text-[10px] font-black uppercase tracking-wider ${mutedTextClass}`}>
                    ✨ Chọn nhanh bộ Cúp gợi ý (1 chạm):
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {TOURNAMENT_CUP_PRESETS.map((preset) => {
                      const active = activePresetId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          data-tournament-preset={preset.id}
                          aria-pressed={active}
                          onClick={() => handleApplyCupPreset(preset)}
                          className={`px-2.5 py-1 rounded-xl border text-[11px] font-black transition cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-gradient-to-r from-rose-500 to-amber-500 border-amber-300 text-white shadow-xs'
                              : isDark
                                ? 'bg-slate-900 border-white/15 text-slate-100 hover:border-amber-300/60'
                                : 'bg-white border-rose-200 text-[#2D1B2E] hover:border-rose-400 hover:bg-rose-50'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Order Preview */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {selectedGames.map((gid, idx) => {
                    const meta = getGameMeta(gid);
                    return (
                      <button
                        key={gid}
                        type="button"
                        onClick={() => toggleGameSelection(gid)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500 text-white text-[11px] font-extrabold shadow-xs cursor-pointer"
                        title="Bấm để bỏ chọn"
                      >
                        <span className="w-4 h-4 rounded-full bg-white/25 text-[10px] font-black flex items-center justify-center">
                          {idx + 1}
                        </span>
                        <span>{meta.emoji}</span>
                        <span>{meta.name}</span>
                        <X className="w-3 h-3 opacity-80" />
                      </button>
                    );
                  })}
                </div>

                {/* Quick Search + Compact Scrollable Grid */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={`Tìm nhanh trong ${COUPLE_GAMES.filter((g) => g.status === 'available').length} trò chơi...`}
                    className={`w-full pl-8 pr-3 py-1.5 rounded-xl border text-xs font-semibold focus:outline-none ${inputClass}`}
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-36 overflow-y-auto pr-0.5">
                  {filteredGames.map((g) => {
                    const orderIdx = selectedGames.indexOf(g.id);
                    const picked = orderIdx !== -1;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => toggleGameSelection(g.id)}
                        className={`flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-xl border text-left text-xs font-bold transition cursor-pointer ${
                          picked
                            ? 'bg-rose-500/20 border-rose-400 ring-1 ring-rose-400'
                            : isDark
                              ? 'bg-slate-900/80 border-white/10 hover:border-amber-300/40'
                              : 'bg-white border-rose-100 hover:border-rose-300'
                        }`}
                      >
                        <span className="truncate flex items-center gap-1.5 min-w-0">
                          <span className="shrink-0">{g.emoji}</span>
                          <span className="truncate">{g.name}</span>
                        </span>
                        {picked && (
                          <span className="w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center shrink-0">
                            {orderIdx + 1}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Row 3: Couple Stake / Prize */}
              <div className={`rounded-2xl border p-2.5 space-y-2 ${subtleCardClass}`}>
                <div className="text-[11px] font-black uppercase tracking-wider text-rose-500 flex items-center gap-1">
                  <Gift className="w-3.5 h-3.5" />
                  <span>4. Kèo thưởng / hình phạt dễ thương</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {TOURNAMENT_STAKE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        soundManager.playStone();
                        setStakeDare(preset);
                      }}
                      className={`px-2.5 py-1 rounded-full border text-[11px] font-bold transition cursor-pointer ${
                        stakeDare === preset
                          ? 'bg-amber-400 border-amber-500 text-amber-950 font-black'
                          : isDark
                            ? 'bg-slate-900 border-white/15 text-slate-200 hover:border-amber-300/50'
                            : 'bg-white border-rose-200 text-slate-700 hover:border-rose-400'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={stakeDare}
                  onChange={(e) => setStakeDare(e.target.value)}
                  maxLength={90}
                  placeholder="Hoặc tự nhập kèo riêng của hai bạn..."
                  className={`w-full px-3 py-1.5 rounded-xl border text-xs font-semibold focus:outline-none ${inputClass}`}
                />
              </div>
            </>
          ) : (
            /* ACTIVE OR FINISHED CUP DASHBOARD */
            <div className="space-y-3">
              {/* Champion Celebration or Live Scoreboard Banner */}
              <div
                className={`rounded-2xl border-2 p-3 sm:p-4 text-center space-y-2 ${
                  tournament.status === 'finished'
                    ? isDark
                      ? 'bg-gradient-to-br from-amber-500/25 via-rose-500/20 to-purple-600/25 border-amber-300'
                      : 'bg-gradient-to-br from-amber-50 via-rose-50 to-pink-50 border-amber-400'
                    : subtleCardClass
                }`}
              >
                {tournament.status === 'finished' && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 text-amber-950 font-black text-xs shadow-sm">
                    <Crown className="w-4 h-4" />
                    <span>
                      {tournament.champion === 'p1'
                        ? tournament.player1Name
                        : tournament.player2Name}{' '}
                      VÔ ĐỊCH {tournament.format.toUpperCase()}!
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-center gap-4 sm:gap-8">
                  <div className="text-right min-w-[90px]">
                    <div className="text-xs sm:text-sm font-black truncate">
                      {tournament.player1Name}
                    </div>
                    <div className={`text-[10px] font-bold ${mutedTextClass}`}>Đội nhà</div>
                  </div>

                  <div className="px-4 py-1.5 rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 text-white font-black text-xl sm:text-2xl tabular-nums shadow-md">
                    {tournament.p1Wins} — {tournament.p2Wins}
                  </div>

                  <div className="text-left min-w-[90px]">
                    <div className="text-xs sm:text-sm font-black truncate">
                      {tournament.player2Name}
                    </div>
                    <div className={`text-[10px] font-bold ${mutedTextClass}`}>Đối thủ</div>
                  </div>
                </div>

                <div
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border text-xs font-extrabold ${
                    isDark
                      ? 'bg-slate-950/60 border-amber-300/35 text-amber-200'
                      : 'bg-white border-amber-300 text-amber-900'
                  }`}
                >
                  <Gift className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                  <span>Kèo Cúp: {tournament.stakeDare}</span>
                </div>
              </div>

              {/* Round-by-Round Bracket Pills */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-black uppercase tracking-wider text-rose-500">
                    Lịch trình thi đấu ({tournament.format.toUpperCase()} · Chạm {tournament.targetWins})
                  </span>
                  <span className={`text-[11px] font-bold ${mutedTextClass}`}>
                    {tournament.rounds.filter((r) => r.winner !== null).length}/
                    {tournament.rounds.length} ván
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {tournament.rounds.map((r) => {
                    const meta = getGameMeta(r.gameId);
                    const isNext =
                      tournament.status === 'active' &&
                      r.winner === null &&
                      tournament.rounds.find((x) => x.winner === null)?.roundNumber ===
                        r.roundNumber;
                    return (
                      <div
                        key={r.roundNumber}
                        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-2xl border transition ${
                          isNext
                            ? isDark
                              ? 'bg-rose-500/20 border-amber-300 ring-1 ring-amber-300/70'
                              : 'bg-rose-50 border-rose-400 ring-1 ring-rose-300'
                            : subtleCardClass
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-6 h-6 rounded-lg bg-rose-500/20 text-rose-500 font-black text-xs flex items-center justify-center shrink-0">
                            V{r.roundNumber}
                          </span>
                          <span className="text-base shrink-0">{meta.emoji}</span>
                          <span className="text-xs font-extrabold truncate">{meta.name}</span>
                        </div>

                        <span
                          className={`text-[10px] font-black px-2 py-0.5 rounded-full shrink-0 ${
                            r.winner === 'p1'
                              ? 'bg-emerald-500/20 text-emerald-500 border border-emerald-400/50'
                              : r.winner === 'p2'
                                ? 'bg-rose-500/20 text-rose-500 border border-rose-400/50'
                                : r.winner === 'draw'
                                  ? 'bg-amber-500/20 text-amber-500 border border-amber-400/50'
                                  : isNext
                                    ? 'bg-amber-400 text-amber-950'
                                    : isDark
                                      ? 'bg-white/10 text-slate-300'
                                      : 'bg-slate-200/80 text-slate-600'
                          }`}
                        >
                          {r.winner === 'p1'
                            ? `✓ ${tournament.player1Name}`
                            : r.winner === 'p2'
                              ? `✓ ${tournament.player2Name}`
                              : r.winner === 'draw'
                                ? 'Hòa'
                                : isNext
                                  ? 'Sắp đấu!'
                                  : 'Chờ'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer CTAs */}
        <div
          className={`shrink-0 px-4 py-2.5 sm:py-3 border-t flex flex-wrap items-center justify-between gap-2 ${
            isDark ? 'border-white/12 bg-slate-950/60' : 'border-rose-200/80 bg-rose-50/50'
          }`}
        >
          {!tournament ? (
            <>
              <span className={`text-[11px] font-bold ${mutedTextClass}`}>
                Đã chọn {selectedGames.length}/{requiredCount} game cho {format.toUpperCase()}
              </span>
              <button
                type="button"
                disabled={selectedGames.length < requiredCount}
                onClick={handleStartCup}
                className="arcade-btn-3d inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-[#FF6B8B] to-[#F59E0B] text-white font-black text-xs sm:text-sm disabled:opacity-45 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>🏆 Khởi Tranh Cúp Hai Đứa!</span>
              </button>
            </>
          ) : tournament.status === 'active' ? (
            <>
              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                    isDark
                      ? 'bg-white/5 hover:bg-rose-500/20 border-white/15 text-slate-300'
                      : 'bg-white hover:bg-rose-50 border-rose-200 text-slate-600'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hủy giải</span>
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleStartFresh}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-black cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" /> Xác nhận hủy
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${mutedTextClass}`}
                  >
                    Giữ lại
                  </button>
                </div>
              )}

              {nextGameMeta && (
                <button
                  type="button"
                  onClick={handleLaunchNext}
                  className="arcade-btn-3d inline-flex items-center gap-1.5 px-4 sm:px-5 py-2 rounded-xl bg-gradient-to-r from-[#FF6B8B] to-[#F59E0B] text-white font-black text-xs sm:text-sm cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-white" />
                  <span>
                    Đấu Ván Tiếp Theo: {nextGameMeta.emoji} {nextGameMeta.name}
                  </span>
                </button>
              )}
            </>
          ) : (
            <>
              <span className={`text-xs font-extrabold ${mutedTextClass}`}>
                Chúc mừng nhà vô địch! Đừng quên thực hiện kèo nhé 💕
              </span>
              <button
                type="button"
                onClick={handleStartFresh}
                className="arcade-btn-3d inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-[#FF6B8B] to-[#F59E0B] text-white font-black text-xs sm:text-sm cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>🔄 Mở Mùa Giải Mới</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
