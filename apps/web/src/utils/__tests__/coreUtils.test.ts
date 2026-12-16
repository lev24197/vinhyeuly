import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COUPLE_GAMES, type GameId } from '@couple-games/shared';
import {
  buildInviteUrl,
  clearInviteQueryFromUrl,
  getOrCreatePlayerToken,
  loadCustomServerUrl,
  loadProfile,
  loadSoundEnabled,
  parseInviteFromUrl,
  saveCustomServerUrl,
  saveProfile,
  saveSoundEnabled,
} from '../storage';
import {
  GAME_PACE_STORAGE_KEY,
  PACE_META,
  getBotDelayMs,
  getGamePace,
  getNextGamePace,
  getPaceMultiplier,
  isValidGamePace,
  loadGamePace,
  setGamePace,
} from '../gamePace';
import {
  RECENT_GAMES_STORAGE_KEY,
  clearRecentGames,
  loadRecentGameEntries,
  loadRecentGameIds,
  recordRecentGame,
} from '../recentGames';
import {
  clearGithubToken,
  fetchServerDefaultLayouts,
  loadGithubToken,
  pushDefaultLayoutsToGithub,
  saveGithubToken,
  saveServerDefaultLayouts,
} from '../githubLayoutSync';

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
      return store.has(key) ? store.get(key)! : null;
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

function createThrowingStorage(): Storage {
  const err = () => {
    throw new Error('QuotaExceededError: Safari Private Mode');
  };
  return {
    get length() {
      return 0;
    },
    clear: err,
    getItem: err,
    key: () => null,
    removeItem: err,
    setItem: err,
  };
}

describe('Core Web Utilities (storage, gamePace, recentGames, githubLayoutSync)', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
    vi.stubGlobal('sessionStorage', createMemoryStorage());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe('storage.ts', () => {
    it('persists profiles, tokens, sound, and server URLs while surviving corrupt JSON and Safari Private Mode', () => {
      // Token persists within sessionStorage
      const tok1 = getOrCreatePlayerToken();
      const tok2 = getOrCreatePlayerToken();
      expect(tok1).toMatch(/^tok_/);
      expect(tok2).toBe(tok1);

      // Profile save/load + sanitization (control chars, >24 chars, invalid color/avatar)
      saveProfile({
        name: '  Anh Vinh Đẹp Trai Siêu Cấp Vũ Trụ\u0000\u0007  ',
        avatarId: 'bunny',
        color: '#EA580C',
      });
      const loaded = loadProfile();
      expect(loaded.name).toBe('Anh Vinh Đẹp Trai Siêu C');
      expect(loaded.name.length).toBeLessThanOrEqual(24);
      expect(loaded.avatarId).toBe('bunny');
      expect(loaded.color).toBe('#EA580C');

      // Corrupt JSON / primitive payloads fall back safely
      localStorage.setItem('gg2d_player_profile_v1', '{broken');
      expect(loadProfile().name).toBe('Bé Gấu');
      localStorage.setItem('gg2d_player_profile_v1', 'null');
      expect(loadProfile().name).toBe('Bé Gấu');
      localStorage.setItem(
        'gg2d_player_profile_v1',
        JSON.stringify({ name: '  Ly  ', avatarId: 'invalid', color: 'javascript:bad' })
      );
      const sanitized = loadProfile();
      expect(sanitized.name).toBe('Ly');
      expect(sanitized.avatarId).toBe('bear');
      expect(sanitized.color).toMatch(/^#[0-9A-Fa-f]{6}$/);

      // Sound & custom server URL
      expect(loadSoundEnabled()).toBe(true);
      saveSoundEnabled(false);
      expect(loadSoundEnabled()).toBe(false);
      saveCustomServerUrl('  https://game.example.com  ');
      expect(loadCustomServerUrl()).toBe('https://game.example.com');
      saveCustomServerUrl(null as unknown as string);
      expect(loadCustomServerUrl()).toBe('');

      // Safari Private Mode throwing storage NEVER throws
      vi.stubGlobal('localStorage', createThrowingStorage());
      vi.stubGlobal('sessionStorage', createThrowingStorage());
      expect(getOrCreatePlayerToken()).toMatch(/^tok_/);
      expect(() => saveProfile({ name: 'Vinh', avatarId: 'bear', color: '#E11D48' })).not.toThrow();
      expect(loadProfile().name).toBe('Bé Gấu');
      expect(loadSoundEnabled()).toBe(true);
      expect(() => saveSoundEnabled(false)).not.toThrow();
      expect(loadCustomServerUrl()).toBe('');
      expect(() => saveCustomServerUrl('https://x.com')).not.toThrow();
    });

    it('builds and parses 3-digit invite URLs safely across valid, invalid, and SSR contexts', () => {
      // SSR-safe when window is undefined
      expect(parseInviteFromUrl()).toEqual({ roomCode: null, mode: null, serverUrl: null });
      expect(() => clearInviteQueryFromUrl()).not.toThrow();
      expect(buildInviteUrl('#428', 'p2p')).toBe('https://localhost/?room=428&mode=p2p');

      // Browser window round-trip
      const replaceState = vi.fn();
      vi.stubGlobal('window', {
        location: {
          href: 'https://lev24197.github.io/vinhyeuly/?room=%23007&mode=socket&server=https%3A%2F%2Fsrv.example.com%2F',
          search: '?room=%23007&mode=socket&server=https%3A%2F%2Fsrv.example.com%2F',
        },
        history: { replaceState },
      });

      expect(parseInviteFromUrl()).toEqual({
        roomCode: '007',
        mode: 'socket',
        serverUrl: 'https://srv.example.com',
      });

      // Invalid room codes omit broken ?room param; unsafe javascript: server URL dropped
      expect(buildInviteUrl('12', 'p2p')).toBe('https://lev24197.github.io/vinhyeuly/');
      expect(buildInviteUrl('428', 'socket', 'javascript:alert(1)')).toBe(
        'https://lev24197.github.io/vinhyeuly/?room=428&mode=socket'
      );

      clearInviteQueryFromUrl();
      expect(replaceState).toHaveBeenCalledWith({}, '', 'https://lev24197.github.io/vinhyeuly/');
    });
  });

  describe('gamePace.ts', () => {
    it('validates, cycles, persists pace and computes bot delays & multipliers cleanly', () => {
      expect(loadGamePace()).toBe('normal');
      expect(getGamePace()).toBe('normal');
      expect(getPaceMultiplier()).toBe(1.0);
      expect(getBotDelayMs('caro', { phase: 'playing' })).toBe(PACE_META.normal.botDelayMs);
      expect(getBotDelayMs('monopoly', { phase: 'rolling' })).toBe(PACE_META.normal.botDelayMs + 450);
      expect(getBotDelayMs('memory', null)).toBe(PACE_META.normal.botDelayMs + 450);

      expect(getNextGamePace('relaxed')).toBe('normal');
      expect(getNextGamePace('normal')).toBe('fast');
      expect(getNextGamePace('fast')).toBe('relaxed');
      expect(getNextGamePace('corrupt' as never)).toBe('normal');
      expect(isValidGamePace('fast')).toBe(true);
      expect(isValidGamePace('turbo')).toBe(false);

      setGamePace('fast');
      expect(loadGamePace()).toBe('fast');
      expect(getPaceMultiplier()).toBe(0.75);
      expect(getBotDelayMs('chess', { phase: 'playing' })).toBe(850);

      setGamePace('relaxed');
      expect(getPaceMultiplier()).toBe(1.35);
      expect(getBotDelayMs('poker', { phase: 'showdown' })).toBe(2300 + 450);

      // Corrupt storage & Safari Private Mode fallback to 'normal'
      localStorage.setItem(GAME_PACE_STORAGE_KEY, 'not_a_pace');
      expect(getGamePace()).toBe('normal');
      vi.stubGlobal('localStorage', createThrowingStorage());
      expect(getGamePace()).toBe('normal');
      expect(() => setGamePace('fast')).not.toThrow();
    });
  });

  describe('recentGames.ts', () => {
    it('accepts all 100 COUPLE_GAMES IDs, deduplicates MRU, caps at 6, and filters invalid/corrupt entries', () => {
      expect(COUPLE_GAMES).toHaveLength(100);

      // Every single one of the 100 registered games can be recorded cleanly
      for (const game of COUPLE_GAMES) {
        const next = recordRecentGame(game.id);
        expect(next[0].gameId).toBe(game.id);
        expect(next.length).toBeLessThanOrEqual(6);
      }
      expect(loadRecentGameIds()).toHaveLength(6);

      // Deduplication moves re-played game back to index 0
      clearRecentGames();
      expect(loadRecentGameIds()).toEqual([]);
      recordRecentGame('caro');
      recordRecentGame('tienlen');
      recordRecentGame('lanternsky');
      recordRecentGame('caro');
      expect(loadRecentGameIds()).toEqual(['caro', 'lanternsky', 'tienlen']);

      // Ignores unknown/bogus game IDs
      recordRecentGame('nonexistent_game' as GameId);
      expect(loadRecentGameIds()).toEqual(['caro', 'lanternsky', 'tienlen']);

      // Normalizes mixed legacy strings + object entries + filters bogus IDs & NaN timestamps
      localStorage.setItem(
        RECENT_GAMES_STORAGE_KEY,
        JSON.stringify([
          'bogus_1',
          'monopoly',
          { gameId: 'chess', playedAt: Number.NaN },
          { gameId: 'monopoly', playedAt: 1000 },
          { gameId: '__proto__', playedAt: 500 },
          { gameId: 'lanternsky', playedAt: 1700000000000 },
        ])
      );
      const entries = loadRecentGameEntries();
      expect(entries.map((e) => e.gameId)).toEqual(['monopoly', 'chess', 'lanternsky']);
      expect(entries.every((e) => Number.isFinite(e.playedAt) && e.playedAt > 0)).toBe(true);

      // Corrupt JSON & Safari Private Mode throwing storage
      localStorage.setItem(RECENT_GAMES_STORAGE_KEY, '{broken');
      expect(loadRecentGameIds()).toEqual([]);
      vi.stubGlobal('localStorage', createThrowingStorage());
      expect(loadRecentGameIds()).toEqual([]);
      expect(() => recordRecentGame('caro')).not.toThrow();
      expect(() => clearRecentGames()).not.toThrow();
    });
  });

  describe('githubLayoutSync.ts', () => {
    const validFile = {
      version: 1 as const,
      updatedAt: 1700000000000,
      layouts: {
        caro: {
          board: {
            dxPct: 1,
            dyPct: -1,
            scale: 1,
            scaleX: 1.1,
            scaleY: 0.95,
            opacity: 1,
            hidden: false,
            zIndex: 2,
          },
        },
      },
    };

    it('manages GitHub PAT safely and validates server/GitHub API error & success paths', async () => {
      // Token CRUD + throwing storage
      expect(loadGithubToken()).toBe('');
      saveGithubToken('  ghp_test_token_123  ');
      expect(loadGithubToken()).toBe('ghp_test_token_123');
      saveGithubToken('   ');
      expect(loadGithubToken()).toBe('');
      saveGithubToken('ghp_temp');
      clearGithubToken();
      expect(loadGithubToken()).toBe('');

      // Validation errors before hitting network
      const emptyTokRes = await pushDefaultLayoutsToGithub({ token: '  ', file: validFile });
      expect(emptyTokRes.ok).toBe(false);

      const badPathRes = await pushDefaultLayoutsToGithub({
        token: 'ghp_ok',
        path: '../secret.json',
        file: validFile,
      });
      expect(badPathRes.ok).toBe(false);

      const badFileServer = await saveServerDefaultLayouts({ version: 99 } as never);
      expect(badFileServer.ok).toBe(false);

      // Mocked fetch: server GET + PUT success & error handling
      const fetchMock = vi.fn();
      vi.stubGlobal('fetch', fetchMock);

      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ ok: true, data: validFile }),
      });
      const fetched = await fetchServerDefaultLayouts('http://127.0.0.1:3001/');
      expect(fetched?.layouts.caro?.board.scaleX).toBe(1.1);

      fetchMock.mockRejectedValueOnce(new Error('Network down'));
      expect(await fetchServerDefaultLayouts()).toBeNull();

      fetchMock.mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({ ok: false, error: 'Bad layout' }),
      });
      const failedPut = await saveServerDefaultLayouts(validFile);
      expect(failedPut.ok).toBe(false);
      expect(failedPut.message).toContain('Bad layout');

      // Mocked fetch: GitHub 401 auth rejection
      fetchMock.mockResolvedValueOnce({ ok: false, status: 401 });
      const authFail = await pushDefaultLayoutsToGithub({ token: 'ghp_bad', file: validFile });
      expect(authFail.ok).toBe(false);
      expect(authFail.message).toContain('Token GitHub');

      // Mocked fetch: GitHub GET SHA + PUT commit success
      fetchMock
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({ sha: 'abc123def456' }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({
            commit: { sha: '998877665544', html_url: 'https://github.com/lev24197/vinhyeuly/commit/9988776' },
          }),
        });
      const pushed = await pushDefaultLayoutsToGithub({ token: 'ghp_good', file: validFile });
      expect(pushed.ok).toBe(true);
      expect(pushed.commitUrl).toContain('9988776');
      expect(pushed.message).toContain('9988776');

      // Safari Private Mode throwing storage
      vi.stubGlobal('localStorage', createThrowingStorage());
      expect(loadGithubToken()).toBe('');
      expect(() => saveGithubToken('ghp_x')).not.toThrow();
      expect(() => clearGithubToken()).not.toThrow();
    });
  });
});
