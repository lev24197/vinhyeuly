import { beforeEach, describe, expect, it } from 'vitest';
import {
  getNewlyUnlockedBadges,
  getScoreboardSummary,
  loadScoreboard,
  recordMatchResult,
  resetScoreboard,
} from '../scoreboard.js';
import { COUPLE_THEMES, loadThemeId } from '../themes.js';

const coupleParticipants = [
  { name: 'Vinh', avatarId: 'bear', isBot: false },
  { name: 'Ly', avatarId: 'bunny', isBot: false },
];

describe('Couple Scoreboard & Themes', () => {
  beforeEach(() => {
    resetScoreboard();
  });

  it('starts empty and records matches cleanly with persistence', () => {
    const empty = loadScoreboard();
    expect(empty.matches).toHaveLength(0);
    expect(getScoreboardSummary(empty).totalMatches).toBe(0);

    recordMatchResult({
      matchKey: 'room1_m1',
      gameId: 'monopoly',
      gameName: 'Cờ Tỷ Phú',
      winnerName: 'Vinh',
      winnerAvatarId: 'bear',
      participants: coupleParticipants,
      summary: 'Vinh trở thành đại gia Đà Lạt!',
      timestamp: 1700000001000,
    });

    const loaded = loadScoreboard();
    expect(loaded.matches).toHaveLength(1);
    const summary = getScoreboardSummary(loaded);
    expect(summary.totalMatches).toBe(1);
    expect(summary.mostPlayedGame?.gameId).toBe('monopoly');
    expect(summary.players.find((p) => p.name === 'Vinh')?.wins).toBe(1);
    expect(summary.players.find((p) => p.name === 'Ly')?.wins).toBe(0);
  });

  it('deduplicates matches by matchKey so re-renders never double-count', () => {
    const payload = {
      matchKey: 'room_dup_001',
      gameId: 'caro',
      gameName: 'Cờ Caro Tim Đôi',
      winnerName: 'Ly',
      winnerAvatarId: 'bunny',
      participants: coupleParticipants,
      summary: 'Ly ăn 5 chéo siêu đẹp!',
      timestamp: 1700000010000,
    };

    recordMatchResult(payload);
    recordMatchResult(payload);
    recordMatchResult({ ...payload, winnerName: 'Vinh' }); // same matchKey must still be ignored

    const summary = getScoreboardSummary(loadScoreboard());
    expect(summary.totalMatches).toBe(1);
    expect(summary.players.find((p) => p.name === 'Ly')?.wins).toBe(1);
    expect(summary.players.find((p) => p.name === 'Vinh')?.wins).toBe(0);
  });

  it('computes currentStreak, bestStreak, winRate, and head-to-head rivalry accurately', () => {
    // Chronological sequence: Vinh x3, Ly x2, Bot x1, Vinh x1
    const matches = [
      { key: 'm1', gameId: 'caro', gameName: 'Cờ Caro Tim Đôi', winner: 'Vinh', av: 'bear', ts: 1000 },
      { key: 'm2', gameId: 'caro', gameName: 'Cờ Caro Tim Đôi', winner: 'Vinh', av: 'bear', ts: 2000 },
      { key: 'm3', gameId: 'ludo', gameName: 'Cờ Cá Ngựa Hẹn Hò', winner: 'Vinh', av: 'bear', ts: 3000 },
      { key: 'm4', gameId: 'tienlen', gameName: 'Tiến Lên Miền Nam', winner: 'Ly', av: 'bunny', ts: 4000 },
      { key: 'm5', gameId: 'tienlen', gameName: 'Tiến Lên Miền Nam', winner: 'Ly', av: 'bunny', ts: 5000 },
      { key: 'm6', gameId: 'ludo', gameName: 'Cờ Cá Ngựa Hẹn Hò', winner: 'Bé Mèo Bot', av: 'cat', ts: 6000 },
      { key: 'm7', gameId: 'monopoly', gameName: 'Cờ Tỷ Phú', winner: 'Vinh', av: 'bear', ts: 7000 },
    ];

    for (const m of matches) {
      recordMatchResult({
        matchKey: m.key,
        gameId: m.gameId,
        gameName: m.gameName,
        winnerName: m.winner,
        winnerAvatarId: m.av,
        participants: [
          ...coupleParticipants,
          { name: 'Bé Mèo Bot', avatarId: 'cat', isBot: true },
        ],
        summary: `${m.winner} thắng!`,
        timestamp: m.ts,
      });
    }

    const summary = getScoreboardSummary(loadScoreboard());
    const vinh = summary.players.find((p) => p.name === 'Vinh')!;
    const ly = summary.players.find((p) => p.name === 'Ly')!;

    expect(vinh.wins).toBe(4);
    expect(vinh.gamesPlayed).toBe(7);
    expect(vinh.winRate).toBe(57);
    expect(vinh.bestStreak).toBe(3);
    expect(vinh.currentStreak).toBe(1);

    expect(ly.wins).toBe(2);
    expect(ly.bestStreak).toBe(2);
    expect(ly.currentStreak).toBe(0);

    // Head-to-head focuses on top 2 humans (Vinh & Ly), NOT Bot!
    expect(summary.headToHead).not.toBeNull();
    expect(summary.headToHead!.isDirectShared).toBe(true);
    expect(summary.headToHead!.sharedMatches).toBe(7);
    const pairNames = [summary.headToHead!.playerA.name, summary.headToHead!.playerB.name];
    expect(pairNames).toContain('Vinh');
    expect(pairNames).toContain('Ly');
    expect(summary.headToHead!.winsA + summary.headToHead!.winsB).toBe(6); // 4 Vinh + 2 Ly (1 bot win excluded)
  });

  it('auto-unlocks all 100 couple achievements celebrating all 80 games, milestones & 4.5 Century trophies', () => {
    const initialData = loadScoreboard();
    const initial = getScoreboardSummary(initialData);
    expect(initial.achievements).toHaveLength(100);
    expect(initial.unlockedAchievementCount).toBe(0);

    // Ensure zero Unicode 12+/13+ tofu emojis across all 100 badges
    for (const badge of initial.achievements) {
      const high = [...badge.emoji].filter((ch) => {
        const cp = ch.codePointAt(0) ?? 0;
        return cp >= 0x1fa70 || (cp >= 0x1f9c0 && cp <= 0x1f9ff);
      });
      expect(high, `Tofu emoji in badge ${badge.id}`).toHaveLength(0);
    }

    const sequence = [
      { key: 'a1', gameId: 'monopoly', gameName: 'Cờ Tỷ Phú', winner: 'Vinh', ts: 100 },
      { key: 'a2', gameId: 'caro', gameName: 'Cờ Caro Tim Đôi', winner: 'Vinh', ts: 200 },
      { key: 'a3', gameId: 'tienlen', gameName: 'Tiến Lên Miền Nam', winner: 'Vinh', ts: 300 },
      { key: 'a4', gameId: 'ludo', gameName: 'Cờ Cá Ngựa Hẹn Hò', winner: 'Vinh', ts: 400 },
      { key: 'a5', gameId: 'drawguess', gameName: 'Vẽ & Đoán Ý Nhau', winner: 'Vinh', ts: 500 },
      { key: 'a6', gameId: 'lieng', gameName: 'Liêng 3 Lá', winner: 'Ly', ts: 600 },
      { key: 'a7', gameId: 'phom', gameName: 'Phỏm Tá Lả', winner: 'Ly', ts: 700 },
      { key: 'a8', gameId: 'xidach', gameName: 'Xì Dách', winner: 'Vinh', ts: 800 },
      { key: 'a9', gameId: 'uno', gameName: 'Uno Tình Yêu', winner: 'Ly', ts: 900 },
      { key: 'a10', gameId: 'battleship', gameName: 'Bắn Tàu Hải Chiến', winner: 'Vinh', ts: 1000 },
      { key: 'a11', gameId: 'couplequiz', gameName: 'Hiểu Nhau Bao Nhiêu %', winner: 'Vinh', ts: 1100 },
      { key: 'a12', gameId: 'memory', gameName: 'Lật Thẻ Ký Ức', winner: 'Ly', ts: 1200 },
      { key: 'a13', gameId: 'connect4', gameName: 'Thả Xu 4 Hàng', winner: 'Vinh', ts: 1300 },
      { key: 'a14', gameId: 'airhockey', gameName: 'Khúc Côn Cầu Bàn', winner: 'Ly', ts: 1400 },
      { key: 'a15', gameId: 'sam-loc', gameName: 'Sâm Lốc', winner: 'Vinh', ts: 1500 },
      { key: 'a16', gameId: 'noi-tu', gameName: 'Nối Từ Tiếng Việt', winner: 'Ly', ts: 1600 },
      { key: 'a17', gameId: 'mau-binh', gameName: 'Mậu Binh', winner: 'Vinh', ts: 1700 },
      { key: 'a18', gameId: 'poker', gameName: "Poker Texas Hold'em", winner: 'Ly', ts: 1800 },
      { key: 'a19', gameId: 'bai-cao', gameName: 'Bài Cào / Ba Cây', winner: 'Vinh', ts: 1900 },
      { key: 'a20', gameId: 'cat-te', gameName: 'Cát Tê 6 Lá', winner: 'Ly', ts: 2000 },
      { key: 'a21', gameId: 'xi-to', gameName: 'Xì Tố 5 Lá', winner: 'Vinh', ts: 2100 },
      { key: 'a22', gameId: 'bai-tan', gameName: 'Bài Tấn', winner: 'Ly', ts: 2200 },
      { key: 'a23', gameId: 'tien-len-mb', gameName: 'Tiến Lên Miền Bắc', winner: 'Vinh', ts: 2300 },
      { key: 'a24', gameId: 'blackjack', gameName: 'Blackjack 21', winner: 'Ly', ts: 2400 },
      { key: 'a25', gameId: 'crazy-8', gameName: 'Bài Tám Điên', winner: 'Vinh', ts: 2500 },
      { key: 'a26', gameId: 'card-war', gameName: 'Chiến Trận Bài 3 Làn', winner: 'Ly', ts: 2600 },
      { key: 'a27', gameId: 'chess', gameName: 'Cờ Vua 3D', winner: 'Vinh', ts: 2700 },
      { key: 'a28', gameId: 'xiangqi', gameName: 'Cờ Tướng Việt Nam', winner: 'Ly', ts: 2800 },
      { key: 'a29', gameId: 'othello', gameName: 'Cờ Lật Othello', winner: 'Vinh', ts: 2900 },
      { key: 'a30', gameId: 'checkers', gameName: 'Cờ Đam Quốc Tế', winner: 'Ly', ts: 3000 },
      { key: 'a31', gameId: 'o-an-quan', gameName: 'Ô Ăn Quan Dân Gian', winner: 'Vinh', ts: 3100 },
      { key: 'a32', gameId: 'bau-cua', gameName: 'Bầu Cua Tôm Cá 3D', winner: 'Ly', ts: 3200 },
      { key: 'a33', gameId: 'tai-xiu', gameName: 'Tài Xỉu 3D Hoàng Gia', winner: 'Vinh', ts: 3300 },
      { key: 'a34', gameId: 'snakes-ladders', gameName: 'Rắn Leo Thang Tình Yêu', winner: 'Ly', ts: 3400 },
      { key: 'a35', gameId: 'yahtzee', gameName: 'Yahtzee 5 Viên', winner: 'Vinh', ts: 3500 },
      { key: 'a36', gameId: 'billiards', gameName: 'Bi-a 8 Bi Mini', winner: 'Ly', ts: 3600 },
      { key: 'a37', gameId: 'pong', gameName: 'Bóng Bàn Neon 60fps', winner: 'Vinh', ts: 3700 },
      { key: 'a38', gameId: 'minesweeper', gameName: 'Dò Mìn Đối Kháng', winner: 'Ly', ts: 3800 },
      { key: 'a39', gameId: 'dots-boxes', gameName: 'Nối Ô Chiếm Đất', winner: 'Vinh', ts: 3900 },
      { key: 'a40', gameId: 'hangman', gameName: 'Đuổi Chữ Tiếng Việt', winner: 'Ly', ts: 4000 },
      { key: 'a41', gameId: '2048', gameName: 'Đấu Trường 2048', winner: 'Vinh', ts: 4100 },
      { key: 'a42', gameId: 'truth-or-dare', gameName: 'Thật Lòng Hay Thử Thách 3D', winner: 'Ly', ts: 4200 },
      { key: 'a43', gameId: 'mini-soccer', gameName: 'Bóng Đá Mini 60fps', winner: 'Vinh', ts: 4300 },
      { key: 'a44', gameId: 'tetris-duel', gameName: 'Xếp Gạch Đối Kháng 60fps', winner: 'Ly', ts: 4400 },
      { key: 'a45', gameId: 'bubble-shooter', gameName: 'Bắn Bóng Đôi 60fps', winner: 'Vinh', ts: 4500 },
      { key: 'a46', gameId: 'love-match', gameName: 'Đoán Ý Người Thương', winner: 'Ly', ts: 4600 },
      { key: 'a47', gameId: 'snake-battle', gameName: 'Rắn Neon Đối Kháng 60fps', winner: 'Vinh', ts: 4700 },
      { key: 'a48', gameId: 'suika-duel', gameName: 'Ghép Hoa Quả Suika 60fps', winner: 'Ly', ts: 4800 },
      { key: 'a49', gameId: 'darts', gameName: 'Phi Tiêu 301/501', winner: 'Vinh', ts: 4900 },
      { key: 'a50', gameId: 'rhythm-tap', gameName: 'Giai Điệu Đôi Ta', winner: 'Ly', ts: 5000 },
      { key: 'a51', gameId: 'whack-a-mole', gameName: 'Đập Chuột Chũi 60fps', winner: 'Vinh', ts: 5100 },
      { key: 'a52', gameId: 'flappy-duel', gameName: 'Chim Vỗ Cánh Đối Kháng 60fps', winner: 'Ly', ts: 5200 },
      { key: 'a53', gameId: 'wordle', gameName: 'Đoán Từ 5 Chữ Wordle Đôi', winner: 'Vinh', ts: 5300 },
      { key: 'a54', gameId: 'simon-says', gameName: 'Ghi Nhớ Sắc Màu Âm Nhạc', winner: 'Ly', ts: 5400 },
      { key: 'a55', gameId: 'reaction-duel', gameName: 'Phản Xạ Tia Chớp', winner: 'Vinh', ts: 5500 },
      { key: 'a56', gameId: 'brick-breaker', gameName: 'Phá Gạch Neon 60fps', winner: 'Ly', ts: 5600 },
      { key: 'a57', gameId: 'math-duel', gameName: 'Tính Nhanh Siêu Tốc', winner: 'Vinh', ts: 5700 },
      { key: 'a58', gameId: 'rpsls', gameName: 'Kéo Búa Bao Siêu Cấp', winner: 'Ly', ts: 5800 },
      { key: 'a59', gameId: 'sudoku-duel', gameName: 'Đấu Trường Sudoku Mini 6×6', winner: 'Vinh', ts: 5900 },
      { key: 'a60', gameId: 'archery-duel', gameName: 'Bắn Cung Tình Yêu 60fps', winner: 'Ly', ts: 6000 },
      { key: 'a61', gameId: 'heart-catcher', gameName: 'Hứng Bánh & Tim 60fps', winner: 'Vinh', ts: 6100 },
      { key: 'a62', gameId: 'sliding-puzzle', gameName: 'Ghép Hình Trượt', winner: 'Ly', ts: 6200 },
      { key: 'a63', gameId: 'jungle-showdown', gameName: 'Cờ Thú Việt Nam', winner: 'Vinh', ts: 6300 },
      { key: 'a64', gameId: 'love-story', gameName: 'Chuyện Tình Hài Hước', winner: 'Ly', ts: 6400 },
      { key: 'a65', gameId: 'mancala', gameName: 'Mancala Kalah', winner: 'Vinh', ts: 6500 },
      { key: 'a66', gameId: 'hex-connect', gameName: 'Cờ Nối Đảo Hex 7×7', winner: 'Ly', ts: 6600 },
      { key: 'a67', gameId: 'space-invaders', gameName: 'Bắn Phi Thuyền Đôi 60fps', winner: 'Vinh', ts: 6700 },
      { key: 'a68', gameId: 'this-or-that', gameName: 'Chọn Một Trong Hai', winner: 'Ly', ts: 6800 },
      { key: 'a69', gameId: 'mini-go', gameName: 'Cờ Vây Mini 9×9', winner: 'Vinh', ts: 6900 },
      { key: 'a70', gameId: 'stack-tower', gameName: 'Xếp Tháp Chọc Trời 60fps', winner: 'Ly', ts: 7000 },
      { key: 'a71', gameId: 'mini-golf', gameName: 'Đánh Gôn Mini 60fps', winner: 'Vinh', ts: 7100 },
      { key: 'a72', gameId: 'word-scramble', gameName: 'Đảo Chữ Tiếng Việt', winner: 'Ly', ts: 7200 },
      { key: 'a73', gameId: 'mastermind', gameName: 'Giải Mã Két Sắt Màu', winner: 'Vinh', ts: 7300 },
      { key: 'a74', gameId: 'bowling-2d', gameName: 'Bowling Đôi 60fps', winner: 'Ly', ts: 7400 },
      { key: 'a75', gameId: 'tanks-2d', gameName: 'Pháo Binh Gió Lượn 60fps', winner: 'Vinh', ts: 7500 },
      { key: 'a76', gameId: 'color-match', gameName: 'Phản Xạ Sắc Màu Stroop', winner: 'Ly', ts: 7600 },
      { key: 'a77', gameId: 'pikachu-connect', gameName: 'Nối Hình Pikachu Đôi', winner: 'Vinh', ts: 7700 },
      { key: 'a78', gameId: 'plinko', gameName: 'Thả Bi May Mắn Plinko 60fps', winner: 'Ly', ts: 7800 },
      { key: 'a79', gameId: 'mini-racer', gameName: 'Đua Xe Drift Mini 60fps', winner: 'Vinh', ts: 7900 },
      { key: 'a80', gameId: 'typing-love', gameName: 'Đua Gõ Thơ Tình', winner: 'Ly', ts: 8000 },
    ];

    // Add 20 rematch rounds to reach the 100-match century milestone
    for (let i = 81; i <= 100; i++) {
      sequence.push({
        key: `a${i}`,
        gameId: 'caro',
        gameName: 'Cờ Caro Tim Đôi',
        winner: i % 2 === 0 ? 'Ly' : 'Vinh',
        ts: i * 100,
      });
    }

    let prev = initialData;
    let totalNewlyUnlocked = 0;
    for (const s of sequence) {
      const next = recordMatchResult({
        matchKey: s.key,
        gameId: s.gameId,
        gameName: s.gameName,
        winnerName: s.winner,
        winnerAvatarId: s.winner === 'Vinh' ? 'bear' : 'bunny',
        participants: coupleParticipants,
        summary: 'Match complete',
        timestamp: s.ts,
      });
      totalNewlyUnlocked += getNewlyUnlockedBadges(prev, next).length;
      prev = next;
    }

    const summary = getScoreboardSummary(loadScoreboard());
    expect(summary.uniqueGamesPlayed).toHaveLength(80);
    expect(summary.totalMatches).toBe(100);
    expect(summary.unlockedAchievementCount).toBe(100);
    expect(totalNewlyUnlocked).toBe(100);
    for (const badge of summary.achievements) {
      expect(badge.unlocked, `Badge ${badge.id} should unlock`).toBe(true);
    }
  });

  it('caps recentMatches at 20 newest-first and clears completely on resetScoreboard()', () => {
    for (let i = 1; i <= 25; i++) {
      recordMatchResult({
        matchKey: `hist_${i}`,
        gameId: 'caro',
        gameName: 'Cờ Caro Tim Đôi',
        winnerName: i % 2 === 0 ? 'Ly' : 'Vinh',
        winnerAvatarId: i % 2 === 0 ? 'bunny' : 'bear',
        participants: coupleParticipants,
        summary: `Ván #${i}`,
        timestamp: 1700000000000 + i * 1000,
      });
    }

    const beforeReset = getScoreboardSummary(loadScoreboard());
    expect(beforeReset.totalMatches).toBe(25);
    expect(beforeReset.recentMatches).toHaveLength(20);
    expect(beforeReset.recentMatches[0].matchKey).toBe('hist_25');
    expect(beforeReset.recentMatches[19].matchKey).toBe('hist_6');

    const cleared = resetScoreboard();
    expect(cleared.matches).toHaveLength(0);
    const afterReset = getScoreboardSummary(loadScoreboard());
    expect(afterReset.totalMatches).toBe(0);
    expect(afterReset.headToHead).toBeNull();
    expect(afterReset.unlockedAchievementCount).toBe(0);
  });

  it('exposes all 8 romantic themes and defaults safely without browser storage', () => {
    expect(COUPLE_THEMES.map((t) => t.id)).toEqual([
      'peach',
      'midnight',
      'ocean',
      'matcha',
      'sunset',
      'aurora',
      'lavender',
      'saigon',
    ]);
    expect(COUPLE_THEMES.filter((t) => t.isDark).map((t) => t.id)).toEqual(['midnight', 'aurora']);
    expect(loadThemeId()).toBe('peach');
  });
});
