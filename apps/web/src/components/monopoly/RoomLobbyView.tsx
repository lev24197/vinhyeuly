import { useEffect, useMemo, useRef, useState } from 'react';
import {
  COUPLE_GAMES,
  COUPLE_QUIZ_CATEGORIES,
  DEFAULT_AIR_HOCKEY_SETTINGS,
  DEFAULT_BAICAO_SETTINGS,
  DEFAULT_BATTLESHIP_SETTINGS,
  DEFAULT_BAUCUA_SETTINGS,
  DEFAULT_BLACKJACK_SETTINGS,
  DEFAULT_CARO_SETTINGS,
  DEFAULT_CATTE_SETTINGS,
  DEFAULT_COUPLE_QUIZ_SETTINGS,
  DEFAULT_CRAZY8_SETTINGS,
  DEFAULT_DOTSBOXES_SETTINGS,
  DEFAULT_DRAWGUESS_SETTINGS,
  DEFAULT_GAME2048_SETTINGS,
  DEFAULT_HANGMAN_SETTINGS,
  DEFAULT_LIENG_SETTINGS,
  DEFAULT_LUDO_SETTINGS,
  DEFAULT_MAUBINH_SETTINGS,
  DEFAULT_MEMORY_SETTINGS,
  DEFAULT_NOITU_SETTINGS,
  DEFAULT_POKER_SETTINGS,
  DEFAULT_PONG_SETTINGS,
  DEFAULT_SAMLOC_SETTINGS,
  DEFAULT_SNAKES_LADDERS_SETTINGS,
  DEFAULT_TAIXIU_SETTINGS,
  DEFAULT_TIENLEN_SETTINGS,
  DEFAULT_TRUTHORDARE_SETTINGS,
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
  type GameCategory,
  type GameId,
  type MemoryDifficulty,
  type PartialGameSettings,
  type PlayerProfile,
  type PongBotLevel,
  type PongTargetScore,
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
  Globe,
  Link2,
  Loader2,
  Play,
  RefreshCw,
  Search,
  Send,
  Settings2,
  Trash2,
  UserPlus,
  Wifi,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { useGamePace } from '../../utils/gamePace';
import { openGameRulesGuide } from '../../utils/gameRulesEvent';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';
import { FullscreenButton } from '../LandscapeGuard';
import { UiEditorToggleButton } from '../editor';
import {
  BotDifficultyToggle,
  CoupleSoundboard,
  GamePaceToggle,
  QrInviteCard,
  useBotDifficulty,
  type BotDifficulty,
} from '../shared';

function normalizeSearchText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

type LobbyCategoryFilter = 'all' | GameCategory;

interface RoomLobbyViewProps {
  snapshot: RoomSnapshot;
  myPlayerId: string;
  mode: TransportMode;
  customServerUrl?: string;
  connectionStatus?: ConnectionStatus;
  connectionMessage?: string;
  onReconnectRoom?: () => Promise<void>;
  onUpgradeToOnline?: () => Promise<void>;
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
  connectionStatus,
  connectionMessage,
  onReconnectRoom,
  onUpgradeToOnline,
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
  const [copiedInviteMsg, setCopiedInviteMsg] = useState(false);
  const [sharedNativeInvite, setSharedNativeInvite] = useState(false);
  const [randomPickToast, setRandomPickToast] = useState<string | null>(null);
  const [showQrModal, setShowQrModal] = useState(false);
  const [chatText, setChatText] = useState('');
  const [partnerName, setPartnerName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [upgradingOnline, setUpgradingOnline] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [switchingGameId, setSwitchingGameId] = useState<GameId | null>(null);
  const [gameSearch, setGameSearch] = useState('');
  const [lobbyCategory, setLobbyCategory] = useState<LobbyCategoryFilter>('all');
  const [gamePace] = useGamePace();
  const [botDifficulty] = useBotDifficulty();
  const lastSyncedPaceKeyRef = useRef<string>('');
  const lastSyncedDifficultyKeyRef = useRef<string>('');
  const randomToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nativeShareTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyLinkTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyCodeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyInviteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (randomToastTimerRef.current) clearTimeout(randomToastTimerRef.current);
      if (nativeShareTimerRef.current) clearTimeout(nativeShareTimerRef.current);
      if (copyLinkTimerRef.current) clearTimeout(copyLinkTimerRef.current);
      if (copyCodeTimerRef.current) clearTimeout(copyCodeTimerRef.current);
      if (copyInviteTimerRef.current) clearTimeout(copyInviteTimerRef.current);
    };
  }, []);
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
  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const isOnlineRoom = mode !== 'local';
  const inviteUrl = isOnlineRoom ? buildInviteUrl(snapshot.roomCode, mode, customServerUrl) : '';

  // Sync host's chosen Bot pace into room settings so Socket.IO rooms honor it
  useEffect(() => {
    if (!isHost) return;
    if (snapshot.settings?.gamePace === gamePace) return;
    const syncKey = `${snapshot.roomCode}:${snapshot.gameId}:${gamePace}`;
    if (lastSyncedPaceKeyRef.current === syncKey) return;
    lastSyncedPaceKeyRef.current = syncKey;
    void onUpdateSettings({ gamePace });
  }, [isHost, gamePace, snapshot.roomCode, snapshot.gameId, snapshot.settings?.gamePace, onUpdateSettings]);

  // Sync host's chosen Bot difficulty into room settings so Socket.IO & P2P rooms honor it
  useEffect(() => {
    if (!isHost) return;
    if (snapshot.settings?.botDifficulty === botDifficulty) return;
    const syncKey = `${snapshot.roomCode}:${snapshot.gameId}:${botDifficulty}`;
    if (lastSyncedDifficultyKeyRef.current === syncKey) return;
    lastSyncedDifficultyKeyRef.current = syncKey;
    void onUpdateSettings({ botDifficulty });
  }, [isHost, botDifficulty, snapshot.roomCode, snapshot.gameId, snapshot.settings?.botDifficulty, onUpdateSettings]);
  const availableGames = useMemo(
    () => COUPLE_GAMES.filter((g) => g.status === 'available'),
    []
  );
  const categoryCounts = useMemo(() => {
    const counts: Record<LobbyCategoryFilter, number> = {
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
  const filteredSwitcherGames = useMemo(() => {
    const q = normalizeSearchText(gameSearch);
    return availableGames.filter((g) => {
      if (lobbyCategory !== 'all' && g.category !== lobbyCategory) return false;
      if (!q) return true;
      const haystack = normalizeSearchText(
        `${g.name} ${g.subtitle} ${g.id} ${g.tags.join(' ')}`
      );
      return haystack.includes(q);
    });
  }, [availableGames, lobbyCategory, gameSearch]);
  const activeMeta = getGameMeta(snapshot.gameId);
  const maxPlayers = activeMeta.maxPlayers;
  const minPlayers = activeMeta.minPlayers;
  const tooManyPlayers = snapshot.players.length > maxPlayers;

  const copyText = async (text: string, which: 'link' | 'code' | 'invite') => {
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
      if (copyLinkTimerRef.current) clearTimeout(copyLinkTimerRef.current);
      copyLinkTimerRef.current = setTimeout(() => setCopiedLink(false), 2000);
    } else if (which === 'code') {
      setCopiedCode(true);
      if (copyCodeTimerRef.current) clearTimeout(copyCodeTimerRef.current);
      copyCodeTimerRef.current = setTimeout(() => setCopiedCode(false), 2000);
    } else {
      soundManager.playCorrect();
      setCopiedInviteMsg(true);
      if (copyInviteTimerRef.current) clearTimeout(copyInviteTimerRef.current);
      copyInviteTimerRef.current = setTimeout(() => setCopiedInviteMsg(false), 2600);
    }
  };

  const handleUpgradeToOnline = async () => {
    if (!onUpgradeToOnline || upgradingOnline) return;
    setError(null);
    setUpgradingOnline(true);
    try {
      await onUpgradeToOnline();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Không thể mở phòng Online ngay lúc này. Hãy thử lại sau vài giây nhé!'
      );
    } finally {
      setUpgradingOnline(false);
    }
  };

  const handleReconnectRoom = async () => {
    if (!onReconnectRoom || reconnecting) return;
    setError(null);
    setReconnecting(true);
    try {
      await onReconnectRoom();
    } finally {
      setReconnecting(false);
    }
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) return;
    try {
      await navigator.share({
        title: `Góc Game Hai Đứa · ${activeMeta.name}`,
        text: `💕 Vào chơi ${activeMeta.name} cùng anh/em trên Góc Game Hai Đứa nhé! Mã phòng: ${snapshot.roomCode}`,
        url: inviteUrl,
      });
      soundManager.playCorrect();
      setSharedNativeInvite(true);
      if (nativeShareTimerRef.current) clearTimeout(nativeShareTimerRef.current);
      nativeShareTimerRef.current = setTimeout(() => setSharedNativeInvite(false), 2600);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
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

  const handleRandomSwitchGame = async () => {
    if (!isHost || switchingGameId !== null) return;
    const filteredOthers = filteredSwitcherGames.filter(
      (g) => g.id !== snapshot.gameId
    );
    const allOthers = availableGames.filter((g) => g.id !== snapshot.gameId);
    const candidates =
      filteredSwitcherGames.length > 1 && filteredOthers.length > 0
        ? filteredOthers
        : allOthers;
    if (candidates.length === 0) return;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    if (!pick) return;

    soundManager.playDice();
    setError(null);
    setSwitchingGameId(pick.id);
    const res = await onSwitchGame(pick.id);
    setSwitchingGameId(null);
    if (!res.ok) {
      if (res.error) setError(res.error);
      return;
    }
    setRandomPickToast(`✨ Đã chọn: ${pick.name}`);
    if (randomToastTimerRef.current) clearTimeout(randomToastTimerRef.current);
    randomToastTimerRef.current = setTimeout(() => setRandomPickToast(null), 2800);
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
  const blackjackStartingChips = Number(
    snapshot.settings?.startingChips ?? DEFAULT_BLACKJACK_SETTINGS.startingChips
  );
  const blackjackMinBet = Number(
    snapshot.settings?.minBet ?? DEFAULT_BLACKJACK_SETTINGS.minBet
  );
  const crazy8StackTwos = Boolean(
    snapshot.settings?.stackTwos ?? DEFAULT_CRAZY8_SETTINGS.stackTwos
  );
  const bauCuaStartingChips = Number(
    snapshot.settings?.startingChips ?? DEFAULT_BAUCUA_SETTINGS.startingChips
  );
  const taiXiuStartingChips = Number(
    snapshot.settings?.startingChips ?? DEFAULT_TAIXIU_SETTINGS.startingChips
  );
  const snakesBounce = Boolean(
    snapshot.settings?.bounceOnOvershoot ?? DEFAULT_SNAKES_LADDERS_SETTINGS.bounceOnOvershoot
  );
  const pongTargetScore: PongTargetScore =
    snapshot.settings?.targetScore === 5 || snapshot.settings?.targetScore === 10
      ? snapshot.settings.targetScore
      : DEFAULT_PONG_SETTINGS.targetScore;
  const pongBotLevel: PongBotLevel =
    snapshot.settings?.botLevel === 'chill' || snapshot.settings?.botLevel === 'pro'
      ? snapshot.settings.botLevel
      : DEFAULT_PONG_SETTINGS.botLevel;
  const dotsBoxesCols = Number(snapshot.settings?.cols ?? DEFAULT_DOTSBOXES_SETTINGS.cols);
  const hangmanTotalRounds = Number(
    snapshot.settings?.totalRounds ?? DEFAULT_HANGMAN_SETTINGS.totalRounds
  );
  const hangmanCustomMode = Boolean(
    snapshot.settings?.customWordMode ?? DEFAULT_HANGMAN_SETTINGS.customWordMode
  );
  const game2048TargetMoves = Number(
    snapshot.settings?.targetMoves ?? DEFAULT_GAME2048_SETTINGS.targetMoves
  );
  const todTotalRounds = Number(
    snapshot.settings?.totalRounds ?? DEFAULT_TRUTHORDARE_SETTINGS.totalRounds
  );
  const todMood = String(snapshot.settings?.mood ?? DEFAULT_TRUTHORDARE_SETTINGS.mood);

  return (
    <div className="min-h-[100dvh] py-3 sm:py-5 safe-px max-w-5xl mx-auto space-y-4 relative text-[var(--theme-ink)]">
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
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-2xl bg-[var(--card-surface)] border border-[var(--theme-border)] text-[var(--theme-ink)] font-bold text-xs sm:text-sm hover:border-rose-400 transition cursor-pointer shadow-xs"
        >
          <ArrowLeft className="w-4 h-4" />
          Rời phòng
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <GamePaceToggle />
          <BotDifficultyToggle
            compact
            value={
              snapshot.settings?.botDifficulty === 'easy' ||
              snapshot.settings?.botDifficulty === 'normal' ||
              snapshot.settings?.botDifficulty === 'hard'
                ? (snapshot.settings.botDifficulty as BotDifficulty)
                : botDifficulty
            }
            onChange={(nextDiff) => {
              if (isHost) {
                void onUpdateSettings({ botDifficulty: nextDiff });
              }
            }}
          />
          <UiEditorToggleButton compact />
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
        <div className="space-y-1.5 text-center sm:text-left min-w-0">
          <div className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-white/90">
            Sảnh chờ • {activeMeta.emoji} {activeMeta.name} — {activeMeta.subtitle}
          </div>

          {isOnlineRoom ? (
            <>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                <span className="text-xs sm:text-sm font-bold text-white/90">Mã phòng 3 số:</span>
                <span
                  data-lobby-room-code="true"
                  className="text-2xl sm:text-3xl font-black tracking-[0.35em] bg-white/25 px-4 py-1 rounded-2xl border border-white/30"
                >
                  {snapshot.roomCode}
                </span>
              </div>

              {/* Live Online Room Signaling Status Pill */}
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5 pt-0.5">
                {connectionStatus === 'error' ? (
                  <span
                    role="alert"
                    data-lobby-p2p-status="error"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-red-950/75 border border-red-200/70 text-[11px] font-extrabold text-red-50"
                  >
                    <span>🔴</span>
                    <span>
                      {connectionMessage ||
                        'Phòng tạm mất kết nối P2P — bấm "Kết nối lại phòng" để người thương vào được nhé!'}
                    </span>
                  </span>
                ) : connectionStatus === 'connecting' || connectionStatus === 'reconnecting' ? (
                  <span
                    role="status"
                    data-lobby-p2p-status={connectionStatus}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-950/65 border border-amber-200/60 text-[11px] font-extrabold text-amber-50"
                  >
                    <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                    <span>{connectionMessage || 'Đang tự nối lại máy chủ phòng Online...'}</span>
                  </span>
                ) : (
                  <span
                    data-lobby-p2p-status="connected"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-950/50 border border-emerald-200/50 text-[11px] font-extrabold text-emerald-50"
                  >
                    <span>🟢</span>
                    <span>
                      Đang trực tuyến — giữ trang web mở sau khi gửi mã để người thương vào ngay!
                    </span>
                  </span>
                )}

                {onReconnectRoom && (
                  <button
                    type="button"
                    data-lobby-reconnect="true"
                    disabled={reconnecting}
                    onClick={() => void handleReconnectRoom()}
                    title="Làm mới kết nối phòng P2P (dùng khi vừa chuyển từ Zalo/Messenger quay lại)"
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl font-extrabold text-[11px] transition cursor-pointer disabled:opacity-60 whitespace-nowrap ${
                      connectionStatus === 'error'
                        ? 'bg-white text-red-600 shadow-md hover:scale-[1.02]'
                        : 'bg-white/20 hover:bg-white/30 text-white border border-white/35'
                    }`}
                  >
                    <RefreshCw className={`w-3 h-3 ${reconnecting ? 'animate-spin' : ''}`} />
                    <span>
                      {reconnecting
                        ? 'Đang nối lại...'
                        : connectionStatus === 'error'
                        ? 'Kết nối lại phòng'
                        : 'Làm mới P2P'}
                    </span>
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-1">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <span
                  data-lobby-offline-badge="true"
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-950/55 border border-amber-200/60 text-xs sm:text-sm font-black text-amber-50"
                >
                  <span>📱</span>
                  <span>Chế độ Offline (1 Máy / Bot AI)</span>
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-white/95 font-semibold">
                Phòng này chỉ chơi trên 1 máy nên chưa có mã Online. Muốn mời người thương vào từ máy
                khác, bấm nút <strong>Mở Phòng Online</strong> bên cạnh!
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            data-lobby-game-rules="true"
            onClick={() => openGameRulesGuide(snapshot.gameId)}
            aria-label={`Xem luật chơi bằng hình ảnh và chữ: ${activeMeta.name}`}
            title={`Xem luật chơi bằng hình ảnh & chữ: ${activeMeta.name}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-2xl bg-white text-slate-900 border border-white/80 font-extrabold text-xs sm:text-sm shadow-lg hover:scale-[1.02] active:scale-[0.98] transition cursor-pointer whitespace-nowrap"
          >
            <span aria-hidden="true" className="leading-none">
              📖
            </span>
            <span>Luật Chơi</span>
          </button>

          {!isOnlineRoom && onUpgradeToOnline && (
            <button
              type="button"
              data-lobby-upgrade-online="true"
              disabled={upgradingOnline}
              onClick={() => void handleUpgradeToOnline()}
              className="inline-flex items-center gap-1.5 px-4 py-2 sm:py-2.5 rounded-2xl bg-white text-rose-600 border-2 border-white font-black text-xs sm:text-sm shadow-lg hover:scale-[1.02] active:scale-[0.98] transition cursor-pointer whitespace-nowrap disabled:opacity-65"
            >
              {upgradingOnline ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <Globe className="w-4 h-4 shrink-0" />
              )}
              <span>
                {upgradingOnline ? 'Đang mở phòng Online...' : 'Mở Phòng Online (Lấy Mã 3 Số)'}
              </span>
            </button>
          )}

          {isOnlineRoom && (
            <>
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
              <button
                type="button"
                data-lobby-copy-invite="true"
                onClick={() =>
                  void copyText(
                    `💕 Vào chơi ${activeMeta.name} cùng anh/em trên Góc Game Hai Đứa nhé! Mã phòng: ${snapshot.roomCode} · ${inviteUrl}`,
                    'invite'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 sm:px-3.5 sm:py-2.5 rounded-2xl bg-white/25 hover:bg-white/35 text-white border border-white/40 font-extrabold text-xs sm:text-sm transition cursor-pointer shadow-sm whitespace-nowrap"
              >
                {copiedInviteMsg ? (
                  <Check className="w-4 h-4 text-emerald-200 shrink-0" />
                ) : (
                  <span aria-hidden="true" className="leading-none">
                    💌
                  </span>
                )}
                <span>{copiedInviteMsg ? 'Đã copy lời mời!' : 'Copy Lời Mời'}</span>
              </button>
              {canNativeShare && (
                <button
                  type="button"
                  data-lobby-native-share="true"
                  onClick={() => void handleNativeShare()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 sm:px-3.5 sm:py-2.5 rounded-2xl bg-white/25 hover:bg-white/35 text-white border border-white/40 font-extrabold text-xs sm:text-sm transition cursor-pointer shadow-sm whitespace-nowrap"
                >
                  {sharedNativeInvite ? (
                    <Check className="w-4 h-4 text-emerald-200 shrink-0" />
                  ) : (
                    <span aria-hidden="true" className="leading-none">
                      📤
                    </span>
                  )}
                  <span>{sharedNativeInvite ? 'Đã chia sẻ!' : 'Chia Sẻ'}</span>
                </button>
              )}
              <button
                type="button"
                data-lobby-qr-btn="true"
                onClick={() => setShowQrModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 sm:px-3.5 sm:py-2.5 rounded-2xl bg-white/25 hover:bg-white/35 text-white border border-white/40 font-extrabold text-xs sm:text-sm transition cursor-pointer shadow-sm whitespace-nowrap"
              >
                <span className="leading-none">📱</span>
                <span>Mã QR</span>
              </button>
            </>
          )}
          <CoupleSoundboard compact align="right" direction="down" />
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl px-3.5 py-2.5 bg-red-500/15 border border-red-400/50 text-red-600 text-xs font-extrabold flex items-center justify-between gap-2"
        >
          <span>⚠️ {error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Đóng thông báo lỗi"
            className="px-1.5 py-0.5 rounded-lg hover:bg-red-500/15 cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>
      )}

      {(copiedInviteMsg || sharedNativeInvite) && (
        <div
          role="status"
          data-lobby-invite-toast="true"
          className="rounded-2xl px-3.5 py-2 bg-emerald-600 text-white text-xs font-extrabold shadow-md flex items-center justify-center gap-1.5 text-center"
        >
          <span>
            {copiedInviteMsg
              ? '✨ Đã copy lời mời gửi người thương!'
              : '✨ Đã chia sẻ lời mời vào phòng!'}
          </span>
        </div>
      )}

      {/* Offline Pure-SVG QR Code Invite Modal */}
      {isOnlineRoom && showQrModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-3"
          role="dialog"
          aria-modal="true"
          aria-label="Mã QR mời vào phòng"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="relative max-w-xs w-full max-h-[90dvh] overflow-y-auto rounded-3xl bg-[var(--card-surface)] border border-[var(--theme-border)] p-3.5 shadow-2xl space-y-2.5 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="font-black text-xs sm:text-sm text-[var(--theme-ink)] flex items-center gap-1.5">
                <span>📱</span>
                <span>Mã QR Phòng #{snapshot.roomCode}</span>
              </div>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                aria-label="Đóng mã QR"
                className="p-1.5 rounded-xl bg-[var(--theme-bg)] border border-[var(--theme-border)] text-[var(--theme-ink)] hover:border-rose-400 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex justify-center">
              <QrInviteCard compact url={inviteUrl} roomCode={snapshot.roomCode} />
            </div>
            <div className="flex items-center justify-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => copyText(inviteUrl, 'link')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-extrabold text-xs transition cursor-pointer"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                {copiedLink ? 'Đã chép Link!' : 'Chép Link Mời'}
              </button>
              <button
                type="button"
                onClick={() => copyText(snapshot.roomCode, 'code')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--theme-bg)] border border-[var(--theme-border)] text-[var(--theme-ink)] font-extrabold text-xs transition cursor-pointer"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedCode ? 'Đã chép mã' : `Mã ${snapshot.roomCode}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive In-Room Game Switcher (100 Games — Fast Search + Category Pills + Random Switch) */}
      <div className="bg-[var(--card-surface)] rounded-3xl p-3 sm:p-4 border border-[var(--theme-border)] text-[var(--theme-ink)] shadow-sm space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="font-black text-xs sm:text-sm text-[var(--theme-ink)] flex items-center gap-1.5">
              <Gamepad2 className="w-4 h-4 text-rose-500 shrink-0" />
              <span>🎮 Đổi Trò Chơi ({availableGames.length})</span>
            </div>
            {(gameSearch.trim() || lobbyCategory !== 'all') && (
              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-500 border border-rose-400/30">
                {filteredSwitcherGames.length}/{availableGames.length}
              </span>
            )}
            <span className="hidden md:inline text-[11px] font-bold text-[var(--theme-muted-ink)]">
              {isHost ? '• Giữ nguyên người chơi & chat' : '• Chỉ chủ phòng đổi được'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-1 sm:flex-initial min-w-0 max-w-full">
            <div className="relative flex-1 sm:w-52 min-w-0">
              <Search className="w-3.5 h-3.5 text-rose-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                data-lobby-game-search="true"
                aria-label="Tìm nhanh trò chơi trong phòng"
                value={gameSearch}
                onChange={(e) => setGameSearch(e.target.value)}
                placeholder={`Tìm nhanh trong ${availableGames.length} trò...`}
                className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-[var(--theme-bg)] border border-[var(--theme-border)] text-xs font-bold text-[var(--theme-ink)] placeholder:text-[var(--theme-muted-ink)] focus:outline-none focus:border-rose-400"
              />
              {gameSearch && (
                <button
                  type="button"
                  onClick={() => setGameSearch('')}
                  aria-label="Xóa tìm kiếm"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--theme-muted-ink)] hover:text-rose-500 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {isHost && (
              <button
                type="button"
                data-lobby-random-game="true"
                disabled={switchingGameId !== null}
                onClick={() => void handleRandomSwitchGame()}
                title="Đổi nhanh 1 chạm sang trò chơi ngẫu nhiên khác"
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-gradient-to-r from-[#FF6B8B] via-[#FB7185] to-[#F59E0B] hover:brightness-105 active:scale-[0.98] border border-amber-200/60 text-[11px] font-extrabold text-white shadow-sm transition cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                <span aria-hidden="true">🎲</span>
                <span>Ngẫu Nhiên</span>
              </button>
            )}
          </div>
        </div>

        {randomPickToast && (
          <div
            role="status"
            data-lobby-random-feedback="true"
            className="rounded-xl px-3 py-1.5 bg-gradient-to-r from-rose-500/15 to-amber-500/15 border border-rose-400/35 text-xs font-extrabold text-[var(--theme-ink)] flex items-center justify-between gap-2"
          >
            <span className="truncate">{randomPickToast}</span>
          </div>
        )}

        {/* Mini Category Filter Pills */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
          role="tablist"
          aria-label="Lọc thể loại trò chơi"
        >
          {(
            [
              { id: 'all', label: '✨ Tất cả' },
              { id: 'card', label: '🃏 Bài' },
              { id: 'board', label: '♟️ Cờ' },
              { id: 'folk', label: '🎲 Dân Gian' },
              { id: 'arcade', label: '🕹️ Arcade' },
              { id: 'couple', label: '💕 Cặp Đôi' },
            ] as const
          ).map((tab) => {
            const active = lobbyCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-lobby-category={tab.id}
                onClick={() => setLobbyCategory(tab.id)}
                className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold border transition cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-[#FF6B8B] to-[#FF9A76] text-white border-transparent shadow-xs'
                    : 'bg-[var(--card-surface)] text-[var(--theme-ink)] border-[var(--theme-border)] hover:border-rose-400'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1 rounded-full text-[10px] font-black ${
                    active
                      ? 'bg-white/25 text-white'
                      : 'bg-[var(--theme-bg)] text-[var(--theme-ink)] border border-[var(--theme-border)]'
                  }`}
                >
                  {categoryCounts[tab.id]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Compact 100-Game Grid */}
        {filteredSwitcherGames.length === 0 ? (
          <div className="py-4 text-center text-xs font-bold text-[var(--theme-muted-ink)] flex items-center justify-center gap-2">
            <span>Không tìm thấy trò chơi phù hợp.</span>
            <button
              type="button"
              onClick={() => {
                setGameSearch('');
                setLobbyCategory('all');
              }}
              className="text-rose-400 underline cursor-pointer"
            >
              Xem tất cả ({availableGames.length})
            </button>
          </div>
        ) : (
          <div className="max-h-[144px] sm:max-h-[190px] overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5 pr-1">
            {filteredSwitcherGames.map((g) => {
              const isSelected = g.id === snapshot.gameId;
              const isSwitching = switchingGameId === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  data-lobby-game-id={g.id}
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
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border-2 text-[11px] sm:text-xs font-extrabold transition min-w-0 text-left ${
                    isSelected
                      ? 'border-transparent text-white shadow-sm'
                      : isHost
                      ? 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400 cursor-pointer'
                      : 'border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-muted-ink)] opacity-80 cursor-default'
                  }`}
                >
                  <span className="text-sm leading-none shrink-0">{g.emoji}</span>
                  <span className="truncate">{g.name}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Grid */}
      <div className="grid sm:grid-cols-12 gap-4 sm:gap-5">
        {/* Left: Players + Game-Specific Settings */}
        <div className="sm:col-span-7 space-y-4">
          {/* Players Card */}
          <div className="bg-[var(--card-surface)] rounded-3xl p-4 sm:p-5 border border-[var(--theme-border)] text-[var(--theme-ink)] shadow-md space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-black text-base sm:text-lg text-[var(--theme-ink)]">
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
                    className="flex items-center justify-between p-3 rounded-2xl border-2 bg-[var(--card-surface)]"
                    style={{
                      borderColor: p.id === myPlayerId ? p.color : 'var(--theme-border)',
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0 border-2"
                        style={{ backgroundColor: av.bgColor, borderColor: p.color }}
                      >
                        {av.emoji}
                      </div>
                      <div className="min-w-0">
                        <div className="font-extrabold text-xs sm:text-sm text-[var(--theme-ink)] flex items-center gap-1 truncate">
                          {p.name}
                          {p.id === myPlayerId && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-700 font-black">
                              Bạn
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-bold text-[var(--theme-muted-ink)] flex items-center gap-1.5 mt-0.5">
                          {p.isHost && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-md bg-amber-100 text-amber-800 text-[10px] font-extrabold">
                              <Crown className="w-3 h-3" /> Chủ phòng
                            </span>
                          )}
                          {p.isBot && (
                            <span className="px-1.5 py-0.2 rounded-md bg-indigo-100 text-indigo-800 text-[10px] font-extrabold">
                              🤖 Bot AI
                            </span>
                          )}
                          {!p.isBot && !p.isHost && (
                            <span
                              className={
                                p.connected
                                  ? 'px-1.5 py-0.2 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-extrabold'
                                  : 'text-[var(--theme-muted-ink)]'
                              }
                            >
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
                        className="p-1.5 rounded-xl text-[var(--theme-muted-ink)] hover:text-red-500 hover:bg-red-500/15 transition cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                );
              })}

              {snapshot.players.length < minPlayers && (
                <div className="p-3 rounded-2xl border-2 border-dashed border-[var(--theme-border)] bg-[var(--theme-bg)] flex flex-col items-center justify-center text-center text-xs font-bold text-[var(--theme-muted-ink)] min-h-[68px]">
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
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[var(--theme-bg)] border border-[var(--theme-border)] text-xs sm:text-sm font-bold text-[var(--theme-ink)] placeholder:text-[var(--theme-muted-ink)] focus:outline-none focus:border-rose-400"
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
          <div className="bg-[var(--card-surface)] rounded-3xl p-4 sm:p-5 border border-[var(--theme-border)] text-[var(--theme-ink)] shadow-md space-y-3.5">
            <h2 className="font-black text-base sm:text-lg text-[var(--theme-ink)] flex items-center gap-2">
              <Settings2 className="w-4 h-4 sm:w-5 sm:h-5 text-rose-500" />
              Cài đặt {activeMeta.emoji} {activeMeta.name}
            </h2>

            {/* MONOPOLY SETTINGS */}
            {snapshot.gameId === 'monopoly' && (
              <>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">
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
                              : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">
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
                              : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          {money.toLocaleString('vi-VN')} Xu
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-2.5 pt-0.5">
                  <label className="flex items-center justify-between p-2.5 sm:p-3 rounded-2xl bg-[var(--theme-bg)] border border-[var(--theme-border)] cursor-pointer">
                    <div>
                      <div className="text-xs font-extrabold text-[var(--theme-ink)]">
                        Quỹ thưởng Trạm Nghỉ
                      </div>
                      <div className="text-[11px] text-[var(--theme-muted-ink)] font-semibold">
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

                  <label className="flex items-center justify-between p-2.5 sm:p-3 rounded-2xl bg-[var(--theme-bg)] border border-[var(--theme-border)] cursor-pointer">
                    <div>
                      <div className="text-xs font-extrabold text-[var(--theme-ink)]">
                        Đấu giá đất trống
                      </div>
                      <div className="text-[11px] text-[var(--theme-muted-ink)] font-semibold">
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
                  <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">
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
                            : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
                        } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center justify-between p-3 rounded-2xl bg-[var(--theme-bg)] border border-[var(--theme-border)] cursor-pointer">
                  <div>
                    <div className="text-xs font-extrabold text-[var(--theme-ink)]">Luật chặn 2 đầu</div>
                    <div className="text-[11px] text-[var(--theme-muted-ink)] font-semibold">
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
                  <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">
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
                            : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
                        } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center justify-between p-3 rounded-2xl bg-[var(--theme-bg)] border border-[var(--theme-border)] cursor-pointer">
                  <div>
                    <div className="text-xs font-extrabold text-[var(--theme-ink)]">
                      Xuất chuồng bằng 1 hoặc 6
                    </div>
                    <div className="text-[11px] text-[var(--theme-muted-ink)] font-semibold">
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
                  <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">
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
                            : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
                        } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                      >
                        {rounds} vòng
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">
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
                            : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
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
                <div className="p-3 rounded-2xl bg-emerald-50/95 border border-emerald-200 text-xs font-semibold text-emerald-900 leading-relaxed">
                  🎴 <strong>Luật Tiến Lên Miền Nam chuẩn (2 – 4 người):</strong> Chia 13 lá mỗi người.
                  3 đôi thông chặt Heo đơn, Tứ quý chặt đôi Heo & 3 đôi thông, 4 đôi thông chặt Tứ quý.
                  Hết bài trước giành Nhất & giữ quyền đánh trước ván sau!
                </div>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  <label className="flex items-center justify-between p-2.5 rounded-2xl bg-[var(--theme-bg)] border border-[var(--theme-border)] cursor-pointer">
                    <div>
                      <div className="text-xs font-extrabold text-[var(--theme-ink)]">
                        Ván 1 kèm lá nhỏ nhất
                      </div>
                      <div className="text-[11px] text-[var(--theme-muted-ink)] font-semibold">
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
                  <label className="flex items-center justify-between p-2.5 rounded-2xl bg-[var(--theme-bg)] border border-[var(--theme-border)] cursor-pointer">
                    <div>
                      <div className="text-xs font-extrabold text-[var(--theme-ink)]">Luật Tới Trắng</div>
                      <div className="text-[11px] text-[var(--theme-muted-ink)] font-semibold">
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
                <div className="p-3 rounded-2xl bg-orange-50/95 border border-orange-200 text-xs font-semibold text-orange-900 leading-relaxed">
                  🔥 <strong>Luật Liêng Ba Cây chuẩn:</strong> Sáp (3 lá giống nhau) &gt; Liêng (3 lá liên tiếp, Q-K-A lớn nhất) &gt; Ảnh (3 lá hình J/Q/K) &gt; Điểm (0–9). Hết Xu sẽ tự động cấp lại 1.000 Xu để chơi tiếp cực vui!
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">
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
                              : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          {chips.toLocaleString('vi-VN')} Xu
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">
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
                              : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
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
              <div className="p-3 rounded-2xl bg-indigo-50/95 border border-indigo-200 text-xs font-semibold text-indigo-950 leading-relaxed space-y-1">
                <div>
                  🎴 <strong>Luật Phỏm (Tá Lả) chuẩn 2 – 4 người:</strong>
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
                <div className="p-3 rounded-2xl bg-rose-50/95 border border-rose-200 text-xs font-semibold text-rose-900 leading-relaxed">
                  ♠️ <strong>Luật Xì Dách chuẩn:</strong> Xì Bàng (A-A) &gt; Xì Dách (A + 10/J/Q/K) &gt; Ngũ Linh (5 lá ≤21) &gt; 16–21 điểm &gt; Quắc (&gt;21). Xì Bàng / Xì Dách / Ngũ Linh ăn gấp đôi và đổi phiên Nhà Cái mỗi ván!
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">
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
                              : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          {chips.toLocaleString('vi-VN')} Xu
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">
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
                              : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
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
                <div className="p-3 rounded-2xl bg-amber-50/95 border border-amber-200 text-xs font-semibold text-amber-950 leading-relaxed">
                  🃏 <strong>Luật Uno Tình Yêu 108 lá:</strong> Mỗi người 7 lá. Ở chế độ 2 người, lá Đổi Chiều (↺) tính như Mất Lượt (🚫) cho đi tiếp! Nhớ bấm <strong>UNO!</strong> khi còn 1 lá kẻo bị người thương bắt lỗi +2 nhé!
                </div>
                <label className="flex items-center justify-between p-3 rounded-2xl bg-[var(--theme-bg)] border border-[var(--theme-border)] cursor-pointer">
                  <div>
                    <div className="text-xs font-extrabold text-[var(--theme-ink)]">
                      Chồng lá +2 liên hoàn (Stack +2)
                    </div>
                    <div className="text-[11px] text-[var(--theme-muted-ink)] font-semibold">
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
                <div className="p-3 rounded-2xl bg-sky-50/95 border border-sky-200 text-xs font-semibold text-sky-950 leading-relaxed">
                  🚢 <strong>Hải Chiến 10×10 (2 người):</strong> Dàn trận 5 tàu chiến (Tàu Sân Bay 5, Thiết Giáp Hạm 4, Tuần Dương 3, Tàu Ngầm 3, Khu Trục 2) rồi bắn dò tọa độ trên Radar đối phương!
                </div>
                <label className="flex items-center justify-between p-3 rounded-2xl bg-[var(--theme-bg)] border border-[var(--theme-border)] cursor-pointer">
                  <div>
                    <div className="text-xs font-extrabold text-[var(--theme-ink)]">
                      Bắn trúng được bắn tiếp
                    </div>
                    <div className="text-[11px] text-[var(--theme-muted-ink)] font-semibold">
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
                  <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">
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
                            : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
                        } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                      >
                        {count} câu hỏi
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">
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
                            : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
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
                <div className="p-3 rounded-2xl bg-violet-50/95 border border-violet-200 text-xs font-semibold text-violet-950 leading-relaxed">
                  💡 <strong>Lật Thẻ Ký Ức Đối Kháng:</strong> Lật đúng cặp giữ lượt tiếp & cộng thưởng Combo (+100, +125, +150...). Ai nhiều điểm nhất khi mở hết bảng sẽ chiến thắng!
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">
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
                            : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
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
              <div className="p-3 rounded-2xl bg-rose-50/95 border border-rose-200 text-xs font-semibold text-rose-950 leading-relaxed space-y-1">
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
                <div className="p-3 rounded-2xl bg-cyan-50/95 border border-cyan-200 text-xs font-semibold text-cyan-950 leading-relaxed">
                  🏒 <strong>Khúc Côn Cầu Bàn 60fps:</strong> Hỗ trợ <strong>2 ngón đa chạm cùng lúc</strong> trên 1 điện thoại ngang (mỗi người kéo vợt ở nửa sân của mình) hoặc đấu solo với Bot AI!
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">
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
                              : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          Chạm {score}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">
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
                              : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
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
                <div className="p-3 rounded-2xl bg-indigo-50/95 border border-indigo-200 text-xs font-semibold text-indigo-950 leading-relaxed">
                  ⚡ <strong>Luật Sâm Lốc chuẩn (2 – 4 người):</strong> Chia 10 lá/người, so điểm <strong>không phân chất</strong> (3 &lt; 4..A &lt; 2; hỗ trợ sảnh A-2-3 &amp; 2-3-4), Tứ quý chặt Heo (2). Mở ván có thể <strong>Báo Sâm ăn x2</strong> (nhưng bị chặn sẽ <strong>Đền Sâm</strong>!) và nhớ cảnh giác <strong>🚨 Báo 1 Lá</strong>!
                </div>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  <label className="flex items-center justify-between p-2.5 rounded-2xl bg-[var(--theme-bg)] border border-[var(--theme-border)] cursor-pointer">
                    <div>
                      <div className="text-xs font-extrabold text-[var(--theme-ink)]">
                        Ván 1 kèm lá nhỏ nhất
                      </div>
                      <div className="text-[11px] text-[var(--theme-muted-ink)] font-semibold">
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
                  <label className="flex items-center justify-between p-2.5 rounded-2xl bg-[var(--theme-bg)] border border-[var(--theme-border)] cursor-pointer">
                    <div>
                      <div className="text-xs font-extrabold text-[var(--theme-ink)]">Luật Tới Trắng</div>
                      <div className="text-[11px] text-[var(--theme-muted-ink)] font-semibold">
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
                <div className="p-3 rounded-2xl bg-sky-50/95 border border-sky-200 text-xs font-semibold text-sky-950 leading-relaxed">
                  🔤 <strong>Nối Từ Tiếng Việt (2.200+ từ):</strong> Nối tiếp bằng từ ghép 2 tiếng bắt đầu từ tiếng cuối của từ trước (VD: <em>Hạnh phúc → Phúc hậu → Hậu đậu</em>). Hỗ trợ gõ không dấu, dùng gợi ý 💡 và săn <strong>💥 Từ Độc +50 điểm</strong>!
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">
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
                              : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          {secs} giây
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">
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
                              : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          {lives} ❤️
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <label className="flex items-center justify-between p-2.5 rounded-2xl bg-[var(--theme-bg)] border border-[var(--theme-border)] cursor-pointer">
                  <div>
                    <div className="text-xs font-extrabold text-[var(--theme-ink)]">
                      Kiểm tra từ điển chuẩn 2.200+ từ
                    </div>
                    <div className="text-[11px] text-[var(--theme-muted-ink)] font-semibold">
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
                <div className="p-3 rounded-2xl bg-emerald-50/95 border border-emerald-200 text-xs font-semibold text-emerald-950 leading-relaxed space-y-1">
                  <div>
                    🎴 <strong>Luật Mậu Binh (Binh Xập Xám 13 lá — 3 Chi):</strong>
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                    <li>Xếp 13 lá thành <strong>Chi Đầu (3 lá)</strong>, <strong>Chi Giữa (5 lá)</strong> và <strong>Chi Cuối (5 lá)</strong> sao cho <strong>Chi Cuối ≥ Chi Giữa ≥ Chi Đầu</strong> (vi phạm sẽ bị <strong>Binh Lủng</strong>!).</li>
                    <li>Thắng cả 3 chi của đối thủ đạt <strong>🔥 Sập 3 Chi (x2 điểm)</strong>; có sẵn nút <strong>✨ Xếp Gợi Ý</strong> thông minh 1 chạm!</li>
                  </ul>
                </div>
                <label className="flex items-center justify-between p-2.5 rounded-2xl bg-[var(--theme-bg)] border border-[var(--theme-border)] cursor-pointer">
                  <div>
                    <div className="text-xs font-extrabold text-[var(--theme-ink)]">
                      Luật Mậu Binh Tới Trắng
                    </div>
                    <div className="text-[11px] text-[var(--theme-muted-ink)] font-semibold">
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
                <div className="p-3 rounded-2xl bg-emerald-50/95 border border-emerald-200 text-xs font-semibold text-emerald-950 leading-relaxed">
                  ♠️ <strong>Luật Poker Texas Hold&apos;em (2 – 4 người):</strong> Mỗi người 2 lá bài tẩy kết hợp 5 lá chung mở qua 4 vòng (<strong>Pre-Flop → Flop → Turn → River</strong>). Hỗ trợ đủ Side-Pot, Split-Pot và tự động cấp lại 1.000 Xu khi hết!
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">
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
                              : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          {chips.toLocaleString('vi-VN')} Xu
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">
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
                              : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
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
                <div className="p-3 rounded-2xl bg-red-50/95 border border-red-200 text-xs font-semibold text-red-950 leading-relaxed">
                  🎴 <strong>Luật Bài Cào / Ba Cây Tết:</strong> Chia 3 lá nặn từng lá hồi hộp! Thứ hạng: <strong>Sáp (x3)</strong> &gt; <strong>Ba Tây J/Q/K (x2)</strong> &gt; <strong>9 Nút → 0 Nút (Bù)</strong>. So lá cao nhất &amp; chất (♠ &lt; ♣ &lt; ♦ &lt; ♥) khi đồng điểm!
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">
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
                              : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">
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
                              : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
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
                <div className="p-3 rounded-2xl bg-purple-50/95 border border-purple-200 text-xs font-semibold text-purple-950 leading-relaxed space-y-1">
                  <div>
                    🃏 <strong>Luật Cát Tê / Sắc Tê 6 Lá Miền Nam:</strong>
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                    <li><strong>Vòng 1–4:</strong> Đánh lá lớn hơn cùng chất để ăn bài giữ <strong>Tồn</strong> hoặc úp bài. Ai không có Tồn sau 4 vòng bị <strong>💀 Chết Tùng</strong>!</li>
                    <li><strong>Vòng 5 (Chưng Bài) &amp; Vòng 6:</strong> Thắng vòng 5 giành quyền dẫn lá cuối — ai lớn nhất cùng chất thắng trọn ván!</li>
                  </ul>
                </div>
                <label className="flex items-center justify-between p-2.5 rounded-2xl bg-[var(--theme-bg)] border border-[var(--theme-border)] cursor-pointer">
                  <div>
                    <div className="text-xs font-extrabold text-[var(--theme-ink)]">Luật Thắng Trắng</div>
                    <div className="text-[11px] text-[var(--theme-muted-ink)] font-semibold">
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
                <div className="p-3 rounded-2xl bg-blue-50/95 border border-blue-200 text-xs font-semibold text-blue-950 leading-relaxed">
                  ♥️ <strong>Luật Xì Tố 5 Lá (32 lá từ 7 đến Át):</strong> Chia 1 lá <strong>Tẩy úp bí mật</strong> + mở dần 4 lá ngửa qua 4 vòng tố. Người có bài ngửa mạnh nhất hành động trước mỗi vòng — đọc bài đối thủ để Tố cực căng não!
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">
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
                              : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          {chips.toLocaleString('vi-VN')} Xu
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">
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
                              : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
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
              <div className="p-3 rounded-2xl bg-amber-50/95 border border-amber-200 text-xs font-semibold text-amber-950 leading-relaxed space-y-1">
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

            {/* TIEN LEN MIEN BAC RULES */}
            {snapshot.gameId === 'tienlenmb' && (
              <div className="p-3 rounded-2xl bg-emerald-50/95 border border-emerald-200 text-xs font-semibold text-emerald-950 leading-relaxed space-y-1">
                <div>
                  🎴 <strong>Luật Tiến Lên Miền Bắc Chuẩn (2 – 4 người):</strong>
                </div>
                <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                  <li><strong>Đồng Chất &amp; Đồng Màu:</strong> Lá lẻ &amp; Sảnh phải chặn <strong>cùng chất</strong>; Đôi &amp; Sám phải chặn <strong>cùng màu</strong> (Đỏ ♥♦ / Đen ♠♣)!</li>
                  <li>Tứ quý &amp; 3 đôi thông chặt được Heo (2). Cẩn thận tránh <strong>Thối 2</strong> về cuối ván!</li>
                </ul>
              </div>
            )}

            {/* BLACKJACK 21 SETTINGS */}
            {snapshot.gameId === 'blackjack' && (
              <div className="space-y-2.5">
                <div className="p-3 rounded-2xl bg-emerald-50/95 border border-emerald-200 text-xs font-semibold text-emerald-950 leading-relaxed">
                  ♠️ <strong>Blackjack 21 Casino (4 bộ bài):</strong> Hỗ trợ đủ <strong>Rút (Hit)</strong>, <strong>Dừng (Stand)</strong>, <strong>Gấp Đôi (Double ×2)</strong>, <strong>Tách Đôi (Split)</strong> và <strong>Bảo Hiểm 2:1</strong> khi Nhà Cái ngửa Át. Thưởng Blackjack 3:2!
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">Xu khởi điểm</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[1000, 2000].map((chips) => (
                        <button
                          key={chips}
                          type="button"
                          disabled={!isHost}
                          onClick={() => onUpdateSettings({ startingChips: chips })}
                          className={`py-2 px-2.5 rounded-xl border-2 text-xs font-extrabold transition ${
                            blackjackStartingChips === chips
                              ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                              : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          {chips.toLocaleString('vi-VN')} Xu
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">Cược tối thiểu</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[20, 50, 100].map((minBet) => (
                        <button
                          key={minBet}
                          type="button"
                          disabled={!isHost}
                          onClick={() => onUpdateSettings({ minBet })}
                          className={`py-2 px-2 rounded-xl border-2 text-xs font-extrabold transition ${
                            blackjackMinBet === minBet
                              ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                              : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          {minBet} Xu
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* CRAZY 8 SETTINGS */}
            {snapshot.gameId === 'crazy8' && (
              <div className="space-y-2.5">
                <div className="p-3 rounded-2xl bg-purple-50/95 border border-purple-200 text-xs font-semibold text-purple-950 leading-relaxed">
                  🎱 <strong>Bài Tám Điên (Crazy Eights):</strong> Đánh cùng số hoặc cùng chất. <strong>Lá 8</strong> đổi chất tự do, <strong>Lá 2</strong> phạt rút +2, <strong>Lá J</strong> bỏ lượt và <strong>Lá Q</strong> đảo chiều!
                </div>
                <label className="flex items-center justify-between p-2.5 rounded-2xl bg-[var(--theme-bg)] border border-[var(--theme-border)] cursor-pointer">
                  <div>
                    <div className="text-xs font-extrabold text-[var(--theme-ink)]">Chồng lá 2 liên hoàn (+2/+4...)</div>
                    <div className="text-[11px] text-[var(--theme-muted-ink)] font-semibold">Cho phép đánh tiếp lá 2 chồng lên để dồn phạt</div>
                  </div>
                  <input
                    type="checkbox"
                    disabled={!isHost}
                    checked={crazy8StackTwos}
                    onChange={(e) => onUpdateSettings({ stackTwos: e.target.checked })}
                    className="w-4 h-4 accent-purple-600"
                  />
                </label>
              </div>
            )}

            {/* CARD WAR RULES */}
            {snapshot.gameId === 'cardwar' && (
              <div className="p-3 rounded-2xl bg-red-50/95 border border-red-200 text-xs font-semibold text-red-950 leading-relaxed">
                ⚔️ <strong>Chiến Trận Bài 3 Làn:</strong> Mỗi lượt bạn cầm 3 lá chiến thuật và chọn 1 lá xuất trận cùng lúc! Lá lớn nhất thu toàn bộ bài trên bàn — nếu hòa sẽ nổ <strong>🔥 CHIẾN TRANH (WAR)</strong> úp thêm bài cược cực gay cấn!
              </div>
            )}

            {/* CHESS / XIANGQI / OTHELLO / CHECKERS / O AN QUAN RULES */}
            {snapshot.gameId === 'chess' && (
              <div className="p-3 rounded-2xl bg-amber-50/95 border border-amber-200 text-xs font-semibold text-amber-950 leading-relaxed">
                ♟️ <strong>Cờ Vua 3D Hoàng Gia (Luật FIDE):</strong> Hỗ trợ bàn cờ Three.js 3D tương tác (chuyển đổi mượt <strong>3D / 2D</strong>), đủ Nhập thành, Bắt tốt qua đường, Phong Hậu/Xe/Tượng/Mã và Bot AI Alpha-Beta!
              </div>
            )}
            {snapshot.gameId === 'xiangqi' && (
              <div className="p-3 rounded-2xl bg-red-50/95 border border-red-200 text-xs font-semibold text-red-950 leading-relaxed">
                🏮 <strong>Cờ Tướng Việt Nam 9×10:</strong> Quân Đỏ đi trước, đầy đủ luật Pháo qua ngòi, Mã cản chân, Tượng không qua sông, chống Lộ Mặt Tướng và Bot AI đấu trí!
              </div>
            )}
            {snapshot.gameId === 'othello' && (
              <div className="p-3 rounded-2xl bg-emerald-50/95 border border-emerald-200 text-xs font-semibold text-emerald-950 leading-relaxed">
                ⚫ <strong>Cờ Lật Othello / Reversi 8×8:</strong> Đặt quân kẹp 2 đầu để lật quân đối thủ theo 8 hướng! Chiếm 4 góc vàng để làm chủ thế trận, hỗ trợ xem 3D &amp; 2D!
              </div>
            )}
            {snapshot.gameId === 'checkers' && (
              <div className="p-3 rounded-2xl bg-amber-50/95 border border-amber-200 text-xs font-semibold text-amber-950 leading-relaxed">
                👑 <strong>Cờ Đam Quốc Tế 8×8:</strong> Bắt buộc ăn quân và nhảy ăn liên hoàn nhiều nước! Chạm hàng cuối để Phong Hậu đi lùi tung hoành, có chế độ 3D / 2D!
              </div>
            )}
            {snapshot.gameId === 'oanquan' && (
              <div className="p-3 rounded-2xl bg-amber-50/95 border border-amber-200 text-xs font-semibold text-amber-950 leading-relaxed">
                💎 <strong>Ô Ăn Quan Dân Gian:</strong> Chọn 1 ô dân bên mình rồi rải trái hoặc phải — gặp ô trống kế tiếp sẽ ăn trọn ô sau (và ăn chuyền liên hoàn!). Hai Ô Quan trị giá 10 điểm mỗi ô!
              </div>
            )}

            {/* BAU CUA SETTINGS */}
            {snapshot.gameId === 'baucua' && (
              <div className="space-y-2.5">
                <div className="p-3 rounded-2xl bg-red-50/95 border border-red-200 text-xs font-semibold text-red-950 leading-relaxed">
                  🦀 <strong>Bầu Cua Tôm Cá 3D:</strong> Cược đồng thời vào 6 cửa (Bầu, Cua, Tôm, Cá, Gà, Nai) và lắc 3 viên xúc xắc 3D Three.js ăn thưởng <strong>×1 / ×2 / ×3</strong>!
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">Xu khởi điểm</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[1000, 2000].map((chips) => (
                      <button
                        key={chips}
                        type="button"
                        disabled={!isHost}
                        onClick={() => onUpdateSettings({ startingChips: chips })}
                        className={`py-2 px-2.5 rounded-xl border-2 text-xs font-extrabold transition ${
                          bauCuaStartingChips === chips
                            ? 'border-red-400 bg-red-50 text-red-700'
                            : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
                        } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                      >
                        {chips.toLocaleString('vi-VN')} Xu
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAI XIU SETTINGS */}
            {snapshot.gameId === 'taixiu' && (
              <div className="space-y-2.5">
                <div className="p-3 rounded-2xl bg-purple-50/95 border border-purple-200 text-xs font-semibold text-purple-950 leading-relaxed">
                  🎲 <strong>Tài Xỉu 3D Hoàng Gia:</strong> Lắc 3 viên xúc xắc 3D — cược <strong>Tài (11–17)</strong>, <strong>Xỉu (4–10)</strong>, <strong>Chẵn/Lẻ</strong> (×1) hoặc săn <strong>⭐ Bộ Ba Đồng Nhất (×10)</strong>!
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">Xu khởi điểm</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[1000, 2000].map((chips) => (
                      <button
                        key={chips}
                        type="button"
                        disabled={!isHost}
                        onClick={() => onUpdateSettings({ startingChips: chips })}
                        className={`py-2 px-2.5 rounded-xl border-2 text-xs font-extrabold transition ${
                          taiXiuStartingChips === chips
                            ? 'border-purple-400 bg-purple-50 text-purple-700'
                            : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
                        } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                      >
                        {chips.toLocaleString('vi-VN')} Xu
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* SNAKES & LADDERS SETTINGS */}
            {snapshot.gameId === 'snakesladders' && (
              <div className="space-y-2.5">
                <div className="p-3 rounded-2xl bg-pink-50/95 border border-pink-200 text-xs font-semibold text-pink-950 leading-relaxed">
                  🐍 <strong>Rắn Leo Thang Tình Yêu:</strong> Đổ xúc xắc 3D đua về ô 100! Tung ra 6 được thêm lượt (tối đa 2 lần), gặp 8 thang tình yêu leo vọt &amp; né 8 rắn tinh nghịch!
                </div>
                <label className="flex items-center justify-between p-2.5 rounded-2xl bg-[var(--theme-bg)] border border-[var(--theme-border)] cursor-pointer">
                  <div>
                    <div className="text-xs font-extrabold text-[var(--theme-ink)]">Dội ngược khi vượt quá ô 100</div>
                    <div className="text-[11px] text-[var(--theme-muted-ink)] font-semibold">Tắt để giữ nguyên vị trí nếu tung vượt 100</div>
                  </div>
                  <input
                    type="checkbox"
                    disabled={!isHost}
                    checked={snakesBounce}
                    onChange={(e) => onUpdateSettings({ bounceOnOvershoot: e.target.checked })}
                    className="w-4 h-4 accent-pink-500"
                  />
                </label>
              </div>
            )}

            {/* YAHTZEE / BILLIARDS / MINESWEEPER RULES */}
            {snapshot.gameId === 'yahtzee' && (
              <div className="p-3 rounded-2xl bg-blue-50/95 border border-blue-200 text-xs font-semibold text-blue-950 leading-relaxed">
                🎯 <strong>Xúc Xắc 5 Viên (Yahtzee 3D):</strong> Mỗi lượt tung tối đa 3 lần, chạm giữ các viên xúc xắc 3D đẹp để điền đủ 13 hạng mục! Đạt ≥63 điểm phần trên thưởng nóng <strong>+35đ</strong>; săn <strong>Yahtzee 50đ</strong>!
              </div>
            )}
            {snapshot.gameId === 'billiards' && (
              <div className="p-3 rounded-2xl bg-emerald-50/95 border border-emerald-200 text-xs font-semibold text-emerald-950 leading-relaxed">
                🎱 <strong>Bi-a 8 Bi Mini:</strong> Kéo ngắm tia dẫn đường trên bàn, điều chỉnh lực đánh để ăn hết bộ bi Trơn (1–7) hoặc Sọc (9–15) rồi chốt hạ <strong>Bi số 8</strong>!
              </div>
            )}
            {snapshot.gameId === 'minesweeper' && (
              <div className="p-3 rounded-2xl bg-sky-50/95 border border-sky-200 text-xs font-semibold text-sky-950 leading-relaxed">
                💣 <strong>Dò Mìn Đối Kháng 12×8 (16 mìn):</strong> Lượt đầu luôn an toàn! Mở ô an toàn <strong>+1đ</strong>, cắm cờ đúng cuối ván <strong>+3đ</strong> (sai -2đ), dẫm mìn <strong>-5đ</strong>!
              </div>
            )}

            {/* PONG SETTINGS */}
            {snapshot.gameId === 'pong' && (
              <div className="space-y-2.5">
                <div className="p-3 rounded-2xl bg-cyan-50/95 border border-cyan-200 text-xs font-semibold text-cyan-950 leading-relaxed">
                  🏓 <strong>Bóng Bàn Neon 60fps:</strong> Hỗ trợ <strong>2 ngón đa chạm</strong> trực tiếp trên 1 máy hoặc đấu Bot AI — bóng xoáy và tăng tốc cực đã theo chuỗi rally!
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">Số điểm vô địch</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {([5, 7, 10] as const).map((score) => (
                        <button
                          key={score}
                          type="button"
                          disabled={!isHost}
                          onClick={() => onUpdateSettings({ targetScore: score })}
                          className={`py-2 px-2 rounded-xl border-2 text-xs font-extrabold transition ${
                            pongTargetScore === score
                              ? 'border-cyan-400 bg-cyan-50 text-cyan-700'
                              : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          Chạm {score}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">Độ khó Bot AI</label>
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
                            pongBotLevel === opt.id
                              ? 'border-purple-400 bg-purple-50 text-purple-700'
                              : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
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

            {/* DOTS & BOXES SETTINGS */}
            {snapshot.gameId === 'dotsboxes' && (
              <div className="space-y-2.5">
                <div className="p-3 rounded-2xl bg-indigo-50/95 border border-indigo-200 text-xs font-semibold text-indigo-950 leading-relaxed">
                  🟦 <strong>Nối Ô Chiếm Đất:</strong> Nối từng cạnh để đóng kín ô vuông — chiếm được ô sẽ được thưởng lượt đi tiếp liên hoàn!
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">Kích thước lưới ô</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { cols: 5, rows: 4, label: '✨ Nhanh 5×4 (20 ô)' },
                        { cols: 6, rows: 5, label: '🔥 Rộng 6×5 (30 ô)' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.cols}
                        type="button"
                        disabled={!isHost}
                        onClick={() => onUpdateSettings({ cols: opt.cols, rows: opt.rows })}
                        className={`py-2 px-3 rounded-xl border-2 text-xs font-extrabold transition ${
                          dotsBoxesCols === opt.cols
                            ? 'border-indigo-400 bg-indigo-50 text-indigo-700'
                            : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
                        } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* HANGMAN SETTINGS */}
            {snapshot.gameId === 'hangman' && (
              <div className="space-y-2.5">
                <div className="p-3 rounded-2xl bg-rose-50/95 border border-rose-200 text-xs font-semibold text-rose-950 leading-relaxed">
                  🎋 <strong>Đuổi Chữ Tiếng Việt (240+ từ):</strong> Đoán chữ không cần dấu (gõ <strong>A</strong> tự mở <em>Á/À/Ă/Â</em>!) với 6 mạng tim và gợi ý chủ đề!
                </div>
                <div className="grid sm:grid-cols-2 gap-3 items-center">
                  <div>
                    <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">Số vòng đấu</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[3, 5, 7].map((rounds) => (
                        <button
                          key={rounds}
                          type="button"
                          disabled={!isHost}
                          onClick={() => onUpdateSettings({ totalRounds: rounds })}
                          className={`py-2 px-2 rounded-xl border-2 text-xs font-extrabold transition ${
                            hangmanTotalRounds === rounds
                              ? 'border-rose-400 bg-rose-50 text-rose-600'
                              : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          {rounds} vòng
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="flex items-center justify-between p-2.5 rounded-2xl bg-[var(--theme-bg)] border border-[var(--theme-border)] cursor-pointer">
                    <div>
                      <div className="text-xs font-extrabold text-[var(--theme-ink)]">Tự đặt từ đố nhau</div>
                      <div className="text-[11px] text-[var(--theme-muted-ink)] font-semibold">Luân phiên nhập từ bí mật</div>
                    </div>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={hangmanCustomMode}
                      onChange={(e) => onUpdateSettings({ customWordMode: e.target.checked })}
                      className="w-4 h-4 accent-rose-500"
                    />
                  </label>
                </div>
              </div>
            )}

            {/* GAME 2048 SETTINGS */}
            {snapshot.gameId === 'game2048' && (
              <div className="space-y-2.5">
                <div className="p-3 rounded-2xl bg-violet-50/95 border border-violet-200 text-xs font-semibold text-violet-950 leading-relaxed">
                  🔢 <strong>Đấu Trường 2048 Song Song:</strong> Hai bàn 4×4 đấu đồng thời! Ai đạt điểm cao hơn sau giới hạn nước đi (hoặc chạm ô <strong>2048</strong> trước) sẽ thắng!
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">Giới hạn nước đi</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[40, 60, 100].map((moves) => (
                      <button
                        key={moves}
                        type="button"
                        disabled={!isHost}
                        onClick={() => onUpdateSettings({ targetMoves: moves })}
                        className={`py-2 px-2 rounded-xl border-2 text-xs font-extrabold transition ${
                          game2048TargetMoves === moves
                            ? 'border-violet-400 bg-violet-50 text-violet-700'
                            : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
                        } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                      >
                        {moves} nước
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TRUTH OR DARE 3D SETTINGS */}
            {snapshot.gameId === 'truthordare' && (
              <div className="space-y-2.5">
                <div className="p-3 rounded-2xl bg-pink-50/95 border border-pink-200 text-xs font-semibold text-pink-950 leading-relaxed">
                  🍾 <strong>Thật Lòng Hay Thử Thách 3D (132+ thẻ):</strong> Quay chai thủy tinh 3D Three.js, chọn Thật Lòng hoặc Thử Thách và tự thêm thẻ bí mật của riêng hai đứa!
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">Số lượt quay</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[6, 8, 12].map((rounds) => (
                        <button
                          key={rounds}
                          type="button"
                          disabled={!isHost}
                          onClick={() => onUpdateSettings({ totalRounds: rounds })}
                          className={`py-2 px-2 rounded-xl border-2 text-xs font-extrabold transition ${
                            todTotalRounds === rounds
                              ? 'border-pink-400 bg-pink-50 text-pink-700'
                              : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          {rounds} lượt
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--theme-muted-ink)] mb-1.5">Không khí chủ đề</label>
                    <div className="flex flex-wrap gap-1">
                      {(['all', 'Ngọt Ngào 🌸', 'Hài Hước 😂', 'Lãng Mạn 💘'] as const).map((mood) => (
                        <button
                          key={mood}
                          type="button"
                          disabled={!isHost}
                          onClick={() => onUpdateSettings({ mood })}
                          className={`py-1.5 px-2 rounded-xl border-2 text-[11px] font-extrabold transition ${
                            todMood === mood
                              ? 'border-pink-400 bg-pink-50 text-pink-700'
                              : 'border-[var(--theme-border)] bg-[var(--card-surface)] text-[var(--theme-ink)] hover:border-rose-400/70'
                          } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                        >
                          {mood === 'all' ? '✨ Tất cả' : mood}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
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
                className="arcade-btn-3d w-full py-3.5 sm:py-4 rounded-2xl text-white font-black text-sm sm:text-base shadow-lg shadow-rose-300/50 hover:brightness-105 active:scale-[0.99] transition disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-5 h-5 fill-white" />
                {snapshot.players.length < minPlayers
                  ? `Cần ít nhất ${minPlayers} người chơi để bắt đầu`
                  : tooManyPlayers
                  ? `Cần tối đa ${maxPlayers} người cho ${activeMeta.name}`
                  : `Bắt Đầu ${activeMeta.emoji} ${activeMeta.name}!`}
              </button>
            ) : (
              <div className="p-3.5 rounded-2xl bg-[var(--theme-bg)] border border-[var(--theme-border)] text-center text-xs sm:text-sm font-extrabold text-[var(--theme-ink)]">
                ⏳ Đang chờ chủ phòng nhấn Bắt Đầu {activeMeta.emoji} {activeMeta.name}...
              </div>
            )}
          </div>
        </div>

        {/* Right: Lobby Chat & Reactions */}
        <div className="sm:col-span-5 bg-[var(--card-surface)] rounded-3xl p-4 sm:p-5 border border-[var(--theme-border)] text-[var(--theme-ink)] shadow-md flex flex-col h-[360px] sm:h-[480px]">
          <h3 className="font-black text-sm sm:text-base text-[var(--theme-ink)] pb-2.5 border-b border-[var(--theme-border)]">
            💬 Trò chuyện trong phòng
          </h3>

          <div className="flex-1 overflow-y-auto py-3 space-y-2 pr-1">
            {snapshot.chat.map((msg) => (
              <div
                key={msg.id}
                className={
                  msg.system
                    ? 'text-center text-[11px] font-bold text-[var(--theme-muted-ink)] bg-[var(--theme-bg)] border border-[var(--theme-border)] py-1.5 px-3 rounded-xl'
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
                        : 'bg-[var(--theme-bg)] text-[var(--theme-ink)] border border-[var(--theme-border)] rounded-bl-sm'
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

          <div className="pt-2 border-t border-[var(--theme-border)] space-y-2">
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
                className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[var(--theme-bg)] border border-[var(--theme-border)] text-xs font-bold text-[var(--theme-ink)] placeholder:text-[var(--theme-muted-ink)] focus:outline-none focus:border-rose-400"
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
