import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { COUPLE_GAMES, type GameCategory } from '@couple-games/shared';
import {
  COUPLE_BACKUP_APP_ID,
  COUPLE_BACKUP_KEYS,
  COUPLE_BACKUP_VERSION,
  exportCoupleBackupJson,
  importCoupleBackupJson,
  parseCoupleBackupJson,
} from '../coupleBackup';
import {
  COUPLE_PROGRESS_STORAGE_KEY,
  DAILY_QUEST_POOL,
  claimDailyQuest,
  getCoupleRankInfo,
  getXpRequiredForLevel,
  loadCoupleProgress,
  recordGamePlayed,
  recordReactionSent,
  recordTournamentWon,
  resetCoupleProgress,
} from '../coupleProgress';
import {
  SCOREBOARD_STORAGE_KEY,
  getScoreboardSummary,
  loadScoreboard,
  recordMatchResult,
  resetScoreboard,
} from '../scoreboard';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

function findStrictTofuChars(text: string): string[] {
  const hits: string[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if ((cp >= 0x1f000 && cp <= 0x1f0ce) || (cp >= 0x1f9c0 && cp <= 0x1f9ff) || cp >= 0x1fa00) {
      hits.push(`${ch} (U+${cp.toString(16).toUpperCase()})`);
    }
  }
  return hits;
}

describe('Couple Ecosystem End-to-End Integrity Suite (100 Achievements, XP Curve & 29-Key Backup)', () => {
  const originalStorage = globalThis.localStorage;

  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
    resetScoreboard();
    resetCoupleProgress(new Date(2026, 11, 17, 10, 0, 0));
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: originalStorage,
      configurable: true,
      writable: true,
    });
  });

  it('validates all 100/100 Couple Achievements: exact count, unique IDs, non-empty Vietnamese copy, strict zero-tofu & 5-category + milestone coverage', () => {
    const summary = getScoreboardSummary(loadScoreboard());
    const { achievements } = summary;

    expect(achievements).toHaveLength(100);

    const seenIds = new Set<string>();
    const tofuViolations: string[] = [];

    for (const badge of achievements) {
      expect(badge.id.trim().length).toBeGreaterThan(0);
      expect(seenIds.has(badge.id), `Duplicate achievement ID: ${badge.id}`).toBe(false);
      seenIds.add(badge.id);

      expect(badge.emoji.trim().length, `Missing emoji for ${badge.id}`).toBeGreaterThan(0);
      expect(badge.title.trim().length, `Missing title for ${badge.id}`).toBeGreaterThan(0);
      expect(
        badge.description.trim().length,
        `Missing description for ${badge.id}`,
      ).toBeGreaterThan(0);

      const hits = findStrictTofuChars(`${badge.emoji}${badge.title}${badge.description}`);
      if (hits.length > 0) {
        tofuViolations.push(`${badge.id}: ${hits.join(', ')}`);
      }
    }

    expect(tofuViolations).toEqual([]);

    // Verify balanced coverage across all 5 game categories + couple milestones
    const categoryByGameId = new Map<string, GameCategory>(
      COUPLE_GAMES.map((g) => [g.id, g.category]),
    );
    const categoryCoverage: Record<GameCategory, number> = {
      card: 0,
      board: 0,
      folk: 0,
      arcade: 0,
      couple: 0,
    };
    let milestoneCount = 0;

    for (const badge of achievements) {
      const prefix = badge.id.split('_')[0];
      const matchedCat =
        categoryByGameId.get(prefix) ??
        (badge.id === 'card_master' ? 'card' : undefined);
      if (matchedCat) {
        categoryCoverage[matchedCat] += 1;
      } else {
        milestoneCount += 1;
      }
    }

    expect(categoryCoverage.card).toBeGreaterThanOrEqual(10);
    expect(categoryCoverage.board).toBeGreaterThanOrEqual(10);
    expect(categoryCoverage.folk).toBeGreaterThanOrEqual(5);
    expect(categoryCoverage.arcade).toBeGreaterThanOrEqual(15);
    expect(categoryCoverage.couple).toBeGreaterThanOrEqual(5);
    expect(milestoneCount).toBeGreaterThanOrEqual(15);
  });

  it('verifies strictly monotonic XP & Level curve (0..25,000+ XP), finite percentages, edge-case guards, and persistence across reload', () => {
    // 1. Level XP requirement strictly increases across levels 1..49 and resists NaN/Infinity
    let prevReq = 0;
    for (let lv = 1; lv <= 49; lv += 1) {
      const req = getXpRequiredForLevel(lv);
      expect(Number.isFinite(req)).toBe(true);
      expect(req).toBeGreaterThan(prevReq);
      prevReq = req;
    }
    expect(Number.isFinite(getXpRequiredForLevel(Number.NaN))).toBe(true);
    expect(Number.isFinite(getXpRequiredForLevel(Number.POSITIVE_INFINITY))).toBe(true);
    expect(Number.isFinite(getXpRequiredForLevel(-50))).toBe(true);

    // 2. Monotonic level progression from 0 to 35,000 XP (covering 0..25,000+ & max level 50)
    let prevLevel = 1;
    let reachedMax = false;
    for (let xp = 0; xp <= 35_000; xp += 50) {
      const info = getCoupleRankInfo(xp);
      expect(Number.isFinite(info.level)).toBe(true);
      expect(Number.isFinite(info.totalXp)).toBe(true);
      expect(Number.isFinite(info.currentLevelXp)).toBe(true);
      expect(Number.isFinite(info.nextLevelXp)).toBe(true);
      expect(Number.isFinite(info.progressPercent)).toBe(true);
      expect(info.progressPercent).toBeGreaterThanOrEqual(0);
      expect(info.progressPercent).toBeLessThanOrEqual(100);
      expect(info.level).toBeGreaterThanOrEqual(prevLevel);
      expect(info.level).toBeLessThanOrEqual(50);
      expect(info.title.trim().length).toBeGreaterThan(0);
      expect(findStrictTofuChars(`${info.emoji}${info.title}`)).toEqual([]);
      prevLevel = info.level;
      if (info.isMaxLevel) reachedMax = true;
    }
    expect(prevLevel).toBe(50);
    expect(reachedMax).toBe(true);

    // 3. Adversarial XP inputs never produce NaN/Infinity
    for (const badXp of [-999, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      const info = getCoupleRankInfo(badXp);
      expect(info.level).toBe(1);
      expect(info.totalXp).toBe(0);
      expect(info.progressPercent).toBe(0);
    }

    // 4. Clean persistence across reload & poisoned storage recovery
    const day = new Date(2026, 11, 17, 14, 30, 0);
    recordGamePlayed('caro', true, day);
    recordGamePlayed('tienlen', true, day);
    recordGamePlayed('oanquan', false, day);
    recordReactionSent(day);
    recordTournamentWon(day);

    const beforeReload = loadCoupleProgress(day);
    expect(beforeReload.xp).toBe(25 + 25 + 15 + 2 + 80);
    expect(beforeReload.totalMatches).toBe(3);
    expect(beforeReload.totalWins).toBe(2);
    expect(beforeReload.totalTournamentsWon).toBe(1);

    // Claim any completed daily quest and verify persisted XP delta
    const claimable = beforeReload.dailyQuests.find((q) => q.progress >= q.target && !q.claimed);
    if (claimable) {
      const claimed = claimDailyQuest(claimable.id, day);
      expect(claimed.claimed).toBe(true);
      expect(loadCoupleProgress(day).xp).toBe(beforeReload.xp + claimed.rewardXp);
    }

    // Verify corrupted "Infinity" / non-object storage payloads sanitize back to finite numbers
    localStorage.setItem(
      COUPLE_PROGRESS_STORAGE_KEY,
      JSON.stringify({ xp: 'Infinity', totalMatches: 'NaN', streakDays: -12, dailyDate: '2026-12-17' }),
    );
    const recovered = loadCoupleProgress(day);
    expect(Number.isFinite(recovered.xp)).toBe(true);
    expect(Number.isFinite(recovered.totalMatches)).toBe(true);
    expect(recovered.xp).toBe(0);
    expect(recovered.totalMatches).toBe(0);
    expect(recovered.streakDays).toBe(0);
    expect(DAILY_QUEST_POOL.length).toBeGreaterThanOrEqual(14);
  });

  it('round-trips complete 29-key Couple Backup losslessly and rejects malformed/wrong-version/truncated imports without wiping storage', () => {
    expect(COUPLE_BACKUP_KEYS).toHaveLength(29);
    expect(new Set(COUPLE_BACKUP_KEYS).size).toBe(29);

    // Seed realistic Couple Ecosystem data across core stores & preferences
    recordMatchResult({
      matchKey: 'eco_m1',
      gameId: 'caro',
      gameName: 'Cờ Caro Tim Đôi',
      winnerName: 'Vinh',
      winnerAvatarId: 'bear',
      participants: [
        { name: 'Vinh', avatarId: 'bear', isBot: false },
        { name: 'Ly', avatarId: 'bunny', isBot: false },
      ],
      summary: 'Vinh thắng ván mở màn!',
      timestamp: 1_766_000_000_000,
    });
    const day = new Date(2026, 11, 17, 18, 0, 0);
    recordGamePlayed('caro', true, day);
    recordTournamentWon(day);

    const seededKeys: Record<string, string> = {
      gg2d_player_profile_v1: JSON.stringify({ name: 'Vinh', avatarId: 'bear', color: '#E11D48' }),
      gg2d_couple_scoreboard_v1: localStorage.getItem(SCOREBOARD_STORAGE_KEY) ?? '',
      gg2d_couple_progress_v1: localStorage.getItem(COUPLE_PROGRESS_STORAGE_KEY) ?? '',
      gg2d_couple_pet_v1: JSON.stringify({ adopted: true, name: 'Mochi', xp: 140, totalFeeds: 6 }),
      gg2d_couple_tournament_v1: JSON.stringify({ id: 'cup_1', title: 'Cúp Đêm Thứ Sáu', status: 'finished', champion: 'Vinh' }),
      gg2d_love_memory_v1: JSON.stringify({ items: [{ id: 'mem_1', note: 'Lần đầu chơi Caro' }] }),
      gg2d_love_counter_v1: JSON.stringify({ startDate: '2025-06-15', coupleName: 'Vinh & Ly' }),
      gg2d_love_notes_v1: JSON.stringify([
        { id: 'n1', text: 'Nhớ đi ngủ sớm nha!', from: 'Vinh' },
        { id: 'n2', text: 'Thắng ván tới dẫn đi ăn ốc!', from: 'Ly' },
      ]),
      gg2d_avatar_frame_v1: 'lantern_100',
      gg2d_bucket_list_v1: JSON.stringify([{ id: 'travel_hoian', completed: true }]),
      gg2d_weekly_challenge_v1: JSON.stringify({ weekKey: '2026-W51', totalClaimed: 2 }),
      gg2d_daily_fortune_v1: JSON.stringify({ lastDrawnDate: '2026-12-17', lastSlipId: 'fortune_36', totalDraws: 5 }),
      gg2d_custom_dares_v2: JSON.stringify([{ id: 'd1', text: 'Hát 1 câu tình ca' }]),
      gg2d_daily_checkin_v1: JSON.stringify({ streak: 7, totalClaimed: 7 }),
      gg2d_favorite_games_v1: JSON.stringify(['caro', 'tienlen', 'lanternsky']),
      gg2d_recent_games_v1: JSON.stringify(['caro', 'mahjongsol']),
      gg2d_couple_theme_v1: 'midnight',
      gg2d_graphics_quality_v1: 'smooth',
      gg2d_bot_difficulty_v1: 'hard',
      gg2d_game_pace_v1: 'normal',
      gg2d_sound_enabled_v1: 'true',
      gg2d_music_enabled_v1: 'true',
      gg2d_bgm_vol_v1: '0.55',
      gg2d_sfx_vol_v1: '0.8',
      gg2d_haptics_v1: 'true',
      gg2d_bgm_track_v1: 'dalat',
      gg2d_ui_layouts_v1: JSON.stringify({ version: 1, layouts: {} }),
      gg2d_fps_hud_v1: 'false',
    };

    for (const [k, v] of Object.entries(seededKeys)) {
      localStorage.setItem(k, v);
    }
    // Seed private keys that MUST be excluded from portable backup
    localStorage.setItem('gg2d_github_pat_v1', 'ghp_private_token_must_stay_local');
    localStorage.setItem('gg2d_session_token_v1', 'sess_private_ephemeral');

    // Export -> Clear -> Import round-trip
    const exportedJson = exportCoupleBackupJson();
    const parsedCheck = parseCoupleBackupJson(exportedJson);
    expect(parsedCheck.ok).toBe(true);
    expect(parsedCheck.payload?.app).toBe(COUPLE_BACKUP_APP_ID);
    expect(parsedCheck.payload?.version).toBe(COUPLE_BACKUP_VERSION);
    expect(exportedJson).not.toContain('ghp_private_token_must_stay_local');
    expect(exportedJson).not.toContain('sess_private_ephemeral');

    localStorage.clear();
    expect(localStorage.length).toBe(0);

    const restored = importCoupleBackupJson(exportedJson);
    expect(restored.ok).toBe(true);
    expect(restored.restoredKeys).toBe(Object.keys(seededKeys).length);

    for (const [k, expectedVal] of Object.entries(seededKeys)) {
      expect(localStorage.getItem(k), `Key ${k} did not restore losslessly`).toBe(expectedVal);
    }
    expect(localStorage.getItem('gg2d_github_pat_v1')).toBeNull();
    expect(localStorage.getItem('gg2d_session_token_v1')).toBeNull();

    // Confirm restored stores load cleanly via domain loaders
    expect(getScoreboardSummary(loadScoreboard()).totalMatches).toBe(1);
    expect(loadCoupleProgress(day).totalMatches).toBe(1);
    expect(loadCoupleProgress(day).totalTournamentsWon).toBe(1);

    // Fuzz malformed / truncated / non-object / wrong-version / wrong-app JSON imports:
    // MUST return { ok: false } WITHOUT throwing or wiping existing localStorage!
    const snapshotBeforeFuzz = new Map<string, string>();
    for (const k of Object.keys(seededKeys)) {
      snapshotBeforeFuzz.set(k, localStorage.getItem(k) ?? '');
    }

    const adversarialInputs: unknown[] = [
      '',
      '   ',
      '{truncated json',
      'null',
      '42',
      '"plain string"',
      '[]',
      JSON.stringify({ app: COUPLE_BACKUP_APP_ID, version: 999, entries: {} }),
      JSON.stringify({ app: COUPLE_BACKUP_APP_ID, version: 0, entries: {} }),
      JSON.stringify({ app: COUPLE_BACKUP_APP_ID, version: '1', entries: {} }),
      JSON.stringify({ app: 'other-random-app', version: 1, entries: {} }),
      JSON.stringify({ app: COUPLE_BACKUP_APP_ID, version: 1, entries: null }),
      JSON.stringify({ app: COUPLE_BACKUP_APP_ID, version: 1, entries: [] }),
      JSON.stringify({ app: COUPLE_BACKUP_APP_ID, version: 1 }),
      null,
      undefined,
      12345,
    ];

    for (const bad of adversarialInputs) {
      const res = importCoupleBackupJson(bad as string);
      expect(res.ok).toBe(false);
      expect(res.restoredKeys).toBe(0);
    }

    // Verify existing localStorage is 100% untouched after all adversarial imports!
    for (const [k, expectedVal] of snapshotBeforeFuzz.entries()) {
      expect(localStorage.getItem(k)).toBe(expectedVal);
    }
  });
});
