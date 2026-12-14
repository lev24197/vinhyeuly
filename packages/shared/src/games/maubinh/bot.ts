import type { MauBinhAction, MauBinhState } from './types.js';

/**
 * Deterministic, smart Mậu Binh Bot AI:
 * - During `'arranging'`, runs `AUTO_ARRANGE` (optimal non-Binh-Lủng solver) then `CONFIRM_BINH`.
 * - During `'showdown'`, returns `null` so humans can review the 3-chi comparison.
 */
export function getNextMauBinhBotAction(state: MauBinhState): MauBinhAction | null {
  if (state.phase !== 'arranging') return null;

  for (const p of state.players) {
    if (!p.isBot || p.confirmed) continue;
    if (!p.autoArranged) {
      return { type: 'AUTO_ARRANGE', playerId: p.id };
    }
    return { type: 'CONFIRM_BINH', playerId: p.id };
  }

  return null;
}
