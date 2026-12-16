import { beforeEach, describe, expect, it } from 'vitest';
import {
  PET_SPECIES_LIST,
  PET_STAGE_META,
  adoptCouplePet,
  awardPetTreats,
  feedCouplePet,
  getCouplePetSummary,
  getPetStageInfo,
  loadCouplePet,
  petCouplePet,
  playWithCouplePet,
  renameCouplePet,
  resetCouplePet,
} from '../couplePetStore';

describe('couplePetStore — Thú Cưng Của Hai Đứa', () => {
  beforeEach(() => {
    resetCouplePet();
  });

  it('starts unadopted with 3 starter treats and supports adoption + renaming', () => {
    const initial = loadCouplePet();
    expect(initial.adopted).toBe(false);
    expect(initial.treats).toBe(3);
    expect(getCouplePetSummary(initial)).toBeNull();

    const adopted = adoptCouplePet('peach_fox', 'Bé Đào');
    expect(adopted.adopted).toBe(true);
    expect(adopted.species).toBe('peach_fox');
    expect(adopted.name).toBe('Bé Đào');
    expect(adopted.level).toBe(1);
    expect(getPetStageInfo(adopted).stage).toBe(0);
    expect(getPetStageInfo(adopted).title).toBe('Trứng Ấm');
    expect(getCouplePetSummary(adopted)).toBe('🦊 Lv.1 · 🍪 3');

    const renamed = renameCouplePet('Đào Siêu Quậy');
    expect(renamed.name).toBe('Đào Siêu Quậy');
  });

  it('evolves across all 4 stages when fed treats, patted, and played with', () => {
    adoptCouplePet('mochi_cat', 'Mochi');
    awardPetTreats(30);

    // Feed twice (25 + 25 = 50 XP) -> hatches Egg (Stage 0) into Bé Con (Stage 1, Lv.2)!
    const f1 = feedCouplePet();
    expect(f1.fed).toBe(true);
    expect(f1.leveledUp).toBe(false);

    const f2 = feedCouplePet();
    expect(f2.fed).toBe(true);
    expect(f2.leveledUp).toBe(true);
    expect(f2.state.level).toBe(2);
    expect(getPetStageInfo(f2.state).stage).toBe(1);
    expect(getPetStageInfo(f2.state).title).toBe('Bé Con');

    // Patting increases totalPets & happiness
    const pat = petCouplePet();
    expect(pat.state.totalPets).toBe(1);

    // Playing boosts happiness & consumes 10 hunger
    const beforePlayHunger = pat.state.hunger;
    const play = playWithCouplePet();
    expect(play.played).toBe(true);
    expect(play.state.hunger).toBe(beforePlayHunger - 10);

    // Feed repeatedly until Stage 3 Linh Vật Tình Yêu (level >= 9)
    let current = play.state;
    for (let i = 0; i < 30 && current.level < 9; i++) {
      const res = feedCouplePet();
      if (!res.fed) break;
      current = res.state;
    }
    expect(current.level).toBeGreaterThanOrEqual(9);
    expect(getPetStageInfo(current).stage).toBe(3);
    expect(getPetStageInfo(current).title).toBe('Linh Vật Tình Yêu');
  });

  it('guards against feeding with 0 treats and playing when hungry', () => {
    adoptCouplePet('cloud_bunny', 'Mây');
    // Consume all 3 starter treats
    expect(feedCouplePet().fed).toBe(true);
    expect(feedCouplePet().fed).toBe(true);
    expect(feedCouplePet().fed).toBe(true);

    const emptyFeed = feedCouplePet();
    expect(emptyFeed.fed).toBe(false);
    expect(emptyFeed.error).toBeDefined();

    // Drain hunger via play until too hungry
    let played = true;
    let guard = 0;
    while (played && guard < 15) {
      const res = playWithCouplePet();
      played = res.played;
      guard++;
    }
    const tiredPlay = playWithCouplePet();
    expect(tiredPlay.played).toBe(false);
    expect(tiredPlay.error).toBeDefined();
  });

  it('exposes all 6 adorable pet species including matcha_panda & cream_penguin with zero strict tofu', () => {
    expect(PET_SPECIES_LIST).toHaveLength(6);
    expect(PET_SPECIES_LIST.map((s) => s.id)).toEqual([
      'mochi_cat',
      'butter_dog',
      'cloud_bunny',
      'peach_fox',
      'matcha_panda',
      'cream_penguin',
    ]);

    for (const sp of PET_SPECIES_LIST) {
      for (const ch of `${sp.emoji} ${sp.name} ${sp.defaultName} ${sp.tagline}`) {
        const cp = ch.codePointAt(0) ?? 0;
        expect(cp >= 0x1f000 && cp <= 0x1f09f).toBe(false);
        expect(cp >= 0x1f9c0 && cp <= 0x1f9ff).toBe(false);
        expect(cp >= 0x1fa00).toBe(false);
      }
    }
    for (const st of Object.values(PET_STAGE_META)) {
      for (const ch of `${st.emoji} ${st.title}`) {
        const cp = ch.codePointAt(0) ?? 0;
        expect(cp >= 0x1f000 && cp <= 0x1f09f).toBe(false);
        expect(cp >= 0x1f9c0 && cp <= 0x1f9ff).toBe(false);
        expect(cp >= 0x1fa00).toBe(false);
      }
    }

    const panda = adoptCouplePet('matcha_panda', 'Pao Nhỏ');
    expect(panda.species).toBe('matcha_panda');
    expect(getCouplePetSummary(panda)).toBe('🐼 Lv.1 · 🍪 3');

    const penguin = adoptCouplePet('cream_penguin', 'Bông Tuyết');
    expect(penguin.species).toBe('cream_penguin');
    expect(getCouplePetSummary(penguin)).toBe('🐧 Lv.1 · 🍪 3');
  });
});
