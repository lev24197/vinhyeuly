import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  getGameMeta,
  type AirHockeyAction,
  type AirHockeyState,
  type AnyGameAction,
  type BaiCaoAction,
  type BaiCaoState,
  type BaiTanAction,
  type BaiTanState,
  type BattleshipAction,
  type BattleshipState,
  type CaroAction,
  type CaroState,
  type CatTeAction,
  type CatTeState,
  type Connect4Action,
  type Connect4State,
  type CoupleQuizAction,
  type CoupleQuizState,
  type DrawGuessAction,
  type DrawGuessState,
  type GameId,
  type LiengAction,
  type LiengState,
  type LudoAction,
  type LudoState,
  type MauBinhAction,
  type MauBinhState,
  type MemoryAction,
  type MemoryState,
  type MonopolyAction,
  type NoiTuAction,
  type NoiTuState,
  type PartialGameSettings,
  type PhomAction,
  type PhomState,
  type PlayerProfile,
  type PokerAction,
  type PokerState,
  type ReactionEmoji,
  type RoomSnapshot,
  type SamLocAction,
  type SamLocState,
  type TienLenAction,
  type TienLenState,
  type TransportMode,
  type UnoAction,
  type UnoState,
  type XiDachAction,
  type XiDachState,
  type XiToAction,
  type XiToState,
} from '@couple-games/shared';
import { Loader2 } from 'lucide-react';
import { CoupleDareWheelModal } from './components/CoupleDareWheelModal';
import { HubPage } from './components/HubPage';
import { LandscapeGuard } from './components/LandscapeGuard';
import { LobbyModal } from './components/LobbyModal';
import { ScoreboardModal } from './components/ScoreboardModal';
import { RoomLobbyView } from './components/monopoly/RoomLobbyView';
import { LocalTransport } from './transport/localTransport';
import { PeerJSTransport } from './transport/peerTransport';
import { SocketIOTransport } from './transport/socketTransport';
import type { ConnectionStatus, GameTransport } from './transport/types';
import {
  loadScoreboard,
  recordMatchResult,
  type ScoreboardData,
} from './utils/scoreboard';
import { soundManager } from './utils/sound';
import {
  clearInviteQueryFromUrl,
  getOrCreatePlayerToken,
  loadProfile,
  parseInviteFromUrl,
  saveProfile,
} from './utils/storage';
import {
  applyThemeToDocument,
  loadThemeId,
  saveThemeId,
  type CoupleThemeId,
} from './utils/themes';

const MonopolyGame = lazy(() =>
  import('./components/monopoly/MonopolyGame').then((m) => ({ default: m.MonopolyGame }))
);
const CaroGame = lazy(() =>
  import('./components/caro/CaroGame').then((m) => ({ default: m.CaroGame }))
);
const TienLenGame = lazy(() =>
  import('./components/tienlen/TienLenGame').then((m) => ({ default: m.TienLenGame }))
);
const LudoGame = lazy(() =>
  import('./components/ludo/LudoGame').then((m) => ({ default: m.LudoGame }))
);
const DrawGuessGame = lazy(() =>
  import('./components/drawguess/DrawGuessGame').then((m) => ({ default: m.DrawGuessGame }))
);
const LiengGame = lazy(() =>
  import('./components/lieng/LiengGame').then((m) => ({ default: m.LiengGame }))
);
const PhomGame = lazy(() =>
  import('./components/phom/PhomGame').then((m) => ({ default: m.PhomGame }))
);
const XiDachGame = lazy(() =>
  import('./components/xidach/XiDachGame').then((m) => ({ default: m.XiDachGame }))
);
const UnoGame = lazy(() =>
  import('./components/uno/UnoGame').then((m) => ({ default: m.UnoGame }))
);
const BattleshipGame = lazy(() =>
  import('./components/battleship/BattleshipGame').then((m) => ({ default: m.BattleshipGame }))
);
const CoupleQuizGame = lazy(() =>
  import('./components/couplequiz/CoupleQuizGame').then((m) => ({ default: m.CoupleQuizGame }))
);
const MemoryGame = lazy(() =>
  import('./components/memory/MemoryGame').then((m) => ({ default: m.MemoryGame }))
);
const Connect4Game = lazy(() =>
  import('./components/connect4/Connect4Game').then((m) => ({ default: m.Connect4Game }))
);
const AirHockeyGame = lazy(() =>
  import('./components/airhockey/AirHockeyGame').then((m) => ({ default: m.AirHockeyGame }))
);
const SamLocGame = lazy(() =>
  import('./components/samloc/SamLocGame').then((m) => ({ default: m.SamLocGame }))
);
const NoiTuGame = lazy(() =>
  import('./components/noitu/NoiTuGame').then((m) => ({ default: m.NoiTuGame }))
);
const MauBinhGame = lazy(() =>
  import('./components/maubinh/MauBinhGame').then((m) => ({ default: m.MauBinhGame }))
);
const PokerGame = lazy(() =>
  import('./components/poker/PokerGame').then((m) => ({ default: m.PokerGame }))
);
const BaiCaoGame = lazy(() =>
  import('./components/baicao/BaiCaoGame').then((m) => ({ default: m.BaiCaoGame }))
);
const CatTeGame = lazy(() =>
  import('./components/catte/CatTeGame').then((m) => ({ default: m.CatTeGame }))
);
const XiToGame = lazy(() =>
  import('./components/xito/XiToGame').then((m) => ({ default: m.XiToGame }))
);
const BaiTanGame = lazy(() =>
  import('./components/baitan/BaiTanGame').then((m) => ({ default: m.BaiTanGame }))
);

const TERMINAL_PHASES = new Set(['game_over', 'round_over', 'hand_over', 'showdown']);

function GameLoadingScreen({ gameId }: { gameId: GameId }) {
  const meta = getGameMeta(gameId);
  return (
    <div className="h-[100dvh] w-full flex flex-col items-center justify-center gap-3 p-6 text-center">
      <div
        className="w-16 h-16 rounded-3xl flex items-center justify-center text-3xl shadow-xl text-white animate-bounce"
        style={{
          backgroundImage: `linear-gradient(135deg, ${meta.accentFrom}, ${meta.accentTo})`,
        }}
      >
        {meta.emoji}
      </div>
      <div className="font-black text-lg">Đang mở {meta.name}...</div>
      <div className="inline-flex items-center gap-2 text-xs font-bold text-rose-500">
        <Loader2 className="w-4 h-4 animate-spin" />
        Đang chuẩn bị bàn chơi cho hai đứa 💕
      </div>
    </div>
  );
}

export function App() {
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [soundEnabled, setSoundEnabled] = useState(() => soundManager.isEnabled());
  const [musicEnabled, setMusicEnabled] = useState(() => soundManager.isMusicEnabled());
  const [themeId, setThemeId] = useState<CoupleThemeId>(() => loadThemeId());
  const [scoreboardData, setScoreboardData] = useState<ScoreboardData>(() => loadScoreboard());
  const [showScoreboard, setShowScoreboard] = useState(false);
  const [dareWheelState, setDareWheelState] = useState<{
    open: boolean;
    winnerName?: string;
    loserName?: string;
  }>({ open: false });
  const [serverAvailable, setServerAvailable] = useState(false);

  const [modalState, setModalState] = useState<{
    open: boolean;
    tab: 'create' | 'join';
    mode: TransportMode;
    gameId: GameId;
    roomCode?: string;
    serverUrl?: string;
  }>({
    open: false,
    tab: 'create',
    mode: 'p2p',
    gameId: 'monopoly',
  });

  const transportRef = useRef<GameTransport | null>(null);
  const unsubsRef = useRef<Array<() => void>>([]);
  const recordedMatchKeysRef = useRef<Set<string>>(new Set());
  const [activeMode, setActiveMode] = useState<TransportMode>('p2p');
  const [activeServerUrl, setActiveServerUrl] = useState<string | undefined>(undefined);
  const [myPlayerId, setMyPlayerId] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('idle');

  // Apply persisted Couple Theme on mount & whenever changed
  useEffect(() => {
    applyThemeToDocument(themeId);
  }, [themeId]);

  // Detect whether Socket.IO server is available on same origin & parse invite link
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1600);

    fetch('./api/health', { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.ok) {
          setServerAvailable(true);
        }
      })
      .catch(() => {
        // Expected on GitHub Pages static host
      })
      .finally(() => clearTimeout(timer));

    const invite = parseInviteFromUrl();
    if (invite.roomCode) {
      setModalState({
        open: true,
        tab: 'join',
        mode: invite.mode ?? 'p2p',
        gameId: 'monopoly',
        roomCode: invite.roomCode,
        serverUrl: invite.serverUrl ?? undefined,
      });
    }
  }, []);

  // Derive terminal match info for post-game Couple Dare Wheel & Scoreboard
  const terminalMatchInfo = useMemo(() => {
    if (!snapshot || !snapshot.gameState || typeof snapshot.gameState !== 'object') return null;
    const gs = snapshot.gameState as Record<string, unknown>;
    const phase = typeof gs.phase === 'string' ? gs.phase : '';
    if (!TERMINAL_PHASES.has(phase)) return null;

    const winnerId =
      typeof gs.winnerId === 'string' && gs.winnerId.length > 0 ? gs.winnerId : null;
    const winnerPlayer = winnerId
      ? snapshot.players.find((p) => p.id === winnerId) ??
        (Array.isArray(gs.players)
          ? (gs.players as Array<{ id?: string; name?: string; avatarId?: string }>).find(
              (p) => p.id === winnerId
            )
          : undefined)
      : undefined;
    const loserPlayer =
      winnerId && snapshot.players.length === 2
        ? snapshot.players.find((p) => p.id !== winnerId)
        : undefined;

    return {
      phase,
      winnerId,
      winnerName: winnerPlayer?.name,
      winnerAvatarId: winnerPlayer?.avatarId ?? 'bear',
      loserName: loserPlayer?.name,
    };
  }, [snapshot]);

  // Automatically record finished games/hands into the Couple Scoreboard (deduplicated by matchKey)
  useEffect(() => {
    if (!snapshot || !snapshot.gameState || !terminalMatchInfo?.winnerId) return;
    const gs = snapshot.gameState as Record<string, unknown>;
    const winnerId = terminalMatchInfo.winnerId;

    const seqNum =
      typeof gs.handNumber === 'number'
        ? gs.handNumber
        : typeof gs.round === 'number'
        ? gs.round
        : Array.isArray(gs.usedQuestionIds)
        ? gs.usedQuestionIds.length
        : 1;
    const matchKey = `${snapshot.roomCode}:${snapshot.gameId}:${seqNum}:${winnerId}`;
    if (recordedMatchKeysRef.current.has(matchKey)) return;
    recordedMatchKeysRef.current.add(matchKey);

    const winnerName = terminalMatchInfo.winnerName ?? 'Người chiến thắng';
    const winnerAvatarId = terminalMatchInfo.winnerAvatarId;
    const meta = getGameMeta(snapshot.gameId);
    const summary =
      typeof gs.winReason === 'string' && gs.winReason.trim()
        ? gs.winReason.trim()
        : `${winnerName} giành chiến thắng ${meta.name}!`;

    const updated = recordMatchResult({
      matchKey,
      gameId: snapshot.gameId,
      gameName: meta.name,
      winnerName,
      winnerAvatarId,
      participants: snapshot.players.map((p) => ({
        name: p.name,
        avatarId: p.avatarId,
        isBot: p.isBot,
      })),
      summary,
    });
    setScoreboardData(updated);
  }, [snapshot, terminalMatchInfo]);

  const cleanupTransport = () => {
    unsubsRef.current.forEach((u) => u());
    unsubsRef.current = [];
    transportRef.current?.leaveRoom();
    transportRef.current = null;
  };

  useEffect(() => {
    return () => cleanupTransport();
  }, []);

  const handleUpdateProfile = (next: PlayerProfile) => {
    setProfile(next);
    saveProfile(next);
  };

  const handleSelectTheme = (nextTheme: CoupleThemeId) => {
    setThemeId(nextTheme);
    saveThemeId(nextTheme);
    applyThemeToDocument(nextTheme);
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    soundManager.setEnabled(next);
  };

  const handleToggleMusic = () => {
    const next = !musicEnabled;
    setMusicEnabled(next);
    soundManager.setMusicEnabled(next);
    if (next && !soundEnabled) {
      setSoundEnabled(true);
      soundManager.setEnabled(true);
    }
  };

  const buildTransport = (mode: TransportMode, customServerUrl?: string): GameTransport => {
    const token = getOrCreatePlayerToken();
    if (mode === 'local') return new LocalTransport();
    if (mode === 'socket') return new SocketIOTransport(token, customServerUrl);
    return new PeerJSTransport(token);
  };

  const attachTransport = (transport: GameTransport) => {
    transportRef.current = transport;
    const u1 = transport.onSnapshot((snap) => setSnapshot(snap));
    const u2 = transport.onStatus((status) => setConnectionStatus(status));
    unsubsRef.current = [u1, u2];
  };

  const handleCreateRoom = async (
    mode: TransportMode,
    customServerUrl?: string,
    overrideProfile?: PlayerProfile,
    gameId: GameId = 'monopoly'
  ) => {
    cleanupTransport();
    const transport = buildTransport(mode, customServerUrl);
    attachTransport(transport);
    try {
      const session = await transport.createRoom(overrideProfile ?? profile, undefined, gameId);
      setActiveMode(mode);
      setActiveServerUrl(customServerUrl);
      setMyPlayerId(session.playerId);
      setSnapshot(session.snapshot);
      setModalState((prev) => ({ ...prev, open: false }));
      clearInviteQueryFromUrl();
    } catch (err) {
      cleanupTransport();
      throw err;
    }
  };

  const handleJoinRoom = async (
    mode: TransportMode,
    roomCode: string,
    customServerUrl?: string,
    overrideProfile?: PlayerProfile
  ) => {
    cleanupTransport();
    const transport = buildTransport(mode, customServerUrl);
    attachTransport(transport);
    try {
      const session = await transport.joinRoom(roomCode, overrideProfile ?? profile);
      setActiveMode(mode);
      setActiveServerUrl(customServerUrl);
      setMyPlayerId(session.playerId);
      setSnapshot(session.snapshot);
      setModalState((prev) => ({ ...prev, open: false }));
      clearInviteQueryFromUrl();
    } catch (err) {
      cleanupTransport();
      throw err;
    }
  };

  const handleLeaveRoom = () => {
    cleanupTransport();
    setSnapshot(null);
    setMyPlayerId(null);
    setConnectionStatus('idle');
    clearInviteQueryFromUrl();
  };

  const defaultMode: TransportMode = serverAvailable ? 'socket' : 'p2p';

  const renderActiveGame = (snap: RoomSnapshot, playerId: string, t: GameTransport) => {
    const commonProps = {
      snapshot: snap,
      myPlayerId: playerId,
      mode: activeMode,
      connectionStatus,
      customServerUrl: activeServerUrl,
      soundEnabled,
      onToggleSound: handleToggleSound,
      onSendChat: (text: string) => t.sendChat(text),
      onSendReaction: (emoji: ReactionEmoji) => t.sendReaction(emoji),
      onBackToLobby: () => t.backToLobby(),
      onLeave: handleLeaveRoom,
    };

    switch (snap.gameId) {
      case 'monopoly':
        return (
          <MonopolyGame
            {...commonProps}
            onAction={(action: MonopolyAction) => t.sendAction(action)}
          />
        );
      case 'caro':
        return (
          <CaroGame
            {...commonProps}
            state={snap.gameState as CaroState}
            onAction={(action: CaroAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'tienlen':
        return (
          <TienLenGame
            {...commonProps}
            state={snap.gameState as TienLenState}
            onAction={(action: TienLenAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'ludo':
        return (
          <LudoGame
            {...commonProps}
            state={snap.gameState as LudoState}
            onAction={(action: LudoAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'drawguess':
        return (
          <DrawGuessGame
            {...commonProps}
            state={snap.gameState as DrawGuessState}
            onAction={(action: DrawGuessAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'lieng':
        return (
          <LiengGame
            {...commonProps}
            state={snap.gameState as LiengState}
            onAction={(action: LiengAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'phom':
        return (
          <PhomGame
            {...commonProps}
            state={snap.gameState as PhomState}
            onAction={(action: PhomAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'xidach':
        return (
          <XiDachGame
            {...commonProps}
            state={snap.gameState as XiDachState}
            onAction={(action: XiDachAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'uno':
        return (
          <UnoGame
            {...commonProps}
            state={snap.gameState as UnoState}
            onAction={(action: UnoAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'battleship':
        return (
          <BattleshipGame
            {...commonProps}
            state={snap.gameState as BattleshipState}
            onAction={(action: BattleshipAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'couplequiz':
        return (
          <CoupleQuizGame
            {...commonProps}
            state={snap.gameState as CoupleQuizState}
            onAction={(action: CoupleQuizAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'memory':
        return (
          <MemoryGame
            {...commonProps}
            state={snap.gameState as MemoryState}
            onAction={(action: MemoryAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'connect4':
        return (
          <Connect4Game
            {...commonProps}
            state={snap.gameState as Connect4State}
            onAction={(action: Connect4Action) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'airhockey':
        return (
          <AirHockeyGame
            {...commonProps}
            state={snap.gameState as AirHockeyState}
            onAction={(action: AirHockeyAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'samloc':
        return (
          <SamLocGame
            {...commonProps}
            state={snap.gameState as SamLocState}
            onAction={(action: SamLocAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'noitu':
        return (
          <NoiTuGame
            {...commonProps}
            state={snap.gameState as NoiTuState}
            onAction={(action: NoiTuAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'maubinh':
        return (
          <MauBinhGame
            {...commonProps}
            state={snap.gameState as MauBinhState}
            onAction={(action: MauBinhAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'poker':
        return (
          <PokerGame
            {...commonProps}
            state={snap.gameState as PokerState}
            onAction={(action: PokerAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'baicao':
        return (
          <BaiCaoGame
            {...commonProps}
            state={snap.gameState as BaiCaoState}
            onAction={(action: BaiCaoAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'catte':
        return (
          <CatTeGame
            {...commonProps}
            state={snap.gameState as CatTeState}
            onAction={(action: CatTeAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'xito':
        return (
          <XiToGame
            {...commonProps}
            state={snap.gameState as XiToState}
            onAction={(action: XiToAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'baitan':
        return (
          <BaiTanGame
            {...commonProps}
            state={snap.gameState as BaiTanState}
            onAction={(action: BaiTanAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      default: {
        const meta = getGameMeta(snap.gameId);
        return (
          <div className="h-[100dvh] w-full flex flex-col items-center justify-center gap-4 p-6 text-center">
            <div className="text-5xl">{meta.emoji}</div>
            <h2 className="font-black text-xl">
              {meta.name} đang được cập nhật giao diện
            </h2>
            <div className="flex gap-3">
              {snap.hostId === playerId && (
                <button
                  type="button"
                  onClick={() => {
                    void t.backToLobby();
                  }}
                  className="px-4 py-2.5 rounded-2xl bg-rose-500 text-white font-extrabold text-sm cursor-pointer"
                >
                  Quay lại sảnh chờ
                </button>
              )}
              <button
                type="button"
                onClick={handleLeaveRoom}
                className="px-4 py-2.5 rounded-2xl bg-white border border-rose-200 text-rose-600 font-extrabold text-sm cursor-pointer"
              >
                Về trang chính
              </button>
            </div>
          </div>
        );
      }
    }
  };

  const dareWheelModal = (
    <CoupleDareWheelModal
      open={dareWheelState.open}
      onClose={() => setDareWheelState({ open: false })}
      winnerName={dareWheelState.winnerName}
      loserName={dareWheelState.loserName}
    />
  );

  if (snapshot && myPlayerId && transportRef.current) {
    const t = transportRef.current;

    if (snapshot.status === 'lobby' || !snapshot.gameState) {
      return (
        <>
          <LandscapeGuard />
          <RoomLobbyView
            snapshot={snapshot}
            myPlayerId={myPlayerId}
            mode={activeMode}
            customServerUrl={activeServerUrl}
            onUpdateSettings={(s: PartialGameSettings) => t.updateSettings(s)}
            onSwitchGame={(gameId: GameId) => t.switchGame(gameId)}
            onAddBot={() => t.addBot()}
            onRemoveBot={(id) => t.removeBot(id)}
            onAddLocalHuman={t.addLocalHuman ? (p) => t.addLocalHuman!(p) : undefined}
            onStartGame={() => t.startGame()}
            onSendChat={(text) => t.sendChat(text)}
            onSendReaction={(emoji: ReactionEmoji) => t.sendReaction(emoji)}
            onLeave={handleLeaveRoom}
          />
          {dareWheelModal}
        </>
      );
    }

    return (
      <>
        <LandscapeGuard />
        <Suspense fallback={<GameLoadingScreen gameId={snapshot.gameId} />}>
          {renderActiveGame(snapshot, myPlayerId, t)}
        </Suspense>

        {/* Post-game floating Couple Dare Wheel pill (appears when any of the 22 games finishes) */}
        {terminalMatchInfo && !dareWheelState.open && (
          <button
            type="button"
            onClick={() =>
              setDareWheelState({
                open: true,
                winnerName: terminalMatchInfo.winnerName,
                loserName: terminalMatchInfo.loserName,
              })
            }
            className="fixed bottom-12 right-3 sm:bottom-14 z-40 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-gradient-to-r from-[#FF6B8B] via-[#FF8E72] to-[#F59E0B] text-white font-black text-xs shadow-xl shadow-rose-400/50 border-2 border-white/80 hover:scale-105 active:scale-95 transition cursor-pointer animate-pop-in"
          >
            <span className="text-sm leading-none">🎡</span>
            <span>Quay Hình Phạt Vui!</span>
          </button>
        )}

        {dareWheelModal}
      </>
    );
  }

  return (
    <>
      <LandscapeGuard />
      <HubPage
        profile={profile}
        onUpdateProfile={handleUpdateProfile}
        onOpenCreate={(gameId = 'monopoly') =>
          setModalState({ open: true, tab: 'create', mode: defaultMode, gameId })
        }
        onOpenJoin={() =>
          setModalState({ open: true, tab: 'join', mode: defaultMode, gameId: 'monopoly' })
        }
        onStartLocalQuick={(gameId = 'monopoly') => {
          void handleCreateRoom('local', undefined, undefined, gameId);
        }}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        musicEnabled={musicEnabled}
        onToggleMusic={handleToggleMusic}
        themeId={themeId}
        onSelectTheme={handleSelectTheme}
        onOpenScoreboard={() => setShowScoreboard(true)}
        onOpenDareWheel={() => setDareWheelState({ open: true })}
        totalMatchesRecorded={scoreboardData.matches.length}
        serverAvailable={serverAvailable}
      />

      {modalState.open && (
        <LobbyModal
          initialTab={modalState.tab}
          initialMode={modalState.mode}
          initialGameId={modalState.gameId}
          initialRoomCode={modalState.roomCode}
          initialServerUrl={modalState.serverUrl}
          serverAvailable={serverAvailable}
          profile={profile}
          onUpdateProfile={handleUpdateProfile}
          onClose={() => setModalState((prev) => ({ ...prev, open: false }))}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
        />
      )}

      {showScoreboard && (
        <ScoreboardModal
          open={showScoreboard}
          onClose={() => setShowScoreboard(false)}
          data={scoreboardData}
          onReset={() => setScoreboardData(loadScoreboard())}
        />
      )}

      {dareWheelModal}
    </>
  );
}

export default App;
