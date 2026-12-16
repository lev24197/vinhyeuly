import { describe, expect, it } from 'vitest';
import {
  ALL_GAME_IDS,
  BOT_PRESETS,
  COUPLE_GAMES,
  PLAYER_AVATARS,
  REACTION_EMOJIS,
  getAvatarById,
  getDefaultSettingsForGame,
  getGameEngine,
  getGameMeta,
  getRegisteredGameIds,
  hasGameEngine,
  isGameId,
  type GameCategory,
  type GameId,
} from '../../index.js';

const HEX_6_RE = /^#[0-9A-Fa-f]{6}$/;
const PLACEHOLDER_RE = /\b(todo|fixme|tbd|placeholder|lorem ipsum|coming soon)\b/i;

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

function hasNonFinite(value: unknown, seen = new Set<object>()): boolean {
  if (typeof value === 'number') return !Number.isFinite(value);
  if (!value || typeof value !== 'object') return false;
  if (seen.has(value)) return true;
  seen.add(value);
  if (Array.isArray(value)) {
    return value.some((v) => hasNonFinite(v, seen));
  }
  return Object.values(value as Record<string, unknown>).some((v) => hasNonFinite(v, seen));
}

describe('100-Game Shared Registry & Vietnamese Metadata Perfection Guard (catalogMetadata)', () => {
  it('verifies exact 100-game ID parity and exact 5-category distribution (21+22+10+30+17 = 100)', () => {
    expect(ALL_GAME_IDS).toHaveLength(100);
    expect(COUPLE_GAMES).toHaveLength(100);

    const registeredIds = getRegisteredGameIds();
    expect(registeredIds).toHaveLength(100);

    const allIdSet = new Set<string>(ALL_GAME_IDS);
    const metaIdSet = new Set<string>(COUPLE_GAMES.map((g) => g.id));
    const regIdSet = new Set<string>(registeredIds);

    expect(allIdSet.size).toBe(100);
    expect(metaIdSet.size).toBe(100);
    expect(regIdSet.size).toBe(100);

    for (const id of ALL_GAME_IDS) {
      expect(metaIdSet.has(id), `Missing registry meta for ${id}`).toBe(true);
      expect(regIdSet.has(id), `Missing dispatch engine for ${id}`).toBe(true);
      expect(isGameId(id)).toBe(true);
      expect(getGameMeta(id).id).toBe(id);
    }

    expect(isGameId('nonexistent_game')).toBe(false);
    expect(isGameId(null)).toBe(false);
    expect(isGameId(42)).toBe(false);
    expect(getGameMeta('nonexistent_game' as GameId).id).toBe(COUPLE_GAMES[0].id);

    const counts: Record<GameCategory, number> = {
      card: 0,
      board: 0,
      folk: 0,
      arcade: 0,
      couple: 0,
    };
    for (const game of COUPLE_GAMES) {
      expect(game.status, `${game.id} should be available`).toBe('available');
      counts[game.category] += 1;
    }

    expect(counts).toEqual({
      card: 21,
      board: 22,
      folk: 10,
      arcade: 30,
      couple: 17,
    });
    expect(counts.card + counts.board + counts.folk + counts.arcade + counts.couple).toBe(100);
  });

  it('enforces 100 unique Vietnamese names/copy, valid #hex gradients, zero placeholders, and strict zero-tofu across all 100 games', () => {
    const seenNames = new Set<string>();
    const seenSubtitles = new Set<string>();
    const seenDescriptions = new Set<string>();
    const issues: string[] = [];

    for (const game of COUPLE_GAMES) {
      const normName = game.name.trim().toLowerCase();
      const normSub = game.subtitle.trim().toLowerCase();
      const normDesc = game.description.trim().toLowerCase();

      if (game.name.trim().length < 3) issues.push(`${game.id}: name too short`);
      if (seenNames.has(normName)) issues.push(`${game.id}: duplicate name "${game.name}"`);
      seenNames.add(normName);

      if (game.subtitle.trim().length < 8) issues.push(`${game.id}: subtitle too short`);
      if (seenSubtitles.has(normSub)) issues.push(`${game.id}: duplicate subtitle "${game.subtitle}"`);
      seenSubtitles.add(normSub);

      if (game.description.trim().length < 30) issues.push(`${game.id}: description too short`);
      if (seenDescriptions.has(normDesc)) issues.push(`${game.id}: duplicate description`);
      seenDescriptions.add(normDesc);

      if (game.emoji.trim().length === 0) issues.push(`${game.id}: empty emoji`);
      if (game.playersLabel.trim().length < 4) issues.push(`${game.id}: playersLabel too short`);
      if (game.durationLabel.trim().length < 3) issues.push(`${game.id}: durationLabel too short`);

      if (!HEX_6_RE.test(game.accentFrom)) issues.push(`${game.id}: invalid accentFrom "${game.accentFrom}"`);
      if (!HEX_6_RE.test(game.accentTo)) issues.push(`${game.id}: invalid accentTo "${game.accentTo}"`);

      if (!Array.isArray(game.tags) || game.tags.length < 2) {
        issues.push(`${game.id}: expected >= 2 tags`);
      } else {
        const tagSet = new Set<string>();
        for (const tag of game.tags) {
          if (tag.trim().length < 2) issues.push(`${game.id}: empty/short tag`);
          const normTag = tag.trim().toLowerCase();
          if (tagSet.has(normTag)) issues.push(`${game.id}: duplicate tag "${tag}"`);
          tagSet.add(normTag);
        }
      }

      const fullCopy = [
        game.emoji,
        game.name,
        game.subtitle,
        game.description,
        game.playersLabel,
        game.durationLabel,
        ...game.tags,
      ].join(' ');

      if (PLACEHOLDER_RE.test(fullCopy)) {
        issues.push(`${game.id}: placeholder/TODO text found`);
      }

      const tofuHits = findStrictTofuChars(fullCopy);
      if (tofuHits.length > 0) {
        issues.push(`${game.id}: strict tofu found: ${tofuHits.join(', ')}`);
      }
    }

    expect(issues).toEqual([]);
    expect(seenNames.size).toBe(100);
    expect(seenDescriptions.size).toBe(100);
  });

  it('verifies getGameEngine, player count bounds parity, and finite default settings across all 100/100 games', () => {
    const issues: string[] = [];

    for (const game of COUPLE_GAMES) {
      if (!Number.isInteger(game.minPlayers) || game.minPlayers < 2) {
        issues.push(`${game.id}: invalid minPlayers (${game.minPlayers})`);
      }
      if (!Number.isInteger(game.maxPlayers) || game.maxPlayers < game.minPlayers || game.maxPlayers > 8) {
        issues.push(`${game.id}: invalid maxPlayers (${game.maxPlayers}) vs minPlayers (${game.minPlayers})`);
      }

      if (!hasGameEngine(game.id)) {
        issues.push(`${game.id}: hasGameEngine returned false`);
        continue;
      }

      const engine = getGameEngine(game.id);
      if (!engine) {
        issues.push(`${game.id}: getGameEngine returned undefined`);
        continue;
      }

      if (engine.minPlayers !== game.minPlayers || engine.maxPlayers !== game.maxPlayers) {
        issues.push(
          `${game.id}: engine bounds (${engine.minPlayers}..${engine.maxPlayers}) != registry bounds (${game.minPlayers}..${game.maxPlayers})`,
        );
      }

      const defaults = getDefaultSettingsForGame(game.id);
      if (!defaults || typeof defaults !== 'object' || Array.isArray(defaults)) {
        issues.push(`${game.id}: getDefaultSettingsForGame returned non-object`);
      } else if (hasNonFinite(defaults)) {
        issues.push(`${game.id}: getDefaultSettingsForGame contains non-finite numbers`);
      } else {
        // Ensure default settings serialize cleanly for wire transport
        JSON.stringify(defaults);
      }
    }

    expect(issues).toEqual([]);
  });

  it('validates PLAYER_AVATARS, BOT_PRESETS, and REACTION_EMOJIS with valid #hex tokens and strict zero-tofu', () => {
    expect(PLAYER_AVATARS.length).toBeGreaterThanOrEqual(6);
    const avatarIds = new Set<string>();
    for (const av of PLAYER_AVATARS) {
      expect(avatarIds.has(av.id)).toBe(false);
      avatarIds.add(av.id);
      expect(av.name.trim().length).toBeGreaterThan(0);
      expect(HEX_6_RE.test(av.color)).toBe(true);
      expect(HEX_6_RE.test(av.bgColor)).toBe(true);
      expect(findStrictTofuChars(`${av.emoji}${av.name}`)).toEqual([]);
      expect(getAvatarById(av.id).id).toBe(av.id);
    }
    expect(getAvatarById('unknown_avatar_id').id).toBe(PLAYER_AVATARS[0].id);

    expect(BOT_PRESETS.length).toBeGreaterThanOrEqual(2);
    for (const bot of BOT_PRESETS) {
      expect(bot.name.trim().length).toBeGreaterThan(0);
      expect(avatarIds.has(bot.avatarId), `Invalid bot avatarId: ${bot.avatarId}`).toBe(true);
      expect(findStrictTofuChars(bot.name)).toEqual([]);
    }

    expect(REACTION_EMOJIS).toHaveLength(8);
    expect(new Set(REACTION_EMOJIS).size).toBe(8);
    for (const emoji of REACTION_EMOJIS) {
      expect(findStrictTofuChars(emoji)).toEqual([]);
    }
  });
});
