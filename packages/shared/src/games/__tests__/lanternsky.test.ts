import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LANTERN_SKY_SETTINGS,
  LANTERN_BASE_POINTS,
  LANTERN_CENTENNIAL_FINALE_TITLE,
  LANTERN_COLOR_HARMONY_BONUS,
  LANTERN_COLOR_ORDER,
  LANTERN_COLORS,
  LANTERN_MAX_CUSTOM_WISH_LEN,
  LANTERN_THEME_HARMONY_BONUS,
  LANTERN_THEME_META,
  LANTERN_THEME_ORDER,
  LANTERN_WISH_THEMES,
  LANTERN_WISHES,
  applyLanternSkyAction,
  createInitialLanternSkyState,
  getNextLanternSkyBotAction,
  getPendingLanternSkyBotPlayerId,
  sanitizeLanternCustomWish,
  type RngProvider,
} from '../lanternsky/index.js';

function createDeterministicRng(seed = 100): RngProvider {
  let state = seed >>> 0;
  let tick = 1_700_000_000_000;
  const nextFloat = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
  return {
    nextFloat,
    rollDie: () => Math.floor(nextFloat() * 6) + 1,
    now: () => {
      tick += 500;
      return tick;
    },
  };
}

function findHighUnicodeChars(text: string): string[] {
  const hits: string[] = [];
  for (const ch of Array.from(text)) {
    const cp = ch.codePointAt(0) ?? 0;
    if ((cp >= 0x1f000 && cp <= 0x1f09f) || (cp >= 0x1f9c0 && cp <= 0x1f9ff) || cp >= 0x1fa00) {
      hits.push(`${ch}(U+${cp.toString(16).toUpperCase()})`);
    }
  }
  return hits;
}

describe('lanternsky (Game #100 — Đèn Trời Ước Nguyện)', () => {
  it('provides 80 unique poetic Vietnamese wishes (20 per theme x 4) with strict zero tofu', () => {
    expect(LANTERN_WISHES).toHaveLength(80);

    const ids = new Set<string>();
    const texts = new Set<string>();
    const perThemeCount: Record<string, number> = {};
    const tofuHits: string[] = [];

    for (const wish of LANTERN_WISHES) {
      expect(wish.id.trim().length).toBeGreaterThan(0);
      expect(wish.text.trim().length).toBeGreaterThan(10);
      expect(wish.emoji.trim().length).toBeGreaterThan(0);
      ids.add(wish.id);
      texts.add(wish.text.trim().toLowerCase());
      perThemeCount[wish.theme] = (perThemeCount[wish.theme] ?? 0) + 1;
      tofuHits.push(...findHighUnicodeChars(wish.text), ...findHighUnicodeChars(wish.emoji));
    }

    expect(ids.size).toBe(80);
    expect(texts.size).toBe(80);

    for (const theme of LANTERN_WISH_THEMES) {
      expect(perThemeCount[theme]).toBe(20);
    }

    for (const theme of LANTERN_THEME_ORDER) {
      const meta = LANTERN_THEME_META[theme];
      tofuHits.push(
        ...findHighUnicodeChars(meta.label),
        ...findHighUnicodeChars(meta.shortLabel),
        ...findHighUnicodeChars(meta.emoji),
        ...findHighUnicodeChars(meta.description)
      );
    }

    for (const colorId of LANTERN_COLOR_ORDER) {
      const color = LANTERN_COLORS[colorId];
      tofuHits.push(
        ...findHighUnicodeChars(color.label),
        ...findHighUnicodeChars(color.shortLabel),
        ...findHighUnicodeChars(color.emoji)
      );
    }

    tofuHits.push(...findHighUnicodeChars(LANTERN_CENTENNIAL_FINALE_TITLE));
    expect(tofuHits).toEqual([]);
  });

  it('handles simultaneous RELEASE_LANTERN, color/theme harmony bonuses, custom wish sanitization, and guard rails', () => {
    // 1. Custom wish sanitizer: collapses newlines/tabs/spaces & caps at 48 chars
    const rawCustom = '   Chúc\n\tđôi ta   mãi   bình yên hạnh phúc trọn đời bên nhau mãi mãi không rời xa nhau nhé!   ';
    const sanitized = sanitizeLanternCustomWish(rawCustom);
    expect(sanitized.includes('\n')).toBe(false);
    expect(sanitized.includes('\t')).toBe(false);
    expect(sanitized.includes('  ')).toBe(false);
    expect(Array.from(sanitized).length).toBeLessThanOrEqual(LANTERN_MAX_CUSTOM_WISH_LEN);
    expect(sanitized.startsWith('Chúc đôi ta mãi bình yên')).toBe(true);

    // 2. Round 1 in theme 'love': both players choose SAME color ('crimson') and SAME theme ('love') => +100 +60 +80 = +240đ
    const rng = createDeterministicRng(2026);
    let state = createInitialLanternSkyState(
      [
        { id: 'p1', name: 'An', avatarId: 'bear', color: '#E11D48' },
        { id: 'p2', name: 'Bình', avatarId: 'cat', color: '#0284C7' },
      ],
      { totalRounds: 6, theme: 'love' },
      rng
    );

    expect(state.phase).toBe('crafting');
    expect(state.totalRounds).toBe(DEFAULT_LANTERN_SKY_SETTINGS.totalRounds);
    expect(state.wishChoices).toHaveLength(3);
    expect(state.skyLanterns).toHaveLength(0);

    // Out-of-phase NEXT_ROUND rejected during crafting
    const earlyNext = applyLanternSkyAction(state, { type: 'NEXT_ROUND', playerId: 'p1' }, rng);
    expect(earlyNext.ok).toBe(false);

    // P1 releases with custom wish + crimson lantern
    const p1Rel = applyLanternSkyAction(
      state,
      {
        type: 'RELEASE_LANTERN',
        playerId: 'p1',
        colorId: 'crimson',
        customWish: '   Mãi nắm tay\nnhau đi hết   thế gian này nhé em yêu thương ơi!   ',
      },
      rng
    );
    expect(p1Rel.ok).toBe(true);
    state = p1Rel.state;
    expect(state.phase).toBe('crafting');
    expect(state.skyLanterns).toHaveLength(0);

    // Duplicate release in same round rejected
    const dupRel = applyLanternSkyAction(
      state,
      { type: 'RELEASE_LANTERN', playerId: 'p1', colorId: 'gold', wishId: state.wishChoices[0].id },
      rng
    );
    expect(dupRel.ok).toBe(false);

    // P2 releases with SAME color ('crimson') and wishChoices[0] (theme 'love')
    const p2Rel = applyLanternSkyAction(
      state,
      { type: 'RELEASE_LANTERN', playerId: 'p2', colorId: 'crimson', wishId: state.wishChoices[0].id },
      rng
    );
    expect(p2Rel.ok).toBe(true);
    state = p2Rel.state;

    expect(state.phase).toBe('sky_glow');
    expect(state.skyLanterns).toHaveLength(2);
    expect(Array.from(state.skyLanterns[0].wishText).length).toBeLessThanOrEqual(
      LANTERN_MAX_CUSTOM_WISH_LEN
    );
    expect(state.skyLanterns[0].wishText.includes('\n')).toBe(false);
    expect(state.lastRoundSummary?.colorMatched).toBe(true);
    expect(state.lastRoundSummary?.themeMatched).toBe(true);
    const expectedDouble =
      LANTERN_BASE_POINTS + LANTERN_COLOR_HARMONY_BONUS + LANTERN_THEME_HARMONY_BONUS;
    expect(state.lastRoundSummary?.pointsPerPlayer).toBe(expectedDouble);
    expect(state.scores.p1).toBe(expectedDouble);
    expect(state.scores.p2).toBe(expectedDouble);

    // 3. Round 2: Different color ('gold' vs 'violet'), same theme ('love') => theme harmony only (+100 +80 = +180đ)
    const nextRes = applyLanternSkyAction(state, { type: 'NEXT_ROUND', playerId: 'p1' }, rng);
    expect(nextRes.ok).toBe(true);
    state = nextRes.state;
    expect(state.phase).toBe('crafting');
    expect(state.currentRound).toBe(2);

    state = applyLanternSkyAction(
      state,
      { type: 'RELEASE_LANTERN', playerId: 'p1', colorId: 'gold', wishId: state.wishChoices[0].id },
      rng
    ).state;
    state = applyLanternSkyAction(
      state,
      { type: 'RELEASE_LANTERN', playerId: 'p2', colorId: 'violet', wishId: state.wishChoices[1].id },
      rng
    ).state;

    expect(state.phase).toBe('sky_glow');
    expect(state.skyLanterns).toHaveLength(4);
    expect(state.lastRoundSummary?.colorMatched).toBe(false);
    expect(state.lastRoundSummary?.themeMatched).toBe(true);
    expect(state.lastRoundSummary?.pointsPerPlayer).toBe(
      LANTERN_BASE_POINTS + LANTERN_THEME_HARMONY_BONUS
    );

    // 4. CHANGE_THEME switches cleanly & resets sky while preserving roundWins
    const themeRes = applyLanternSkyAction(
      state,
      { type: 'CHANGE_THEME', playerId: 'p1', theme: 'mix' },
      rng
    );
    expect(themeRes.ok).toBe(true);
    state = themeRes.state;
    expect(state.theme).toBe('mix');
    expect(state.currentRound).toBe(1);
    expect(state.skyLanterns).toHaveLength(0);

    // 5. Color-only harmony test (+60đ -> 160đ): P1 submits custom wish (defaults to theme 'love' in mix),
    //    P2 submits a non-'love' wish from wishChoices (or we inject a state with a journey wish) with SAME color 'jade'
    const nonLoveChoice = state.wishChoices.find((w) => w.theme !== 'love');
    const customState = nonLoveChoice
      ? state
      : {
          ...state,
          wishChoices: [
            LANTERN_WISHES.find((w) => w.theme === 'journey')!,
            LANTERN_WISHES.find((w) => w.theme === 'home')!,
            LANTERN_WISHES.find((w) => w.theme === 'future')!,
          ] as [typeof LANTERN_WISHES[number], typeof LANTERN_WISHES[number], typeof LANTERN_WISHES[number]],
        };
    const otherWish = customState.wishChoices.find((w) => w.theme !== 'love')!;

    let cState = applyLanternSkyAction(
      customState,
      { type: 'RELEASE_LANTERN', playerId: 'p1', colorId: 'jade', customWish: 'Ước mãi bên nhau' },
      rng
    ).state;
    cState = applyLanternSkyAction(
      cState,
      { type: 'RELEASE_LANTERN', playerId: 'p2', colorId: 'jade', wishId: otherWish.id },
      rng
    ).state;
    expect(cState.lastRoundSummary?.colorMatched).toBe(true);
    expect(cState.lastRoundSummary?.themeMatched).toBe(false);
    expect(cState.lastRoundSummary?.pointsPerPlayer).toBe(
      LANTERN_BASE_POINTS + LANTERN_COLOR_HARMONY_BONUS
    );
  });

  it('pauses bot during sky_glow in Human-vs-Bot mode so humans can admire their floating lanterns', () => {
    const rng = createDeterministicRng(777);
    let state = createInitialLanternSkyState(
      [
        { id: 'human', name: 'Minh', avatarId: 'rabbit', color: '#E11D48', isBot: false },
        { id: 'bot', name: 'Đèn Tiên Bot', avatarId: 'fox', color: '#7C3AED', isBot: true },
      ],
      { totalRounds: 6, theme: 'mix' },
      rng
    );

    // In crafting: bot is pending right away
    expect(getPendingLanternSkyBotPlayerId(state)).toBe('bot');
    const botAct = getNextLanternSkyBotAction(state, rng);
    expect(botAct?.type).toBe('RELEASE_LANTERN');
    expect(botAct?.playerId).toBe('bot');

    state = applyLanternSkyAction(state, botAct!, rng).state;
    expect(state.phase).toBe('crafting');
    // Bot already submitted -> now waiting for human
    expect(getPendingLanternSkyBotPlayerId(state)).toBeNull();
    expect(getNextLanternSkyBotAction(state, rng)).toBeNull();

    // Human releases -> phase transitions to 'sky_glow'
    const humanRes = applyLanternSkyAction(
      state,
      { type: 'RELEASE_LANTERN', playerId: 'human', colorId: 'gold', wishId: state.wishChoices[0].id },
      rng
    );
    expect(humanRes.ok).toBe(true);
    state = humanRes.state;
    expect(state.phase).toBe('sky_glow');
    expect(state.skyLanterns).toHaveLength(2);

    // Crucial: bot MUST stay silent during sky_glow when a human is present!
    expect(getPendingLanternSkyBotPlayerId(state)).toBeNull();
    expect(getNextLanternSkyBotAction(state, rng)).toBeNull();

    // Human advances to Round 2 -> bot becomes pending again
    state = applyLanternSkyAction(state, { type: 'NEXT_ROUND', playerId: 'human' }, rng).state;
    expect(state.phase).toBe('crafting');
    expect(state.currentRound).toBe(2);
    expect(getPendingLanternSkyBotPlayerId(state)).toBe('bot');
  });

  it('completes a full 6-round Bot-vs-Bot Centennial Festival with 12 sky lanterns, O(1) parity, and REMATCH', () => {
    const rng = createDeterministicRng(10000);
    let state = createInitialLanternSkyState(
      [
        { id: 'bot_a', name: 'Hội An Bot A', avatarId: 'panda', color: '#E11D48', isBot: true },
        { id: 'bot_b', name: 'Hội An Bot B', avatarId: 'dog', color: '#F59E0B', isBot: true },
      ],
      { totalRounds: 6, theme: 'mix' },
      rng
    );

    let steps = 0;
    while (state.phase !== 'game_over' && steps < 40) {
      const pendingId = getPendingLanternSkyBotPlayerId(state);
      const botAction = getNextLanternSkyBotAction(state, rng);
      expect(pendingId).toBe(botAction?.playerId ?? null);
      expect(botAction).not.toBeNull();

      const res = applyLanternSkyAction(state, botAction!, rng);
      expect(res.ok).toBe(true);
      state = res.state;
      steps += 1;
    }

    // 6 rounds x (2 RELEASE_LANTERN + 1 NEXT_ROUND) = 18 exact transitions
    expect(steps).toBe(18);
    expect(state.phase).toBe('game_over');
    expect(state.skyLanterns).toHaveLength(12);
    expect(state.finaleTitle).toBe('👑 Kỷ Niệm Trò Chơi Thứ 100 — Đêm Đèn Trời Đôi Ta');
    expect(state.finaleTitle).toBe(LANTERN_CENTENNIAL_FINALE_TITLE);
    expect(state.roundWins.bot_a).toBe(1);
    expect(state.roundWins.bot_b).toBe(1);
    expect(getPendingLanternSkyBotPlayerId(state)).toBeNull();
    expect(getNextLanternSkyBotAction(state, rng)).toBeNull();

    const lanternIds = new Set(state.skyLanterns.map((l) => l.id));
    expect(lanternIds.size).toBe(12);
    for (const l of state.skyLanterns) {
      expect(l.xPct).toBeGreaterThanOrEqual(10);
      expect(l.xPct).toBeLessThanOrEqual(90);
      expect(l.yPct).toBeGreaterThanOrEqual(14);
      expect(l.yPct).toBeLessThanOrEqual(74);
      expect(l.wishText.length).toBeGreaterThan(0);
    }

    // REMATCH starts a fresh 6-round night sky while preserving roundWins
    const rematchRes = applyLanternSkyAction(state, { type: 'REMATCH', playerId: 'bot_a' }, rng);
    expect(rematchRes.ok).toBe(true);
    const nextState = rematchRes.state;
    expect(nextState.phase).toBe('crafting');
    expect(nextState.currentRound).toBe(1);
    expect(nextState.skyLanterns).toHaveLength(0);
    expect(nextState.finaleTitle).toBeNull();
    expect(nextState.roundWins.bot_a).toBe(1);
    expect(nextState.roundWins.bot_b).toBe(1);
  });
});
