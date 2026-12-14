import { useEffect, useRef, useState } from 'react';
import {
  COUPLE_GAMES,
  COUPLE_QUIZ_CATEGORIES,
  DEFAULT_AIR_HOCKEY_SETTINGS,
  DEFAULT_BAICAO_SETTINGS,
  DEFAULT_BATTLESHIP_SETTINGS,
  DEFAULT_CARO_SETTINGS,
  DEFAULT_CATTE_SETTINGS,
  DEFAULT_COUPLE_QUIZ_SETTINGS,
  DEFAULT_DRAWGUESS_SETTINGS,
  DEFAULT_LIENG_SETTINGS,
  DEFAULT_LUDO_SETTINGS,
  DEFAULT_MAUBINH_SETTINGS,
  DEFAULT_MEMORY_SETTINGS,
  DEFAULT_NOITU_SETTINGS,
  DEFAULT_POKER_SETTINGS,
  DEFAULT_SAMLOC_SETTINGS,
  DEFAULT_TIENLEN_SETTINGS,
  DEFAULT_UNO_SETTINGS,
  DEFAULT_XIDACH_SETTINGS,
  DEFAULT_XITO_SETTINGS,
  PLAYER_AVATARS,
  REACTION_EMOJIS,
  XIDACH_BET_PRESETS,
  asMonopolySettings,
  getAvatarById,
  getGameMeta,
  type AirHockeyBotLevel,
  type AirHockeyTargetScore,
  type BaiCaoMode,
  type GameId,
  type MemoryDifficulty,
  type PartialGameSettings,
  type PlayerProfile,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  ArrowLeft,
  Bot,
  Check,
  Copy,
  Crown,
  Gamepad2,
  Link2,
  Play,
  Send,
  Settings2,
  Trash2,
  UserPlus,
  Wifi,
} from 'lucide-react';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';
import { FullscreenButton } from '../LandscapeGuard';

interface RoomLobbyViewProps {
  snapshot: RoomSnapshot;
  myPlayerId: string;
  mode: TransportMode;
  customServerUrl?: string;
  onUpdateSettings: (settings: PartialGameSettings) => Promise<{ ok: boolean; error?: string }>;
  onSwitchGame: (gameId: GameId) => Promise<{ ok: boolean; error?: string }>;
  onAddBot: () => Promise<{ ok: boolean; error?: string }>;
  onRemoveBot: (botId: string) => Promise<{ ok: boolean; error?: string }>;
  onAddLocalHuman?: (profile: PlayerProfile) => Promise<{ ok: boolean; error?: string }>;
  onStartGame: () => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

export function RoomLobbyView({
  snapshot,
  myPlayerId,
  mode,
  customServerUrl,
  onUpdateSettings,
  onSwitchGame,
  onAddBot,
  onRemoveBot,
  onAddLocalHuman,
  onStartGame,
  onSendChat,
  onSendReaction,
  onLeave,
}: RoomLobbyViewProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [chatText, setChatText] = useState('');
  const [partnerName, setPartnerName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [switchingGameId, setSwitchingGameId] = useState<GameId | null>(null);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<ReactionEvent & { leftPct: number }>
  >([]);
  const seenReactionIds = useRef<Set<string>>(
    new Set(snapshot.recentReactions.map((r) => r.id))
  );

  // Spawn joyful floating emoji reactions in the lobby whenever anyone reacts
  useEffect(() => {
    const fresh: Array<ReactionEvent & { leftPct: number }> = [];
    for (const r of snapshot.recentReactions) {
      if (!seenReactionIds.current.has(r.id)) {
        seenReactionIds.current.add(r.id);
        fresh.push({
          ...r,
          leftPct: 16 + Math.floor(Math.random() * 68),
        });
      }
    }
    if (fresh.length === 0) return;
    soundManager.playReaction();
    setFloatingReactions((prev) => [...prev, ...fresh]);

    const timer = setTimeout(() => {
      const ids = new Set(fresh.map((f) => f.id));
      setFloatingReactions((prev) => prev.filter((item) => !ids.has(item.id)));
    }, 2700);
    return () => clearTimeout(timer);
  }, [snapshot.recentReactions]);

  const isHost = snapshot.hostId === myPlayerId;
  const inviteUrl = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
  const availableGames = COUPLE_GAMES.filter((g) => g.status === 'available');
  const activeMeta = getGameMeta(snapshot.gameId);
  const maxPlayers = activeMeta.maxPlayers;
  const minPlayers = activeMeta.minPlayers;
  const tooManyPlayers = snapshot.players.length > maxPlayers;

  const copyText = async (text: string, which: 'link' | 'code') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    if (which === 'link') {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } else {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const handleSwitchGame = async (gameId: GameId) => {
    if (!isHost || gameId === snapshot.gameId) return;
    setError(null);
    setSwitchingGameId(gameId);
    const res = await onSwitchGame(gameId);
    if (!res.ok && res.error) setError(res.error);
    setSwitchingGameId(null);
  };

  const handleStart = async () => {
    setError(null);
    setStarting(true);
    const res = await onStartGame();
    if (!res.ok && res.error) setError(res.error);
    setStarting(false);
  };

  const handleAddLocal = async () => {
    if (!onAddLocalHuman) return;
    setError(null);
    const usedAvatars = new Set(snapshot.players.map((p) => p.avatarId));
    const nextAvatar =
      PLAYER_AVATARS.find((a) => !usedAvatars.has(a.id)) ?? PLAYER_AVATARS[1];
    const res = await onAddLocalHuman({
      name: partnerName.trim() || 'Người thương 💕',
      avatarId: nextAvatar.id,
      color: nextAvatar.color,
    });
    if (!res.ok && res.error) setError(res.error);
    else setPartnerName('');
  };

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    await onSendChat(chatText);
    setChatText('');
  };

  const modeBadge =
    mode === 'p2p'
      ? { label: 'Online P2P (GitHub Pages)', cls: 'bg-rose-100 text-rose-600' }
      : mode === 'socket'
      ? { label: 'Server Socket.IO', cls: 'bg-emerald-100 text-emerald-700' }
      : { label: 'Chơi 1 Máy / Bot AI', cls: 'bg-amber-100 text-amber-700' };

  const monopolySettings = asMonopolySettings(snapshot.settings);
  const caroBlockTwoEnds = Boolean(
    snapshot.settings?.blockTwoEnds ?? DEFAULT_CARO_SETTINGS.blockTwoEnds
  );
  const caroTurnSeconds = Number(
    snapshot.settings?.turnSeconds ?? DEFAULT_CARO_SETTINGS.turnSeconds
  );
  const ludoTokensToWin: 4 | 2 =
    snapshot.settings?.tokensToWin === 2 ? 2 : DEFAULT_LUDO_SETTINGS.tokensToWin;
  const ludoSpawnOnOneAndSix = Boolean(
    snapshot.settings?.spawnOnOneAndSix ?? DEFAULT_LUDO_SETTINGS.spawnOnOneAndSix
  );
  const drawTotalRounds = Number(
    snapshot.settings?.totalRounds ?? DEFAULT_DRAWGUESS_SETTINGS.totalRounds
  );
  const drawSeconds = Number(
    snapshot.settings?.drawSeconds ?? DEFAULT_DRAWGUESS_SETTINGS.drawSeconds
  );
  const tienLenMustIncludeLowest = Boolean(
    snapshot.settings?.mustIncludeLowestOnFirstTurn ??
      DEFAULT_TIENLEN_SETTINGS.mustIncludeLowestOnFirstTurn
  );
  const tienLenInstantWin = Boolean(
    snapshot.settings?.instantWinEnabled ?? DEFAULT_TIENLEN_SETTINGS.instantWinEnabled
  );
  const liengStartingChips = Number(
    snapshot.settings?.startingChips ?? DEFAULT_LIENG_SETTINGS.startingChips
  );
  const liengAnte = Number(snapshot.settings?.ante ?? DEFAULT_LIENG_SETTINGS.ante);
  const xiDachStartingChips = Number(
    snapshot.settings?.startingChips ?? DEFAULT_XIDACH_SETTINGS.startingChips
  );
  const xiDachDefaultBet = Number(
    snapshot.settings?.defaultBet ?? DEFAULT_XIDACH_SETTINGS.defaultBet
  );
  const unoStackDrawTwo = Boolean(
    snapshot.settings?.stackDrawTwo ?? DEFAULT_UNO_SETTINGS.stackDrawTwo
  );
  const battleshipBonusTurn = Boolean(
    snapshot.settings?.bonusTurnOnHit ?? DEFAULT_BATTLESHIP_SETTINGS.bonusTurnOnHit
  );
  const quizTotalQuestions = Number(
    snapshot.settings?.totalQuestions ?? DEFAULT_COUPLE_QUIZ_SETTINGS.totalQuestions
  );
  const quizCategory = String(
    snapshot.settings?.category ?? DEFAULT_COUPLE_QUIZ_SETTINGS.category
  );
  const memoryDifficulty: MemoryDifficulty =
    snapshot.settings?.difficulty === 'hard' ? 'hard' : DEFAULT_MEMORY_SETTINGS.difficulty;
  const airHockeyTargetScore: AirHockeyTargetScore =
    snapshot.settings?.targetScore === 5 || snapshot.settings?.targetScore === 10
      ? snapshot.settings.targetScore
      : DEFAULT_AIR_HOCKEY_SETTINGS.targetScore;
  const airHockeyBotLevel: AirHockeyBotLevel =
    snapshot.settings?.botLevel === 'chill' || snapshot.settings?.botLevel === 'pro'
      ? snapshot.settings.botLevel
      : DEFAULT_AIR_HOCKEY_SETTINGS.botLevel;
  const samLocMustIncludeLowest = Boolean(
    snapshot.settings?.mustIncludeLowestOnFirstTurn ??
      DEFAULT_SAMLOC_SETTINGS.mustIncludeLowestOnFirstTurn
  );
  const samLocInstantWin = Boolean(
    snapshot.settings?.instantWinEnabled ?? DEFAULT_SAMLOC_SETTINGS.instantWinEnabled
  );
  const noiTuStrictDictionary = Boolean(
    snapshot.settings?.strictDictionary ?? DEFAULT_NOITU_SETTINGS.strictDictionary
  );
  const noiTuTurnSeconds = Number(
    snapshot.settings?.turnSeconds ?? DEFAULT_NOITU_SETTINGS.turnSeconds
  );
  const noiTuMaxLives = Number(
    snapshot.settings?.maxLives ?? DEFAULT_NOITU_SETTINGS.maxLives
  );
  const baiCaoMode: BaiCaoMode =
    snapshot.settings?.mode === 'cai' ? 'cai' : DEFAULT_BAICAO_SETTINGS.mode;
  const baiCaoAnte = Number(snapshot.settings?.ante ?? DEFAULT_BAICAO_SETTINGS.ante);
  const pokerStartingChips = Number(
    snapshot.settings?.startingChips ?? DEFAULT_POKER_SETTINGS.startingChips
  );
  const pokerBigBlind = Number(
    snapshot.settings?.bigBlind ?? DEFAULT_POKER_SETTINGS.bigBlind
  );
  const xiToStartingChips = Number(
    snapshot.settings?.startingChips ?? DEFAULT_XITO_SETTINGS.startingChips
  );
  const xiToAnte = Number(snapshot.settings?.ante ?? DEFAULT_XITO_SETTINGS.ante);
  const mauBinhNaturalEnabled = Boolean(
    snapshot.settings?.naturalEnabled ?? DEFAULT_MAUBINH_SETTINGS.naturalEnabled
  );
  const catTeInstantWinEnabled = Boolean(
    snapshot.settings?.instantWinEnabled ?? DEFAULT_CATTE_SETTINGS.instantWinEnabled
  );

  return (
    <div className="min-h-[100dvh] py-3 sm:py-5 safe-px max-w-5xl mx-auto space-y-4 relative">
      {/* Floating Lobby Emoji Reactions Overlay */}
      {floatingReactions.length > 0 && (
        <div className="fixed inset-0 pointer-events-none overflow-hidden z-40">
          {floatingReactions.map((r) => (
            <div
              key={r.id}
              style={{ left: `${r.leftPct}%`, bottom: '18%' }}
              className="absolute animate-float-reaction flex flex-col items-center"
            >
              <span className="text-3xl sm:text-4xl drop-shadow-md">{r.emoji}</span>
              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-white/95 text-rose-600 shadow-sm border border-rose-100 whitespace-nowrap">
                {r.senderName}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onLeave}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-2xl bg-white border border-rose-200 text-rose-600 font-bold text-xs sm:text-sm hover:bg-rose-50 transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Rời phòng
        </button>

        <div className="flex items-center gap-2">
          <span
            className={`text-[11px] sm:text-xs font-extrabold px-3 py-1.5 rounded-full flex items-center gap-1.5 ${modeBadge.cls}`}
          >
            <Wifi className="w-3.5 h-3.5" />
            {modeBadge.label}
          </span>
          <FullscreenButton />
        </div>
      </div>

      {/* Invite Banner */}
      <div
        className="rounded-3xl p-4 sm:p-6 text-white shadow-xl shadow-rose-300/35 flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-5"
        style={{
          backgroundImage: `linear-gradient(135deg, ${activeMeta.accentFrom}, ${activeMeta.accentTo})`,
        }}
      >
        <div className="space-y-1 text-center sm:text-left">
          <div className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-white/90">
            Sảnh chờ • {activeMeta.emoji} {activeMeta.name} — {activeMeta.subtitle}
          </div>
          <div className="flex items-center justify-center sm:justify-start gap-2.5">
            <span className="text-xs sm:text-sm font-bold text-white/90">Mã phòng:</span>
            <span className="text-2xl sm:text-3xl font-black tracking-[0.2em] bg-white/20 px-3.5 py-1 rounded-2xl">
              {snapshot.roomCode}
            </span>
          </div>
          {mode !== 'local' && (
            <p className="text-[11px] sm:text-xs text-white/90 font-medium pt-0.5">
              Gửi link mời hoặc đọc mã phòng cho người thương vào chơi cùng ngay!
            </p>
          )}
        </div>

        {mode !== 'local' && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => copyText(inviteUrl, 'link')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-white text-rose-600 font-extrabold text-xs sm:text-sm shadow-lg hover:scale-[1.02] active:scale-[0.98] transition cursor-pointer"
            >
              {copiedLink ? (
                <Check className="w-4 h-4 text-emerald-600" />
              ) : (
                <Link2 className="w-4 h-4" />
              )}
              {copiedLink ? 'Đã sao chép Link!' : 'Sao chép Link Mời 💕'}
            </button>
            <button
              type="button"
              onClick={() => copyText(snapshot.roomCode, 'code')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white/20 hover:bg-white/30 text-white border border-white/30 font-extrabold text-xs sm:text-sm transition cursor-pointer"
            >
              {copiedCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copiedCode ? 'Đã chép mã' : 'Chép mã'}
            </button>
          </div>
        )}
      </div>

      {/* Interactive In-Room Game Switcher Pill Bar */}
      <div className="bg-white rounded-3xl p-3.5 sm:p-4 border border-rose-200/80 shadow-sm space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-black text-xs sm:text-sm text-[#2D1B2E] flex items-center gap-1.5">
            <Gamepad2 className="w-4 h-4 text-rose-500" />
            🎮 Đổi Trò Chơi Ngay Trong Phòng ({availableGames.length} trò)
          </div>
          <span className="text-[11px] font-bold text-slate-400">
            {isHost
              ? 'Giữ nguyên người chơi & khung chat'
              : 'Chỉ chủ phòng được đổi trò chơi'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1">
          {availableGames.map((g) => {
            const isSelected = g.id === snapshot.gameId;
            const isSwitching = switchingGameId === g.id;
            return (
              <button
                key={g.id}
                type="button"
                disabled={!isHost || isSwitching}
                onClick={() => {
                  void handleSwitchGame(g.id);
                }}
                style={
                  isSelected
                    ? {
                        backgroundImage: `linear-gradient(135deg, ${g.accentFrom}, ${g.accentTo})`,
                      }
                    : undefined
                }
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-2xl border-2 text-xs font-extrabold transition ${
                  isSelected
                    ? 'border-transparent text-white shadow-md scale-[1.01]'
                    : isHost
                    ? 'border-rose-100 bg-[#FFFDFB] text-[#2D1B2E] hover:border-rose-300 hover:bg-rose-50/50 cursor-pointer'
                    : 'border-slate-100 bg-slate-50/70 text-slate-400 cursor-default'
                }`}
              >
                <span className="text-sm sm:text-base leading-none">{g.emoji}</span>
                <span>{g.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid sm:grid-cols-12 gap-4 sm:gap-5">
        {/* Left: Players + Game-Specific Settings */}
        <div className="sm:col-span-7 space-y-4">
          {/* Players Card */}
          <div className="bg-white rounded-3xl p-4 sm:p-5 border border-rose-200/80 shadow-md space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-black text-base sm:text-lg text-[#2D1B2E]">
                Người chơi ({snapshot.players.length}/{maxPlayers})
              </h2>
              {isHost && snapshot.players.length < maxPlayers && (
                <button
                  type="button"
                  onClick={async () => {
                    setError(null);
                    const res = await onAddBot();
                    if (!res.ok && res.error) setError(res.error);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 font-extrabold text-xs transition cursor-pointer"
                >
                  <Bot className="w-3.5 h-3.5" />
                  + Thêm Bot AI
                </button>
              )}
            </div>

            {tooManyPlayers && (
              <div className="p-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
                ⚠️ {activeMeta.name} hỗ trợ tối đa {maxPlayers} người. Hãy xóa bớt Bot hoặc đổi sang trò 4 người!
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-2.5">
              {snapshot.players.map((p) => {
                const av = getAvatarById(p.avatarId);
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between p-3 rounded-2xl border-2 bg-[#FFFDFB]"
                    style={{ borderColor: p.id === myPlayerId ? p.color : '#FCE7F3' }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0 border-2"
                        style={{ backgroundColor: av.bgColor, borderColor: p.color }}
                      >
                        {av.emoji}
                      </div>
                      <div className="min-w-0">
                        <div className="font-extrabold text-xs sm:text-sm text-[#2D1B2E] flex items-center gap-1 truncate">
                          {p.name}
                          {p.id === myPlayerId && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-600">
                              Bạn
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5">
                          {p.isHost && (
                            <span className="inline-flex items-center gap-0.5 text-amber-600">
                              <Crown className="w-3 h-3" /> Chủ phòng
                            </span>
                          )}
                          {p.isBot && <span className="text-indigo-500">🤖 Bot AI</span>}
                          {!p.isBot && !p.isHost && (
                            <span className={p.connected ? 'text-emerald-600' : 'text-slate-400'}>
                              {p.connected ? '● Đã sẵn sàng' : '○ Đang nối lại'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {isHost && (p.isBot || (mode === 'local' && !p.isHost)) && (
                      <button
                        type="button"
                        onClick={() => onRemoveBot(p.id)}
                        title="Xóa khỏi phòng"
                        className="p-1.5 rounded-xl text-slate-400 hover:text-red-500 hover:bg-red-50 transition cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                );
              })}

              {snapshot.players.length < minPlayers && (
                <div className="p-3 rounded-2xl border-2 border-dashed border-rose-200 flex flex-col items-center justify-center text-center text-xs font-bold text-rose-400 min-h-[68px]">
                  {mode === 'local'
                    ? 'Thêm người yêu hoặc Bot AI để bắt đầu'
                    : 'Đang chờ người thương vào phòng... 💕'}
                </div>
              )}
            </div>

            {mode === 'local' && snapshot.players.length < maxPlayers && onAddLocalHuman && (
              <div className="pt-1 flex gap-2">
                <input
                  type="text"
                  value={partnerName}
                  onChange={(e) => setPartnerName(e.target.value)}
                  placeholder="Tên người chơi tiếp theo (chơi chung máy)..."
                  maxLength={24}
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#FFF8F3] border border-rose-200 text-xs sm:text-sm font-bold text-[#2D1B2E] focus:outline-none focus:border-rose-400"
                />
                <button
                  type="button"
                  onClick={handleAddLocal}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-extrabold text-xs transition cursor-pointer shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Thêm người
                </button>
              </div>
            )}
          </div>

          {/* Game-Specific Rules Config */}
          <div className="bg-white rounded-3xl p-4 sm:p-5 border border-rose-200/80 shadow-md space-y-3.5">
            <h2 className="font-black text-base sm:text-lg text-[#2D1B2E] flex items-center gap-2">
              <Settings2 className="w-4 h-4 sm:w-5 sm:h-5 text-rose-500" />
              Cài đặt {activeMeta.emoji} {activeMeta.name}
            </h2>

            {/* MONOPOLY SETTINGS */}
            {snapshot.gameId === 'monopoly' && (
              <>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1.5">
                      Chế độ thời lượng
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'classic', label: 'Cổ điển' },
                          { id: 'quick', label: 'Nhanh (25 vòng)' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={!isHost}
                          onClick={() => onUpdateSettings({ mode: opt.id })}
                          className={`py-2 px-2.5 rounded-xl border-2 text-xs font-extrabold transition ${
                            monopolySettings.mode === opt.id
                              ? 'border-rose-400 bg-rose-50 text-rose-600'
                              : 'border-slate-200 text-slate-500'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1.5">
                      Xu khởi điểm
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[1500, 2000].map((money) => (
                        <button
                          key={money}
                          type="button"
                          disabled={!isHost}
                          onClick={() => onUpdateSettings({ startingMoney: money })}
                          className={`py-2 px-2.5 rounded-xl border-2 text-xs font-extrabold transition ${
                            monopolySettings.startingMoney === money
                              ? 'border-rose-400 bg-rose-50 text-rose-600'
                              : 'border-slate-200 text-slate-500'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          {money.toLocaleString('vi-VN')} Xu
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-2.5 pt-0.5">
                  <label className="flex items-center justify-between p-2.5 sm:p-3 rounded-2xl bg-[#FFF8F3] border border-rose-100 cursor-pointer">
                    <div>
                      <div className="text-xs font-extrabold text-[#2D1B2E]">
                        Quỹ thưởng Trạm Nghỉ
                      </div>
                      <div className="text-[11px] text-slate-400 font-semibold">
                        Tiền thuế dồn vào ô Trạm Nghỉ
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={monopolySettings.freeParkingBonus}
                      onChange={(e) => onUpdateSettings({ freeParkingBonus: e.target.checked })}
                      className="w-4 h-4 accent-rose-500"
                    />
                  </label>

                  <label className="flex items-center justify-between p-2.5 sm:p-3 rounded-2xl bg-[#FFF8F3] border border-rose-100 cursor-pointer">
                    <div>
                      <div className="text-xs font-extrabold text-[#2D1B2E]">
                        Đấu giá đất trống
                      </div>
                      <div className="text-[11px] text-slate-400 font-semibold">
                        Mở đấu giá khi từ chối mua
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={monopolySettings.auctionEnabled}
                      onChange={(e) => onUpdateSettings({ auctionEnabled: e.target.checked })}
                      className="w-4 h-4 accent-rose-500"
                    />
                  </label>
                </div>
              </>
            )}

            {/* CARO SETTINGS */}
            {snapshot.gameId === 'caro' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1.5">
                    Thời gian mỗi lượt đi
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[
                      { value: 0, label: 'Thoải mái' },
                      { value: 20, label: '20 giây' },
                      { value: 30, label: '30 giây' },
                      { value: 45, label: '45 giây' },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={!isHost}
                        onClick={() => onUpdateSettings({ turnSeconds: opt.value })}
                        className={`py-2 px-2 rounded-xl border-2 text-xs font-extrabold transition ${
                          caroTurnSeconds === opt.value
                            ? 'border-purple-400 bg-purple-50 text-purple-700'
                            : 'border-slate-200 text-slate-500'
                        } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center justify-between p-3 rounded-2xl bg-[#FFF8F3] border border-rose-100 cursor-pointer">
                  <div>
                    <div className="text-xs font-extrabold text-[#2D1B2E]">Luật chặn 2 đầu</div>
                    <div className="text-[11px] text-slate-400 font-semibold">
                      5 quân liên tiếp bị đối phương chặn cả 2 đầu sẽ không tính thắng
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    disabled={!isHost}
                    checked={caroBlockTwoEnds}
                    onChange={(e) => onUpdateSettings({ blockTwoEnds: e.target.checked })}
                    className="w-4 h-4 accent-purple-500"
                  />
                </label>
              </div>
            )}

            {/* LUDO SETTINGS */}
            {snapshot.gameId === 'ludo' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1.5">
                    Số ngựa về đích để chiến thắng
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { value: 4, label: '🦄 4 ngựa (Chuẩn)' },
                        { value: 2, label: '⚡ 2 ngựa (Nhanh)' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={!isHost}
                        onClick={() => onUpdateSettings({ tokensToWin: opt.value })}
                        className={`py-2 px-3 rounded-xl border-2 text-xs font-extrabold transition ${
                          ludoTokensToWin === opt.value
                            ? 'border-sky-400 bg-sky-50 text-sky-700'
                            : 'border-slate-200 text-slate-500'
                        } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center justify-between p-3 rounded-2xl bg-[#FFF8F3] border border-rose-100 cursor-pointer">
                  <div>
                    <div className="text-xs font-extrabold text-[#2D1B2E]">
                      Xuất chuồng bằng 1 hoặc 6
                    </div>
                    <div className="text-[11px] text-slate-400 font-semibold">
                      Luật Cờ Cá Ngựa Việt Nam cổ điển (tắt nếu chỉ ra quân khi tung 6)
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    disabled={!isHost}
                    checked={ludoSpawnOnOneAndSix}
                    onChange={(e) => onUpdateSettings({ spawnOnOneAndSix: e.target.checked })}
                    className="w-4 h-4 accent-sky-500"
                  />
                </label>
              </div>
            )}

            {/* DRAW & GUESS SETTINGS */}
            {snapshot.gameId === 'drawguess' && (
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1.5">
                    Số vòng vẽ
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[2, 3, 5].map((rounds) => (
                      <button
                        key={rounds}
                        type="button"
                        disabled={!isHost}
                        onClick={() => onUpdateSettings({ totalRounds: rounds })}
                        className={`py-2 px-2 rounded-xl border-2 text-xs font-extrabold transition ${
                          drawTotalRounds === rounds
                            ? 'border-amber-400 bg-amber-50 text-amber-800'
                            : 'border-slate-200 text-slate-500'
                        } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                      >
                        {rounds} vòng
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1.5">
                    Thời gian mỗi lượt vẽ
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[60, 75, 90].map((secs) => (
                      <button
                        key={secs}
                        type="button"
                        disabled={!isHost}
                        onClick={() => onUpdateSettings({ drawSeconds: secs })}
                        className={`py-2 px-2 rounded-xl border-2 text-xs font-extrabold transition ${
                          drawSeconds === secs
                            ? 'border-amber-400 bg-amber-50 text-amber-800'
                            : 'border-slate-200 text-slate-500'
                        } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                      >
                        {secs} giây
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TIEN LEN SETTINGS & INFO */}
            {snapshot.gameId === 'tienlen' && (
              <div className="space-y-2.5">
                <div className="p-3 rounded-2xl bg-emerald-50/80 border border-emerald-200 text-xs font-semibold text-emerald-900 leading-relaxed">
                  🎴 <strong>Luật Tiến Lên Miền Nam chuẩn (2 – 4 người):</strong> Chia 13 lá mỗi người.
                  3 đôi thông chặt Heo đơn, Tứ quý chặt đôi Heo & 3 đôi thông, 4 đôi thông chặt Tứ quý.
                  Hết bài trước giành Nhất & giữ quyền đánh trước ván sau!
                </div>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  <label className="flex items-center justify-between p-2.5 rounded-2xl bg-[#FFF8F3] border border-rose-100 cursor-pointer">
                    <div>
                      <div className="text-xs font-extrabold text-[#2D1B2E]">
                        Ván 1 kèm lá nhỏ nhất
                      </div>
                      <div className="text-[11px] text-slate-400 font-semibold">
                        Người giữ 3♠ (hoặc nhỏ nhất) đi trước
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={tienLenMustIncludeLowest}
                      onChange={(e) =>
                        onUpdateSettings({ mustIncludeLowestOnFirstTurn: e.target.checked })
                      }
                      className="w-4 h-4 accent-emerald-500"
                    />
                  </label>
                  <label className="flex items-center justify-between p-2.5 rounded-2xl bg-[#FFF8F3] border border-rose-100 cursor-pointer">
                    <div>
                      <div className="text-xs font-extrabold text-[#2D1B2E]">Luật Tới Trắng</div>
                      <div className="text-[11px] text-slate-400 font-semibold">
                        Sảnh Rồng, 6 đôi, 5 đôi thông, Tứ quý 2
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={tienLenInstantWin}
                      onChange={(e) => onUpdateSettings({ instantWinEnabled: e.target.checked })}
                      className="w-4 h-4 accent-emerald-500"
                    />
                  </label>
                </div>
              </div>
            )}

            {/* LIENG SETTINGS */}
            {snapshot.gameId === 'lieng' && (
              <div className="space-y-2.5">
                <div className="p-3 rounded-2xl bg-orange-50/80 border border-orange-200 text-xs font-semibold text-orange-900 leading-relaxed">
                  🔥 <strong>Luật Liêng Ba Cây chuẩn:</strong> Sáp (3 lá giống nhau) &gt; Liêng (3 lá liên tiếp, Q-K-A lớn nhất) &gt; Ảnh (3 lá hình J/Q/K) &gt; Điểm (0–9). Hết Xu sẽ tự động cấp lại 1.000 Xu để chơi tiếp cực vui!
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1.5">
                      Xu khởi điểm
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[1000, 2000].map((chips) => (
                        <button
                          key={chips}
                          type="button"
                          disabled={!isHost}
                          onClick={() => onUpdateSettings({ startingChips: chips })}
                          className={`py-2 px-2.5 rounded-xl border-2 text-xs font-extrabold transition ${
                            liengStartingChips === chips
                              ? 'border-orange-400 bg-orange-50 text-orange-700'
                              : 'border-slate-200 text-slate-500'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          {chips.toLocaleString('vi-VN')} Xu
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1.5">
                      Tiền gà sàn (Ante)
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[20, 50].map((ante) => (
                        <button
                          key={ante}
                          type="button"
                          disabled={!isHost}
                          onClick={() => onUpdateSettings({ ante, minRaise: ante })}
                          className={`py-2 px-2.5 rounded-xl border-2 text-xs font-extrabold transition ${
                            liengAnte === ante
                              ? 'border-orange-400 bg-orange-50 text-orange-700'
                              : 'border-slate-200 text-slate-500'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          {ante} Xu
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* PHOM INFO */}
            {snapshot.gameId === 'phom' && (
              <div className="p-3 rounded-2xl bg-indigo-50/80 border border-indigo-200 text-xs font-semibold text-indigo-950 leading-relaxed space-y-1">
                <div>
                  🂡 <strong>Luật Phỏm (Tá Lả) chuẩn 2 – 4 người:</strong>
                </div>
                <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                  <li>Người đi đầu nhận 10 lá, các người còn lại 9 lá — chơi 4 vòng bốc Nọc hoặc Ăn bài tạo Phỏm (Sáp 3–4 lá hoặc Sảnh đồng chất ≥3 lá).</li>
                  <li>Lượt thứ 4 được <strong>Hạ Phỏm & Gửi bài</strong> vào phỏm đối phương để giảm điểm rác.</li>
                  <li>0 điểm rác giành <strong>👑 Ù TRÒN</strong> thắng ngay! Tránh <strong>Móm (Cháy)</strong> không có phỏm nào nhé!</li>
                </ul>
              </div>
            )}

            {/* XIDACH SETTINGS */}
            {snapshot.gameId === 'xidach' && (
              <div className="space-y-2.5">
                <div className="p-3 rounded-2xl bg-rose-50/80 border border-rose-200 text-xs font-semibold text-rose-900 leading-relaxed">
                  ♠️ <strong>Luật Xì Dách chuẩn:</strong> Xì Bàng (A-A) &gt; Xì Dách (A + 10/J/Q/K) &gt; Ngũ Linh (5 lá ≤21) &gt; 16–21 điểm &gt; Quắc (&gt;21). Xì Bàng / Xì Dách / Ngũ Linh ăn gấp đôi và đổi phiên Nhà Cái mỗi ván!
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1.5">
                      Xu khởi điểm
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[1000, 2000].map((chips) => (
                        <button
                          key={chips}
                          type="button"
                          disabled={!isHost}
                          onClick={() => onUpdateSettings({ startingChips: chips })}
                          className={`py-2 px-2.5 rounded-xl border-2 text-xs font-extrabold transition ${
                            xiDachStartingChips === chips
                              ? 'border-rose-400 bg-rose-50 text-rose-600'
                              : 'border-slate-200 text-slate-500'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          {chips.toLocaleString('vi-VN')} Xu
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1.5">
                      Mức cược mặc định
                    </label>
                    <div className="grid grid-cols-4 gap-1">
                      {XIDACH_BET_PRESETS.map((bet) => (
                        <button
                          key={bet}
                          type="button"
                          disabled={!isHost}
                          onClick={() => onUpdateSettings({ defaultBet: bet })}
                          className={`py-2 px-1.5 rounded-xl border-2 text-xs font-extrabold transition ${
                            xiDachDefaultBet === bet
                              ? 'border-rose-400 bg-rose-50 text-rose-600'
                              : 'border-slate-200 text-slate-500'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          {bet}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* UNO SETTINGS */}
            {snapshot.gameId === 'uno' && (
              <div className="space-y-2.5">
                <div className="p-3 rounded-2xl bg-amber-50/80 border border-amber-200 text-xs font-semibold text-amber-950 leading-relaxed">
                  🃏 <strong>Luật Uno Tình Yêu 108 lá:</strong> Mỗi người 7 lá. Ở chế độ 2 người, lá Đổi Chiều (↺) tính như Mất Lượt (🚫) cho đi tiếp! Nhớ bấm <strong>UNO!</strong> khi còn 1 lá kẻo bị người thương bắt lỗi +2 nhé!
                </div>
                <label className="flex items-center justify-between p-3 rounded-2xl bg-[#FFF8F3] border border-rose-100 cursor-pointer">
                  <div>
                    <div className="text-xs font-extrabold text-[#2D1B2E]">
                      Chồng lá +2 liên hoàn (Stack +2)
                    </div>
                    <div className="text-[11px] text-slate-400 font-semibold">
                      Cho phép đánh tiếp +2 chồng lên +2 để dồn phạt +4, +6... cực kịch tính
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    disabled={!isHost}
                    checked={unoStackDrawTwo}
                    onChange={(e) => onUpdateSettings({ stackDrawTwo: e.target.checked })}
                    className="w-4 h-4 accent-amber-500"
                  />
                </label>
              </div>
            )}

            {/* BATTLESHIP SETTINGS */}
            {snapshot.gameId === 'battleship' && (
              <div className="space-y-2.5">
                <div className="p-3 rounded-2xl bg-sky-50/80 border border-sky-200 text-xs font-semibold text-sky-950 leading-relaxed">
                  🚢 <strong>Hải Chiến 10×10 (2 người):</strong> Dàn trận 5 tàu chiến (Tàu Sân Bay 5, Thiết Giáp Hạm 4, Tuần Dương 3, Tàu Ngầm 3, Khu Trục 2) rồi bắn dò tọa độ trên Radar đối phương!
                </div>
                <label className="flex items-center justify-between p-3 rounded-2xl bg-[#FFF8F3] border border-rose-100 cursor-pointer">
                  <div>
                    <div className="text-xs font-extrabold text-[#2D1B2E]">
                      Bắn trúng được bắn tiếp
                    </div>
                    <div className="text-[11px] text-slate-400 font-semibold">
                      Giữ lượt xả pháo liên tiếp khi bắn trúng tàu đối phương
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    disabled={!isHost}
                    checked={battleshipBonusTurn}
                    onChange={(e) => onUpdateSettings({ bonusTurnOnHit: e.target.checked })}
                    className="w-4 h-4 accent-sky-600"
                  />
                </label>
              </div>
            )}

            {/* COUPLE QUIZ SETTINGS */}
            {snapshot.gameId === 'couplequiz' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1.5">
                    Số câu hỏi mỗi ván
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[5, 10, 15].map((count) => (
                      <button
                        key={count}
                        type="button"
                        disabled={!isHost}
                        onClick={() => onUpdateSettings({ totalQuestions: count })}
                        className={`py-2 px-2.5 rounded-xl border-2 text-xs font-extrabold transition ${
                          quizTotalQuestions === count
                            ? 'border-pink-400 bg-pink-50 text-pink-700'
                            : 'border-slate-200 text-slate-500'
                        } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                      >
                        {count} câu hỏi
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1.5">
                    Chủ đề câu hỏi
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {(['all', ...COUPLE_QUIZ_CATEGORIES] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        disabled={!isHost}
                        onClick={() => onUpdateSettings({ category: cat })}
                        className={`py-1.5 px-2.5 rounded-xl border-2 text-[11px] font-extrabold transition ${
                          quizCategory === cat
                            ? 'border-pink-400 bg-pink-50 text-pink-700'
                            : 'border-slate-200 text-slate-500'
                        } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                      >
                        {cat === 'all' ? '✨ Tất cả chủ đề' : cat}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* MEMORY SETTINGS */}
            {snapshot.gameId === 'memory' && (
              <div className="space-y-2.5">
                <div className="p-3 rounded-2xl bg-violet-50/80 border border-violet-200 text-xs font-semibold text-violet-950 leading-relaxed">
                  🧠 <strong>Lật Thẻ Ký Ức Đối Kháng:</strong> Lật đúng cặp giữ lượt tiếp & cộng thưởng Combo (+100, +125, +150...). Ai nhiều điểm nhất khi mở hết bảng sẽ chiến thắng!
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1.5">
                    Kích thước bảng thẻ
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'normal', label: '🌸 Chuẩn 6×4 (24 thẻ)' },
                        { id: 'hard', label: '🔥 Khó 6×5 (30 thẻ)' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={!isHost}
                        onClick={() => onUpdateSettings({ difficulty: opt.id })}
                        className={`py-2 px-3 rounded-xl border-2 text-xs font-extrabold transition ${
                          memoryDifficulty === opt.id
                            ? 'border-violet-400 bg-violet-50 text-violet-700'
                            : 'border-slate-200 text-slate-500'
                        } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* CONNECT 4 INFO */}
            {snapshot.gameId === 'connect4' && (
              <div className="p-3 rounded-2xl bg-rose-50/80 border border-rose-200 text-xs font-semibold text-rose-950 leading-relaxed space-y-1">
                <div>
                  🔴 <strong>Luật Thả Xu 4 Hàng (Connect 4 — 7×6):</strong>
                </div>
                <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                  <li>Hai người luân phiên thả quân ❤️ Hồng / 💛 Vàng vào 7 cột — quân rơi theo trọng lực xuống ô trống thấp nhất.</li>
                  <li>Xếp đủ <strong>4 quân liên tiếp</strong> theo hàng ngang, cột dọc hoặc đường chéo sẽ thắng ngay!</li>
                  <li>Chế độ đấu Bot dùng trí tuệ Minimax Alpha-Beta phản công cực sắc bén.</li>
                </ul>
              </div>
            )}

            {/* AIR HOCKEY SETTINGS */}
            {snapshot.gameId === 'airhockey' && (
              <div className="space-y-3">
                <div className="p-3 rounded-2xl bg-cyan-50/80 border border-cyan-200 text-xs font-semibold text-cyan-950 leading-relaxed">
                  🏒 <strong>Khúc Côn Cầu Bàn 60fps:</strong> Hỗ trợ <strong>2 ngón đa chạm cùng lúc</strong> trên 1 điện thoại ngang (mỗi người kéo vợt ở nửa sân của mình) hoặc đấu solo với Bot AI!
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1.5">
                      Số bàn thắng để vô địch
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {([5, 7, 10] as const).map((score) => (
                        <button
                          key={score}
                          type="button"
                          disabled={!isHost}
                          onClick={() => onUpdateSettings({ targetScore: score })}
                          className={`py-2 px-2 rounded-xl border-2 text-xs font-extrabold transition ${
                            airHockeyTargetScore === score
                              ? 'border-cyan-400 bg-cyan-50 text-cyan-700'
                              : 'border-slate-200 text-slate-500'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          Chạm {score}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1.5">
                      Độ khó Bot AI
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'chill', label: '🌸 Chill' },
                          { id: 'normal', label: '⚡ Chuẩn' },
                          { id: 'pro', label: '🔥 Pro' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={!isHost}
                          onClick={() => onUpdateSettings({ botLevel: opt.id })}
                          className={`py-2 px-1.5 rounded-xl border-2 text-xs font-extrabold transition ${
                            airHockeyBotLevel === opt.id
                              ? 'border-pink-400 bg-pink-50 text-pink-700'
                              : 'border-slate-200 text-slate-500'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* SAM LOC SETTINGS */}
            {snapshot.gameId === 'samloc' && (
              <div className="space-y-2.5">
                <div className="p-3 rounded-2xl bg-indigo-50/80 border border-indigo-200 text-xs font-semibold text-indigo-950 leading-relaxed">
                  ⚡ <strong>Luật Sâm Lốc chuẩn (2 – 4 người):</strong> Chia 10 lá/người, so điểm <strong>không phân chất</strong> (3 &lt; 4..A &lt; 2; hỗ trợ sảnh A-2-3 &amp; 2-3-4), Tứ quý chặt Heo (2). Mở ván có thể <strong>Báo Sâm ăn x2</strong> (nhưng bị chặn sẽ <strong>Đền Sâm</strong>!) và nhớ cảnh giác <strong>🚨 Báo 1 Lá</strong>!
                </div>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  <label className="flex items-center justify-between p-2.5 rounded-2xl bg-[#FFF8F3] border border-rose-100 cursor-pointer">
                    <div>
                      <div className="text-xs font-extrabold text-[#2D1B2E]">
                        Ván 1 kèm lá nhỏ nhất
                      </div>
                      <div className="text-[11px] text-slate-400 font-semibold">
                        Người giữ lá nhỏ nhất mở lượt ván đầu
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={samLocMustIncludeLowest}
                      onChange={(e) =>
                        onUpdateSettings({ mustIncludeLowestOnFirstTurn: e.target.checked })
                      }
                      className="w-4 h-4 accent-indigo-600"
                    />
                  </label>
                  <label className="flex items-center justify-between p-2.5 rounded-2xl bg-[#FFF8F3] border border-rose-100 cursor-pointer">
                    <div>
                      <div className="text-xs font-extrabold text-[#2D1B2E]">Luật Tới Trắng</div>
                      <div className="text-[11px] text-slate-400 font-semibold">
                        Sảnh 10 lá, Tứ quý 2, 10 lá đồng màu, 5 đôi
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={samLocInstantWin}
                      onChange={(e) => onUpdateSettings({ instantWinEnabled: e.target.checked })}
                      className="w-4 h-4 accent-indigo-600"
                    />
                  </label>
                </div>
              </div>
            )}

            {/* NOI TU SETTINGS */}
            {snapshot.gameId === 'noitu' && (
              <div className="space-y-2.5">
                <div className="p-3 rounded-2xl bg-sky-50/80 border border-sky-200 text-xs font-semibold text-sky-950 leading-relaxed">
                  🔤 <strong>Nối Từ Tiếng Việt (2.200+ từ):</strong> Nối tiếp bằng từ ghép 2 tiếng bắt đầu từ tiếng cuối của từ trước (VD: <em>Hạnh phúc → Phúc hậu → Hậu đậu</em>). Hỗ trợ gõ không dấu, dùng gợi ý 💡 và săn <strong>💥 Từ Độc +50 điểm</strong>!
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1.5">
                      Thời gian mỗi lượt
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[15, 20, 30].map((secs) => (
                        <button
                          key={secs}
                          type="button"
                          disabled={!isHost}
                          onClick={() => onUpdateSettings({ turnSeconds: secs })}
                          className={`py-2 px-2 rounded-xl border-2 text-xs font-extrabold transition ${
                            noiTuTurnSeconds === secs
                              ? 'border-sky-400 bg-sky-50 text-sky-700'
                              : 'border-slate-200 text-slate-500'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          {secs} giây
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1.5">
                      Số mạng tim ❤️
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[2, 3, 5].map((lives) => (
                        <button
                          key={lives}
                          type="button"
                          disabled={!isHost}
                          onClick={() => onUpdateSettings({ maxLives: lives })}
                          className={`py-2 px-2 rounded-xl border-2 text-xs font-extrabold transition ${
                            noiTuMaxLives === lives
                              ? 'border-rose-400 bg-rose-50 text-rose-600'
                              : 'border-slate-200 text-slate-500'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          {lives} ❤️
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <label className="flex items-center justify-between p-2.5 rounded-2xl bg-[#FFF8F3] border border-rose-100 cursor-pointer">
                  <div>
                    <div className="text-xs font-extrabold text-[#2D1B2E]">
                      Kiểm tra từ điển chuẩn 2.200+ từ
                    </div>
                    <div className="text-[11px] text-slate-400 font-semibold">
                      Tắt chế độ này để chơi tự do mọi cụm 2 tiếng khớp vần đầu
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    disabled={!isHost}
                    checked={noiTuStrictDictionary}
                    onChange={(e) => onUpdateSettings({ strictDictionary: e.target.checked })}
                    className="w-4 h-4 accent-sky-600"
                  />
                </label>
              </div>
            )}

            {/* MAU BINH RULES & SETTINGS */}
            {snapshot.gameId === 'maubinh' && (
              <div className="space-y-2.5">
                <div className="p-3 rounded-2xl bg-emerald-50/80 border border-emerald-200 text-xs font-semibold text-emerald-950 leading-relaxed space-y-1">
                  <div>
                    🀄 <strong>Luật Mậu Binh (Binh Xập Xám 13 lá — 3 Chi):</strong>
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                    <li>Xếp 13 lá thành <strong>Chi Đầu (3 lá)</strong>, <strong>Chi Giữa (5 lá)</strong> và <strong>Chi Cuối (5 lá)</strong> sao cho <strong>Chi Cuối ≥ Chi Giữa ≥ Chi Đầu</strong> (vi phạm sẽ bị <strong>Binh Lủng</strong>!).</li>
                    <li>Thắng cả 3 chi của đối thủ đạt <strong>🔥 Sập 3 Chi (x2 điểm)</strong>; có sẵn nút <strong>✨ Xếp Gợi Ý</strong> thông minh 1 chạm!</li>
                  </ul>
                </div>
                <label className="flex items-center justify-between p-2.5 rounded-2xl bg-[#FFF8F3] border border-rose-100 cursor-pointer">
                  <div>
                    <div className="text-xs font-extrabold text-[#2D1B2E]">
                      Luật Mậu Binh Tới Trắng
                    </div>
                    <div className="text-[11px] text-slate-400 font-semibold">
                      Sảnh Rồng, 6 Đôi, 3 Thùng, 3 Sảnh thắng thưởng ngay
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    disabled={!isHost}
                    checked={mauBinhNaturalEnabled}
                    onChange={(e) => onUpdateSettings({ naturalEnabled: e.target.checked })}
                    className="w-4 h-4 accent-emerald-600"
                  />
                </label>
              </div>
            )}

            {/* POKER HOLD'EM SETTINGS */}
            {snapshot.gameId === 'poker' && (
              <div className="space-y-2.5">
                <div className="p-3 rounded-2xl bg-emerald-50/80 border border-emerald-200 text-xs font-semibold text-emerald-950 leading-relaxed">
                  ♠️ <strong>Luật Poker Texas Hold&apos;em (2 – 4 người):</strong> Mỗi người 2 lá bài tẩy kết hợp 5 lá chung mở qua 4 vòng (<strong>Pre-Flop → Flop → Turn → River</strong>). Hỗ trợ đủ Side-Pot, Split-Pot và tự động cấp lại 1.000 Xu khi hết!
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1.5">
                      Xu khởi điểm
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[1000, 2000].map((chips) => (
                        <button
                          key={chips}
                          type="button"
                          disabled={!isHost}
                          onClick={() => onUpdateSettings({ startingChips: chips })}
                          className={`py-2 px-2.5 rounded-xl border-2 text-xs font-extrabold transition ${
                            pokerStartingChips === chips
                              ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                              : 'border-slate-200 text-slate-500'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          {chips.toLocaleString('vi-VN')} Xu
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1.5">
                      Mức mù (Small / Big Blind)
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { sb: 10, bb: 20 },
                          { sb: 20, bb: 40 },
                          { sb: 50, bb: 100 },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.bb}
                          type="button"
                          disabled={!isHost}
                          onClick={() =>
                            onUpdateSettings({
                              smallBlind: opt.sb,
                              bigBlind: opt.bb,
                              minRaise: opt.bb,
                            })
                          }
                          className={`py-2 px-1.5 rounded-xl border-2 text-xs font-extrabold transition ${
                            pokerBigBlind === opt.bb
                              ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                              : 'border-slate-200 text-slate-500'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          {opt.sb}/{opt.bb}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* BAI CAO SETTINGS */}
            {snapshot.gameId === 'baicao' && (
              <div className="space-y-2.5">
                <div className="p-3 rounded-2xl bg-red-50/80 border border-red-200 text-xs font-semibold text-red-950 leading-relaxed">
                  🎴 <strong>Luật Bài Cào / Ba Cây Tết:</strong> Chia 3 lá nặn từng lá hồi hộp! Thứ hạng: <strong>Sáp (x3)</strong> &gt; <strong>Ba Tây J/Q/K (x2)</strong> &gt; <strong>9 Nút → 0 Nút (Bù)</strong>. So lá cao nhất &amp; chất (♠ &lt; ♣ &lt; ♦ &lt; ♥) khi đồng điểm!
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1.5">
                      Chế độ chơi
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'rua', label: '🐢 Cào Rùa' },
                          { id: 'cai', label: '👑 Cào Cái' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={!isHost}
                          onClick={() => onUpdateSettings({ mode: opt.id })}
                          className={`py-2 px-2 rounded-xl border-2 text-xs font-extrabold transition ${
                            baiCaoMode === opt.id
                              ? 'border-red-400 bg-red-50 text-red-700'
                              : 'border-slate-200 text-slate-500'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1.5">
                      Mức gà sàn (Ante)
                    </label>
                    <div className="grid grid-cols-4 gap-1">
                      {[20, 50, 100, 200].map((ante) => (
                        <button
                          key={ante}
                          type="button"
                          disabled={!isHost}
                          onClick={() => onUpdateSettings({ ante })}
                          className={`py-2 px-1 rounded-xl border-2 text-xs font-extrabold transition ${
                            baiCaoAnte === ante
                              ? 'border-amber-400 bg-amber-50 text-amber-800'
                              : 'border-slate-200 text-slate-500'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          {ante}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* CAT TE RULES & SETTINGS */}
            {snapshot.gameId === 'catte' && (
              <div className="space-y-2.5">
                <div className="p-3 rounded-2xl bg-purple-50/80 border border-purple-200 text-xs font-semibold text-purple-950 leading-relaxed space-y-1">
                  <div>
                    🃏 <strong>Luật Cát Tê / Sắc Tê 6 Lá Miền Nam:</strong>
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                    <li><strong>Vòng 1–4:</strong> Đánh lá lớn hơn cùng chất để ăn bài giữ <strong>Tồn</strong> hoặc úp bài. Ai không có Tồn sau 4 vòng bị <strong>💀 Chết Tùng</strong>!</li>
                    <li><strong>Vòng 5 (Chưng Bài) &amp; Vòng 6:</strong> Thắng vòng 5 giành quyền dẫn lá cuối — ai lớn nhất cùng chất thắng trọn ván!</li>
                  </ul>
                </div>
                <label className="flex items-center justify-between p-2.5 rounded-2xl bg-[#FFF8F3] border border-rose-100 cursor-pointer">
                  <div>
                    <div className="text-xs font-extrabold text-[#2D1B2E]">Luật Thắng Trắng</div>
                    <div className="text-[11px] text-slate-400 font-semibold">
                      Tứ quý, 6 lá đồng chất hoặc ≥5 lá nhỏ hơn 6 thắng ngay
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    disabled={!isHost}
                    checked={catTeInstantWinEnabled}
                    onChange={(e) => onUpdateSettings({ instantWinEnabled: e.target.checked })}
                    className="w-4 h-4 accent-purple-600"
                  />
                </label>
              </div>
            )}

            {/* XI TO SETTINGS */}
            {snapshot.gameId === 'xito' && (
              <div className="space-y-2.5">
                <div className="p-3 rounded-2xl bg-blue-50/80 border border-blue-200 text-xs font-semibold text-blue-950 leading-relaxed">
                  ♥️ <strong>Luật Xì Tố 5 Lá (32 lá từ 7 đến Át):</strong> Chia 1 lá <strong>Tẩy úp bí mật</strong> + mở dần 4 lá ngửa qua 4 vòng tố. Người có bài ngửa mạnh nhất hành động trước mỗi vòng — đọc bài đối thủ để Tố cực căng não!
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1.5">
                      Xu khởi điểm
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[1000, 2000].map((chips) => (
                        <button
                          key={chips}
                          type="button"
                          disabled={!isHost}
                          onClick={() => onUpdateSettings({ startingChips: chips })}
                          className={`py-2 px-2.5 rounded-xl border-2 text-xs font-extrabold transition ${
                            xiToStartingChips === chips
                              ? 'border-blue-500 bg-blue-50 text-blue-700'
                              : 'border-slate-200 text-slate-500'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          {chips.toLocaleString('vi-VN')} Xu
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1.5">
                      Tiền gà sàn (Ante)
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[20, 50].map((ante) => (
                        <button
                          key={ante}
                          type="button"
                          disabled={!isHost}
                          onClick={() => onUpdateSettings({ ante, minRaise: ante })}
                          className={`py-2 px-2.5 rounded-xl border-2 text-xs font-extrabold transition ${
                            xiToAnte === ante
                              ? 'border-blue-500 bg-blue-50 text-blue-700'
                              : 'border-slate-200 text-slate-500'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          {ante} Xu
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* BAI TAN RULES */}
            {snapshot.gameId === 'baitan' && (
              <div className="p-3 rounded-2xl bg-amber-50/80 border border-amber-200 text-xs font-semibold text-amber-950 leading-relaxed space-y-1">
                <div>
                  ⚔️ <strong>Luật Bài Tấn (Tấn Công &amp; Đỡ Bài — 8 lá + Chất Chưởng):</strong>
                </div>
                <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                  <li>Mỗi người cầm <strong>8 lá</strong>, lật lá cuối bộ bài làm <strong>★ Chất Chưởng</strong> (ăn mọi chất thường!).</li>
                  <li>Người Tấn ra bài, người Thủ phải đỡ bằng lá <strong>cùng chất lớn hơn</strong> hoặc <strong>Chất Chưởng</strong> — nếu không đỡ nổi phải <strong>😅 Ôm Bài</strong>!</li>
                  <li>Có thể nối Tấn thêm tối đa 6 lá có <strong>cùng số</strong> với các lá đang trên bàn. Ai đánh sạch tay khi hết Nọc sẽ thắng ngay!</li>
                </ul>
              </div>
            )}

            {error && (
              <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-600 text-xs font-bold">
                ⚠️ {error}
              </div>
            )}

            {isHost ? (
              <button
                type="button"
                disabled={starting || snapshot.players.length < minPlayers || tooManyPlayers}
                onClick={handleStart}
                style={{
                  backgroundImage: `linear-gradient(135deg, ${activeMeta.accentFrom}, ${activeMeta.accentTo})`,
                }}
                className="w-full py-3.5 sm:py-4 rounded-2xl text-white font-black text-sm sm:text-base shadow-lg shadow-rose-300/50 hover:brightness-105 active:scale-[0.99] transition disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-5 h-5 fill-white" />
                {snapshot.players.length < minPlayers
                  ? `Cần ít nhất ${minPlayers} người chơi để bắt đầu`
                  : tooManyPlayers
                  ? `Cần tối đa ${maxPlayers} người cho ${activeMeta.name}`
                  : `Bắt Đầu ${activeMeta.emoji} ${activeMeta.name}!`}
              </button>
            ) : (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-center text-xs sm:text-sm font-extrabold text-rose-600">
                ⏳ Đang chờ chủ phòng nhấn Bắt Đầu {activeMeta.emoji} {activeMeta.name}...
              </div>
            )}
          </div>
        </div>

        {/* Right: Lobby Chat & Reactions */}
        <div className="sm:col-span-5 bg-white rounded-3xl p-4 sm:p-5 border border-rose-200/80 shadow-md flex flex-col h-[360px] sm:h-[480px]">
          <h3 className="font-black text-sm sm:text-base text-[#2D1B2E] pb-2.5 border-b border-rose-100">
            💬 Trò chuyện trong phòng
          </h3>

          <div className="flex-1 overflow-y-auto py-3 space-y-2 pr-1">
            {snapshot.chat.map((msg) => (
              <div
                key={msg.id}
                className={
                  msg.system
                    ? 'text-center text-[11px] font-bold text-rose-400 bg-rose-50/70 py-1.5 px-3 rounded-xl'
                    : `flex flex-col ${msg.senderId === myPlayerId ? 'items-end' : 'items-start'}`
                }
              >
                {msg.system ? (
                  msg.text
                ) : (
                  <div
                    className={`max-w-[85%] rounded-2xl px-3 py-1.5 text-xs font-semibold ${
                      msg.senderId === myPlayerId
                        ? 'bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white rounded-br-sm'
                        : 'bg-[#FFF5EE] text-[#2D1B2E] border border-rose-100 rounded-bl-sm'
                    }`}
                  >
                    <div className="text-[10px] font-extrabold opacity-80 mb-0.5">
                      {getAvatarById(msg.senderAvatarId).emoji} {msg.senderName}
                    </div>
                    {msg.text}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-rose-100 space-y-2">
            <div className="flex items-center justify-between gap-1">
              {REACTION_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => onSendReaction(em)}
                  className="text-base sm:text-lg hover:scale-125 active:scale-95 transition p-0.5 cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </div>
            <form onSubmit={handleChatSubmit} className="flex gap-2">
              <input
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Nhắn gì đó cho người thương..."
                maxLength={240}
                className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#FFF8F3] border border-rose-200 text-xs font-bold text-[#2D1B2E] focus:outline-none focus:border-rose-400"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white transition cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
