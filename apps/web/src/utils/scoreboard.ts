export const SCOREBOARD_STORAGE_KEY = 'gg2d_couple_scoreboard_v1';
const MAX_STORED_MATCHES = 200;

export interface ScoreboardParticipant {
  name: string;
  avatarId: string;
  isBot: boolean;
}

export interface MatchRecordInput {
  matchKey: string;
  gameId: string;
  gameName: string;
  winnerName: string;
  winnerAvatarId: string;
  participants: ScoreboardParticipant[];
  summary: string;
  timestamp?: number;
}

export interface MatchRecord {
  matchKey: string;
  gameId: string;
  gameName: string;
  winnerName: string;
  winnerAvatarId: string;
  participants: ScoreboardParticipant[];
  summary: string;
  timestamp: number;
}

export interface ScoreboardData {
  version: 1;
  matches: MatchRecord[];
}

export interface PlayerScoreStats {
  key: string;
  name: string;
  avatarId: string;
  isBot: boolean;
  wins: number;
  gamesPlayed: number;
  winRate: number; // 0..100 integer percentage
  currentStreak: number;
  bestStreak: number;
}

export interface GamePlayStats {
  gameId: string;
  gameName: string;
  playCount: number;
  lastPlayedAt: number;
}

export interface HeadToHeadSummary {
  playerA: PlayerScoreStats;
  playerB: PlayerScoreStats;
  winsA: number;
  winsB: number;
  sharedMatches: number;
  isDirectShared: boolean;
}

export interface CoupleAchievement {
  id: string;
  emoji: string;
  title: string;
  description: string;
  unlocked: boolean;
}

export interface ScoreboardSummary {
  totalMatches: number;
  uniqueGamesPlayed: string[];
  players: PlayerScoreStats[];
  games: GamePlayStats[];
  mostPlayedGame: GamePlayStats | null;
  bestStreakOverall: number;
  headToHead: HeadToHeadSummary | null;
  achievements: CoupleAchievement[];
  unlockedAchievementCount: number;
  recentMatches: MatchRecord[];
}

// Fallback memory store when running in Node / environments without localStorage
let memoryStoragePayload: string | null = null;

function readRawStorage(): string | null {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(SCOREBOARD_STORAGE_KEY);
    }
    return memoryStoragePayload;
  } catch {
    return memoryStoragePayload;
  }
}

function writeRawStorage(value: string | null): void {
  memoryStoragePayload = value;
  try {
    if (typeof localStorage !== 'undefined') {
      if (value === null) {
        localStorage.removeItem(SCOREBOARD_STORAGE_KEY);
      } else {
        localStorage.setItem(SCOREBOARD_STORAGE_KEY, value);
      }
    }
  } catch {
    // ignore storage quota/privacy mode errors
  }
}

function createEmptyScoreboard(): ScoreboardData {
  return {
    version: 1,
    matches: [],
  };
}

function normalizePlayerKey(name: string): string {
  return name.trim().toLowerCase();
}

function normalizeGameId(gameId: string): string {
  const cleaned = gameId.trim().toLowerCase();
  if (cleaned === 'draw-guess') return 'drawguess';
  if (cleaned === 'couple-quiz') return 'couplequiz';
  if (cleaned === 'xi-dach') return 'xidach';
  if (cleaned === 'connect-4') return 'connect4';
  if (cleaned === 'air-hockey') return 'airhockey';
  if (cleaned === 'sam-loc') return 'samloc';
  if (cleaned === 'noi-tu') return 'noitu';
  if (cleaned === 'mau-binh') return 'maubinh';
  if (cleaned === 'bai-cao') return 'baicao';
  if (cleaned === 'cat-te') return 'catte';
  if (cleaned === 'xi-to') return 'xito';
  if (cleaned === 'bai-tan') return 'baitan';
  if (cleaned === 'tien-len-mb') return 'tienlenmb';
  if (cleaned === 'crazy-8') return 'crazy8';
  if (cleaned === 'card-war') return 'cardwar';
  if (cleaned === 'o-an-quan') return 'oanquan';
  if (cleaned === 'bau-cua') return 'baucua';
  if (cleaned === 'tai-xiu') return 'taixiu';
  if (cleaned === 'snakes-ladders') return 'snakesladders';
  if (cleaned === 'dots-boxes') return 'dotsboxes';
  if (cleaned === '2048') return 'game2048';
  if (cleaned === 'truth-or-dare') return 'truthordare';
  return cleaned;
}

export function loadScoreboard(): ScoreboardData {
  const raw = readRawStorage();
  if (!raw) return createEmptyScoreboard();

  try {
    const parsed = JSON.parse(raw) as Partial<ScoreboardData>;
    if (!parsed || !Array.isArray(parsed.matches)) {
      return createEmptyScoreboard();
    }
    const matches: MatchRecord[] = parsed.matches
      .filter(
        (m): m is MatchRecord =>
          Boolean(m) &&
          typeof m.matchKey === 'string' &&
          typeof m.gameId === 'string' &&
          typeof m.winnerName === 'string' &&
          Array.isArray(m.participants)
      )
      .slice(0, MAX_STORED_MATCHES);
    return {
      version: 1,
      matches,
    };
  } catch {
    return createEmptyScoreboard();
  }
}

function saveScoreboard(data: ScoreboardData): void {
  writeRawStorage(JSON.stringify(data));
}

/**
 * Records a completed match into the Couple Scoreboard, deduplicated by `matchKey`
 * so React re-renders or re-synced snapshots never double-count the same game.
 */
export function recordMatchResult(input: MatchRecordInput): ScoreboardData {
  const current = loadScoreboard();
  const key = input.matchKey.trim();
  if (!key) return current;

  if (current.matches.some((m) => m.matchKey === key)) {
    return current;
  }

  const record: MatchRecord = {
    matchKey: key,
    gameId: input.gameId.trim(),
    gameName: input.gameName.trim() || input.gameId,
    winnerName: input.winnerName.trim(),
    winnerAvatarId: input.winnerAvatarId || 'bear',
    participants: input.participants.map((p) => ({
      name: p.name.trim() || 'Người chơi',
      avatarId: p.avatarId || 'bear',
      isBot: Boolean(p.isBot),
    })),
    summary: input.summary.trim(),
    timestamp: typeof input.timestamp === 'number' ? input.timestamp : Date.now(),
  };

  const next: ScoreboardData = {
    version: 1,
    matches: [record, ...current.matches].slice(0, MAX_STORED_MATCHES),
  };

  saveScoreboard(next);
  return next;
}

export function resetScoreboard(): ScoreboardData {
  const empty = createEmptyScoreboard();
  writeRawStorage(null);
  return empty;
}

export function getScoreboardSummary(data: ScoreboardData): ScoreboardSummary {
  const matchesNewestFirst = [...data.matches].sort((a, b) => b.timestamp - a.timestamp);
  const chronological = [...matchesNewestFirst].reverse();

  const playerMap = new Map<string, PlayerScoreStats>();
  const gameMap = new Map<string, GamePlayStats>();
  const gamesWonSet = new Set<string>();
  const gamesPlayedSet = new Set<string>();

  for (const match of chronological) {
    const normGameId = normalizeGameId(match.gameId);
    gamesPlayedSet.add(normGameId);

    const existingGame = gameMap.get(normGameId);
    if (existingGame) {
      existingGame.playCount += 1;
      existingGame.lastPlayedAt = Math.max(existingGame.lastPlayedAt, match.timestamp);
      if (match.gameName) existingGame.gameName = match.gameName;
    } else {
      gameMap.set(normGameId, {
        gameId: normGameId,
        gameName: match.gameName || normGameId,
        playCount: 1,
        lastPlayedAt: match.timestamp,
      });
    }

    const winnerKey = normalizePlayerKey(match.winnerName);
    if (winnerKey) {
      gamesWonSet.add(normGameId);
    }

    // Deduplicate participants within the same match
    const matchParticipants = new Map<string, ScoreboardParticipant>();
    for (const p of match.participants) {
      const pKey = normalizePlayerKey(p.name);
      if (!pKey) continue;
      if (!matchParticipants.has(pKey)) {
        matchParticipants.set(pKey, p);
      }
    }
    if (winnerKey && !matchParticipants.has(winnerKey)) {
      matchParticipants.set(winnerKey, {
        name: match.winnerName,
        avatarId: match.winnerAvatarId,
        isBot: false,
      });
    }

    for (const [pKey, participant] of matchParticipants.entries()) {
      let stats = playerMap.get(pKey);
      if (!stats) {
        stats = {
          key: pKey,
          name: participant.name,
          avatarId: participant.avatarId,
          isBot: participant.isBot,
          wins: 0,
          gamesPlayed: 0,
          winRate: 0,
          currentStreak: 0,
          bestStreak: 0,
        };
        playerMap.set(pKey, stats);
      } else {
        stats.name = participant.name;
        stats.avatarId = participant.avatarId;
        if (!participant.isBot) {
          stats.isBot = false;
        }
      }

      stats.gamesPlayed += 1;
      if (pKey === winnerKey) {
        stats.wins += 1;
        stats.currentStreak += 1;
        if (stats.currentStreak > stats.bestStreak) {
          stats.bestStreak = stats.currentStreak;
        }
      } else {
        stats.currentStreak = 0;
      }
    }
  }

  const players: PlayerScoreStats[] = Array.from(playerMap.values())
    .map((p) => ({
      ...p,
      winRate: p.gamesPlayed > 0 ? Math.round((p.wins / p.gamesPlayed) * 100) : 0,
    }))
    .sort((a, b) => {
      if (b.wins !== a.wins) return b.wins - a.wins;
      if (b.winRate !== a.winRate) return b.winRate - a.winRate;
      return b.gamesPlayed - a.gamesPlayed;
    });

  const games: GamePlayStats[] = Array.from(gameMap.values()).sort((a, b) => {
    if (b.playCount !== a.playCount) return b.playCount - a.playCount;
    return b.lastPlayedAt - a.lastPlayedAt;
  });

  const mostPlayedGame = games[0] ?? null;
  const bestStreakOverall = players.reduce((max, p) => Math.max(max, p.bestStreak), 0);

  // Head-to-head rivalry between top 2 human players
  const humans = players
    .filter((p) => !p.isBot)
    .sort((a, b) => {
      if (b.gamesPlayed !== a.gamesPlayed) return b.gamesPlayed - a.gamesPlayed;
      return b.wins - a.wins;
    });

  let headToHead: HeadToHeadSummary | null = null;
  if (humans.length >= 2) {
    const playerA = humans[0];
    const playerB = humans[1];
    let sharedMatches = 0;
    let directWinsA = 0;
    let directWinsB = 0;

    for (const match of chronological) {
      const keysInMatch = new Set(match.participants.map((p) => normalizePlayerKey(p.name)));
      const winnerKey = normalizePlayerKey(match.winnerName);
      if (winnerKey) keysInMatch.add(winnerKey);

      if (keysInMatch.has(playerA.key) && keysInMatch.has(playerB.key)) {
        sharedMatches += 1;
        if (winnerKey === playerA.key) directWinsA += 1;
        else if (winnerKey === playerB.key) directWinsB += 1;
      }
    }

    const isDirectShared = sharedMatches > 0;
    headToHead = {
      playerA,
      playerB,
      winsA: isDirectShared ? directWinsA : playerA.wins,
      winsB: isDirectShared ? directWinsB : playerB.wins,
      sharedMatches,
      isDirectShared,
    };
  }

  const totalMatches = chronological.length;
  const uniqueGamesPlayed = Array.from(gamesPlayedSet);

  const achievements: CoupleAchievement[] = [
    {
      id: 'first_match',
      emoji: '🎉',
      title: 'Trận Đầu Kỷ Niệm',
      description: 'Hoàn thành trận đấu đầu tiên cùng nhau',
      unlocked: totalMatches >= 1,
    },
    {
      id: 'streak_3',
      emoji: '🔥',
      title: 'Chuỗi 3 Thắng',
      description: 'Đạt chuỗi từ 3 chiến thắng liên tiếp trở lên',
      unlocked: bestStreakOverall >= 3,
    },
    {
      id: 'versatile_3',
      emoji: '🌈',
      title: 'Đa Tài Đa Nghệ',
      description: 'Trải nghiệm từ 3 tựa game khác nhau trở lên',
      unlocked: uniqueGamesPlayed.length >= 3,
    },
    {
      id: 'collector_6',
      emoji: '🏆',
      title: 'Bộ Sưu Tập 6 Trò',
      description: 'Trải nghiệm từ 6 tựa game khác nhau trở lên',
      unlocked: uniqueGamesPlayed.length >= 6,
    },
    {
      id: 'monopoly_winner',
      emoji: '🏝️',
      title: 'Đại Gia Bất Động Sản',
      description: 'Giành chiến thắng một ván Cờ Tỷ Phú',
      unlocked: gamesWonSet.has('monopoly'),
    },
    {
      id: 'caro_winner',
      emoji: '💝',
      title: 'Thánh Caro',
      description: 'Giành chiến thắng một ván Cờ Caro Tim Đôi',
      unlocked: gamesWonSet.has('caro'),
    },
    {
      id: 'tienlen_winner',
      emoji: '🎴',
      title: 'Trùm Tiến Lên',
      description: 'Giành chiến thắng một ván Tiến Lên Miền Nam',
      unlocked: gamesWonSet.has('tienlen'),
    },
    {
      id: 'ludo_winner',
      emoji: '🦄',
      title: 'Vua Đá Ngựa',
      description: 'Giành chiến thắng một ván Cờ Cá Ngựa Hẹn Hò',
      unlocked: gamesWonSet.has('ludo'),
    },
    {
      id: 'drawguess_artist',
      emoji: '🎨',
      title: 'Họa Sĩ Tâm Giao',
      description: 'Cùng chơi một ván Vẽ & Đoán Ý Nhau',
      unlocked: gamesPlayedSet.has('drawguess'),
    },
    {
      id: 'card_master',
      emoji: '🃏',
      title: 'Tay Tố Liêng / Cao Thủ Phỏm',
      description: 'Giành chiến thắng một ván Liêng hoặc Phỏm Tá Lả',
      unlocked: gamesWonSet.has('lieng') || gamesWonSet.has('phom'),
    },
    {
      id: 'xidach_winner',
      emoji: '♠️',
      title: 'Vua Xì Dách',
      description: 'Giành chiến thắng một ván Xì Dách',
      unlocked: gamesWonSet.has('xidach'),
    },
    {
      id: 'uno_winner',
      emoji: '🔥',
      title: 'Thánh Hô UNO',
      description: 'Giành chiến thắng một ván Uno Tình Yêu',
      unlocked: gamesWonSet.has('uno'),
    },
    {
      id: 'battleship_admiral',
      emoji: '🚢',
      title: 'Đô Đốc Hải Chiến',
      description: 'Giành chiến thắng một ván Bắn Tàu Hải Chiến',
      unlocked: gamesWonSet.has('battleship'),
    },
    {
      id: 'couplequiz_soulmates',
      emoji: '💘',
      title: 'Tâm Đầu Ý Hợp',
      description: 'Hoàn thành một ván Hiểu Nhau Bao Nhiêu %',
      unlocked: gamesPlayedSet.has('couplequiz'),
    },
    {
      id: 'memory_genius',
      emoji: '🧠',
      title: 'Trí Nhớ Siêu Phàm',
      description: 'Giành chiến thắng một ván Lật Thẻ Ký Ức',
      unlocked: gamesWonSet.has('memory'),
    },
    {
      id: 'connect4_king',
      emoji: '🔴',
      title: 'Vua Thả Xu 4 Hàng',
      description: 'Giành chiến thắng một ván Thả Xu 4 Hàng',
      unlocked: gamesWonSet.has('connect4'),
    },
    {
      id: 'airhockey_reflex',
      emoji: '🏒',
      title: 'Siêu Phản Xạ',
      description: 'Giành chiến thắng một trận Khúc Côn Cầu Bàn',
      unlocked: gamesWonSet.has('airhockey'),
    },
    {
      id: 'samloc_boss',
      emoji: '⚡',
      title: 'Trùm Báo Sâm',
      description: 'Giành chiến thắng một ván Sâm Lốc',
      unlocked: gamesWonSet.has('samloc'),
    },
    {
      id: 'noitu_master',
      emoji: '🔤',
      title: 'Bậc Thầy Nối Từ',
      description: 'Giành chiến thắng một ván Nối Từ Tiếng Việt',
      unlocked: gamesWonSet.has('noitu'),
    },
    {
      id: 'maubinh_master',
      emoji: '🀄',
      title: 'Cao Thủ Mậu Binh',
      description: 'Giành chiến thắng một ván Mậu Binh Xập Xám',
      unlocked: gamesWonSet.has('maubinh'),
    },
    {
      id: 'poker_king',
      emoji: '♠️',
      title: "Vua Poker Hold'em",
      description: "Giành chiến thắng một ván Poker Texas Hold'em",
      unlocked: gamesWonSet.has('poker'),
    },
    {
      id: 'baicao_god',
      emoji: '🎴',
      title: 'Thần Bài Cào',
      description: 'Giành chiến thắng một ván Bài Cào / Ba Cây',
      unlocked: gamesWonSet.has('baicao'),
    },
    {
      id: 'catte_boss',
      emoji: '🃏',
      title: 'Trùm Cát Tê',
      description: 'Giành chiến thắng một ván Cát Tê 6 Lá',
      unlocked: gamesWonSet.has('catte'),
    },
    {
      id: 'xito_shark',
      emoji: '♥️',
      title: 'Tay Tố Xì Tố',
      description: 'Giành chiến thắng một ván Xì Tố 5 Lá',
      unlocked: gamesWonSet.has('xito'),
    },
    {
      id: 'baitan_warlord',
      emoji: '⚔️',
      title: 'Chiến Thần Bài Tấn',
      description: 'Giành chiến thắng một ván Bài Tấn',
      unlocked: gamesWonSet.has('baitan'),
    },
    {
      id: 'tienlenmb_master',
      emoji: '🎴',
      title: 'Trùm Tiến Lên Miền Bắc',
      description: 'Giành chiến thắng một ván Tiến Lên Miền Bắc đồng chất',
      unlocked: gamesWonSet.has('tienlenmb'),
    },
    {
      id: 'blackjack_21',
      emoji: '♠️',
      title: 'Cao Thủ Blackjack 21',
      description: 'Giành chiến thắng một ván Blackjack 21 Casino',
      unlocked: gamesWonSet.has('blackjack'),
    },
    {
      id: 'crazy8_wild',
      emoji: '🎱',
      title: 'Phù Thủy Tám Điên',
      description: 'Giành chiến thắng một ván Bài Tám Điên Crazy Eights',
      unlocked: gamesWonSet.has('crazy8'),
    },
    {
      id: 'cardwar_champion',
      emoji: '⚔️',
      title: 'Tướng Quân Bài 3 Làn',
      description: 'Giành chiến thắng một trận Chiến Trận Bài 3 Làn',
      unlocked: gamesWonSet.has('cardwar'),
    },
    {
      id: 'chess_gm',
      emoji: '♟️',
      title: 'Đại Kiện Tướng Cờ Vua',
      description: 'Giành chiến thắng một ván Cờ Vua 3D',
      unlocked: gamesWonSet.has('chess'),
    },
    {
      id: 'xiangqi_sage',
      emoji: '🏮',
      title: 'Kỳ Vương Cờ Tướng',
      description: 'Giành chiến thắng một ván Cờ Tướng Việt Nam',
      unlocked: gamesWonSet.has('xiangqi'),
    },
    {
      id: 'othello_flipper',
      emoji: '⚫',
      title: 'Bậc Thầy Cờ Lật',
      description: 'Giành chiến thắng một ván Cờ Lật Othello',
      unlocked: gamesWonSet.has('othello'),
    },
    {
      id: 'checkers_king',
      emoji: '👑',
      title: 'Vua Cờ Đam',
      description: 'Giành chiến thắng một ván Cờ Đam Quốc Tế',
      unlocked: gamesWonSet.has('checkers'),
    },
    {
      id: 'oanquan_folk',
      emoji: '💎',
      title: 'Cao Thủ Ô Ăn Quan',
      description: 'Giành chiến thắng một ván Ô Ăn Quan Dân Gian',
      unlocked: gamesWonSet.has('oanquan'),
    },
    {
      id: 'baucua_lucky',
      emoji: '🦀',
      title: 'Thần Tài Bầu Cua',
      description: 'Thắng lớn một ván Bầu Cua Tôm Cá 3D',
      unlocked: gamesWonSet.has('baucua'),
    },
    {
      id: 'taixiu_royal',
      emoji: '🎲',
      title: 'Vua Tài Xỉu Hoàng Gia',
      description: 'Thắng lớn một ván Tài Xỉu 3D Hoàng Gia',
      unlocked: gamesWonSet.has('taixiu'),
    },
    {
      id: 'snakesladders_climber',
      emoji: '🐍',
      title: 'Quán Quân Leo Thang',
      description: 'Chạm đỉnh ô 100 trong Rắn Leo Thang Tình Yêu',
      unlocked: gamesWonSet.has('snakesladders'),
    },
    {
      id: 'yahtzee_five',
      emoji: '🎯',
      title: 'Thánh Yahtzee 5 Viên',
      description: 'Giành chiến thắng một ván Xúc Xắc 5 Viên Yahtzee',
      unlocked: gamesWonSet.has('yahtzee'),
    },
    {
      id: 'billiards_pro',
      emoji: '🎱',
      title: 'Cơ Thủ 8 Bi',
      description: 'Giành chiến thắng một ván Bi-a 8 Bi Mini',
      unlocked: gamesWonSet.has('billiards'),
    },
    {
      id: 'pong_neon',
      emoji: '🏓',
      title: 'Tia Chớp Bóng Bàn',
      description: 'Giành chiến thắng một trận Bóng Bàn Neon 60fps',
      unlocked: gamesWonSet.has('pong'),
    },
    {
      id: 'minesweeper_expert',
      emoji: '💣',
      title: 'Chuyên Gia Gỡ Mìn',
      description: 'Giành chiến thắng một trận Dò Mìn Đối Kháng',
      unlocked: gamesWonSet.has('minesweeper'),
    },
    {
      id: 'dotsboxes_architect',
      emoji: '🔷',
      title: 'Bá Chủ Chiếm Đất',
      description: 'Giành chiến thắng một ván Nối Ô Chiếm Đất',
      unlocked: gamesWonSet.has('dotsboxes'),
    },
    {
      id: 'hangman_scholar',
      emoji: '🎋',
      title: 'Thần Đồng Đuổi Chữ',
      description: 'Giành chiến thắng một ván Đuổi Chữ Tiếng Việt',
      unlocked: gamesWonSet.has('hangman'),
    },
    {
      id: 'game2048_legend',
      emoji: '🔢',
      title: 'Huyền Thoại 2048',
      description: 'Giành chiến thắng một trận Đấu Trường 2048 Song Song',
      unlocked: gamesWonSet.has('game2048'),
    },
    {
      id: 'truthordare_bold',
      emoji: '🍾',
      title: 'Can Đảm & Thật Lòng',
      description: 'Hoàn thành một ván Thật Lòng Hay Thử Thách 3D',
      unlocked: gamesPlayedSet.has('truthordare'),
    },
  ];

  return {
    totalMatches,
    uniqueGamesPlayed,
    players,
    games,
    mostPlayedGame,
    bestStreakOverall,
    headToHead,
    achievements,
    unlockedAchievementCount: achievements.filter((a) => a.unlocked).length,
    recentMatches: matchesNewestFirst.slice(0, 20),
  };
}
