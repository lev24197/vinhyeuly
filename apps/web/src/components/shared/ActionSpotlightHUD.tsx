import { useEffect, useMemo, useRef, useState } from 'react';
import {
  getAvatarById,
  getPendingBotPlayerId,
  isGameOver,
  type AnyGameState,
  type GameId,
  type RoomPlayer,
} from '@couple-games/shared';
import { getPaceMultiplier } from '../../utils/gamePace';

export interface ActionSpotlightHUDProps {
  gameId: GameId;
  state: AnyGameState | null;
  players: RoomPlayer[];
  myPlayerId: string;
}

interface ExtractedSignals {
  lastEventSig: string;
  lastEventText: string;
  lastEventActorId: string | null;
  logSig: string;
  logMsg: string;
  logActorId: string | null;
  logEmoji: string | null;
  lastMoveSig: string;
  lastMoveActorId: string | null;
  lastMoveRow: number | null;
  lastMoveCol: number | null;
}

interface SpotlightToast {
  uid: number;
  text: string;
  actorName: string | null;
  avatarEmoji: string;
  isBotActor: boolean;
}

function getNewestLogEntry(logs: unknown): Record<string, unknown> | null {
  if (!Array.isArray(logs) || logs.length === 0) return null;
  const first = logs[0] as Record<string, unknown> | undefined;
  const last = logs[logs.length - 1] as Record<string, unknown> | undefined;
  if (!first || typeof first !== 'object') return null;
  if (last && typeof last === 'object' && last !== first) {
    const firstTs = typeof first.timestamp === 'number' ? first.timestamp : null;
    const lastTs = typeof last.timestamp === 'number' ? last.timestamp : null;
    if (firstTs !== null && lastTs !== null && lastTs > firstTs) {
      return last;
    }
  }
  return first;
}

function extractSignals(state: AnyGameState | null): ExtractedSignals | null {
  if (!state || typeof state !== 'object') return null;

  const newestLog = getNewestLogEntry(state.logs);
  const logId = typeof newestLog?.id === 'string' ? newestLog.id : '';
  const logMsg =
    typeof newestLog?.message === 'string'
      ? newestLog.message.trim()
      : typeof newestLog?.text === 'string'
        ? newestLog.text.trim()
        : '';
  const logActorId = typeof newestLog?.playerId === 'string' ? newestLog.playerId : null;
  const logEmoji = typeof newestLog?.emoji === 'string' ? newestLog.emoji : null;

  const rawLastEvent = state.lastEvent;
  let lastEventText = '';
  let lastEventActorId: string | null = null;
  if (typeof rawLastEvent === 'string') {
    lastEventText = rawLastEvent.trim();
  } else if (rawLastEvent && typeof rawLastEvent === 'object') {
    const ev = rawLastEvent as Record<string, unknown>;
    if (typeof ev.text === 'string') lastEventText = ev.text.trim();
    else if (typeof ev.message === 'string') lastEventText = ev.message.trim();
    if (typeof ev.playerId === 'string') lastEventActorId = ev.playerId;
    else if (typeof ev.actorId === 'string') lastEventActorId = ev.actorId;
  }

  const turnSignal =
    typeof state.turnCount === 'number'
      ? state.turnCount
      : typeof state.moveCount === 'number'
        ? state.moveCount
        : typeof state.turnNumber === 'number'
          ? state.turnNumber
          : typeof state.roundNumber === 'number'
            ? state.roundNumber
            : typeof state.round === 'number'
              ? state.round
              : '';

  const lm =
    state.lastMove && typeof state.lastMove === 'object'
      ? (state.lastMove as Record<string, unknown>)
      : null;
  const lastMoveRow =
    typeof lm?.row === 'number' ? lm.row : typeof lm?.r === 'number' ? lm.r : null;
  const lastMoveCol =
    typeof lm?.col === 'number' ? lm.col : typeof lm?.c === 'number' ? lm.c : null;
  const lastMoveActorId =
    typeof lm?.playerId === 'string'
      ? lm.playerId
      : typeof state.lastPlayedBy === 'string'
        ? state.lastPlayedBy
        : null;

  const lastEventSig = lastEventText ? `${lastEventText}::${turnSignal}` : '';
  const logSig = logId || logMsg ? `${logId}::${logMsg}` : '';
  const lastMoveSig =
    lastMoveRow !== null && lastMoveCol !== null
      ? `${lastMoveRow},${lastMoveCol},${lastMoveActorId ?? ''},${turnSignal}`
      : '';

  return {
    lastEventSig,
    lastEventText,
    lastEventActorId,
    logSig,
    logMsg,
    logActorId,
    logEmoji,
    lastMoveSig,
    lastMoveActorId,
    lastMoveRow,
    lastMoveCol,
  };
}

function findActorPlayer(
  players: RoomPlayer[],
  actorId: string | null,
  text: string,
): RoomPlayer | null {
  if (actorId) {
    const byId = players.find((p) => p.id === actorId);
    if (byId) return byId;
  }
  if (!text) return null;

  let best: RoomPlayer | null = null;
  let bestIdx = Number.POSITIVE_INFINITY;
  for (const player of players) {
    if (!player.name) continue;
    const idx = text.indexOf(player.name);
    if (idx === -1) continue;
    if (idx < bestIdx || (idx === bestIdx && best && player.name.length > best.name.length)) {
      best = player;
      bestIdx = idx;
    }
  }
  return best;
}

export function ActionSpotlightHUD({
  gameId,
  state,
  players,
  myPlayerId,
}: ActionSpotlightHUDProps) {
  const [toast, setToast] = useState<SpotlightToast | null>(null);
  const prevSignalsRef = useRef<{
    lastEventSig: string;
    logSig: string;
    lastMoveSig: string;
  } | null>(null);
  const prevGameIdRef = useRef<GameId>(gameId);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastUidRef = useRef(0);

  // O(1) live pending Bot detection across all 100 games (never invokes heavy Bot AI during render!)
  const botThinkingInfo = useMemo(() => {
    if (!state) return null;
    try {
      if (isGameOver(gameId, state)) return null;
      // Skip Memory mismatch-cleanup pause so flip visibility window isn't labeled as Bot thinking
      if (gameId === 'memory' && state.phase === 'resolving_mismatch') return null;

      const botId = getPendingBotPlayerId(gameId, state);
      if (!botId) return null;

      const matched = players.find((p) => p.id === botId);
      if (matched && !matched.isBot) return null;
      const botPlayer = matched ?? players.find((p) => p.isBot) ?? null;
      if (!botPlayer) return null;

      return {
        name: botPlayer.name,
        avatarEmoji: getAvatarById(botPlayer.avatarId).emoji,
      };
    } catch {
      return null;
    }
  }, [gameId, state, players]);

  const signals = useMemo(() => extractSignals(state), [state]);

  // Clear pending timer on unmount
  useEffect(() => {
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, []);

  // Reset tracking cleanly when switching between the 100 games
  useEffect(() => {
    if (prevGameIdRef.current !== gameId) {
      prevGameIdRef.current = gameId;
      prevSignalsRef.current = null;
      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      setToast(null);
    }
  }, [gameId]);

  // Trigger animated move spotlight whenever a real move event arrives after mount
  useEffect(() => {
    if (!signals) return;

    const curSigs = {
      lastEventSig: signals.lastEventSig,
      logSig: signals.logSig,
      lastMoveSig: signals.lastMoveSig,
    };

    // Seed baseline on initial mount so opening a game never pops an intro toast immediately
    if (prevSignalsRef.current === null) {
      prevSignalsRef.current = curSigs;
      return;
    }

    const prev = prevSignalsRef.current;
    const lastEventChanged = Boolean(
      signals.lastEventSig && signals.lastEventSig !== prev.lastEventSig,
    );
    const logChanged = Boolean(signals.logSig && signals.logSig !== prev.logSig);
    const lastMoveChanged = Boolean(
      signals.lastMoveSig && signals.lastMoveSig !== prev.lastMoveSig,
    );

    prevSignalsRef.current = curSigs;
    if (!lastEventChanged && !logChanged && !lastMoveChanged) return;

    let text = '';
    let actorId: string | null = null;
    let fallbackEmoji: string | null = null;

    if (lastEventChanged) {
      text = signals.lastEventText;
      const syncedWithLog = signals.lastEventText === signals.logMsg;
      actorId =
        signals.lastEventActorId ??
        signals.lastMoveActorId ??
        (syncedWithLog ? signals.logActorId : null);
      fallbackEmoji = syncedWithLog ? signals.logEmoji : null;
    } else if (logChanged) {
      text = signals.logMsg;
      actorId = signals.logActorId ?? signals.lastMoveActorId ?? null;
      fallbackEmoji = signals.logEmoji;
    } else if (
      lastMoveChanged &&
      signals.lastMoveRow !== null &&
      signals.lastMoveCol !== null
    ) {
      actorId = signals.lastMoveActorId;
      const moveActor = findActorPlayer(players, actorId, '');
      const actorName = moveActor?.name ?? 'Đối thủ';
      text = `${actorName} đánh ô (${signals.lastMoveRow + 1}, ${signals.lastMoveCol + 1})!`;
    }

    if (!text) return;

    const actor = findActorPlayer(players, actorId, text);
    const isMyOwnMove = Boolean(actor && actor.id === myPlayerId && !actor.isBot);

    // When the human just moved and Bot is immediately thinking, let the Bot Thinking Pill shine!
    if (isMyOwnMove && botThinkingInfo) {
      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      setToast(null);
      return;
    }

    const avatarEmoji = actor
      ? getAvatarById(actor.avatarId).emoji
      : fallbackEmoji ?? '✨';

    toastUidRef.current += 1;
    setToast({
      uid: toastUidRef.current,
      text,
      actorName: actor?.name ?? null,
      avatarEmoji,
      isBotActor: Boolean(actor?.isBot),
    });

    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
    }
    const baseMs = isMyOwnMove ? 1750 : 2400;
    const durationMs = Math.round(baseMs * getPaceMultiplier());
    hideTimerRef.current = setTimeout(() => {
      hideTimerRef.current = null;
      setToast(null);
    }, durationMs);
  }, [signals, players, myPlayerId, botThinkingInfo]);

  if (!toast && !botThinkingInfo) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      data-ui-slot="spotlight"
      data-ui-label="Thông Báo Bot"
      className="fixed top-[42px] left-1/2 -translate-x-1/2 z-30 pointer-events-none flex justify-center px-2 w-full max-w-[min(90vw,440px)]"
    >
      {toast ? (
        <div
          key={toast.uid}
          data-spotlight-mode="move"
          className={`anim-move-spotlight inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 shadow-xl border ${
            toast.isBotActor
              ? 'border-amber-300/60 bg-slate-950/95'
              : 'border-rose-300/50 bg-slate-950/94'
          } text-slate-50 max-w-full`}
        >
          <span
            aria-hidden="true"
            className="w-5 h-5 rounded-full bg-white/12 border border-white/20 flex items-center justify-center text-xs leading-none shrink-0"
          >
            {toast.avatarEmoji}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-extrabold leading-snug text-white line-clamp-2 break-words">
              {toast.text}
            </p>
          </div>
          {botThinkingInfo && (
            <span className="shrink-0 inline-flex items-center gap-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 px-1.5 py-0.5 text-[9px] font-black text-amber-200">
              <span>🤖</span>
              <span className="w-1 h-1 rounded-full bg-amber-300 animate-bounce [animation-delay:0ms]" />
              <span className="w-1 h-1 rounded-full bg-amber-300 animate-bounce [animation-delay:140ms]" />
              <span className="w-1 h-1 rounded-full bg-amber-300 animate-bounce [animation-delay:280ms]" />
            </span>
          )}
        </div>
      ) : botThinkingInfo ? (
        <div
          data-spotlight-mode="thinking"
          className="anim-move-spotlight inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 shadow-xl border border-amber-300/50 bg-slate-950/94 text-slate-50 max-w-full"
        >
          <span
            aria-hidden="true"
            className="w-5 h-5 rounded-full bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-xs leading-none shrink-0"
          >
            {botThinkingInfo.avatarEmoji}
          </span>
          <span className="text-[11px] font-extrabold text-amber-100 truncate">
            {botThinkingInfo.name} đang suy nghĩ
          </span>
          <span className="inline-flex items-center gap-1 shrink-0" aria-hidden="true">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-bounce [animation-delay:0ms]" />
            <span className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-bounce [animation-delay:150ms]" />
            <span className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-bounce [animation-delay:300ms]" />
          </span>
        </div>
      ) : null}
    </div>
  );
}
