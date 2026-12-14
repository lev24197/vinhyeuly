import type { AnyGameAction, PartialGameSettings, RoomSettings } from '../protocol/room.js';
import { getGameMeta, type GameId } from './registry.js';
import { getNextBotAction } from './monopoly/bot.js';
import {
  applyMonopolyAction,
  createInitialMonopolyState,
  defaultRng,
  type CreatePlayerInput,
} from './monopoly/engine.js';
import {
  DEFAULT_MONOPOLY_SETTINGS,
  type MonopolyAction,
  type MonopolySettings,
  type MonopolyState,
  type RngProvider,
} from './monopoly/types.js';
import {
  DEFAULT_CARO_SETTINGS,
  applyCaroAction,
  createInitialCaroState,
  getNextCaroBotAction,
  type CaroAction,
  type CaroSettings,
  type CaroState,
} from './caro/index.js';
import {
  DEFAULT_TIENLEN_SETTINGS,
  applyTienLenAction,
  createInitialTienLenState,
  getNextTienLenBotAction,
  type TienLenAction,
  type TienLenSettings,
  type TienLenState,
} from './tienlen/index.js';
import {
  DEFAULT_LUDO_SETTINGS,
  applyLudoAction,
  createInitialLudoState,
  getNextLudoBotAction,
  type LudoAction,
  type LudoSettings,
  type LudoState,
} from './ludo/index.js';
import {
  DEFAULT_DRAWGUESS_SETTINGS,
  applyDrawGuessAction,
  createInitialDrawGuessState,
  getNextDrawGuessBotAction,
  type DrawGuessAction,
  type DrawGuessSettings,
  type DrawGuessState,
} from './drawguess/index.js';
import {
  DEFAULT_LIENG_SETTINGS,
  applyLiengAction,
  createInitialLiengState,
  getNextLiengBotAction,
  type LiengAction,
  type LiengSettings,
  type LiengState,
} from './lieng/index.js';
import {
  DEFAULT_PHOM_SETTINGS,
  applyPhomAction,
  createInitialPhomState,
  getNextPhomBotAction,
  type PhomAction,
  type PhomSettings,
  type PhomState,
} from './phom/index.js';
import {
  DEFAULT_XIDACH_SETTINGS,
  applyXiDachAction,
  createInitialXiDachState,
  getNextXiDachBotAction,
  type XiDachAction,
  type XiDachSettings,
  type XiDachState,
} from './xidach/index.js';
import {
  DEFAULT_UNO_SETTINGS,
  applyUnoAction,
  createInitialUnoState,
  getNextUnoBotAction,
  type UnoAction,
  type UnoSettings,
  type UnoState,
} from './uno/index.js';
import {
  DEFAULT_BATTLESHIP_SETTINGS,
  applyBattleshipAction,
  createInitialBattleshipState,
  getNextBattleshipBotAction,
  type BattleshipAction,
  type BattleshipSettings,
  type BattleshipState,
} from './battleship/index.js';
import {
  DEFAULT_COUPLE_QUIZ_SETTINGS,
  applyCoupleQuizAction,
  createInitialCoupleQuizState,
  getNextCoupleQuizBotAction,
  type CoupleQuizAction,
  type CoupleQuizSettings,
  type CoupleQuizState,
} from './couplequiz/index.js';
import {
  DEFAULT_MEMORY_SETTINGS,
  applyMemoryAction,
  createInitialMemoryState,
  getNextMemoryBotAction,
  type MemoryAction,
  type MemorySettings,
  type MemoryState,
} from './memory/index.js';
import {
  DEFAULT_CONNECT4_SETTINGS,
  applyConnect4Action,
  createInitialConnect4State,
  getNextConnect4BotAction,
  type Connect4Action,
  type Connect4Settings,
  type Connect4State,
} from './connect4/index.js';
import {
  DEFAULT_AIR_HOCKEY_SETTINGS,
  applyAirHockeyAction,
  createInitialAirHockeyState,
  getNextAirHockeyBotAction,
  type AirHockeyAction,
  type AirHockeySettings,
  type AirHockeyState,
} from './airhockey/index.js';
import {
  DEFAULT_SAMLOC_SETTINGS,
  applySamLocAction,
  createInitialSamLocState,
  getNextSamLocBotAction,
  type SamLocAction,
  type SamLocSettings,
  type SamLocState,
} from './samloc/index.js';
import {
  DEFAULT_NOITU_SETTINGS,
  applyNoiTuAction,
  createInitialNoiTuState,
  getNextNoiTuBotAction,
  type NoiTuAction,
  type NoiTuSettings,
  type NoiTuState,
} from './noitu/index.js';
import {
  DEFAULT_MAUBINH_SETTINGS,
  applyMauBinhAction,
  createInitialMauBinhState,
  getNextMauBinhBotAction,
  type MauBinhAction,
  type MauBinhSettings,
  type MauBinhState,
} from './maubinh/index.js';
import {
  DEFAULT_POKER_SETTINGS,
  applyPokerAction,
  createInitialPokerState,
  getNextPokerBotAction,
  type PokerAction,
  type PokerSettings,
  type PokerState,
} from './poker/index.js';
import {
  DEFAULT_BAICAO_SETTINGS,
  applyBaiCaoAction,
  createInitialBaiCaoState,
  getNextBaiCaoBotAction,
  type BaiCaoAction,
  type BaiCaoSettings,
  type BaiCaoState,
} from './baicao/index.js';
import {
  DEFAULT_CATTE_SETTINGS,
  applyCatTeAction,
  createInitialCatTeState,
  getNextCatTeBotAction,
  type CatTeAction,
  type CatTeSettings,
  type CatTeState,
} from './catte/index.js';
import {
  DEFAULT_XITO_SETTINGS,
  applyXiToAction,
  createInitialXiToState,
  getNextXiToBotAction,
  type XiToAction,
  type XiToSettings,
  type XiToState,
} from './xito/index.js';
import {
  DEFAULT_BAITAN_SETTINGS,
  applyBaiTanAction,
  createInitialBaiTanState,
  getNextBaiTanBotAction,
  type BaiTanAction,
  type BaiTanSettings,
  type BaiTanState,
} from './baitan/index.js';

export interface GameActionResult<TState = unknown> {
  state: TState;
  ok: boolean;
  error?: string;
}

export interface GameEngineAdapter<
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  TState = any,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  TAction extends AnyGameAction = any,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  TSettings extends Record<string, any> = any,
> {
  readonly id: GameId;
  readonly minPlayers: number;
  readonly maxPlayers: number;
  getDefaultSettings: () => TSettings;
  createInitialState: (
    players: CreatePlayerInput[],
    settings?: Partial<TSettings>,
    rng?: RngProvider
  ) => TState;
  applyAction: (
    state: TState,
    action: TAction,
    rng?: RngProvider
  ) => GameActionResult<TState>;
  getNextBotAction?: (state: TState) => TAction | null;
  isGameOver?: (state: TState) => boolean;
}

const engineRegistry = new Map<GameId, GameEngineAdapter>();

export function registerGameEngine<
  TState,
  TAction extends AnyGameAction,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  TSettings extends Record<string, any>,
>(adapter: GameEngineAdapter<TState, TAction, TSettings>): void {
  engineRegistry.set(adapter.id, adapter as GameEngineAdapter);
}

export function unregisterGameEngine(gameId: GameId): boolean {
  return engineRegistry.delete(gameId);
}

export function getGameEngine(gameId: GameId): GameEngineAdapter | undefined {
  return engineRegistry.get(gameId);
}

export function hasGameEngine(gameId: GameId): boolean {
  return engineRegistry.has(gameId);
}

export function getRegisteredGameIds(): GameId[] {
  return Array.from(engineRegistry.keys());
}

export function getDefaultSettingsForGame(gameId: GameId): RoomSettings {
  const engine = engineRegistry.get(gameId);
  if (!engine) return {};
  return { ...engine.getDefaultSettings() };
}

export function createGameState(
  gameId: GameId,
  players: CreatePlayerInput[],
  partialSettings?: PartialGameSettings,
  rng: RngProvider = defaultRng
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): any {
  const engine = engineRegistry.get(gameId);
  if (!engine) {
    const meta = getGameMeta(gameId);
    throw new Error(`Trò chơi "${meta.name}" hiện chưa sẵn sàng để bắt đầu.`);
  }
  const mergedSettings = {
    ...engine.getDefaultSettings(),
    ...(partialSettings as Record<string, unknown> | undefined),
  };
  return engine.createInitialState(players, mergedSettings, rng);
}

export function applyGameAction(
  gameId: GameId,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  state: any,
  action: AnyGameAction | MonopolyAction,
  rng: RngProvider = defaultRng
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): GameActionResult<any> {
  const engine = engineRegistry.get(gameId);
  if (!engine) {
    const meta = getGameMeta(gameId);
    return {
      state,
      ok: false,
      error: `Trò chơi "${meta.name}" chưa có động cơ xử lý.`,
    };
  }
  return (
    engine.applyAction(state, action as AnyGameAction, rng) ?? {
      state,
      ok: false,
      error: 'Hành động không hợp lệ.',
    }
  );
}

export function getGameBotAction(
  gameId: GameId,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  state: any
): AnyGameAction | null {
  const engine = engineRegistry.get(gameId);
  if (!engine || !engine.getNextBotAction) return null;
  return engine.getNextBotAction(state);
}

export function isGameOver(
  gameId: GameId,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  state: any
): boolean {
  if (!state || typeof state !== 'object') return false;
  const engine = engineRegistry.get(gameId);
  if (engine?.isGameOver) {
    return engine.isGameOver(state);
  }
  return (state as { phase?: unknown }).phase === 'game_over';
}

// 1. Monopoly (Cờ Tỷ Phú — Hành Trình Yêu Thương)
registerGameEngine<MonopolyState, MonopolyAction, MonopolySettings>({
  id: 'monopoly',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_MONOPOLY_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialMonopolyState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyMonopolyAction(state, action, rng),
  getNextBotAction: (state) => getNextBotAction(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 2. Caro (Cờ Caro Tim Đôi)
registerGameEngine<CaroState, CaroAction, CaroSettings>({
  id: 'caro',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_CARO_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialCaroState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyCaroAction(state, action, rng),
  getNextBotAction: (state) => getNextCaroBotAction(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 3. Tiến Lên Miền Nam
registerGameEngine<TienLenState, TienLenAction, TienLenSettings>({
  id: 'tienlen',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_TIENLEN_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialTienLenState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyTienLenAction(state, action, rng),
  getNextBotAction: (state) => getNextTienLenBotAction(state),
  isGameOver: (state) => state.phase === 'round_over',
});

// 4. Ludo (Cờ Cá Ngựa Hẹn Hò)
registerGameEngine<LudoState, LudoAction, LudoSettings>({
  id: 'ludo',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_LUDO_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialLudoState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyLudoAction(state, action, rng),
  getNextBotAction: (state) => getNextLudoBotAction(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 5. Draw & Guess (Vẽ & Đoán Ý Nhau)
registerGameEngine<DrawGuessState, DrawGuessAction, DrawGuessSettings>({
  id: 'drawguess',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_DRAWGUESS_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialDrawGuessState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyDrawGuessAction(state, action, rng),
  getNextBotAction: (state) => getNextDrawGuessBotAction(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 6. Liêng Ba Cây (3-Card Vietnamese Poker)
registerGameEngine<LiengState, LiengAction, LiengSettings>({
  id: 'lieng',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_LIENG_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialLiengState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyLiengAction(state, action, rng),
  getNextBotAction: (state) => getNextLiengBotAction(state),
  isGameOver: (state) => state.phase === 'showdown',
});

// 7. Phỏm (Tá Lả)
registerGameEngine<PhomState, PhomAction, PhomSettings>({
  id: 'phom',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_PHOM_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialPhomState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyPhomAction(state, action, rng),
  getNextBotAction: (state) => getNextPhomBotAction(state),
  isGameOver: (state) => state.phase === 'round_over',
});

// 8. Xì Dách (Vietnamese Blackjack)
registerGameEngine<XiDachState, XiDachAction, XiDachSettings>({
  id: 'xidach',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_XIDACH_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialXiDachState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyXiDachAction(state, action, rng),
  getNextBotAction: (state) => getNextXiDachBotAction(state),
  isGameOver: (state) => state.phase === 'round_over',
});

// 9. Uno Tình Yêu (Couple UNO)
registerGameEngine<UnoState, UnoAction, UnoSettings>({
  id: 'uno',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_UNO_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialUnoState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyUnoAction(state, action, rng),
  getNextBotAction: (state) => getNextUnoBotAction(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 10. Bắn Tàu Hải Chiến (Battleship 10x10)
registerGameEngine<BattleshipState, BattleshipAction, BattleshipSettings>({
  id: 'battleship',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_BATTLESHIP_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialBattleshipState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyBattleshipAction(state, action, rng),
  getNextBotAction: (state) => getNextBattleshipBotAction(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 11. Hiểu Nhau Bao Nhiêu % (Couple Sync Quiz)
registerGameEngine<CoupleQuizState, CoupleQuizAction, CoupleQuizSettings>({
  id: 'couplequiz',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_COUPLE_QUIZ_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialCoupleQuizState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyCoupleQuizAction(state, action, rng),
  getNextBotAction: (state) => getNextCoupleQuizBotAction(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 12. Lật Thẻ Ký Ức (Memory Match Battle)
registerGameEngine<MemoryState, MemoryAction, MemorySettings>({
  id: 'memory',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_MEMORY_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialMemoryState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyMemoryAction(state, action, rng),
  getNextBotAction: (state) => getNextMemoryBotAction(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 13. Thả Xu 4 Hàng (Connect 4 — Gravity-Drop 7x6)
registerGameEngine<Connect4State, Connect4Action, Connect4Settings>({
  id: 'connect4',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_CONNECT4_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialConnect4State(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyConnect4Action(state, action, rng),
  getNextBotAction: (state) => getNextConnect4BotAction(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 14. Khúc Côn Cầu Bàn (Air Hockey 60fps Landscape Arcade)
registerGameEngine<AirHockeyState, AirHockeyAction, AirHockeySettings>({
  id: 'airhockey',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_AIR_HOCKEY_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialAirHockeyState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyAirHockeyAction(state, action, rng),
  getNextBotAction: (state) => getNextAirHockeyBotAction(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 15. Sâm Lốc (Northern Vietnamese 10-Card Speed Card Game)
registerGameEngine<SamLocState, SamLocAction, SamLocSettings>({
  id: 'samloc',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_SAMLOC_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialSamLocState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applySamLocAction(state, action, rng),
  getNextBotAction: (state) => getNextSamLocBotAction(state),
  isGameOver: (state) => state.phase === 'round_over',
});

// 16. Nối Từ Tiếng Việt (Vietnamese 2-Syllable Word Chain Battle)
registerGameEngine<NoiTuState, NoiTuAction, NoiTuSettings>({
  id: 'noitu',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_NOITU_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialNoiTuState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyNoiTuAction(state, action, rng),
  getNextBotAction: (state) => getNextNoiTuBotAction(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 17. Mậu Binh (Binh Xập Xám — Vietnamese 13-Card 3-Chi Arrangement)
registerGameEngine<MauBinhState, MauBinhAction, MauBinhSettings>({
  id: 'maubinh',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_MAUBINH_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialMauBinhState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyMauBinhAction(state, action, rng),
  getNextBotAction: (state) => getNextMauBinhBotAction(state),
  isGameOver: (state) => state.phase === 'showdown',
});

// 18. Poker Texas Hold'em (4-Street Community Card Poker)
registerGameEngine<PokerState, PokerAction, PokerSettings>({
  id: 'poker',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_POKER_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialPokerState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyPokerAction(state, action, rng),
  getNextBotAction: (state) => getNextPokerBotAction(state),
  isGameOver: (state) => state.phase === 'showdown',
});

// 19. Bài Cào / Ba Cây (Vietnamese 3-Card Peel & Showdown)
registerGameEngine<BaiCaoState, BaiCaoAction, BaiCaoSettings>({
  id: 'baicao',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_BAICAO_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialBaiCaoState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyBaiCaoAction(state, action, rng),
  getNextBotAction: (state) => getNextBaiCaoBotAction(state),
  isGameOver: (state) => state.phase === 'showdown',
});

// 20. Cát Tê / Sắc Tê 6 Lá (Southern Vietnamese 6-Card Trick-Taking)
registerGameEngine<CatTeState, CatTeAction, CatTeSettings>({
  id: 'catte',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_CATTE_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialCatTeState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyCatTeAction(state, action, rng),
  getNextBotAction: (state) => getNextCatTeBotAction(state),
  isGameOver: (state) => state.phase === 'round_over',
});

// 21. Xì Tố 5 Lá (Vietnamese 32-Card Stud Poker, 7..A)
registerGameEngine<XiToState, XiToAction, XiToSettings>({
  id: 'xito',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_XITO_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialXiToState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyXiToAction(state, action, rng),
  getNextBotAction: (state) => getNextXiToBotAction(state),
  isGameOver: (state) => state.phase === 'showdown',
});

// 22. Bài Tấn (Vietnamese Attack & Defend / Durak)
registerGameEngine<BaiTanState, BaiTanAction, BaiTanSettings>({
  id: 'baitan',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_BAITAN_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialBaiTanState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyBaiTanAction(state, action, rng),
  getNextBotAction: (state) => getNextBaiTanBotAction(state),
  isGameOver: (state) => state.phase === 'round_over',
});
