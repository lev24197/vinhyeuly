import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadCouplePet } from '../couplePetStore';
import { loadCoupleProgress } from '../coupleProgress';
import { recordMatchResult, resetScoreboard } from '../scoreboard';
import {
  WEEKLY_GRAND_TREATS,
  WEEKLY_GRAND_XP,
  WEEKLY_MISSION_TREATS,
  WEEKLY_MISSION_XP,
  claimWeeklyGrandTrophy,
  claimWeeklyMission,
  getCurrentIsoWeekKey,
  getDaysLeftInIsoWeek,
  getWeeklyClaimableCount,
  loadWeeklyChallenge,
} from '../weeklyChallengeStore';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

describe('weeklyChallengeStore (ISO Week Missions, Rewards & Rollover)', () => {
  const originalStorage = globalThis.localStorage;

  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
    resetScoreboard();
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: originalStorage,
      configurable: true,
      writable: true,
    });
  });

  it('tracks live scoreboard matches, awards XP + Pet Treats with anti-farming locks, and unlocks Grand Trophy', () => {
    // Wednesday 2026-06-10 -> ISO Week 2026-W24, 5 days left (Wed..Sun)
    const wed = new Date(2026, 5, 10, 14, 0, 0);
    expect(getCurrentIsoWeekKey(wed)).toBe('2026-W24');
    expect(getDaysLeftInIsoWeek(wed)).toBe(5);

    const initial = loadWeeklyChallenge(wed);
    expect(initial.missions).toHaveLength(3);
    expect(getWeeklyClaimableCount(initial)).toBe(0);

    // Record 5 matches across 3 distinct games with 3 human wins
    const games = [
      { id: 'chess', name: 'Cờ Vua 3D', winner: 'Anh Vinh' },
      { id: 'minisoccer', name: 'Bóng Đá Mini', winner: 'Bé Ly' },
      { id: 'wordle', name: 'Đoán Từ 5 Chữ', winner: 'Anh Vinh' },
      { id: 'chess', name: 'Cờ Vua 3D', winner: 'Bé Mèo' },
      { id: 'wordle', name: 'Đoán Từ 5 Chữ', winner: 'Bé Mèo' },
    ];
    games.forEach((g, idx) => {
      recordMatchResult({
        matchKey: `wk_m_${idx}`,
        gameId: g.id,
        gameName: g.name,
        winnerName: g.winner,
        winnerAvatarId: 'bear',
        participants: [
          { name: 'Anh Vinh', avatarId: 'bear', isBot: false },
          { name: 'Bé Ly', avatarId: 'bunny', isBot: false },
          { name: 'Bé Mèo', avatarId: 'cat', isBot: true },
        ],
        summary: 'Test',
        timestamp: wed.getTime() + idx * 60_000,
      });
    });

    const ready = loadWeeklyChallenge(wed);
    expect(ready.missions.every((m) => m.progress === m.target)).toBe(true);
    expect(getWeeklyClaimableCount(ready)).toBe(3);

    // Grand trophy cannot be claimed before all 3 missions are claimed
    expect(claimWeeklyGrandTrophy(wed).claimed).toBe(false);

    const beforeXp = loadCoupleProgress().xp;
    const beforeTreats = loadCouplePet().treats;

    // Claim mission 1
    const c1 = claimWeeklyMission(ready.missions[0].id, wed);
    expect(c1.claimed).toBe(true);
    expect(c1.xpAwarded).toBe(WEEKLY_MISSION_XP);
    expect(c1.treatsAwarded).toBe(WEEKLY_MISSION_TREATS);
    // Anti-farming: re-claiming same mission fails
    expect(claimWeeklyMission(ready.missions[0].id, wed).claimed).toBe(false);

    // Claim missions 2 & 3
    expect(claimWeeklyMission(ready.missions[1].id, wed).claimed).toBe(true);
    expect(claimWeeklyMission(ready.missions[2].id, wed).claimed).toBe(true);
    expect(getWeeklyClaimableCount(loadWeeklyChallenge(wed))).toBe(1); // Grand Trophy ready!

    // Claim Weekly Grand Trophy
    const grand = claimWeeklyGrandTrophy(wed);
    expect(grand.claimed).toBe(true);
    expect(grand.xpAwarded).toBe(WEEKLY_GRAND_XP);
    expect(grand.treatsAwarded).toBe(WEEKLY_GRAND_TREATS);
    expect(claimWeeklyGrandTrophy(wed).claimed).toBe(false); // Anti-farming

    expect(loadCoupleProgress().xp).toBe(beforeXp + WEEKLY_MISSION_XP * 3 + WEEKLY_GRAND_XP);
    expect(loadCouplePet().treats).toBe(
      beforeTreats + WEEKLY_MISSION_TREATS * 3 + WEEKLY_GRAND_TREATS,
    );
    expect(getWeeklyClaimableCount(grand.state)).toBe(0);
  });

  it('automatically rolls over claims and progress when entering a new ISO week while preserving lifetime totals', () => {
    const week24 = new Date(2026, 5, 10, 14, 0, 0);
    for (let i = 0; i < 5; i++) {
      recordMatchResult({
        matchKey: `roll_${i}`,
        gameId: `game_${i % 3}`,
        gameName: `Game ${i % 3}`,
        winnerName: 'Anh Vinh',
        winnerAvatarId: 'bear',
        participants: [{ name: 'Anh Vinh', avatarId: 'bear', isBot: false }],
        summary: 'Win',
        timestamp: week24.getTime() + i * 1000,
      });
    }

    const s24 = loadWeeklyChallenge(week24);
    expect(claimWeeklyMission(s24.missions[0].id, week24).claimed).toBe(true);

    // Jump forward 7 days to ISO Week 2026-W25
    const week25 = new Date(2026, 5, 17, 10, 0, 0);
    expect(getCurrentIsoWeekKey(week25)).toBe('2026-W25');
    const s25 = loadWeeklyChallenge(week25);
    expect(s25.weekKey).toBe('2026-W25');
    expect(s25.claimedMissionIds).toHaveLength(0);
    expect(s25.grandTrophyClaimed).toBe(false);
    expect(s25.missions.every((m) => m.progress === 0 && !m.claimed)).toBe(true);
    expect(s25.totalMissionsClaimedEver).toBe(1);
  });
});
