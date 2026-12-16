import { useEffect, useState } from 'react';
import { ALL_GAME_IDS, type GameId } from '@couple-games/shared';
import { recordTournamentWon } from './coupleProgress';

export const TOURNAMENT_STORAGE_KEY = 'gg2d_couple_tournament_v1';
const TOURNAMENT_CHANGE_EVENT = 'gg2d-tournament-change';

export type TournamentFormat = 'bo3' | 'bo5';
export type TournamentWinnerSide = 'p1' | 'p2' | 'draw';

export interface TournamentRound {
  roundNumber: number;
  gameId: GameId;
  winner: TournamentWinnerSide | null;
  completedAt: number | null;
}

export interface TournamentState {
  id: string;
  title: string;
  format: TournamentFormat;
  targetWins: number;
  gameIds: GameId[];
  player1Name: string;
  player2Name: string;
  rounds: TournamentRound[];
  p1Wins: number;
  p2Wins: number;
  stakeDare: string;
  status: 'active' | 'finished';
  champion: 'p1' | 'p2' | null;
  createdAt: number;
  finishedAt: number | null;
}

export interface CreateTournamentInput {
  format: TournamentFormat;
  gameIds: GameId[];
  player1Name: string;
  player2Name?: string;
  stakeDare?: string;
  title?: string;
}

export const TOURNAMENT_STAKE_PRESETS: readonly string[] = [
  'Người thua khao trà sữa full topping 🍹',
  'Người thua massage vai 10 phút 💆',
  'Người thua rửa bát tối nay 🍽️',
  'Người thua hát 1 bài tặng đối phương 🎤',
  'Người thua bao vé xem phim cuối tuần 🍿',
] as const;

const FALLBACK_CUP_GAMES: readonly GameId[] = [
  'caro',
  'tienlen',
  'oanquan',
  'uno',
  'chess',
];

let memoryFallback: string | null = null;

function readStorage(): string | null {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(TOURNAMENT_STORAGE_KEY);
    }
  } catch {
    // fallback below
  }
  return memoryFallback;
}

function writeStorage(raw: string | null): void {
  memoryFallback = raw;
  try {
    if (typeof localStorage !== 'undefined') {
      if (raw === null) {
        localStorage.removeItem(TOURNAMENT_STORAGE_KEY);
      } else {
        localStorage.setItem(TOURNAMENT_STORAGE_KEY, raw);
      }
    }
  } catch {
    // ignore storage errors
  }
}

function broadcastChange(): void {
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent(TOURNAMENT_CHANGE_EVENT));
    }
  } catch {
    // ignore in non-browser environments
  }
}

function isKnownGameId(id: unknown): id is GameId {
  return typeof id === 'string' && (ALL_GAME_IDS as readonly string[]).includes(id);
}

export function getRequiredGamesCount(format: TournamentFormat): number {
  return format === 'bo5' ? 5 : 3;
}

export function getTargetWinsForFormat(format: TournamentFormat): number {
  return format === 'bo5' ? 3 : 2;
}

export function loadTournament(): TournamentState | null {
  const raw = readStorage();
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Partial<TournamentState>;
    if (
      !parsed ||
      typeof parsed.id !== 'string' ||
      (parsed.format !== 'bo3' && parsed.format !== 'bo5') ||
      !Array.isArray(parsed.gameIds) ||
      !Array.isArray(parsed.rounds)
    ) {
      return null;
    }

    const format: TournamentFormat = parsed.format;
    const targetWins = getTargetWinsForFormat(format);
    const validGameIds = parsed.gameIds.filter(isKnownGameId);
    if (validGameIds.length === 0) return null;

    const rounds: TournamentRound[] = parsed.rounds
      .filter((r) => r && isKnownGameId(r.gameId))
      .map((r, idx) => ({
        roundNumber: typeof r.roundNumber === 'number' ? r.roundNumber : idx + 1,
        gameId: r.gameId,
        winner: r.winner === 'p1' || r.winner === 'p2' || r.winner === 'draw' ? r.winner : null,
        completedAt: typeof r.completedAt === 'number' ? r.completedAt : null,
      }));

    let p1Wins = 0;
    let p2Wins = 0;
    for (const r of rounds) {
      if (r.winner === 'p1') p1Wins += 1;
      if (r.winner === 'p2') p2Wins += 1;
    }

    const champion: 'p1' | 'p2' | null =
      p1Wins >= targetWins ? 'p1' : p2Wins >= targetWins ? 'p2' : null;

    return {
      id: parsed.id,
      title:
        typeof parsed.title === 'string' && parsed.title.trim()
          ? parsed.title.trim()
          : `Cúp Hai Đứa ${format.toUpperCase()}`,
      format,
      targetWins,
      gameIds: validGameIds,
      player1Name:
        typeof parsed.player1Name === 'string' && parsed.player1Name.trim()
          ? parsed.player1Name.trim()
          : 'Bạn',
      player2Name:
        typeof parsed.player2Name === 'string' && parsed.player2Name.trim()
          ? parsed.player2Name.trim()
          : 'Người thương / Bot',
      rounds,
      p1Wins,
      p2Wins,
      stakeDare:
        typeof parsed.stakeDare === 'string' && parsed.stakeDare.trim()
          ? parsed.stakeDare.trim()
          : TOURNAMENT_STAKE_PRESETS[0],
      status: champion ? 'finished' : 'active',
      champion,
      createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : Date.now(),
      finishedAt: typeof parsed.finishedAt === 'number' ? parsed.finishedAt : null,
    };
  } catch {
    return null;
  }
}

function saveTournament(state: TournamentState): void {
  writeStorage(JSON.stringify(state));
  broadcastChange();
}

export function createTournament(input: CreateTournamentInput): TournamentState {
  const format: TournamentFormat = input.format === 'bo5' ? 'bo5' : 'bo3';
  const requiredCount = getRequiredGamesCount(format);
  const targetWins = getTargetWinsForFormat(format);

  // Deduplicate selected games & top up cleanly if fewer than required
  const selected: GameId[] = [];
  for (const g of input.gameIds) {
    if (isKnownGameId(g) && !selected.includes(g)) {
      selected.push(g);
    }
    if (selected.length >= requiredCount) break;
  }
  for (const fallback of FALLBACK_CUP_GAMES) {
    if (selected.length >= requiredCount) break;
    if (!selected.includes(fallback)) {
      selected.push(fallback);
    }
  }

  const now = Date.now();
  const rounds: TournamentRound[] = selected.map((gameId, idx) => ({
    roundNumber: idx + 1,
    gameId,
    winner: null,
    completedAt: null,
  }));

  const p1 = input.player1Name.trim() || 'Bạn';
  const p2 = input.player2Name?.trim() || 'Người thương / Bot';
  const stake = input.stakeDare?.trim() || TOURNAMENT_STAKE_PRESETS[0];
  const title =
    input.title?.trim() ||
    (format === 'bo5' ? 'Cúp Hai Đứa BO5 (Chạm 3)' : 'Cúp Hai Đứa BO3 (Chạm 2)');

  const state: TournamentState = {
    id: `cup_${now.toString(36)}_${Math.floor(Math.random() * 10_000).toString(36)}`,
    title,
    format,
    targetWins,
    gameIds: selected,
    player1Name: p1,
    player2Name: p2,
    rounds,
    p1Wins: 0,
    p2Wins: 0,
    stakeDare: stake,
    status: 'active',
    champion: null,
    createdAt: now,
    finishedAt: null,
  };

  saveTournament(state);
  return state;
}

export function getNextTournamentGameId(t: TournamentState | null): GameId | null {
  if (!t || t.status !== 'active') return null;
  const pending = t.rounds.find((r) => r.winner === null);
  return pending ? pending.gameId : null;
}

export function getTournamentSummaryLabel(t: TournamentState | null): string | null {
  if (!t) return null;
  if (t.status === 'finished') {
    const champName = t.champion === 'p1' ? t.player1Name : t.player2Name;
    return `🏆 ${champName} (${t.p1Wins}-${t.p2Wins})`;
  }
  return `${t.format.toUpperCase()} · ${t.p1Wins}-${t.p2Wins}`;
}

export function recordTournamentRoundResult(
  gameId: GameId,
  winnerSide: TournamentWinnerSide
): TournamentState | null {
  const current = loadTournament();
  if (!current || current.status !== 'active') return current;

  // Match the next pending round if it matches gameId, otherwise first pending round with gameId
  let targetIdx = current.rounds.findIndex((r) => r.winner === null);
  if (targetIdx === -1) return current;

  if (current.rounds[targetIdx].gameId !== gameId) {
    const altIdx = current.rounds.findIndex((r) => r.winner === null && r.gameId === gameId);
    if (altIdx === -1) {
      // Unrelated casual match — do not overwrite active tournament round
      return current;
    }
    targetIdx = altIdx;
  }

  const now = Date.now();
  const updatedRounds: TournamentRound[] = current.rounds.map((r, idx) =>
    idx === targetIdx ? { ...r, winner: winnerSide, completedAt: now } : { ...r }
  );

  let p1Wins = 0;
  let p2Wins = 0;
  for (const r of updatedRounds) {
    if (r.winner === 'p1') p1Wins += 1;
    if (r.winner === 'p2') p2Wins += 1;
  }

  const champion: 'p1' | 'p2' | null =
    p1Wins >= current.targetWins ? 'p1' : p2Wins >= current.targetWins ? 'p2' : null;
  const status: 'active' | 'finished' = champion ? 'finished' : 'active';

  // If all scheduled rounds finished without a clinch (due to draws), append a sudden-death decider round
  if (status === 'active' && !updatedRounds.some((r) => r.winner === null)) {
    const nextGame = current.gameIds[updatedRounds.length % current.gameIds.length] ?? gameId;
    updatedRounds.push({
      roundNumber: updatedRounds.length + 1,
      gameId: nextGame,
      winner: null,
      completedAt: null,
    });
  }

  const next: TournamentState = {
    ...current,
    rounds: updatedRounds,
    p1Wins,
    p2Wins,
    status,
    champion,
    finishedAt: champion ? now : null,
  };

  saveTournament(next);

  if (champion === 'p1') {
    recordTournamentWon();
  }

  return next;
}

export function clearTournament(): void {
  writeStorage(null);
  broadcastChange();
}

export function useTournament(): TournamentState | null {
  const [cup, setCup] = useState<TournamentState | null>(() => loadTournament());

  useEffect(() => {
    const sync = () => setCup(loadTournament());
    window.addEventListener(TOURNAMENT_CHANGE_EVENT, sync);
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === TOURNAMENT_STORAGE_KEY) {
        sync();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(TOURNAMENT_CHANGE_EVENT, sync);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  return cup;
}
