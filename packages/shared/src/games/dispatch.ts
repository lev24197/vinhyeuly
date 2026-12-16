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
import {
  DEFAULT_TIENLENMB_SETTINGS,
  applyTienLenMBAction,
  createInitialTienLenMBState,
  getNextTienLenMBBotAction,
  type TienLenMBAction,
  type TienLenMBSettings,
  type TienLenMBState,
} from './tienlenmb/index.js';
import {
  DEFAULT_BLACKJACK_SETTINGS,
  applyBlackjackAction,
  createInitialBlackjackState,
  getNextBlackjackBotAction,
  type BlackjackAction,
  type BlackjackSettings,
  type BlackjackState,
} from './blackjack/index.js';
import {
  DEFAULT_CRAZY8_SETTINGS,
  applyCrazy8Action,
  createInitialCrazy8State,
  getNextCrazy8BotAction,
  type Crazy8Action,
  type Crazy8Settings,
  type Crazy8State,
} from './crazy8/index.js';
import {
  DEFAULT_CARDWAR_SETTINGS,
  applyCardWarAction,
  createInitialCardWarState,
  getNextCardWarBotAction,
  type CardWarAction,
  type CardWarSettings,
  type CardWarState,
} from './cardwar/index.js';
import {
  DEFAULT_CHESS_SETTINGS,
  applyChessAction,
  createInitialChessState,
  getNextChessBotAction,
  type ChessAction,
  type ChessSettings,
  type ChessState,
} from './chess/index.js';
import {
  DEFAULT_XIANGQI_SETTINGS,
  applyXiangqiAction,
  createInitialXiangqiState,
  getNextXiangqiBotAction,
  type XiangqiAction,
  type XiangqiSettings,
  type XiangqiState,
} from './xiangqi/index.js';
import {
  DEFAULT_OTHELLO_SETTINGS,
  applyOthelloAction,
  createInitialOthelloState,
  getNextOthelloBotAction,
  type OthelloAction,
  type OthelloSettings,
  type OthelloState,
} from './othello/index.js';
import {
  DEFAULT_CHECKERS_SETTINGS,
  applyCheckersAction,
  createInitialCheckersState,
  getNextCheckersBotAction,
  type CheckersAction,
  type CheckersSettings,
  type CheckersState,
} from './checkers/index.js';
import {
  DEFAULT_OANQUAN_SETTINGS,
  applyOanQuanAction,
  createInitialOanQuanState,
  getNextOanQuanBotAction,
  type OanQuanAction,
  type OanQuanSettings,
  type OanQuanState,
} from './oanquan/index.js';
import {
  DEFAULT_BAUCUA_SETTINGS,
  applyBauCuaAction,
  createInitialBauCuaState,
  getNextBauCuaBotAction,
  type BauCuaAction,
  type BauCuaSettings,
  type BauCuaState,
} from './baucua/index.js';
import {
  DEFAULT_TAIXIU_SETTINGS,
  applyTaiXiuAction,
  createInitialTaiXiuState,
  getNextTaiXiuBotAction,
  type TaiXiuAction,
  type TaiXiuSettings,
  type TaiXiuState,
} from './taixiu/index.js';
import {
  DEFAULT_SNAKES_LADDERS_SETTINGS,
  applySnakesLaddersAction,
  createInitialSnakesLaddersState,
  getNextSnakesLaddersBotAction,
  type SnakesLaddersAction,
  type SnakesLaddersSettings,
  type SnakesLaddersState,
} from './snakesladders/index.js';
import {
  DEFAULT_YAHTZEE_SETTINGS,
  applyYahtzeeAction,
  createInitialYahtzeeState,
  getNextYahtzeeBotAction,
  type YahtzeeAction,
  type YahtzeeSettings,
  type YahtzeeState,
} from './yahtzee/index.js';
import {
  DEFAULT_BILLIARDS_SETTINGS,
  applyBilliardsAction,
  createInitialBilliardsState,
  getNextBilliardsBotAction,
  type BilliardsAction,
  type BilliardsSettings,
  type BilliardsState,
} from './billiards/index.js';
import {
  DEFAULT_PONG_SETTINGS,
  applyPongAction,
  createInitialPongState,
  getNextPongBotAction,
  type PongAction,
  type PongSettings,
  type PongState,
} from './pong/index.js';
import {
  DEFAULT_MINESWEEPER_SETTINGS,
  applyMinesweeperAction,
  createInitialMinesweeperState,
  getNextMinesweeperBotAction,
  type MinesweeperAction,
  type MinesweeperSettings,
  type MinesweeperState,
} from './minesweeper/index.js';
import {
  DEFAULT_DOTSBOXES_SETTINGS,
  applyDotsBoxesAction,
  createInitialDotsBoxesState,
  getNextDotsBoxesBotAction,
  type DotsBoxesAction,
  type DotsBoxesSettings,
  type DotsBoxesState,
} from './dotsboxes/index.js';
import {
  DEFAULT_HANGMAN_SETTINGS,
  applyHangmanAction,
  createInitialHangmanState,
  getNextHangmanBotAction,
  type HangmanAction,
  type HangmanSettings,
  type HangmanState,
} from './hangman/index.js';
import {
  DEFAULT_GAME2048_SETTINGS,
  applyGame2048Action,
  createInitialGame2048State,
  getNextGame2048BotAction,
  type Game2048Action,
  type Game2048Settings,
  type Game2048State,
} from './game2048/index.js';
import {
  DEFAULT_TRUTHORDARE_SETTINGS,
  applyTruthOrDareAction,
  createInitialTruthOrDareState,
  getNextTruthOrDareBotAction,
  type TruthOrDareAction,
  type TruthOrDareSettings,
  type TruthOrDareState,
} from './truthordare/index.js';
import {
  DEFAULT_MINI_SOCCER_SETTINGS,
  applyMiniSoccerAction,
  createInitialMiniSoccerState,
  getNextMiniSoccerBotAction,
  type MiniSoccerAction,
  type MiniSoccerSettings,
  type MiniSoccerState,
} from './minisoccer/index.js';
import {
  DEFAULT_TETRIS_DUEL_SETTINGS,
  applyTetrisDuelAction,
  createInitialTetrisDuelState,
  getNextTetrisDuelBotAction,
  type TetrisDuelAction,
  type TetrisDuelSettings,
  type TetrisDuelState,
} from './tetrisduel/index.js';
import {
  DEFAULT_BUBBLE_SHOOTER_SETTINGS,
  applyBubbleShooterAction,
  createInitialBubbleShooterState,
  getNextBubbleShooterBotAction,
  type BubbleShooterAction,
  type BubbleShooterSettings,
  type BubbleShooterState,
} from './bubbleshooter/index.js';
import {
  DEFAULT_LOVE_MATCH_SETTINGS,
  applyLoveMatchAction,
  createInitialLoveMatchState,
  getNextLoveMatchBotAction,
  getPendingLoveMatchBotPlayerId,
  type LoveMatchAction,
  type LoveMatchSettings,
  type LoveMatchState,
} from './lovematch/index.js';
import {
  DEFAULT_SNAKE_BATTLE_SETTINGS,
  applySnakeBattleAction,
  createInitialSnakeBattleState,
  getNextSnakeBattleBotAction,
  getPendingSnakeBattleBotPlayerId,
  type SnakeBattleAction,
  type SnakeBattleSettings,
  type SnakeBattleState,
} from './snakebattle/index.js';
import {
  DEFAULT_SUIKA_DUEL_SETTINGS,
  applySuikaDuelAction,
  createInitialSuikaDuelState,
  getNextSuikaDuelBotAction,
  type SuikaDuelAction,
  type SuikaDuelSettings,
  type SuikaDuelState,
} from './suikaduel/index.js';
import {
  DEFAULT_DARTS_SETTINGS,
  applyDartsAction,
  createInitialDartsState,
  getNextDartsBotAction,
  type DartsAction,
  type DartsSettings,
  type DartsState,
} from './darts/index.js';
import {
  DEFAULT_RHYTHM_TAP_SETTINGS,
  applyRhythmTapAction,
  createInitialRhythmTapState,
  getNextRhythmTapBotAction,
  getPendingRhythmTapBotPlayerId,
  type RhythmTapAction,
  type RhythmTapSettings,
  type RhythmTapState,
} from './rhythmtap/index.js';
import {
  DEFAULT_WHACK_A_MOLE_SETTINGS,
  applyWhackAMoleAction,
  createInitialWhackAMoleState,
  getNextWhackAMoleBotAction,
  getPendingWhackAMoleBotPlayerId,
  type WhackAMoleAction,
  type WhackAMoleSettings,
  type WhackAMoleState,
} from './whackamole/index.js';
import {
  DEFAULT_FLAPPY_DUEL_SETTINGS,
  applyFlappyDuelAction,
  createInitialFlappyDuelState,
  getNextFlappyDuelBotAction,
  type FlappyDuelAction,
  type FlappyDuelSettings,
  type FlappyDuelState,
} from './flappyduel/index.js';
import {
  DEFAULT_WORDLE_SETTINGS,
  applyWordleAction,
  createInitialWordleState,
  getNextWordleBotAction,
  getPendingWordleBotPlayerId,
  type WordleAction,
  type WordleSettings,
  type WordleState,
} from './wordle/index.js';
import {
  DEFAULT_SIMON_SAYS_SETTINGS,
  applySimonSaysAction,
  createInitialSimonSaysState,
  getNextSimonSaysBotAction,
  getPendingSimonSaysBotPlayerId,
  type SimonSaysAction,
  type SimonSaysSettings,
  type SimonSaysState,
} from './simonsays/index.js';
import {
  DEFAULT_REACTION_DUEL_SETTINGS,
  applyReactionDuelAction,
  createInitialReactionDuelState,
  getNextReactionDuelBotAction,
  getPendingReactionDuelBotPlayerId,
  type ReactionDuelAction,
  type ReactionDuelSettings,
  type ReactionDuelState,
} from './reactionduel/index.js';
import {
  DEFAULT_BRICK_BREAKER_SETTINGS,
  applyBrickBreakerAction,
  createInitialBrickBreakerState,
  getNextBrickBreakerBotAction,
  type BrickBreakerAction,
  type BrickBreakerSettings,
  type BrickBreakerState,
} from './brickbreaker/index.js';
import {
  DEFAULT_MATH_DUEL_SETTINGS,
  applyMathDuelAction,
  createInitialMathDuelState,
  getNextMathDuelBotAction,
  getPendingMathDuelBotPlayerId,
  type MathDuelAction,
  type MathDuelSettings,
  type MathDuelState,
} from './mathduel/index.js';
import {
  DEFAULT_RPSLS_SETTINGS,
  applyRpslsAction,
  createInitialRpslsState,
  getNextRpslsBotAction,
  getPendingRpslsBotPlayerId,
  type RpslsAction,
  type RpslsSettings,
  type RpslsState,
} from './rpsls/index.js';
import {
  DEFAULT_SUDOKU_DUEL_SETTINGS,
  applySudokuDuelAction,
  createInitialSudokuDuelState,
  getNextSudokuDuelBotAction,
  getPendingSudokuDuelBotPlayerId,
  type SudokuDuelAction,
  type SudokuDuelSettings,
  type SudokuDuelState,
} from './sudokuduel/index.js';
import {
  DEFAULT_ARCHERY_DUEL_SETTINGS,
  applyArcheryDuelAction,
  createInitialArcheryDuelState,
  getNextArcheryDuelBotAction,
  getPendingArcheryDuelBotPlayerId,
  type ArcheryDuelAction,
  type ArcheryDuelSettings,
  type ArcheryDuelState,
} from './archeryduel/index.js';
import {
  DEFAULT_HEART_CATCHER_SETTINGS,
  applyHeartCatcherAction,
  createInitialHeartCatcherState,
  getNextHeartCatcherBotAction,
  getPendingHeartCatcherBotPlayerId,
  type HeartCatcherAction,
  type HeartCatcherSettings,
  type HeartCatcherState,
} from './heartcatcher/index.js';
import {
  DEFAULT_SLIDING_PUZZLE_SETTINGS,
  applySlidingPuzzleAction,
  createInitialSlidingPuzzleState,
  getNextSlidingPuzzleBotAction,
  getPendingSlidingPuzzleBotPlayerId,
  type SlidingPuzzleAction,
  type SlidingPuzzleSettings,
  type SlidingPuzzleState,
} from './slidingpuzzle/index.js';
import {
  DEFAULT_JUNGLE_SETTINGS,
  applyJungleAction,
  createInitialJungleState,
  getNextJungleBotAction,
  getPendingJungleBotPlayerId,
  type JungleAction,
  type JungleSettings,
  type JungleState,
} from './jungleshowdown/index.js';
import {
  DEFAULT_LOVE_STORY_SETTINGS,
  applyLoveStoryAction,
  createInitialLoveStoryState,
  getNextLoveStoryBotAction,
  getPendingLoveStoryBotPlayerId,
  type LoveStoryAction,
  type LoveStorySettings,
  type LoveStoryState,
} from './lovestory/index.js';
import {
  DEFAULT_MANCALA_SETTINGS,
  applyMancalaAction,
  createInitialMancalaState,
  getNextMancalaBotAction,
  getPendingMancalaBotPlayerId,
  type MancalaAction,
  type MancalaSettings,
  type MancalaState,
} from './mancala/index.js';
import {
  DEFAULT_HEX_CONNECT_SETTINGS,
  applyHexConnectAction,
  createInitialHexConnectState,
  getNextHexConnectBotAction,
  getPendingHexConnectBotPlayerId,
  type HexConnectAction,
  type HexConnectSettings,
  type HexConnectState,
} from './hexconnect/index.js';
import {
  DEFAULT_SPACE_INVADERS_SETTINGS,
  applySpaceInvadersAction,
  createInitialSpaceInvadersState,
  getNextSpaceInvadersBotAction,
  getPendingSpaceInvadersBotPlayerId,
  type SpaceInvadersAction,
  type SpaceInvadersSettings,
  type SpaceInvadersState,
} from './spaceinvaders/index.js';
import {
  DEFAULT_THIS_OR_THAT_SETTINGS,
  applyThisOrThatAction,
  createInitialThisOrThatState,
  getNextThisOrThatBotAction,
  getPendingThisOrThatBotPlayerId,
  type ThisOrThatAction,
  type ThisOrThatSettings,
  type ThisOrThatState,
} from './thisorthat/index.js';
import {
  DEFAULT_MINIGO_SETTINGS,
  applyMiniGoAction,
  createInitialMiniGoState,
  getNextMiniGoBotAction,
  getPendingMiniGoBotPlayerId,
  type MiniGoAction,
  type MiniGoSettings,
  type MiniGoState,
} from './minigo/index.js';
import {
  DEFAULT_STACK_TOWER_SETTINGS,
  applyStackTowerAction,
  createInitialStackTowerState,
  getNextStackTowerBotAction,
  getPendingStackTowerBotPlayerId,
  type StackTowerAction,
  type StackTowerSettings,
  type StackTowerState,
} from './stacktower/index.js';
import {
  DEFAULT_MINI_GOLF_SETTINGS,
  applyMiniGolfAction,
  createInitialMiniGolfState,
  getNextMiniGolfBotAction,
  getPendingMiniGolfBotPlayerId,
  type MiniGolfAction,
  type MiniGolfSettings,
  type MiniGolfState,
} from './minigolf/index.js';
import {
  DEFAULT_WORD_SCRAMBLE_SETTINGS,
  applyWordScrambleAction,
  createInitialWordScrambleState,
  getNextWordScrambleBotAction,
  getPendingWordScrambleBotPlayerId,
  type WordScrambleAction,
  type WordScrambleSettings,
  type WordScrambleState,
} from './wordscramble/index.js';
import {
  DEFAULT_MASTERMIND_SETTINGS,
  applyMastermindAction,
  createInitialMastermindState,
  getNextMastermindBotAction,
  getPendingMastermindBotPlayerId,
  type MastermindAction,
  type MastermindSettings,
  type MastermindState,
} from './mastermind/index.js';
import {
  DEFAULT_BOWLING2D_SETTINGS,
  applyBowling2DAction,
  createInitialBowling2DState,
  getNextBowling2DBotAction,
  getPendingBowling2DBotPlayerId,
  type Bowling2DAction,
  type Bowling2DSettings,
  type Bowling2DState,
} from './bowling2d/index.js';
import {
  DEFAULT_TANKS_2D_SETTINGS,
  applyTanks2DAction,
  createInitialTanks2DState,
  getNextTanks2DBotAction,
  getPendingTanks2DBotPlayerId,
  type Tanks2DAction,
  type Tanks2DSettings,
  type Tanks2DState,
} from './tanks2d/index.js';
import {
  DEFAULT_COLOR_MATCH_SETTINGS,
  applyColorMatchAction,
  createInitialColorMatchState,
  getNextColorMatchBotAction,
  getPendingColorMatchBotPlayerId,
  type ColorMatchAction,
  type ColorMatchSettings,
  type ColorMatchState,
} from './colormatch/index.js';
import {
  DEFAULT_PIKACHU_CONNECT_SETTINGS,
  applyPikachuConnectAction,
  createInitialPikachuConnectState,
  getNextPikachuConnectBotAction,
  getPendingPikachuConnectBotPlayerId,
  type PikachuConnectAction,
  type PikachuConnectSettings,
  type PikachuConnectState,
} from './pikachuconnect/index.js';
import {
  DEFAULT_PLINKO_SETTINGS,
  applyPlinkoAction,
  createInitialPlinkoState,
  getNextPlinkoBotAction,
  getPendingPlinkoBotPlayerId,
  type PlinkoAction,
  type PlinkoSettings,
  type PlinkoState,
} from './plinko/index.js';
import {
  DEFAULT_MINI_RACER_SETTINGS,
  applyMiniRacerAction,
  createInitialMiniRacerState,
  getNextMiniRacerBotAction,
  getPendingMiniRacerBotPlayerId,
  type MiniRacerAction,
  type MiniRacerSettings,
  type MiniRacerState,
} from './miniracer/index.js';
import {
  DEFAULT_TYPING_LOVE_SETTINGS,
  applyTypingLoveAction,
  createInitialTypingLoveState,
  getNextTypingLoveBotAction,
  getPendingTypingLoveBotPlayerId,
  type TypingLoveAction,
  type TypingLoveSettings,
  type TypingLoveState,
} from './typinglove/index.js';
import {
  DEFAULT_DOMINO_SETTINGS,
  applyDominoAction,
  createInitialDominoState,
  getNextDominoBotAction,
  getPendingDominoBotPlayerId,
  type DominoAction,
  type DominoSettings,
  type DominoState,
} from './domino/index.js';
import {
  DEFAULT_FARKLE_SETTINGS,
  applyFarkleAction,
  createInitialFarkleState,
  getNextFarkleBotAction,
  getPendingFarkleBotPlayerId,
  type FarkleAction,
  type FarkleSettings,
  type FarkleState,
} from './farkle/index.js';
import {
  DEFAULT_FRUIT_NINJA_SETTINGS,
  applyFruitNinjaAction,
  createInitialFruitNinjaState,
  getNextFruitNinjaBotAction,
  getPendingFruitNinjaBotPlayerId,
  type FruitNinjaAction,
  type FruitNinjaSettings,
  type FruitNinjaState,
} from './fruitninja/index.js';
import {
  DEFAULT_NONOGRAM_SETTINGS,
  applyNonogramAction,
  createInitialNonogramState,
  getNextNonogramBotAction,
  getPendingNonogramBotPlayerId,
  type NonogramAction,
  type NonogramSettings,
  type NonogramState,
} from './nonogram/index.js';
import {
  DEFAULT_GIN_RUMMY_SETTINGS,
  applyGinRummyAction,
  createInitialGinRummyState,
  getNextGinRummyBotAction,
  getPendingGinRummyBotPlayerId,
  type GinRummyAction,
  type GinRummySettings,
  type GinRummyState,
} from './ginrummy/index.js';
import {
  DEFAULT_HEARTS_SETTINGS,
  applyHeartsAction,
  createInitialHeartsState,
  getNextHeartsBotAction,
  getPendingHeartsBotPlayerId,
  type HeartsAction,
  type HeartsSettings,
  type HeartsState,
} from './hearts/index.js';
import {
  DEFAULT_PINBALL_SETTINGS,
  applyPinballAction,
  createInitialPinballState,
  getNextPinballBotAction,
  getPendingPinballBotPlayerId,
  type PinballAction,
  type PinballSettings,
  type PinballState,
} from './pinball/index.js';
import {
  DEFAULT_XOCDIA_SETTINGS,
  applyXocDiaAction,
  createInitialXocDiaState,
  getNextXocDiaBotAction,
  getPendingXocDiaBotPlayerId,
  type XocDiaAction,
  type XocDiaSettings,
  type XocDiaState,
} from './xocdia/index.js';
import {
  DEFAULT_SPADES_SETTINGS,
  applySpadesAction,
  createInitialSpadesState,
  getNextSpadesBotAction,
  getPendingSpadesBotPlayerId,
  type SpadesAction,
  type SpadesSettings,
  type SpadesState,
} from './spades/index.js';
import {
  DEFAULT_BACKGAMMON_SETTINGS,
  applyBackgammonAction,
  createInitialBackgammonState,
  getNextBackgammonBotAction,
  getPendingBackgammonBotPlayerId,
  type BackgammonAction,
  type BackgammonSettings,
  type BackgammonState,
} from './backgammon/index.js';
import {
  DEFAULT_BASKETBALL_SETTINGS,
  applyBasketballAction,
  createInitialBasketballState,
  getNextBasketballBotAction,
  getPendingBasketballBotPlayerId,
  type BasketballAction,
  type BasketballSettings,
  type BasketballState,
} from './basketball/index.js';
import {
  DEFAULT_LIARS_DICE_SETTINGS,
  applyLiarsDiceAction,
  createInitialLiarsDiceState,
  getNextLiarsDiceBotAction,
  getPendingLiarsDiceBotPlayerId,
  type LiarsDiceAction,
  type LiarsDiceSettings,
  type LiarsDiceState,
} from './liarsdice/index.js';
import {
  DEFAULT_SOLITAIRE_DUEL_SETTINGS,
  applySolitaireDuelAction,
  createInitialSolitaireDuelState,
  getNextSolitaireDuelBotAction,
  getPendingSolitaireDuelBotPlayerId,
  type SolitaireDuelAction,
  type SolitaireDuelSettings,
  type SolitaireDuelState,
} from './solitaireduel/index.js';
import {
  DEFAULT_NINE_MEN_MORRIS_SETTINGS,
  applyNineMenMorrisAction,
  createInitialNineMenMorrisState,
  getNextNineMenMorrisBotAction,
  getPendingNineMenMorrisBotPlayerId,
  type NineMenMorrisAction,
  type NineMenMorrisSettings,
  type NineMenMorrisState,
} from './ninemenmorris/index.js';
import {
  DEFAULT_DOODLE_JUMP_SETTINGS,
  applyDoodleJumpAction,
  createInitialDoodleJumpState,
  getNextDoodleJumpBotAction,
  getPendingDoodleJumpBotPlayerId,
  type DoodleJumpAction,
  type DoodleJumpSettings,
  type DoodleJumpState,
} from './doodlejump/index.js';
import {
  DEFAULT_VIET_RIDDLES_SETTINGS,
  applyVietRiddlesAction,
  createInitialVietRiddlesState,
  getNextVietRiddlesBotAction,
  getPendingVietRiddlesBotPlayerId,
  type VietRiddlesAction,
  type VietRiddlesSettings,
  type VietRiddlesState,
} from './vietriddles/index.js';
import {
  DEFAULT_MAHJONG_SOL_SETTINGS,
  applyMahjongSolAction,
  createInitialMahjongSolState,
  getNextMahjongSolBotAction,
  getPendingMahjongSolBotPlayerId,
  type MahjongSolAction,
  type MahjongSolSettings,
  type MahjongSolState,
} from './mahjongsol/index.js';
import {
  DEFAULT_CRIBBAGE_SETTINGS,
  applyCribbageAction,
  createInitialCribbageState,
  getNextCribbageBotAction,
  getPendingCribbageBotPlayerId,
  type CribbageAction,
  type CribbageSettings,
  type CribbageState,
} from './cribbage/index.js';
import {
  DEFAULT_CROSSY_ROAD_SETTINGS,
  applyCrossyRoadAction,
  createInitialCrossyRoadState,
  getNextCrossyRoadBotAction,
  getPendingCrossyRoadBotPlayerId,
  type CrossyRoadAction,
  type CrossyRoadSettings,
  type CrossyRoadState,
} from './crossyroad/index.js';
import {
  DEFAULT_LANTERN_SKY_SETTINGS,
  applyLanternSkyAction,
  createInitialLanternSkyState,
  getNextLanternSkyBotAction,
  getPendingLanternSkyBotPlayerId,
  type LanternSkyAction,
  type LanternSkySettings,
  type LanternSkyState,
} from './lanternsky/index.js';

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
  getPendingBotPlayerId?: (state: TState) => string | null;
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

/**
 * O(1) Bot turn detector — inspects only lightweight phase/turn/player flags
 * and NEVER runs heavy Bot AI search (Alpha-Beta, raycasts, meld DFS, etc.).
 * Returns the acting Bot's playerId when a Bot has a pending turn, or null.
 */
export function getPendingBotPlayerId(gameId: GameId, state: unknown): string | null {
  if (!state || typeof state !== 'object') return null;
  const engine = engineRegistry.get(gameId);
  if (!engine || !engine.getNextBotAction) return null;
  if (isGameOver(gameId, state)) return null;

  if (engine.getPendingBotPlayerId) {
    return engine.getPendingBotPlayerId(state);
  }

  // O(1) fallback for custom externally-registered engines
  const s = state as {
    players?: Array<{ id?: unknown; isBot?: unknown }>;
    currentPlayerIndex?: unknown;
  };
  if (Array.isArray(s.players) && typeof s.currentPlayerIndex === 'number') {
    const actor = s.players[s.currentPlayerIndex];
    if (actor && actor.isBot === true && typeof actor.id === 'string') {
      return actor.id;
    }
  }
  return null;
}

export function hasPendingBotTurn(gameId: GameId, state: unknown): boolean {
  return getPendingBotPlayerId(gameId, state) !== null;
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

export function extractGamePhase(state: unknown): string {
  if (!state || typeof state !== 'object') return '';
  const phase = (state as { phase?: unknown }).phase;
  return typeof phase === 'string' ? phase : '';
}

export const getBotAction = getGameBotAction;
export const getDefaultSettings = getDefaultSettingsForGame;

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
  getPendingBotPlayerId: (state) => {
    if (state.phase === 'game_over') return null;
    if (state.pendingTrade) {
      const target = state.players.find((p) => p.id === state.pendingTrade!.toPlayerId);
      if (target?.isBot && !target.bankrupt) return target.id;
    }
    if (state.phase === 'auction' && state.auction) {
      const bidder = state.players.find((p) => p.id === state.auction!.activeBidderId);
      return bidder?.isBot && !bidder.bankrupt ? bidder.id : null;
    }
    if (state.phase === 'resolving_debt' && state.debt) {
      const debtor = state.players.find((p) => p.id === state.debt!.debtorId);
      return debtor?.isBot && !debtor.bankrupt ? debtor.id : null;
    }
    const current = state.players[state.currentPlayerIndex];
    if (!current?.isBot || current.bankrupt) return null;
    if (
      state.phase === 'rolling' ||
      (state.phase === 'awaiting_buy' && state.pendingTileIndex !== null) ||
      state.phase === 'turn_end'
    ) {
      return current.id;
    }
    return null;
  },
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
  getPendingBotPlayerId: (state) => {
    if (state.phase !== 'playing') return null;
    if (state.pendingUndo) {
      const target = state.players.find((p) => p.id === state.pendingUndo!.targetId);
      return target?.isBot ? target.id : null;
    }
    const current = state.players[state.currentPlayerIndex];
    if (!current?.isBot) return null;
    return state.moveHistory.length < state.board.length ? current.id : null;
  },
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
  getPendingBotPlayerId: (state) => {
    if (state.phase !== 'playing') return null;
    const actor = state.players[state.currentPlayerIndex];
    return actor?.isBot && !actor.finished && actor.hand.length > 0 ? actor.id : null;
  },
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
  getPendingBotPlayerId: (state) => {
    if (state.phase === 'game_over') return null;
    const current = state.players[state.currentPlayerIndex] ?? state.players[0];
    if (!current?.isBot) return null;
    if (state.phase === 'rolling') return current.id;
    if (
      state.phase === 'choosing_move' &&
      state.validTokenIndices.length > 0 &&
      state.lastDice !== null
    ) {
      return current.id;
    }
    return null;
  },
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
  getPendingBotPlayerId: (state) => {
    if (state.phase === 'game_over') return null;
    const drawer = state.players[state.drawerIndex];
    if (!drawer?.isBot) return null;
    if (
      state.phase === 'choosing_word' ||
      state.phase === 'drawing' ||
      state.phase === 'round_summary'
    ) {
      return drawer.id;
    }
    return null;
  },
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
  getPendingBotPlayerId: (state) => {
    if (state.phase !== 'betting') return null;
    const bot = state.players[state.currentPlayerIndex];
    return bot?.isBot && !bot.folded && !bot.allIn ? bot.id : null;
  },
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
  getPendingBotPlayerId: (state) => {
    if (state.phase === 'round_over') return null;
    const current = state.players[state.currentPlayerIndex];
    if (!current?.isBot) return null;
    if (state.phase === 'draw_or_eat') return current.id;
    if (state.phase === 'melding') {
      return !current.hasLaidMelds || current.hand.length > 0 ? current.id : null;
    }
    if (state.phase === 'discarding') {
      return current.hand.length > 0 ? current.id : null;
    }
    return null;
  },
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
  getPendingBotPlayerId: (state) => {
    if (state.phase === 'round_over') return null;
    if (state.phase === 'betting') {
      for (let i = 0; i < state.players.length; i++) {
        if (i === state.dealerIndex) continue;
        const p = state.players[i];
        if (p.isBot && !p.betConfirmed) return p.id;
      }
      return null;
    }
    if (state.phase === 'player_turns') {
      const actor = state.players[state.currentPlayerIndex];
      return actor?.isBot && !actor.stood && !actor.busted ? actor.id : null;
    }
    if (state.phase === 'dealer_turn') {
      const dealer = state.players[state.dealerIndex];
      return dealer?.isBot && !dealer.stood && !dealer.busted ? dealer.id : null;
    }
    return null;
  },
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
  getPendingBotPlayerId: (state) => {
    if (state.phase !== 'playing') return null;
    const current = state.players[state.currentPlayerIndex] ?? state.players[0];
    return current?.isBot ? current.id : null;
  },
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
  getPendingBotPlayerId: (state) => {
    if (state.phase === 'game_over') return null;
    if (state.phase === 'setup') {
      const bot = state.players.find((p) => p.isBot && !p.ready);
      return bot ? bot.id : null;
    }
    const bot = state.players[state.currentPlayerIndex];
    return bot?.isBot ? bot.id : null;
  },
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
  getPendingBotPlayerId: (state) => {
    if (state.phase !== 'answering') return null;
    const pendingBot = state.players.find(
      (p) => p.isBot && !state.lockedPlayerIds.includes(p.id)
    );
    return pendingBot ? pendingBot.id : null;
  },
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
  getPendingBotPlayerId: (state) => {
    if (state.phase === 'game_over') return null;
    const actor = state.players[state.currentPlayerIndex];
    if (!actor?.isBot) return null;
    if (state.phase === 'resolving_mismatch') return actor.id;
    const hasUnmatched = state.cards.some(
      (card) => card.matchedBy === null && !state.flippedIndices.includes(card.index)
    );
    return hasUnmatched ? actor.id : null;
  },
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
  getPendingBotPlayerId: (state) => {
    if (state.phase !== 'playing') return null;
    if (state.cols !== 7 || state.rows !== 6) return null;
    const actor = state.players[state.currentPlayerIndex];
    if (!actor?.isBot) return null;
    for (let c = 0; c < 7; c++) {
      if ((state.board[c] ?? 0) === 0) return actor.id;
    }
    return null;
  },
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
  getPendingBotPlayerId: (state) => {
    if (state.phase === 'ready' && state.players.length > 0 && state.players.every((p) => p.isBot)) {
      return state.players[0].id;
    }
    return null;
  },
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
  getPendingBotPlayerId: (state) => {
    if (state.phase === 'round_over') return null;
    const actor = state.players[state.currentPlayerIndex];
    if (!actor?.isBot) return null;
    if (state.phase === 'bao_sam') return actor.id;
    return actor.hand.length > 0 ? actor.id : null;
  },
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
  getPendingBotPlayerId: (state) => {
    if (state.phase !== 'playing') return null;
    const current = state.players[state.currentPlayerIndex];
    return current?.isBot && !current.eliminated ? current.id : null;
  },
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
  getPendingBotPlayerId: (state) => {
    if (state.phase !== 'arranging') return null;
    const bot = state.players.find((p) => p.isBot && !p.confirmed);
    return bot ? bot.id : null;
  },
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
  getPendingBotPlayerId: (state) => {
    if (state.phase === 'showdown') return null;
    const bot = state.players[state.currentPlayerIndex];
    return bot?.isBot && !bot.folded && !bot.allIn ? bot.id : null;
  },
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
  getPendingBotPlayerId: (state) => {
    if (state.phase === 'showdown') return null;
    if (state.phase === 'betting') {
      const dealer = state.players[state.dealerIndex] ?? state.players[0];
      const bot = state.players.find(
        (p) => p.isBot && p.id !== dealer?.id && !p.hasPlacedBet
      );
      return bot ? bot.id : null;
    }
    if (state.phase === 'peeling') {
      const bot = state.players.find((p) => p.isBot && p.revealedCount < 3);
      return bot ? bot.id : null;
    }
    return null;
  },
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
  getPendingBotPlayerId: (state) => {
    if (state.phase === 'round_over') return null;
    const current = state.players[state.currentPlayerIndex] ?? state.players[0];
    return current?.isBot && !current.eliminated && current.hand.length > 0 ? current.id : null;
  },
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
  getPendingBotPlayerId: (state) => {
    if (state.phase === 'showdown') return null;
    const bot = state.players[state.currentPlayerIndex];
    return bot?.isBot && !bot.folded && !bot.allIn ? bot.id : null;
  },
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
  getPendingBotPlayerId: (state) => {
    if (state.phase === 'round_over') return null;
    if (state.phase === 'attacking') {
      const attacker = state.players[state.attackerIndex];
      if (!attacker?.isBot) return null;
      if (state.tablePairs.length === 0 && attacker.hand.length === 0) return null;
      return attacker.id;
    }
    if (state.phase === 'defending') {
      const defender = state.players[state.defenderIndex];
      if (!defender?.isBot) return null;
      const openPair = state.tablePairs[state.tablePairs.length - 1];
      if (!openPair || openPair.defenseCard !== null) return null;
      return defender.id;
    }
    return null;
  },
  isGameOver: (state) => state.phase === 'round_over',
});

// 23. Tiến Lên Miền Bắc (Northern Vietnamese Strict Suit/Color 13-Card Game)
registerGameEngine<TienLenMBState, TienLenMBAction, TienLenMBSettings>({
  id: 'tienlenmb',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_TIENLENMB_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialTienLenMBState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyTienLenMBAction(state, action, rng),
  getNextBotAction: (state) => getNextTienLenMBBotAction(state),
  getPendingBotPlayerId: (state) => {
    if (state.phase !== 'playing') return null;
    const actor = state.players[state.currentPlayerIndex];
    return actor?.isBot && !actor.finished && actor.hand.length > 0 ? actor.id : null;
  },
  isGameOver: (state) => state.phase === 'round_over',
});

// 24. Blackjack 21 Casino (4-Deck Shoe, Double, Split, Insurance)
registerGameEngine<BlackjackState, BlackjackAction, BlackjackSettings>({
  id: 'blackjack',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_BLACKJACK_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialBlackjackState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyBlackjackAction(state, action, rng),
  getNextBotAction: (state) => getNextBlackjackBotAction(state),
  getPendingBotPlayerId: (state) => {
    if (state.phase === 'hand_over') return null;
    if (state.phase === 'betting') {
      const bot = state.players.find((p) => p.isBot && !p.hasBet);
      return bot ? bot.id : null;
    }
    if (state.phase === 'insurance') {
      const bot = state.players.find((p) => p.isBot && p.insuranceDecision === 'pending');
      return bot ? bot.id : null;
    }
    if (state.phase === 'player_turns') {
      const bot = state.players[state.activePlayerIndex];
      if (!bot?.isBot) return null;
      const hand = bot.hands[state.activeHandIndex];
      return hand && !hand.stood ? bot.id : null;
    }
    return null;
  },
  isGameOver: (state) => state.phase === 'hand_over',
});

// 25. Bài Tám Điên (Crazy Eights)
registerGameEngine<Crazy8State, Crazy8Action, Crazy8Settings>({
  id: 'crazy8',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_CRAZY8_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialCrazy8State(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyCrazy8Action(state, action, rng),
  getNextBotAction: (state) => getNextCrazy8BotAction(state),
  getPendingBotPlayerId: (state) => {
    if (state.phase !== 'playing') return null;
    const active = state.players[state.currentPlayerIndex];
    return active?.isBot ? active.id : null;
  },
  isGameOver: (state) => state.phase === 'game_over',
});

// 26. Chiến Trận Bài 3 Làn (Tactical Card War)
registerGameEngine<CardWarState, CardWarAction, CardWarSettings>({
  id: 'cardwar',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_CARDWAR_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialCardWarState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyCardWarAction(state, action, rng),
  getNextBotAction: (state) => getNextCardWarBotAction(state),
  getPendingBotPlayerId: (state) => {
    if (state.phase === 'game_over') return null;
    if (state.phase === 'round_reveal') {
      return state.players.length > 0 && state.players.every((p) => p.isBot)
        ? state.players[0].id
        : null;
    }
    if (state.phase === 'picking' || state.phase === 'war') {
      for (const contenderId of state.activeContenderIds) {
        if (state.selectedCards[contenderId] !== null) continue;
        const player = state.players.find((p) => p.id === contenderId);
        if (player?.isBot && player.hand.length > 0) return player.id;
      }
    }
    return null;
  },
  isGameOver: (state) => state.phase === 'game_over',
});

// 27. Cờ Vua 3D (FIDE Chess)
registerGameEngine<ChessState, ChessAction, ChessSettings>({
  id: 'chess',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_CHESS_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialChessState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyChessAction(state, action, rng),
  getNextBotAction: (state) => getNextChessBotAction(state),
  getPendingBotPlayerId: (state) => {
    if (state.phase !== 'playing') return null;
    const bot = state.players[state.currentPlayerIndex];
    return bot?.isBot ? bot.id : null;
  },
  isGameOver: (state) => state.phase === 'game_over',
});

// 28. Cờ Tướng Việt Nam (Xiangqi 9x10)
registerGameEngine<XiangqiState, XiangqiAction, XiangqiSettings>({
  id: 'xiangqi',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_XIANGQI_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialXiangqiState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyXiangqiAction(state, action, rng),
  getNextBotAction: (state) => getNextXiangqiBotAction(state),
  getPendingBotPlayerId: (state) => {
    if (state.phase !== 'playing') return null;
    const bot = state.players[state.currentPlayerIndex];
    return bot?.isBot ? bot.id : null;
  },
  isGameOver: (state) => state.phase === 'game_over',
});

// 29. Cờ Lật Othello (Reversi 8x8)
registerGameEngine<OthelloState, OthelloAction, OthelloSettings>({
  id: 'othello',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_OTHELLO_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialOthelloState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyOthelloAction(state, action, rng),
  getNextBotAction: (state) => getNextOthelloBotAction(state),
  getPendingBotPlayerId: (state) => {
    if (state.phase !== 'playing') return null;
    const actor = state.players[state.currentPlayerIndex];
    return actor?.isBot ? actor.id : null;
  },
  isGameOver: (state) => state.phase === 'game_over',
});

// 30. Cờ Đam Quốc Tế (Checkers 8x8)
registerGameEngine<CheckersState, CheckersAction, CheckersSettings>({
  id: 'checkers',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_CHECKERS_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialCheckersState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyCheckersAction(state, action, rng),
  getNextBotAction: (state) => getNextCheckersBotAction(state),
  getPendingBotPlayerId: (state) => {
    if (state.phase !== 'playing') return null;
    const active = state.players[state.currentPlayerIndex];
    return active?.isBot && state.validMoves.length > 0 ? active.id : null;
  },
  isGameOver: (state) => state.phase === 'game_over',
});

// 31. Ô Ăn Quan Dân Gian (Vietnamese Mancala)
registerGameEngine<OanQuanState, OanQuanAction, OanQuanSettings>({
  id: 'oanquan',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_OANQUAN_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialOanQuanState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyOanQuanAction(state, action, rng),
  getNextBotAction: (state) => getNextOanQuanBotAction(state),
  getPendingBotPlayerId: (state) => {
    if (state.phase !== 'playing') return null;
    const active = state.players[state.currentPlayerIndex];
    return active?.isBot ? active.id : null;
  },
  isGameOver: (state) => state.phase === 'game_over',
});

// 32. Bầu Cua Tôm Cá 3D (Vietnamese 3-Dice Folk Game)
registerGameEngine<BauCuaState, BauCuaAction, BauCuaSettings>({
  id: 'baucua',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_BAUCUA_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialBauCuaState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyBauCuaAction(state, action, rng),
  getNextBotAction: (state) => getNextBauCuaBotAction(state),
  getPendingBotPlayerId: (state) => {
    if (state.phase !== 'betting') return null;
    const bot = state.players.find((p) => p.isBot && !p.ready);
    return bot ? bot.id : null;
  },
  isGameOver: (state) => state.phase === 'round_over',
});

// 33. Tài Xỉu 3D Hoàng Gia (Sic Bo 3-Dice Royal)
registerGameEngine<TaiXiuState, TaiXiuAction, TaiXiuSettings>({
  id: 'taixiu',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_TAIXIU_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialTaiXiuState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyTaiXiuAction(state, action, rng),
  getNextBotAction: (state) => getNextTaiXiuBotAction(state),
  getPendingBotPlayerId: (state) => {
    if (state.phase !== 'betting') return null;
    const bot = state.players.find((p) => p.isBot && !p.ready);
    return bot ? bot.id : null;
  },
  isGameOver: (state) => state.phase === 'round_over',
});

// 34. Rắn Leo Thang Tình Yêu (Snakes & Ladders 100-Tile)
registerGameEngine<SnakesLaddersState, SnakesLaddersAction, SnakesLaddersSettings>({
  id: 'snakesladders',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_SNAKES_LADDERS_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialSnakesLaddersState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applySnakesLaddersAction(state, action, rng),
  getNextBotAction: (state) => getNextSnakesLaddersBotAction(state),
  getPendingBotPlayerId: (state) => {
    if (state.phase !== 'playing') return null;
    const current = state.players[state.currentPlayerIndex] ?? state.players[0];
    return current?.isBot ? current.id : null;
  },
  isGameOver: (state) => state.phase === 'game_over',
});

// 35. Xúc Xắc 5 Viên (Yahtzee 13-Category)
registerGameEngine<YahtzeeState, YahtzeeAction, YahtzeeSettings>({
  id: 'yahtzee',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_YAHTZEE_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialYahtzeeState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyYahtzeeAction(state, action, rng),
  getNextBotAction: (state) => getNextYahtzeeBotAction(state),
  getPendingBotPlayerId: (state) => {
    if (state.phase !== 'playing') return null;
    const current = state.players[state.currentPlayerIndex] ?? state.players[0];
    return current?.isBot ? current.id : null;
  },
  isGameOver: (state) => state.phase === 'game_over',
});

// 36. Bi-a 8 Bi Mini (Turn-Based 8-Ball Billiards)
registerGameEngine<BilliardsState, BilliardsAction, BilliardsSettings>({
  id: 'billiards',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_BILLIARDS_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialBilliardsState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyBilliardsAction(state, action, rng),
  getNextBotAction: (state) => getNextBilliardsBotAction(state),
  getPendingBotPlayerId: (state) => {
    if (state.phase === 'game_over') return null;
    const bot = state.players[state.currentPlayerIndex];
    return bot?.isBot ? bot.id : null;
  },
  isGameOver: (state) => state.phase === 'game_over',
});

// 37. Bóng Bàn Neon 60fps (Neon Pong)
registerGameEngine<PongState, PongAction, PongSettings>({
  id: 'pong',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_PONG_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialPongState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyPongAction(state, action, rng),
  getNextBotAction: (state) => getNextPongBotAction(state),
  getPendingBotPlayerId: (state) => {
    if (state.phase === 'game_over') return null;
    return state.players.length > 0 && state.players.every((p) => p.isBot)
      ? state.players[0].id
      : null;
  },
  isGameOver: (state) => state.phase === 'game_over',
});

// 38. Dò Mìn Đối Kháng (Competitive 12x8 Minesweeper)
registerGameEngine<MinesweeperState, MinesweeperAction, MinesweeperSettings>({
  id: 'minesweeper',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_MINESWEEPER_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialMinesweeperState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyMinesweeperAction(state, action, rng),
  getNextBotAction: (state) => getNextMinesweeperBotAction(state),
  getPendingBotPlayerId: (state) => {
    if (state.phase !== 'playing') return null;
    const active = state.players[state.currentPlayerIndex];
    return active?.isBot ? active.id : null;
  },
  isGameOver: (state) => state.phase === 'game_over',
});

// 39. Nối Ô Chiếm Đất (Dots & Boxes)
registerGameEngine<DotsBoxesState, DotsBoxesAction, DotsBoxesSettings>({
  id: 'dotsboxes',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_DOTSBOXES_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialDotsBoxesState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyDotsBoxesAction(state, action, rng),
  getNextBotAction: (state) => getNextDotsBoxesBotAction(state),
  getPendingBotPlayerId: (state) => {
    if (state.phase !== 'playing') return null;
    const bot = state.players[state.currentPlayerIndex];
    return bot?.isBot ? bot.id : null;
  },
  isGameOver: (state) => state.phase === 'game_over',
});

// 40. Đuổi Chữ Tiếng Việt (Vietnamese Hangman)
registerGameEngine<HangmanState, HangmanAction, HangmanSettings>({
  id: 'hangman',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_HANGMAN_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialHangmanState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyHangmanAction(state, action, rng),
  getNextBotAction: (state) => getNextHangmanBotAction(state),
  getPendingBotPlayerId: (state) => {
    if (state.phase === 'game_over') return null;
    if (state.phase === 'round_over') {
      const active = state.players[state.currentPlayerIndex];
      const bot = active?.isBot ? active : state.players.find((p) => p.isBot);
      return bot ? bot.id : null;
    }
    if (state.phase === 'setting_word') {
      const setter = state.players.find((p) => p.id === state.setterPlayerId);
      return setter?.isBot ? setter.id : null;
    }
    const active = state.players[state.currentPlayerIndex];
    return active?.isBot ? active.id : null;
  },
  isGameOver: (state) => state.phase === 'game_over',
});

// 41. Đấu Trường 2048 Song Song (Parallel 2048 Duel)
registerGameEngine<Game2048State, Game2048Action, Game2048Settings>({
  id: 'game2048',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_GAME2048_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialGame2048State(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyGame2048Action(state, action, rng),
  getNextBotAction: (state) => getNextGame2048BotAction(state),
  getPendingBotPlayerId: (state) => {
    if (state.phase !== 'playing') return null;
    let bestId: string | null = null;
    let bestMoves = -1;
    for (const p of state.players) {
      if (!p.isBot || state.finishedPlayers[p.id]) continue;
      const left = state.movesLeft[p.id] ?? 0;
      if (left <= 0 || !state.boards[p.id]) continue;
      if (bestId === null || p.movesLeft > bestMoves) {
        bestId = p.id;
        bestMoves = p.movesLeft;
      }
    }
    return bestId;
  },
  isGameOver: (state) => state.phase === 'game_over',
});

// 42. Thật Lòng Hay Thử Thách 3D (Spin-the-Bottle Truth or Dare)
registerGameEngine<TruthOrDareState, TruthOrDareAction, TruthOrDareSettings>({
  id: 'truthordare',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_TRUTHORDARE_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialTruthOrDareState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyTruthOrDareAction(state, action, rng),
  getNextBotAction: (state) => getNextTruthOrDareBotAction(state),
  getPendingBotPlayerId: (state) => {
    if (state.phase === 'game_over') return null;
    if (state.phase === 'spinning') {
      const spinner = state.players[state.currentPlayerIndex];
      return spinner?.isBot ? spinner.id : null;
    }
    if (state.phase === 'choosing') {
      const target = state.players.find((p) => p.id === state.targetPlayerId);
      return target?.isBot ? target.id : null;
    }
    if (state.phase === 'performing') {
      const rater = state.players.find((p) => p.id === state.raterPlayerId);
      return rater?.isBot ? rater.id : null;
    }
    if (state.phase === 'round_over') {
      const active = state.players[state.currentPlayerIndex];
      const bot = active?.isBot ? active : state.players.find((p) => p.isBot);
      return bot ? bot.id : null;
    }
    return null;
  },
  isGameOver: (state) => state.phase === 'game_over',
});

// 43. Bóng Đá Mini 60fps (Neon Stadium Top-Down Soccer Duel)
registerGameEngine<MiniSoccerState, MiniSoccerAction, MiniSoccerSettings>({
  id: 'minisoccer',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_MINI_SOCCER_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialMiniSoccerState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyMiniSoccerAction(state, action, rng),
  getNextBotAction: (state) => getNextMiniSoccerBotAction(state),
  getPendingBotPlayerId: (state) => {
    if (state.phase === 'game_over') return null;
    const botPlayer = state.players.find((p) => p.isBot);
    if (!botPlayer) return null;
    if (state.phase === 'goal_pause') return botPlayer.id;
    return state.players.every((p) => p.isBot) ? state.players[0].id : null;
  },
  isGameOver: (state) => state.phase === 'game_over',
});

// 44. Xếp Gạch Đối Kháng 60fps (7-Bag Tetris Duel with Heart Garbage)
registerGameEngine<TetrisDuelState, TetrisDuelAction, TetrisDuelSettings>({
  id: 'tetrisduel',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_TETRIS_DUEL_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialTetrisDuelState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyTetrisDuelAction(state, action, rng),
  getNextBotAction: (state) => getNextTetrisDuelBotAction(state),
  getPendingBotPlayerId: (state) => {
    if (state.phase === 'game_over') return null;
    const botPlayer = state.players.find((p) => p.isBot);
    if (!botPlayer) return null;
    if (state.phase === 'round_over') return botPlayer.id;
    if (!state.players.every((p) => p.isBot)) return null;
    const totalLines = state.players.reduce((s, p) => s + p.lines, 0);
    if (totalLines > 0 && totalLines % 6 === 0) {
      const loserIdx = state.roundNumber % 2 === 0 ? 0 : 1;
      return state.players[loserIdx]?.id ?? null;
    }
    const actorIdx = (totalLines + state.roundNumber) % 2;
    return state.players[actorIdx]?.id ?? null;
  },
  isGameOver: (state) => state.phase === 'game_over',
});

// 45. Bắn Bóng Đôi 60fps (Hex-Grid Bubble Shooter Duel)
registerGameEngine<BubbleShooterState, BubbleShooterAction, BubbleShooterSettings>({
  id: 'bubbleshooter',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_BUBBLE_SHOOTER_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialBubbleShooterState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyBubbleShooterAction(state, action, rng),
  getNextBotAction: (state) => getNextBubbleShooterBotAction(state),
  getPendingBotPlayerId: (state) => {
    if (state.phase === 'game_over') return null;
    const botPlayer = state.players.find((p) => p.isBot);
    if (!botPlayer) return null;
    if (state.phase === 'round_over') return botPlayer.id;
    if (!state.players.every((p) => p.isBot)) return null;
    const totalPopped = state.players.reduce((sum, p) => sum + p.popped, 0);
    return state.players[(totalPopped + state.roundNumber) % state.players.length]?.id ?? null;
  },
  isGameOver: (state) => state.phase === 'game_over',
});

// 46. Đoán Ý Người Thương (84+ Vietnamese Couple Prompts)
registerGameEngine<LoveMatchState, LoveMatchAction, LoveMatchSettings>({
  id: 'lovematch',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_LOVE_MATCH_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialLoveMatchState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyLoveMatchAction(state, action, rng),
  getNextBotAction: (state) => getNextLoveMatchBotAction(state),
  getPendingBotPlayerId: (state) => getPendingLoveMatchBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 47. Rắn Neon Đối Kháng 60fps (Neon Arena Snake Battle)
registerGameEngine<SnakeBattleState, SnakeBattleAction, SnakeBattleSettings>({
  id: 'snakebattle',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_SNAKE_BATTLE_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialSnakeBattleState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applySnakeBattleAction(state, action, rng),
  getNextBotAction: (state) => getNextSnakeBattleBotAction(state),
  getPendingBotPlayerId: (state) => getPendingSnakeBattleBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 48. Ghép Hoa Quả Suika 60fps (2D Physics Watermelon Merge Duel)
registerGameEngine<SuikaDuelState, AnyGameAction, SuikaDuelSettings>({
  id: 'suikaduel',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_SUIKA_DUEL_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialSuikaDuelState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applySuikaDuelAction(state, action as unknown as SuikaDuelAction, rng),
  getNextBotAction: (state) =>
    getNextSuikaDuelBotAction(state) as unknown as AnyGameAction | null,
  getPendingBotPlayerId: (state) => {
    if (state.phase === 'round_over') {
      return state.players.find((p) => p.isBot)?.id ?? null;
    }
    if (
      state.phase === 'playing' &&
      state.players.length > 0 &&
      state.players.every((p) => p.isBot)
    ) {
      const totalMerges = state.players.reduce((acc, p) => acc + p.merges, 0);
      const actor = state.players[totalMerges % state.players.length];
      return actor && actor.alive ? actor.id : null;
    }
    return null;
  },
  isGameOver: (state) => state.phase === 'game_over',
});

// 49. Phi Tiêu 301/501 (Tournament Bristle Dartboard)
registerGameEngine<DartsState, DartsAction, DartsSettings>({
  id: 'darts',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_DARTS_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialDartsState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyDartsAction(state, action, rng),
  getNextBotAction: (state) => getNextDartsBotAction(state),
  getPendingBotPlayerId: (state) => {
    if (state.phase !== 'playing') return null;
    const current = state.players[state.currentPlayerIndex];
    return current?.isBot ? current.id : null;
  },
  isGameOver: (state) => state.phase === 'game_over',
});

// 50. Giai Điệu Đôi Ta (4-Lane 60fps Rhythm Tap Duel)
registerGameEngine<RhythmTapState, RhythmTapAction, RhythmTapSettings>({
  id: 'rhythmtap',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_RHYTHM_TAP_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialRhythmTapState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) => {
    const res = applyRhythmTapAction(state, action, rng);
    return res.ok ? { ok: true, state: res.state } : { ok: false, state, error: res.error };
  },
  getNextBotAction: (state) => getNextRhythmTapBotAction(state),
  getPendingBotPlayerId: (state) => getPendingRhythmTapBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 51. Đập Chuột Chũi 60fps (9-Burrow Whack-a-Mole Arcade Duel)
registerGameEngine<WhackAMoleState, WhackAMoleAction, WhackAMoleSettings>({
  id: 'whackamole',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_WHACK_A_MOLE_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialWhackAMoleState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyWhackAMoleAction(state, action, rng),
  getNextBotAction: (state) => getNextWhackAMoleBotAction(state),
  getPendingBotPlayerId: (state) => getPendingWhackAMoleBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 52. Chim Vỗ Cánh Đối Kháng 60fps (Shared-Pipe Flappy Bird Race)
registerGameEngine<FlappyDuelState, AnyGameAction, FlappyDuelSettings>({
  id: 'flappyduel',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_FLAPPY_DUEL_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialFlappyDuelState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyFlappyDuelAction(state, action as unknown as FlappyDuelAction, rng),
  getNextBotAction: (state) =>
    getNextFlappyDuelBotAction(state) as unknown as AnyGameAction | null,
  getPendingBotPlayerId: (state) => {
    if (state.phase === 'round_over') {
      return state.players.find((p) => p.isBot)?.id ?? null;
    }
    if (
      state.phase === 'playing' &&
      state.players.length > 0 &&
      state.players.every((p) => p.isBot)
    ) {
      const totalPipes = state.players.reduce((acc, p) => acc + p.pipesCleared, 0);
      const actor = state.players[totalPipes % state.players.length];
      return actor && actor.alive ? actor.id : null;
    }
    return null;
  },
  isGameOver: (state) => state.phase === 'game_over',
});

// 53. Đoán Từ 5 Chữ Wordle Đôi (164+ Vietnamese 5-Letter Wordle Duel)
registerGameEngine<WordleState, WordleAction, WordleSettings>({
  id: 'wordle',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_WORDLE_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialWordleState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) => {
    const res = applyWordleAction(state, action, rng);
    return res.ok ? { ok: true, state: res.state } : { ok: false, state, error: res.error };
  },
  getNextBotAction: (state) => getNextWordleBotAction(state),
  getPendingBotPlayerId: (state) => getPendingWordleBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 54. Ghi Nhớ Sắc Màu Âm Nhạc (4-Pad Musical Simon Says Showdown)
registerGameEngine<SimonSaysState, SimonSaysAction, SimonSaysSettings>({
  id: 'simonsays',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_SIMON_SAYS_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialSimonSaysState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applySimonSaysAction(state, action, rng),
  getNextBotAction: (state) => getNextSimonSaysBotAction(state),
  getPendingBotPlayerId: (state) => getPendingSimonSaysBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 55. Phản Xạ Tia Chớp (Millisecond Reflex Duel & Split-Screen 2P)
registerGameEngine<ReactionDuelState, ReactionDuelAction, ReactionDuelSettings>({
  id: 'reactionduel',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_REACTION_DUEL_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialReactionDuelState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) => {
    const res = applyReactionDuelAction(state, action, rng);
    return res.ok ? { ok: true, state: res.state } : { ok: false, state, error: res.error };
  },
  getNextBotAction: (state) => getNextReactionDuelBotAction(state),
  getPendingBotPlayerId: (state) => getPendingReactionDuelBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 56. Phá Gạch Neon 60fps (Arkanoid Brick Breaker Duel)
registerGameEngine<BrickBreakerState, BrickBreakerAction, BrickBreakerSettings>({
  id: 'brickbreaker',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_BRICK_BREAKER_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialBrickBreakerState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyBrickBreakerAction(state, action, rng),
  getNextBotAction: (state) => getNextBrickBreakerBotAction(state),
  getPendingBotPlayerId: (state) => {
    if (state.phase === 'round_over') {
      return state.players.find((p) => p.isBot)?.id ?? null;
    }
    if (
      state.phase === 'playing' &&
      state.players.length >= 2 &&
      state.players.every((p) => p.isBot)
    ) {
      return state.players[(state.roundNumber - 1) % 2]?.id ?? null;
    }
    return null;
  },
  isGameOver: (state) => state.phase === 'game_over',
});

// 57. Tính Nhanh Siêu Tốc (45s Rapid Mental Math Sprint Duel)
registerGameEngine<MathDuelState, AnyGameAction, MathDuelSettings>({
  id: 'mathduel',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_MATH_DUEL_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialMathDuelState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyMathDuelAction(state, action as unknown as MathDuelAction, rng),
  getNextBotAction: (state) =>
    getNextMathDuelBotAction(state) as unknown as AnyGameAction | null,
  getPendingBotPlayerId: (state) => getPendingMathDuelBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 58. Kéo Búa Bao Siêu Cấp (Classic 3 & 5-Element RPSLS Mind-Game Duel)
registerGameEngine<RpslsState, RpslsAction, RpslsSettings>({
  id: 'rpsls',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_RPSLS_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialRpslsState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyRpslsAction(state, action, rng),
  getNextBotAction: (state) => getNextRpslsBotAction(state),
  getPendingBotPlayerId: (state) => getPendingRpslsBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 59. Đấu Trường Sudoku Mini 6×6 (Rapid Couple 6x6 Sudoku Race)
registerGameEngine<SudokuDuelState, AnyGameAction, SudokuDuelSettings>({
  id: 'sudokuduel',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_SUDOKU_DUEL_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialSudokuDuelState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applySudokuDuelAction(state, action as unknown as SudokuDuelAction, rng),
  getNextBotAction: (state) =>
    getNextSudokuDuelBotAction(state) as unknown as AnyGameAction | null,
  getPendingBotPlayerId: (state) => getPendingSudokuDuelBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 60. Bắn Cung Tình Yêu 60fps (Cupid Sunset Wind-Ballistic Archery Finale)
registerGameEngine<ArcheryDuelState, ArcheryDuelAction, ArcheryDuelSettings>({
  id: 'archeryduel',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_ARCHERY_DUEL_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialArcheryDuelState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyArcheryDuelAction(state, action, rng),
  getNextBotAction: (state) => getNextArcheryDuelBotAction(state),
  getPendingBotPlayerId: (state) => getPendingArcheryDuelBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 61. Hứng Bánh & Tim Rơi 60fps (Picnic Catcher Arcade Duel)
registerGameEngine<HeartCatcherState, HeartCatcherAction, HeartCatcherSettings>({
  id: 'heartcatcher',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_HEART_CATCHER_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialHeartCatcherState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyHeartCatcherAction(state, action, rng),
  getNextBotAction: (state) => getNextHeartCatcherBotAction(state),
  getPendingBotPlayerId: (state) => getPendingHeartCatcherBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 62. Ghép Hình Trượt 3×3 / 4×4 (Pastel Sliding Puzzle Race)
registerGameEngine<SlidingPuzzleState, AnyGameAction, SlidingPuzzleSettings>({
  id: 'slidingpuzzle',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_SLIDING_PUZZLE_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialSlidingPuzzleState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applySlidingPuzzleAction(state, action as unknown as SlidingPuzzleAction, rng),
  getNextBotAction: (state) =>
    getNextSlidingPuzzleBotAction(state) as unknown as AnyGameAction | null,
  getPendingBotPlayerId: (state) => getPendingSlidingPuzzleBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 63. Cờ Thú Việt Nam (Đấu Thú Kỳ 9×7 Jungle Chess)
registerGameEngine<JungleState, JungleAction, JungleSettings>({
  id: 'jungleshowdown',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_JUNGLE_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialJungleState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyJungleAction(state, action, rng),
  getNextBotAction: (state) => getNextJungleBotAction(state),
  getPendingBotPlayerId: (state) => getPendingJungleBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 64. Chuyện Tình Hài Hước (Interactive 5-Chapter Couple Storybook)
registerGameEngine<LoveStoryState, LoveStoryAction, LoveStorySettings>({
  id: 'lovestory',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_LOVE_STORY_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialLoveStoryState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) => {
    const res = applyLoveStoryAction(state, action, rng);
    return res.ok ? { ok: true, state: res.state } : { ok: false, state, error: res.error };
  },
  getNextBotAction: (state) => getNextLoveStoryBotAction(state),
  getPendingBotPlayerId: (state) => getPendingLoveStoryBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 65. Mancala Kalah 6×2 (Classic Gem-Sowing Extra-Turn & Capture Strategy)
registerGameEngine<MancalaState, AnyGameAction, MancalaSettings>({
  id: 'mancala',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_MANCALA_SETTINGS }),
  createInitialState: (players, settings) => createInitialMancalaState(players, settings),
  applyAction: (state, action) => applyMancalaAction(state, action as unknown as MancalaAction),
  getNextBotAction: (state) =>
    getNextMancalaBotAction(state) as unknown as AnyGameAction | null,
  getPendingBotPlayerId: (state) => getPendingMancalaBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 66. Cờ Nối Đảo Hex 7×7 (Zero-Draw Honeycomb Connection Strategy)
registerGameEngine<HexConnectState, HexConnectAction, HexConnectSettings>({
  id: 'hexconnect',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_HEX_CONNECT_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialHexConnectState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyHexConnectAction(state, action, rng),
  getNextBotAction: (state) => getNextHexConnectBotAction(state),
  getPendingBotPlayerId: (state) => getPendingHexConnectBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 67. Bắn Phi Thuyền Đôi 60fps (Neon Galaxy Space Invaders Arcade Duel)
registerGameEngine<SpaceInvadersState, SpaceInvadersAction, SpaceInvadersSettings>({
  id: 'spaceinvaders',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_SPACE_INVADERS_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialSpaceInvadersState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applySpaceInvadersAction(state, action, rng),
  getNextBotAction: (state) => getNextSpaceInvadersBotAction(state),
  getPendingBotPlayerId: (state) => getPendingSpaceInvadersBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 68. Chọn Một Trong Hai (104 Vietnamese Couple This-or-That Dilemmas)
registerGameEngine<ThisOrThatState, ThisOrThatAction, ThisOrThatSettings>({
  id: 'thisorthat',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_THIS_OR_THAT_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialThisOrThatState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyThisOrThatAction(state, action, rng),
  getNextBotAction: (state) => getNextThisOrThatBotAction(state),
  getPendingBotPlayerId: (state) => getPendingThisOrThatBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 69. Cờ Vây Mini 9×9 (9x9 Mini Go with Komi 5.5, Ko & Chinese Area Scoring)
registerGameEngine<MiniGoState, AnyGameAction, MiniGoSettings>({
  id: 'minigo',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_MINIGO_SETTINGS }),
  createInitialState: (players, settings) => createInitialMiniGoState(players, settings),
  applyAction: (state, action) =>
    applyMiniGoAction(state, action as unknown as MiniGoAction),
  getNextBotAction: (state) =>
    getNextMiniGoBotAction(state) as unknown as AnyGameAction | null,
  getPendingBotPlayerId: (state) => getPendingMiniGoBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 70. Xếp Tháp Chọc Trời 60fps (Rainbow Isometric Tower Stacker Duel)
registerGameEngine<StackTowerState, StackTowerAction, StackTowerSettings>({
  id: 'stacktower',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_STACK_TOWER_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialStackTowerState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyStackTowerAction(state, action, rng),
  getNextBotAction: (state) => getNextStackTowerBotAction(state),
  getPendingBotPlayerId: (state) => getPendingStackTowerBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 71. Đánh Gôn Mini 60fps (6-Hole Par 18 Physics Mini-Golf)
registerGameEngine<MiniGolfState, MiniGolfAction, MiniGolfSettings>({
  id: 'minigolf',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_MINI_GOLF_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialMiniGolfState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyMiniGolfAction(state, action, rng),
  getNextBotAction: (state) => getNextMiniGolfBotAction(state),
  getPendingBotPlayerId: (state) => getPendingMiniGolfBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 72. Đảo Chữ Tiếng Việt (104 Curated Vietnamese Word Unscramble Duel)
registerGameEngine<WordScrambleState, WordScrambleAction, WordScrambleSettings>({
  id: 'wordscramble',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_WORD_SCRAMBLE_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialWordScrambleState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyWordScrambleAction(state, action, rng),
  getNextBotAction: (state) => getNextWordScrambleBotAction(state),
  getPendingBotPlayerId: (state) => getPendingWordScrambleBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 73. Giải Mã Két Sắt Màu (4-Peg × 6-Color Mastermind Vault Race)
registerGameEngine<MastermindState, AnyGameAction, MastermindSettings>({
  id: 'mastermind',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_MASTERMIND_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialMastermindState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyMastermindAction(state, action as unknown as MastermindAction, rng),
  getNextBotAction: (state) =>
    getNextMastermindBotAction(state) as unknown as AnyGameAction | null,
  getPendingBotPlayerId: (state) => getPendingMastermindBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 74. Bowling Đôi 60fps (5-Frame Ten-Pin Chain-Reaction Bowling)
registerGameEngine<Bowling2DState, Bowling2DAction, Bowling2DSettings>({
  id: 'bowling2d',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_BOWLING2D_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialBowling2DState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyBowling2DAction(state, action, rng),
  getNextBotAction: (state) => getNextBowling2DBotAction(state),
  getPendingBotPlayerId: (state) => getPendingBowling2DBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 75. Pháo Binh Gió Lượn 60fps (Wind-Adjusted Parabolic Artillery Duel)
registerGameEngine<Tanks2DState, Tanks2DAction, Tanks2DSettings>({
  id: 'tanks2d',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_TANKS_2D_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialTanks2DState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyTanks2DAction(state, action, rng),
  getNextBotAction: (state) => getNextTanks2DBotAction(state),
  getPendingBotPlayerId: (state) => getPendingTanks2DBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 76. Phản Xạ Sắc Màu Stroop (12-Round Vietnamese Color-vs-Word Reflex Duel)
registerGameEngine<ColorMatchState, ColorMatchAction, ColorMatchSettings>({
  id: 'colormatch',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_COLOR_MATCH_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialColorMatchState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyColorMatchAction(state, action, rng),
  getNextBotAction: (state) => getNextColorMatchBotAction(state),
  getPendingBotPlayerId: (state) => getPendingColorMatchBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 77. Nối Hình Pikachu Đôi (6×10 Onet Max-2-Turns Pair Matcher)
registerGameEngine<PikachuConnectState, AnyGameAction, PikachuConnectSettings>({
  id: 'pikachuconnect',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_PIKACHU_CONNECT_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialPikachuConnectState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyPikachuConnectAction(state, action as unknown as PikachuConnectAction, rng),
  getNextBotAction: (state) =>
    getNextPikachuConnectBotAction(state) as unknown as AnyGameAction | null,
  getPendingBotPlayerId: (state) => getPendingPikachuConnectBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 78. Thả Bi May Mắn Plinko 60fps (10-Row Peg Pyramid Multiplier Duel)
registerGameEngine<PlinkoState, PlinkoAction, PlinkoSettings>({
  id: 'plinko',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_PLINKO_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialPlinkoState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyPlinkoAction(state, action, rng),
  getNextBotAction: (state) => getNextPlinkoBotAction(state),
  getPendingBotPlayerId: (state) => getPendingPlinkoBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 79. Đua Xe Drift Mini 60fps (3-Lap Neon Drift Circuit Duel)
registerGameEngine<MiniRacerState, MiniRacerAction, MiniRacerSettings>({
  id: 'miniracer',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_MINI_RACER_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialMiniRacerState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyMiniRacerAction(state, action, rng),
  getNextBotAction: (state) => getNextMiniRacerBotAction(state),
  getPendingBotPlayerId: (state) => getPendingMiniRacerBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 80. Đua Gõ Thơ Tình (80 Vietnamese Couple Quotes & Poems Speed Race)
registerGameEngine<TypingLoveState, TypingLoveAction, TypingLoveSettings>({
  id: 'typinglove',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_TYPING_LOVE_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialTypingLoveState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyTypingLoveAction(state, action, rng),
  getNextBotAction: (state) => getNextTypingLoveBotAction(state),
  getPendingBotPlayerId: (state) => getPendingTypingLoveBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 81. Domino Xếp Khớp Đôi (28-Tile Double-Six Folk Dominoes)
registerGameEngine<DominoState, AnyGameAction, DominoSettings>({
  id: 'domino',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_DOMINO_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialDominoState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyDominoAction(state, action as unknown as DominoAction, rng),
  getNextBotAction: (state) =>
    getNextDominoBotAction(state) as unknown as AnyGameAction | null,
  getPendingBotPlayerId: (state) => getPendingDominoBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 82. Đổ Xí Ngầu Tham Lam 3000 (Push-Your-Luck 6-Dice Farkle Folk Duel)
registerGameEngine<FarkleState, FarkleAction, FarkleSettings>({
  id: 'farkle',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_FARKLE_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialFarkleState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyFarkleAction(state, action, rng),
  getNextBotAction: (state) => getNextFarkleBotAction(state),
  getPendingBotPlayerId: (state) => getPendingFarkleBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 83. Chém Hoa Quả Đôi 60fps (Parabolic Katana Fruit Slicer Arcade Duel)
registerGameEngine<FruitNinjaState, FruitNinjaAction, FruitNinjaSettings>({
  id: 'fruitninja',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_FRUIT_NINJA_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialFruitNinjaState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyFruitNinjaAction(state, action, rng),
  getNextBotAction: (state) => getNextFruitNinjaBotAction(state),
  getPendingBotPlayerId: (state) => getPendingFruitNinjaBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 84. Tranh Mật Mã Nonogram 5×5 (20 Handcrafted Pixel-Art Picross Duel)
registerGameEngine<NonogramState, NonogramAction, NonogramSettings>({
  id: 'nonogram',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_NONOGRAM_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialNonogramState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyNonogramAction(state, action, rng),
  getNextBotAction: (state) => getNextNonogramBotAction(state),
  getPendingBotPlayerId: (state) => getPendingNonogramBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 85. Gin Rummy 10 Lá (Exact Optimal Meld Partition, Gin & Undercut)
registerGameEngine<GinRummyState, AnyGameAction, GinRummySettings>({
  id: 'ginrummy',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_GIN_RUMMY_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialGinRummyState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyGinRummyAction(state, action as unknown as GinRummyAction, rng),
  getNextBotAction: (state) =>
    getNextGinRummyBotAction(state) as unknown as AnyGameAction | null,
  getPendingBotPlayerId: (state) => getPendingGinRummyBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 86. Bắt Tim Tránh Q♠ (2–4 Player Trick-Taking Hearts with Shoot the Moon)
registerGameEngine<HeartsState, HeartsAction, HeartsSettings>({
  id: 'hearts',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_HEARTS_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialHeartsState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyHeartsAction(state, action, rng),
  getNextBotAction: (state) => getNextHeartsBotAction(state),
  getPendingBotPlayerId: (state) => getPendingHeartsBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 87. Pinball Vũ Trụ 60fps (Cosmic Neon Flipper Arcade Cabinet)
registerGameEngine<PinballState, PinballAction, PinballSettings>({
  id: 'pinball',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_PINBALL_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialPinballState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyPinballAction(state, action, rng),
  getNextBotAction: (state) => getNextPinballBotAction(state),
  getPendingBotPlayerId: (state) => getPendingPinballBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 88. Xóc Đĩa 4 Vị Tết (Vietnamese Tết 4-Token Folk Betting)
registerGameEngine<XocDiaState, XocDiaAction, XocDiaSettings>({
  id: 'xocdia',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_XOCDIA_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialXocDiaState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyXocDiaAction(state, action, rng),
  getNextBotAction: (state) => getNextXocDiaBotAction(state),
  getPendingBotPlayerId: (state) => getPendingXocDiaBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 89. Đấu Thầu Bích (2–4 Player Spades Bid & Trump Trick-Taking)
registerGameEngine<SpadesState, AnyGameAction, SpadesSettings>({
  id: 'spades',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_SPADES_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialSpadesState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applySpadesAction(state, action as unknown as SpadesAction, rng),
  getNextBotAction: (state) =>
    getNextSpadesBotAction(state) as unknown as AnyGameAction | null,
  getPendingBotPlayerId: (state) => getPendingSpadesBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 90. Cờ Backgammon (24-Point Walnut Strategy Board with Bar & Bearing Off)
registerGameEngine<BackgammonState, BackgammonAction, BackgammonSettings>({
  id: 'backgammon',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_BACKGAMMON_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialBackgammonState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyBackgammonAction(state, action, rng),
  getNextBotAction: (state) => getNextBackgammonBotAction(state),
  getPendingBotPlayerId: (state) => getPendingBackgammonBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 91. Ném Bóng Rổ Đôi 60fps (Sunset Streetball 60fps Hoops Shootout)
registerGameEngine<BasketballState, BasketballAction, BasketballSettings>({
  id: 'basketball',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_BASKETBALL_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialBasketballState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyBasketballAction(state, action, rng),
  getNextBotAction: (state) => getNextBasketballBotAction(state),
  getPendingBotPlayerId: (state) => getPendingBasketballBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 92. Xúc Xắc Nói Dối (2–4 Player Perudo Bluffing Dice with Wild 1★)
registerGameEngine<LiarsDiceState, LiarsDiceAction, LiarsDiceSettings>({
  id: 'liarsdice',
  minPlayers: 2,
  maxPlayers: 4,
  getDefaultSettings: () => ({ ...DEFAULT_LIARS_DICE_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialLiarsDiceState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyLiarsDiceAction(state, action, rng),
  getNextBotAction: (state) => getNextLiarsDiceBotAction(state),
  getPendingBotPlayerId: (state) => getPendingLiarsDiceBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 93. Xếp Bài Klondike Tốc Độ (28-Card Rapid Solitaire Race)
registerGameEngine<SolitaireDuelState, AnyGameAction, SolitaireDuelSettings>({
  id: 'solitaireduel',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_SOLITAIRE_DUEL_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialSolitaireDuelState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applySolitaireDuelAction(state, action as unknown as SolitaireDuelAction, rng),
  getNextBotAction: (state) =>
    getNextSolitaireDuelBotAction(state) as unknown as AnyGameAction | null,
  getPendingBotPlayerId: (state) => getPendingSolitaireDuelBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 94. Cờ Chín Quân Hoàng Gia (Nine Men's Morris 24-Node Mill & Flying Strategy)
registerGameEngine<NineMenMorrisState, NineMenMorrisAction, NineMenMorrisSettings>({
  id: 'ninemenmorris',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_NINE_MEN_MORRIS_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialNineMenMorrisState(
      players.map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        isBot: Boolean(p.isBot),
      })),
      settings,
      rng
    ),
  applyAction: (state, action, rng = defaultRng) => {
    const res = applyNineMenMorrisAction(state, action, rng);
    return res.error
      ? { ok: false, state: res.state, error: res.error }
      : { ok: true, state: res.state };
  },
  getNextBotAction: (state) => getNextNineMenMorrisBotAction(state),
  getPendingBotPlayerId: (state) => getPendingNineMenMorrisBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 95. Nhảy Mây Đôi 60fps (Dawn-to-Starlight Vertical Cloud Climber)
registerGameEngine<DoodleJumpState, DoodleJumpAction, DoodleJumpSettings>({
  id: 'doodlejump',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_DOODLE_JUMP_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialDoodleJumpState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyDoodleJumpAction(state, action, rng),
  getNextBotAction: (state) => getNextDoodleJumpBotAction(state),
  getPendingBotPlayerId: (state) => getPendingDoodleJumpBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 96. Đố Vui Dân Gian Việt Nam (80 Curated Vietnamese Folk Riddles & 50/50)
registerGameEngine<VietRiddlesState, VietRiddlesAction, VietRiddlesSettings>({
  id: 'vietriddles',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_VIET_RIDDLES_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialVietRiddlesState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyVietRiddlesAction(state, action, rng),
  getNextBotAction: (state) => getNextVietRiddlesBotAction(state),
  getPendingBotPlayerId: (state) => getPendingVietRiddlesBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 97. Mạt Chược Xếp Tầng (2-Layer 36-Tile Guaranteed-Solvable Mahjong Solitaire Race)
registerGameEngine<MahjongSolState, AnyGameAction, MahjongSolSettings>({
  id: 'mahjongsol',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_MAHJONG_SOL_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialMahjongSolState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyMahjongSolAction(state, action as unknown as MahjongSolAction, rng),
  getNextBotAction: (state) =>
    getNextMahjongSolBotAction(state) as unknown as AnyGameAction | null,
  getPendingBotPlayerId: (state) => getPendingMahjongSolBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 98. Cribbage 61 Điểm (2-Player Mahogany Pegging Board, 15s, Runs & Crib)
registerGameEngine<CribbageState, CribbageAction, CribbageSettings>({
  id: 'cribbage',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_CRIBBAGE_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialCribbageState(
      players.map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        isBot: Boolean(p.isBot),
      })),
      settings,
      rng
    ),
  applyAction: (state, action, rng = defaultRng) => {
    const res = applyCribbageAction(state, action, rng);
    return res.error
      ? { ok: false, state: res.state, error: res.error }
      : { ok: true, state: res.state };
  },
  getNextBotAction: (state) => getNextCribbageBotAction(state),
  getPendingBotPlayerId: (state) => getPendingCribbageBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 99. Vượt Đường Đôi 60fps (Top-Down Traffic & River Log Crossing Race)
registerGameEngine<CrossyRoadState, CrossyRoadAction, CrossyRoadSettings>({
  id: 'crossyroad',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_CROSSY_ROAD_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialCrossyRoadState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyCrossyRoadAction(state, action, rng),
  getNextBotAction: (state) => getNextCrossyRoadBotAction(state),
  getPendingBotPlayerId: (state) => getPendingCrossyRoadBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});

// 100. Đèn Trời Ước Nguyện #100 (Centennial Hội An Starry Sky Lantern Festival)
registerGameEngine<LanternSkyState, LanternSkyAction, LanternSkySettings>({
  id: 'lanternsky',
  minPlayers: 2,
  maxPlayers: 2,
  getDefaultSettings: () => ({ ...DEFAULT_LANTERN_SKY_SETTINGS }),
  createInitialState: (players, settings, rng = defaultRng) =>
    createInitialLanternSkyState(players, settings, rng),
  applyAction: (state, action, rng = defaultRng) =>
    applyLanternSkyAction(state, action, rng),
  getNextBotAction: (state) => getNextLanternSkyBotAction(state),
  getPendingBotPlayerId: (state) => getPendingLanternSkyBotPlayerId(state),
  isGameOver: (state) => state.phase === 'game_over',
});
