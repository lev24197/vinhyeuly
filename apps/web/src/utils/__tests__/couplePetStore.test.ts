import { beforeEach, describe, expect, it } from 'vitest';
import {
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
});
