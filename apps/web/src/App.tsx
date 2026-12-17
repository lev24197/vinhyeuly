import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getGameMeta,
  isGameOver,
  type AirHockeyAction,
  type AirHockeyState,
  type AnyGameAction,
  type ArcheryDuelAction,
  type ArcheryDuelState,
  type BackgammonAction,
  type BackgammonState,
  type BaiCaoAction,
  type BaiCaoState,
  type BaiTanAction,
  type BaiTanState,
  type BasketballAction,
  type BasketballState,
  type BattleshipAction,
  type BattleshipState,
  type BauCuaAction,
  type BauCuaState,
  type BilliardsAction,
  type BilliardsState,
  type BlackjackAction,
  type BlackjackState,
  type Bowling2DAction,
  type Bowling2DState,
  type BrickBreakerAction,
  type BrickBreakerState,
  type BubbleShooterAction,
  type BubbleShooterState,
  type CardWarAction,
  type CardWarState,
  type CaroAction,
  type CaroState,
  type CatTeAction,
  type CatTeState,
  type CheckersAction,
  type CheckersState,
  type ChessAction,
  type ChessState,
  type ColorMatchAction,
  type ColorMatchState,
  type Connect4Action,
  type Connect4State,
  type CoupleQuizAction,
  type CoupleQuizState,
  type Crazy8Action,
  type Crazy8State,
  type CribbageAction,
  type CribbageState,
  type CrossyRoadAction,
  type CrossyRoadState,
  type DartsAction,
  type DartsState,
  type DominoAction,
  type DominoState,
  type DoodleJumpAction,
  type DoodleJumpState,
  type DotsBoxesAction,
  type DotsBoxesState,
  type DrawGuessAction,
  type DrawGuessState,
  type FarkleAction,
  type FarkleState,
  type FlappyDuelAction,
  type FlappyDuelState,
  type FruitNinjaAction,
  type FruitNinjaState,
  type Game2048Action,
  type Game2048State,
  type GameId,
  type GinRummyAction,
  type GinRummyState,
  type HangmanAction,
  type HangmanState,
  type HeartCatcherAction,
  type HeartCatcherState,
  type HeartsAction,
  type HeartsState,
  type HexConnectAction,
  type HexConnectState,
  type JungleAction,
  type JungleState,
  type LanternSkyAction,
  type LanternSkyState,
  type LiarsDiceAction,
  type LiarsDiceState,
  type LiengAction,
  type LiengState,
  type LoveMatchAction,
  type LoveMatchState,
  type LoveStoryAction,
  type LoveStoryState,
  type LudoAction,
  type LudoState,
  type MahjongSolAction,
  type MahjongSolState,
  type MancalaAction,
  type MancalaState,
  type MastermindAction,
  type MastermindState,
  type MathDuelAction,
  type MathDuelState,
  type MauBinhAction,
  type MauBinhState,
  type MemoryAction,
  type MemoryState,
  type MiniGoAction,
  type MiniGoState,
  type MiniGolfAction,
  type MiniGolfState,
  type MiniRacerAction,
  type MiniRacerState,
  type MiniSoccerAction,
  type MiniSoccerState,
  type MinesweeperAction,
  type MinesweeperState,
  type MonopolyAction,
  type NineMenMorrisAction,
  type NineMenMorrisState,
  type NoiTuAction,
  type NoiTuState,
  type NonogramAction,
  type NonogramState,
  type OanQuanAction,
  type OanQuanState,
  type OthelloAction,
  type OthelloState,
  type PartialGameSettings,
  type PhomAction,
  type PhomState,
  type PikachuConnectAction,
  type PikachuConnectState,
  type PinballAction,
  type PinballState,
  type PlayerProfile,
  type PlinkoAction,
  type PlinkoState,
  type PokerAction,
  type PokerState,
  type PongAction,
  type PongState,
  type ReactionDuelAction,
  type ReactionDuelState,
  type ReactionEmoji,
  type RhythmTapAction,
  type RhythmTapState,
  type RoomSnapshot,
  type RpslsAction,
  type RpslsState,
  type SamLocAction,
  type SamLocState,
  type SimonSaysAction,
  type SimonSaysState,
  type SlidingPuzzleAction,
  type SlidingPuzzleState,
  type SnakeBattleAction,
  type SnakeBattleState,
  type SnakesLaddersAction,
  type SnakesLaddersState,
  type SolitaireDuelAction,
  type SolitaireDuelState,
  type SpaceInvadersAction,
  type SpaceInvadersState,
  type SpadesAction,
  type SpadesState,
  type StackTowerAction,
  type StackTowerState,
  type SudokuDuelAction,
  type SudokuDuelState,
  type SuikaDuelAction,
  type SuikaDuelState,
  type TaiXiuAction,
  type TaiXiuState,
  type Tanks2DAction,
  type Tanks2DState,
  type TetrisDuelAction,
  type TetrisDuelState,
  type ThisOrThatAction,
  type ThisOrThatState,
  type TienLenAction,
  type TienLenMBAction,
  type TienLenMBState,
  type TienLenState,
  type TransportMode,
  type TruthOrDareAction,
  type TruthOrDareState,
  type TypingLoveAction,
  type TypingLoveState,
  type UnoAction,
  type UnoState,
  type VietRiddlesAction,
  type VietRiddlesState,
  type WhackAMoleAction,
  type WhackAMoleState,
  type WordleAction,
  type WordleState,
  type WordScrambleAction,
  type WordScrambleState,
  type XiDachAction,
  type XiDachState,
  type XiToAction,
  type XiToState,
  type XiangqiAction,
  type XiangqiState,
  type XocDiaAction,
  type XocDiaState,
  type YahtzeeAction,
  type YahtzeeState,
} from '@couple-games/shared';
import { Loader2 } from 'lucide-react';
import { HubPage } from './components/HubPage';
import { LandscapeGuard } from './components/LandscapeGuard';
import {
  LandscapeStudioFrame,
  UiEditorFloatingTrigger,
  fetchServerDefaultLayouts,
  hydrateFromServerLayouts,
  type GameUiLayout,
} from './components/editor';
import {
  AchievementUnlockToast,
  emitAchievementUnlocks,
} from './components/shared/AchievementUnlockToast';
import { getBotDifficulty } from './components/shared/BotDifficultyToggle';
import { PerfMonitorPill } from './components/shared/PerfMonitorPill';
import { applyPerfModeToDocument } from './three/quality';
import { LocalTransport } from './transport/localTransport';
import type { ConnectionStatus, GameTransport } from './transport/types';
import {
  getCoupleRankInfo,
  getUnclaimedQuestCount,
  recordGamePlayed,
  recordReactionSent,
  useCoupleProgress,
} from './utils/coupleProgress';
import {
  awardPetTreats,
  getCouplePetSummary,
  useCouplePet,
} from './utils/couplePetStore';
import { useLoveNotes } from './utils/loveNotesStore';
import { useBucketList } from './utils/bucketListStore';
import { getWeeklyClaimableCount, useWeeklyChallenge } from './utils/weeklyChallengeStore';
import { canClaimTodayCheckin, useDailyCheckin } from './utils/dailyCheckinStore';
import { useDailyFortune } from './utils/fortuneStore';
import { COUPLE_BACKUP_RESTORED_EVENT } from './utils/coupleBackup';
import { recordRecentGame } from './utils/recentGames';
import {
  getNewlyUnlockedBadges,
  loadScoreboard,
  recordMatchResult,
  type ScoreboardData,
} from './utils/scoreboard';
import { soundManager, triggerHaptic } from './utils/sound';
import {
  createTournament,
  getTournamentSummaryLabel,
  recordTournamentRoundResult,
  useTournament,
} from './utils/tournamentStore';
import {
  clearPwaShortcutFromUrl,
  clearRoomInviteFromUrl,
  parsePwaShortcutFromUrl,
  parseRoomInviteFromUrl,
  sanitizeRoomCode,
} from './utils/roomInviteLink';
import {
  getOrCreatePlayerToken,
  loadProfile,
  saveProfile,
} from './utils/storage';
import {
  applyThemeToDocument,
  getCoupleThemeById,
  loadThemeId,
  saveThemeId,
  type CoupleThemeId,
} from './utils/themes';
import {
  OPEN_GAME_RULES_EVENT,
  openGameRulesGuide,
  type OpenGameRulesEventDetail,
} from './utils/gameRulesEvent';
import { useUiEditMode } from './utils/uiLayoutStore';

const ActionSpotlightHUD = lazy(() =>
  import('./components/shared/ActionSpotlightHUD').then((m) => ({
    default: m.ActionSpotlightHUD,
  }))
);
const VictoryConfettiOverlay = lazy(() =>
  import('./components/shared/VictoryConfettiOverlay').then((m) => ({
    default: m.VictoryConfettiOverlay,
  }))
);
const CoupleDareWheelModal = lazy(() =>
  import('./components/CoupleDareWheelModal').then((m) => ({ default: m.CoupleDareWheelModal }))
);
const CoupleQuestModal = lazy(() =>
  import('./components/CoupleQuestModal').then((m) => ({ default: m.CoupleQuestModal }))
);
const LobbyModal = lazy(() =>
  import('./components/LobbyModal').then((m) => ({ default: m.LobbyModal }))
);
const ScoreboardModal = lazy(() =>
  import('./components/ScoreboardModal').then((m) => ({ default: m.ScoreboardModal }))
);
const TournamentModal = lazy(() =>
  import('./components/TournamentModal').then((m) => ({ default: m.TournamentModal }))
);
const CouplePetModal = lazy(() =>
  import('./components/CouplePetModal').then((m) => ({ default: m.CouplePetModal }))
);
const MatchScrapbookModal = lazy(() =>
  import('./components/MatchScrapbookModal').then((m) => ({ default: m.MatchScrapbookModal }))
);
const CoupleLoveNotesModal = lazy(() =>
  import('./components/CoupleLoveNotesModal').then((m) => ({ default: m.CoupleLoveNotesModal }))
);
const LazyGameRulesGuideModal = lazy(() =>
  import('./components/GameRulesGuideModal').then((m) => ({ default: m.GameRulesGuideModal }))
);
const StudioSettingsModal = lazy(() =>
  import('./components/StudioSettingsModal').then((m) => ({ default: m.StudioSettingsModal }))
);
const RoomLobbyView = lazy(() =>
  import('./components/monopoly/RoomLobbyView').then((m) => ({ default: m.RoomLobbyView }))
);
const DailyCheckinModal = lazy(() =>
  import('./components/DailyCheckinModal').then((m) => ({ default: m.DailyCheckinModal }))
);
const DateNightPlannerModal = lazy(() =>
  import('./components/DateNightPlannerModal').then((m) => ({
    default: m.DateNightPlannerModal,
  }))
);
const ShortcutsGuideModal = lazy(() =>
  import('./components/ShortcutsGuideModal').then((m) => ({ default: m.ShortcutsGuideModal }))
);
const CoupleBucketListModal = lazy(() =>
  import('./components/CoupleBucketListModal').then((m) => ({
    default: m.CoupleBucketListModal,
  }))
);
const CoupleWeeklyModal = lazy(() =>
  import('./components/CoupleWeeklyModal').then((m) => ({
    default: m.CoupleWeeklyModal,
  }))
);
const CouplePassportModal = lazy(() =>
  import('./components/CouplePassportModal').then((m) => ({
    default: m.CouplePassportModal,
  }))
);
const CoupleFortuneModal = lazy(() =>
  import('./components/CoupleFortuneModal').then((m) => ({
    default: m.CoupleFortuneModal,
  }))
);

const MonopolyGame = lazy(() =>
  import('./components/monopoly/MonopolyGame').then((m) => ({ default: m.MonopolyGame }))
);
const CaroGame = lazy(() =>
  import('./components/caro/CaroGame').then((m) => ({ default: m.CaroGame }))
);
const TienLenGame = lazy(() =>
  import('./components/tienlen/TienLenGame').then((m) => ({ default: m.TienLenGame }))
);
const LudoGame = lazy(() =>
  import('./components/ludo/LudoGame').then((m) => ({ default: m.LudoGame }))
);
const DrawGuessGame = lazy(() =>
  import('./components/drawguess/DrawGuessGame').then((m) => ({ default: m.DrawGuessGame }))
);
const LiengGame = lazy(() =>
  import('./components/lieng/LiengGame').then((m) => ({ default: m.LiengGame }))
);
const PhomGame = lazy(() =>
  import('./components/phom/PhomGame').then((m) => ({ default: m.PhomGame }))
);
const XiDachGame = lazy(() =>
  import('./components/xidach/XiDachGame').then((m) => ({ default: m.XiDachGame }))
);
const UnoGame = lazy(() =>
  import('./components/uno/UnoGame').then((m) => ({ default: m.UnoGame }))
);
const BattleshipGame = lazy(() =>
  import('./components/battleship/BattleshipGame').then((m) => ({ default: m.BattleshipGame }))
);
const CoupleQuizGame = lazy(() =>
  import('./components/couplequiz/CoupleQuizGame').then((m) => ({ default: m.CoupleQuizGame }))
);
const MemoryGame = lazy(() =>
  import('./components/memory/MemoryGame').then((m) => ({ default: m.MemoryGame }))
);
const Connect4Game = lazy(() =>
  import('./components/connect4/Connect4Game').then((m) => ({ default: m.Connect4Game }))
);
const AirHockeyGame = lazy(() =>
  import('./components/airhockey/AirHockeyGame').then((m) => ({ default: m.AirHockeyGame }))
);
const SamLocGame = lazy(() =>
  import('./components/samloc/SamLocGame').then((m) => ({ default: m.SamLocGame }))
);
const NoiTuGame = lazy(() =>
  import('./components/noitu/NoiTuGame').then((m) => ({ default: m.NoiTuGame }))
);
const MauBinhGame = lazy(() =>
  import('./components/maubinh/MauBinhGame').then((m) => ({ default: m.MauBinhGame }))
);
const PokerGame = lazy(() =>
  import('./components/poker/PokerGame').then((m) => ({ default: m.PokerGame }))
);
const BaiCaoGame = lazy(() =>
  import('./components/baicao/BaiCaoGame').then((m) => ({ default: m.BaiCaoGame }))
);
const CatTeGame = lazy(() =>
  import('./components/catte/CatTeGame').then((m) => ({ default: m.CatTeGame }))
);
const XiToGame = lazy(() =>
  import('./components/xito/XiToGame').then((m) => ({ default: m.XiToGame }))
);
const BaiTanGame = lazy(() =>
  import('./components/baitan/BaiTanGame').then((m) => ({ default: m.BaiTanGame }))
);
const TienLenMBGame = lazy(() =>
  import('./components/tienlenmb/TienLenMBGame').then((m) => ({ default: m.TienLenMBGame }))
);
const BlackjackGame = lazy(() =>
  import('./components/blackjack/BlackjackGame').then((m) => ({ default: m.BlackjackGame }))
);
const Crazy8Game = lazy(() =>
  import('./components/crazy8/Crazy8Game').then((m) => ({ default: m.Crazy8Game }))
);
const CardWarGame = lazy(() =>
  import('./components/cardwar/CardWarGame').then((m) => ({ default: m.CardWarGame }))
);
const ChessGame = lazy(() =>
  import('./components/chess/ChessGame').then((m) => ({ default: m.ChessGame }))
);
const XiangqiGame = lazy(() =>
  import('./components/xiangqi/XiangqiGame').then((m) => ({ default: m.XiangqiGame }))
);
const OthelloGame = lazy(() =>
  import('./components/othello/OthelloGame').then((m) => ({ default: m.OthelloGame }))
);
const CheckersGame = lazy(() =>
  import('./components/checkers/CheckersGame').then((m) => ({ default: m.CheckersGame }))
);
const OAnQuanGame = lazy(() =>
  import('./components/oanquan/OAnQuanGame').then((m) => ({ default: m.OAnQuanGame }))
);
const BauCuaGame = lazy(() =>
  import('./components/baucua/BauCuaGame').then((m) => ({ default: m.BauCuaGame }))
);
const TaiXiuGame = lazy(() =>
  import('./components/taixiu/TaiXiuGame').then((m) => ({ default: m.TaiXiuGame }))
);
const SnakesLaddersGame = lazy(() =>
  import('./components/snakesladders/SnakesLaddersGame').then((m) => ({
    default: m.SnakesLaddersGame,
  }))
);
const YahtzeeGame = lazy(() =>
  import('./components/yahtzee/YahtzeeGame').then((m) => ({ default: m.YahtzeeGame }))
);
const BilliardsGame = lazy(() =>
  import('./components/billiards/BilliardsGame').then((m) => ({ default: m.BilliardsGame }))
);
const PongGame = lazy(() =>
  import('./components/pong/PongGame').then((m) => ({ default: m.PongGame }))
);
const MinesweeperGame = lazy(() =>
  import('./components/minesweeper/MinesweeperGame').then((m) => ({ default: m.MinesweeperGame }))
);
const DotsBoxesGame = lazy(() =>
  import('./components/dotsboxes/DotsBoxesGame').then((m) => ({ default: m.DotsBoxesGame }))
);
const HangmanGame = lazy(() =>
  import('./components/hangman/HangmanGame').then((m) => ({ default: m.HangmanGame }))
);
const Game2048Game = lazy(() =>
  import('./components/game2048/Game2048Game').then((m) => ({ default: m.Game2048Game }))
);
const TruthOrDareGame = lazy(() =>
  import('./components/truthordare/TruthOrDareGame').then((m) => ({ default: m.TruthOrDareGame }))
);
const MiniSoccerGame = lazy(() =>
  import('./components/minisoccer/MiniSoccerGame').then((m) => ({ default: m.MiniSoccerGame }))
);
const TetrisDuelGame = lazy(() =>
  import('./components/tetrisduel/TetrisDuelGame').then((m) => ({ default: m.TetrisDuelGame }))
);
const BubbleShooterGame = lazy(() =>
  import('./components/bubbleshooter/BubbleShooterGame').then((m) => ({
    default: m.BubbleShooterGame,
  }))
);
const LoveMatchGame = lazy(() =>
  import('./components/lovematch/LoveMatchGame').then((m) => ({ default: m.LoveMatchGame }))
);
const SnakeBattleGame = lazy(() =>
  import('./components/snakebattle/SnakeBattleGame').then((m) => ({ default: m.SnakeBattleGame }))
);
const SuikaDuelGame = lazy(() =>
  import('./components/suikaduel/SuikaDuelGame').then((m) => ({ default: m.SuikaDuelGame }))
);
const DartsGame = lazy(() =>
  import('./components/darts/DartsGame').then((m) => ({ default: m.DartsGame }))
);
const RhythmTapGame = lazy(() =>
  import('./components/rhythmtap/RhythmTapGame').then((m) => ({ default: m.RhythmTapGame }))
);
const WhackAMoleGame = lazy(() =>
  import('./components/whackamole/WhackAMoleGame').then((m) => ({ default: m.WhackAMoleGame }))
);
const FlappyDuelGame = lazy(() =>
  import('./components/flappyduel/FlappyDuelGame').then((m) => ({ default: m.FlappyDuelGame }))
);
const WordleGame = lazy(() =>
  import('./components/wordle/WordleGame').then((m) => ({ default: m.WordleGame }))
);
const SimonSaysGame = lazy(() =>
  import('./components/simonsays/SimonSaysGame').then((m) => ({ default: m.SimonSaysGame }))
);
const ReactionDuelGame = lazy(() =>
  import('./components/reactionduel/ReactionDuelGame').then((m) => ({
    default: m.ReactionDuelGame,
  }))
);
const BrickBreakerGame = lazy(() =>
  import('./components/brickbreaker/BrickBreakerGame').then((m) => ({
    default: m.BrickBreakerGame,
  }))
);
const MathDuelGame = lazy(() =>
  import('./components/mathduel/MathDuelGame').then((m) => ({ default: m.MathDuelGame }))
);
const RpslsGame = lazy(() =>
  import('./components/rpsls/RpslsGame').then((m) => ({ default: m.RpslsGame }))
);
const SudokuDuelGame = lazy(() =>
  import('./components/sudokuduel/SudokuDuelGame').then((m) => ({ default: m.SudokuDuelGame }))
);
const ArcheryDuelGame = lazy(() =>
  import('./components/archeryduel/ArcheryDuelGame').then((m) => ({ default: m.ArcheryDuelGame }))
);
const HeartCatcherGame = lazy(() =>
  import('./components/heartcatcher/HeartCatcherGame').then((m) => ({
    default: m.HeartCatcherGame,
  }))
);
const SlidingPuzzleGame = lazy(() =>
  import('./components/slidingpuzzle/SlidingPuzzleGame').then((m) => ({
    default: m.SlidingPuzzleGame,
  }))
);
const JungleShowdownGame = lazy(() =>
  import('./components/jungleshowdown/JungleShowdownGame').then((m) => ({
    default: m.JungleShowdownGame,
  }))
);
const LoveStoryGame = lazy(() =>
  import('./components/lovestory/LoveStoryGame').then((m) => ({ default: m.LoveStoryGame }))
);
const MancalaGame = lazy(() =>
  import('./components/mancala/MancalaGame').then((m) => ({ default: m.MancalaGame }))
);
const HexConnectGame = lazy(() =>
  import('./components/hexconnect/HexConnectGame').then((m) => ({ default: m.HexConnectGame }))
);
const SpaceInvadersGame = lazy(() =>
  import('./components/spaceinvaders/SpaceInvadersGame').then((m) => ({
    default: m.SpaceInvadersGame,
  }))
);
const ThisOrThatGame = lazy(() =>
  import('./components/thisorthat/ThisOrThatGame').then((m) => ({ default: m.ThisOrThatGame }))
);
const MiniGoGame = lazy(() =>
  import('./components/minigo/MiniGoGame').then((m) => ({ default: m.MiniGoGame }))
);
const StackTowerGame = lazy(() =>
  import('./components/stacktower/StackTowerGame').then((m) => ({ default: m.StackTowerGame }))
);
const MiniGolfGame = lazy(() =>
  import('./components/minigolf/MiniGolfGame').then((m) => ({ default: m.MiniGolfGame }))
);
const WordScrambleGame = lazy(() =>
  import('./components/wordscramble/WordScrambleGame').then((m) => ({
    default: m.WordScrambleGame,
  }))
);
const MastermindGame = lazy(() =>
  import('./components/mastermind/MastermindGame').then((m) => ({ default: m.MastermindGame }))
);
const Bowling2DGame = lazy(() =>
  import('./components/bowling2d/Bowling2DGame').then((m) => ({ default: m.Bowling2DGame }))
);
const Tanks2DGame = lazy(() =>
  import('./components/tanks2d/Tanks2DGame').then((m) => ({ default: m.Tanks2DGame }))
);
const ColorMatchGame = lazy(() =>
  import('./components/colormatch/ColorMatchGame').then((m) => ({ default: m.ColorMatchGame }))
);
const PikachuConnectGame = lazy(() =>
  import('./components/pikachuconnect/PikachuConnectGame').then((m) => ({
    default: m.PikachuConnectGame,
  }))
);
const PlinkoGame = lazy(() =>
  import('./components/plinko/PlinkoGame').then((m) => ({ default: m.PlinkoGame }))
);
const MiniRacerGame = lazy(() =>
  import('./components/miniracer/MiniRacerGame').then((m) => ({ default: m.MiniRacerGame }))
);
const TypingLoveGame = lazy(() =>
  import('./components/typinglove/TypingLoveGame').then((m) => ({ default: m.TypingLoveGame }))
);
const DominoGame = lazy(() =>
  import('./components/domino/DominoGame').then((m) => ({ default: m.DominoGame }))
);
const FarkleGame = lazy(() =>
  import('./components/farkle/FarkleGame').then((m) => ({ default: m.FarkleGame }))
);
const FruitNinjaGame = lazy(() =>
  import('./components/fruitninja/FruitNinjaGame').then((m) => ({ default: m.FruitNinjaGame }))
);
const NonogramGame = lazy(() =>
  import('./components/nonogram/NonogramGame').then((m) => ({ default: m.NonogramGame }))
);
const GinRummyGame = lazy(() =>
  import('./components/ginrummy/GinRummyGame').then((m) => ({ default: m.GinRummyGame }))
);
const HeartsGame = lazy(() =>
  import('./components/hearts/HeartsGame').then((m) => ({ default: m.HeartsGame }))
);
const PinballGame = lazy(() =>
  import('./components/pinball/PinballGame').then((m) => ({ default: m.PinballGame }))
);
const XocDiaGame = lazy(() =>
  import('./components/xocdia/XocDiaGame').then((m) => ({ default: m.XocDiaGame }))
);
const SpadesGame = lazy(() =>
  import('./components/spades/SpadesGame').then((m) => ({ default: m.SpadesGame }))
);
const BackgammonGame = lazy(() =>
  import('./components/backgammon/BackgammonGame').then((m) => ({ default: m.BackgammonGame }))
);
const BasketballGame = lazy(() =>
  import('./components/basketball/BasketballGame').then((m) => ({ default: m.BasketballGame }))
);
const LiarsDiceGame = lazy(() =>
  import('./components/liarsdice/LiarsDiceGame').then((m) => ({ default: m.LiarsDiceGame }))
);
const SolitaireDuelGame = lazy(() =>
  import('./components/solitaireduel/SolitaireDuelGame').then((m) => ({
    default: m.SolitaireDuelGame,
  }))
);
const NineMenMorrisGame = lazy(() =>
  import('./components/ninemenmorris/NineMenMorrisGame').then((m) => ({
    default: m.NineMenMorrisGame,
  }))
);
const DoodleJumpGame = lazy(() =>
  import('./components/doodlejump/DoodleJumpGame').then((m) => ({
    default: m.DoodleJumpGame,
  }))
);
const VietRiddlesGame = lazy(() =>
  import('./components/vietriddles/VietRiddlesGame').then((m) => ({
    default: m.VietRiddlesGame,
  }))
);
const MahjongSolGame = lazy(() =>
  import('./components/mahjongsol/MahjongSolGame').then((m) => ({
    default: m.MahjongSolGame,
  }))
);
const CribbageGame = lazy(() =>
  import('./components/cribbage/CribbageGame').then((m) => ({
    default: m.CribbageGame,
  }))
);
const CrossyRoadGame = lazy(() =>
  import('./components/crossyroad/CrossyRoadGame').then((m) => ({
    default: m.CrossyRoadGame,
  }))
);
const LanternSkyGame = lazy(() =>
  import('./components/lanternsky/LanternSkyGame').then((m) => ({
    default: m.LanternSkyGame,
  }))
);

const TERMINAL_PHASES = new Set(['game_over', 'round_over', 'hand_over', 'showdown']);

function GameLoadingScreen({ gameId }: { gameId: GameId }) {
  const meta = getGameMeta(gameId);
  return (
    <div className="h-[100dvh] w-full flex items-center justify-center p-6 text-center">
      <div className="bg-[var(--card-surface)] border border-[var(--theme-border)] shadow-xl rounded-3xl px-8 py-6 flex flex-col items-center gap-3 max-w-xs w-full">
        <div
          className="shimmer-foil w-16 h-16 rounded-3xl flex items-center justify-center text-3xl shadow-xl text-white animate-bounce"
          style={{
            backgroundImage: `linear-gradient(135deg, ${meta.accentFrom}, ${meta.accentTo})`,
          }}
        >
          {meta.emoji}
        </div>
        <div className="font-black text-lg leading-tight">Đang mở {meta.name}...</div>
        <div className="inline-flex items-center gap-2 text-xs font-bold text-rose-500">
          <Loader2 className="w-4 h-4 animate-spin" />
          Đang chuẩn bị bàn chơi 3D cho hai đứa 💕
        </div>
      </div>
    </div>
  );
}

export function App() {
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [soundEnabled, setSoundEnabled] = useState(() => soundManager.isEnabled());
  const [musicEnabled, setMusicEnabled] = useState(() => soundManager.isMusicEnabled());
  const [themeId, setThemeId] = useState<CoupleThemeId>(() => loadThemeId());
  const [scoreboardData, setScoreboardData] = useState<ScoreboardData>(() => loadScoreboard());
  const [showScoreboard, setShowScoreboard] = useState(false);
  const [showTournament, setShowTournament] = useState(false);
  const [showQuests, setShowQuests] = useState(false);
  const [showPetModal, setShowPetModal] = useState(false);
  const [showScrapbook, setShowScrapbook] = useState(false);
  const [showLoveNotes, setShowLoveNotes] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showCheckin, setShowCheckin] = useState(false);
  const [showDatePlanner, setShowDatePlanner] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [showBucketList, setShowBucketList] = useState(false);
  const [showWeekly, setShowWeekly] = useState(false);
  const [showPassport, setShowPassport] = useState(false);
  const [showFortune, setShowFortune] = useState(false);
  const [rulesGuideGameId, setRulesGuideGameId] = useState<GameId | null>(null);
  const [isUiEditing] = useUiEditMode();
  const [showVictoryConfetti, setShowVictoryConfetti] = useState(false);
  const [dareWheelState, setDareWheelState] = useState<{
    open: boolean;
    winnerName?: string;
    loserName?: string;
  }>({ open: false });
  const [serverAvailable, setServerAvailable] = useState(false);
  const [inviteNotice, setInviteNotice] = useState<{
    kind: 'valid' | 'invalid';
    roomCode?: string;
    message: string;
  } | null>(null);

  const coupleProgress = useCoupleProgress();
  const coupleRank = useMemo(() => getCoupleRankInfo(coupleProgress.xp), [coupleProgress.xp]);
  const unclaimedQuestsCount = useMemo(
    () => getUnclaimedQuestCount(coupleProgress),
    [coupleProgress]
  );
  const activeTournament = useTournament();
  const activeTournamentSummary = useMemo(
    () => getTournamentSummaryLabel(activeTournament),
    [activeTournament]
  );
  const couplePet = useCouplePet();
  const petSummary = useMemo(() => getCouplePetSummary(couplePet), [couplePet]);
  const petHasTreats = couplePet.treats > 0;
  const loveNotes = useLoveNotes();
  const bucketItems = useBucketList();
  const bucketCompletedCount = useMemo(
    () => bucketItems.filter((item) => item.completed).length,
    [bucketItems]
  );
  const weeklyChallenge = useWeeklyChallenge();
  const weeklyClaimableCount = useMemo(
    () => getWeeklyClaimableCount(weeklyChallenge),
    [weeklyChallenge]
  );
  const dailyCheckin = useDailyCheckin();
  const canClaimCheckin = useMemo(() => canClaimTodayCheckin(dailyCheckin), [dailyCheckin]);
  const dailyFortune = useDailyFortune();
  const isDarkTheme = getCoupleThemeById(themeId).isDark;

  const [modalState, setModalState] = useState<{
    open: boolean;
    tab: 'create' | 'join';
    mode: TransportMode;
    gameId: GameId;
    roomCode?: string;
    serverUrl?: string;
  }>({
    open: false,
    tab: 'create',
    mode: 'p2p',
    gameId: 'monopoly',
  });

  const transportRef = useRef<GameTransport | null>(null);
  const transportSessionSeqRef = useRef(0);
  const unsubsRef = useRef<Array<() => void>>([]);
  const recordedMatchKeysRef = useRef<Set<string>>(new Set());
  const confettiTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const snapshotRef = useRef<RoomSnapshot | null>(null);
  const shortcutHandledRef = useRef(false);
  const quickLocalBootRef = useRef<(() => void) | null>(null);
  const [activeMode, setActiveMode] = useState<TransportMode>('p2p');
  const [activeServerUrl, setActiveServerUrl] = useState<string | undefined>(undefined);
  const [myPlayerId, setMyPlayerId] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  snapshotRef.current = snapshot;
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('idle');
  const [connectionMessage, setConnectionMessage] = useState<string | undefined>(undefined);

  // Apply persisted Couple Theme on mount & whenever changed
  useEffect(() => {
    applyThemeToDocument(themeId);
  }, [themeId]);

  // Apply smart 60fps mobile/desktop performance profile to document root on startup
  useEffect(() => {
    applyPerfModeToDocument();
  }, []);

  // Live-refresh App state whenever a JSON couple backup is restored in StudioSettingsModal
  useEffect(() => {
    const onBackupRestored = () => {
      setProfile(loadProfile());
      setScoreboardData(loadScoreboard());
      const nextTheme = loadThemeId();
      setThemeId(nextTheme);
      applyThemeToDocument(nextTheme);
      setSoundEnabled(soundManager.isEnabled());
      setMusicEnabled(soundManager.isMusicEnabled());
    };
    window.addEventListener(COUPLE_BACKUP_RESTORED_EVENT, onBackupRestored);
    return () => window.removeEventListener(COUPLE_BACKUP_RESTORED_EVENT, onBackupRestored);
  }, []);

  // Global illustrated visual + text Rules Guide modal trigger (lazy-loaded on demand)
  useEffect(() => {
    const onOpenGameRules = (event: Event) => {
      const detail = (event as CustomEvent<OpenGameRulesEventDetail>).detail;
      if (detail?.gameId) {
        setRulesGuideGameId(detail.gameId);
      }
    };
    window.addEventListener(OPEN_GAME_RULES_EVENT, onOpenGameRules);
    return () => window.removeEventListener(OPEN_GAME_RULES_EVENT, onOpenGameRules);
  }, []);

  // Global '?' keyboard shortcut to toggle ShortcutsGuideModal (ignored inside text inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '?' || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      setShowGuide((prev) => !prev);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Hydrate global default UI layouts from local Node server when available
  useEffect(() => {
    if (!serverAvailable) return;
    let cancelled = false;
    void fetchServerDefaultLayouts().then((data) => {
      if (!cancelled && data) {
        hydrateFromServerLayouts(data);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [serverAvailable]);

  // Detect whether Socket.IO server is available on same origin & parse invite link
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1600);

    fetch('./api/health', { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.ok) {
          setServerAvailable(true);
        }
      })
      .catch(() => {
        // Expected on GitHub Pages static host
      })
      .finally(() => clearTimeout(timer));

    const applyInviteFromUrl = () => {
      if (snapshotRef.current) return;
      const invite = parseRoomInviteFromUrl(window.location.search, window.location.hash);
      if (invite.roomCode) {
        clearPwaShortcutFromUrl();
        setModalState({
          open: true,
          tab: 'join',
          mode: invite.mode ?? 'p2p',
          gameId: 'monopoly',
          roomCode: invite.roomCode,
          serverUrl: invite.serverUrl ?? undefined,
        });
        setInviteNotice({
          kind: 'valid',
          roomCode: invite.roomCode,
          message: `Mã phòng #${invite.roomCode} đã sẵn sàng — bấm "Tham Gia Phòng Chơi" 💕`,
        });
      } else if (invite.hasInvalidRoomParam) {
        clearRoomInviteFromUrl();
        clearPwaShortcutFromUrl();
        setInviteNotice({
          kind: 'invalid',
          message:
            'Mã phòng trong link mời không hợp lệ (cần đúng 3 chữ số, VD: 428). Hãy nhập lại mã phòng nhé!',
        });
      } else if (!shortcutHandledRef.current) {
        const shortcut = parsePwaShortcutFromUrl(window.location.search);
        if (shortcut) {
          shortcutHandledRef.current = true;
          clearPwaShortcutFromUrl();
          if (shortcut === 'local') {
            quickLocalBootRef.current?.();
          } else if (shortcut === 'online') {
            setModalState({
              open: true,
              tab: 'create',
              mode: 'p2p',
              gameId: 'monopoly',
            });
          }
        }
      }
    };

    applyInviteFromUrl();
    window.addEventListener('hashchange', applyInviteFromUrl);
    return () => {
      window.removeEventListener('hashchange', applyInviteFromUrl);
    };
  }, []);

  // Derive terminal match info for post-game Couple Dare Wheel & Scoreboard (all 42 games)
  const terminalMatchInfo = useMemo(() => {
    if (!snapshot || !snapshot.gameState || typeof snapshot.gameState !== 'object') return null;
    const gs = snapshot.gameState as Record<string, unknown>;
    const phase = typeof gs.phase === 'string' ? gs.phase : '';
    if (!TERMINAL_PHASES.has(phase) && !isGameOver(snapshot.gameId, gs)) return null;
    if (!isGameOver(snapshot.gameId, gs)) return null;

    const winnerId =
      typeof gs.winnerId === 'string' && gs.winnerId.length > 0
        ? gs.winnerId
        : Array.isArray(gs.winnerIds) && typeof gs.winnerIds[0] === 'string'
        ? gs.winnerIds[0]
        : null;
    const winnerPlayer = winnerId
      ? snapshot.players.find((p) => p.id === winnerId) ??
        (Array.isArray(gs.players)
          ? (gs.players as Array<{ id?: string; name?: string; avatarId?: string }>).find(
              (p) => p.id === winnerId
            )
          : undefined)
      : undefined;
    const loserPlayer =
      winnerId && snapshot.players.length === 2
        ? snapshot.players.find((p) => p.id !== winnerId)
        : undefined;

    return {
      phase,
      winnerId,
      winnerName: winnerPlayer?.name,
      winnerAvatarId: winnerPlayer?.avatarId ?? 'bear',
      loserName: loserPlayer?.name,
    };
  }, [snapshot]);

  // Record recently played games cleanly whenever entering an active match
  useEffect(() => {
    if (!snapshot || !snapshot.gameState || snapshot.status !== 'playing') return;
    recordRecentGame(snapshot.gameId);
  }, [snapshot?.roomCode, snapshot?.gameId, snapshot?.status]);

  // Reset scroll to top cleanly when transitioning into Lobby or Active Game (#450)
  useEffect(() => {
    if (!snapshot) return;
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [snapshot?.roomCode, snapshot?.status, snapshot?.gameId]);

  // Automatically record finished games/hands into Scoreboard, Couple Progress, Tournament Cup & Victory Confetti
  useEffect(() => {
    if (!snapshot || !snapshot.gameState || !terminalMatchInfo) return;
    const gs = snapshot.gameState as Record<string, unknown>;
    const winnerId = terminalMatchInfo.winnerId;

    const seqNum =
      typeof gs.handNumber === 'number'
        ? gs.handNumber
        : typeof gs.roundNumber === 'number'
        ? gs.roundNumber
        : typeof gs.round === 'number'
        ? gs.round
        : Array.isArray(gs.usedQuestionIds)
        ? gs.usedQuestionIds.length
        : 1;
    const matchKey = `${snapshot.roomCode}:${snapshot.gameId}:${seqNum}:${winnerId ?? 'draw'}`;
    if (recordedMatchKeysRef.current.has(matchKey)) return;
    recordedMatchKeysRef.current.add(matchKey);

    const didIWin = Boolean(myPlayerId && winnerId && winnerId === myPlayerId);
    recordGamePlayed(snapshot.gameId, didIWin);
    awardPetTreats(didIWin ? 3 : 2);
    recordTournamentRoundResult(
      snapshot.gameId,
      winnerId ? (didIWin ? 'p1' : 'p2') : 'draw'
    );

    if (winnerId && (didIWin || activeMode === 'local')) {
      triggerHaptic('success');
      if (confettiTimerRef.current) clearTimeout(confettiTimerRef.current);
      setShowVictoryConfetti(true);
      confettiTimerRef.current = setTimeout(() => {
        confettiTimerRef.current = null;
        setShowVictoryConfetti(false);
      }, 2700);
    }

    if (!winnerId) return;

    const winnerName = terminalMatchInfo.winnerName ?? 'Người chiến thắng';
    const winnerAvatarId = terminalMatchInfo.winnerAvatarId;
    const meta = getGameMeta(snapshot.gameId);
    const summary =
      typeof gs.winReason === 'string' && gs.winReason.trim()
        ? gs.winReason.trim()
        : typeof gs.lastEvent === 'string' && gs.lastEvent.trim()
        ? gs.lastEvent.trim()
        : `${winnerName} giành chiến thắng ${meta.name}!`;

    const prevScoreboard = loadScoreboard();
    const updated = recordMatchResult({
      matchKey,
      gameId: snapshot.gameId,
      gameName: meta.name,
      winnerName,
      winnerAvatarId,
      participants: snapshot.players.map((p) => ({
        name: p.name,
        avatarId: p.avatarId,
        isBot: p.isBot,
      })),
      summary,
    });
    const newlyUnlocked = getNewlyUnlockedBadges(prevScoreboard, updated);
    if (newlyUnlocked.length > 0) {
      emitAchievementUnlocks(newlyUnlocked);
    }
    setScoreboardData(updated);
  }, [snapshot, terminalMatchInfo, myPlayerId, activeMode]);

  const cleanupTransport = () => {
    transportSessionSeqRef.current += 1;
    unsubsRef.current.forEach((u) => u());
    unsubsRef.current = [];
    transportRef.current?.leaveRoom();
    transportRef.current = null;
  };

  useEffect(() => {
    return () => {
      if (confettiTimerRef.current) clearTimeout(confettiTimerRef.current);
      cleanupTransport();
    };
  }, []);

  const handleUpdateProfile = (next: PlayerProfile) => {
    setProfile(next);
    saveProfile(next);
  };

  const handleSelectTheme = (nextTheme: CoupleThemeId) => {
    setThemeId(nextTheme);
    saveThemeId(nextTheme);
    applyThemeToDocument(nextTheme);
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    soundManager.setEnabled(next);
  };

  const handleToggleMusic = () => {
    const next = !musicEnabled;
    setMusicEnabled(next);
    soundManager.setMusicEnabled(next);
    if (next && !soundEnabled) {
      setSoundEnabled(true);
      soundManager.setEnabled(true);
    }
  };

  const buildTransport = async (
    mode: TransportMode,
    customServerUrl?: string
  ): Promise<GameTransport> => {
    const token = getOrCreatePlayerToken();
    if (mode === 'local') return new LocalTransport();
    if (mode === 'socket') {
      const { SocketIOTransport } = await import('./transport/socketTransport');
      return new SocketIOTransport(token, customServerUrl);
    }
    const { PeerJSTransport } = await import('./transport/peerTransport');
    return new PeerJSTransport(token);
  };

  const attachTransport = (transport: GameTransport) => {
    transportRef.current = transport;
    const u1 = transport.onSnapshot((snap) => setSnapshot(snap));
    const u2 = transport.onStatus((status, msg) => {
      setConnectionStatus(status);
      setConnectionMessage(msg);
    });
    unsubsRef.current = [u1, u2];
  };

  const handleCreateRoom = async (
    mode: TransportMode,
    customServerUrl?: string,
    overrideProfile?: PlayerProfile,
    gameId: GameId = 'monopoly'
  ) => {
    cleanupTransport();
    const seq = transportSessionSeqRef.current;
    const transport = await buildTransport(mode, customServerUrl);
    if (transportSessionSeqRef.current !== seq) {
      transport.leaveRoom();
      return;
    }
    attachTransport(transport);
    try {
      const session = await transport.createRoom(
        overrideProfile ?? profile,
        { botDifficulty: getBotDifficulty() },
        gameId
      );
      if (transportSessionSeqRef.current !== seq) return;
      setActiveMode(mode);
      setActiveServerUrl(customServerUrl);
      setMyPlayerId(session.playerId);
      setSnapshot(session.snapshot);
      setModalState((prev) => ({ ...prev, open: false }));
      setInviteNotice(null);
      clearRoomInviteFromUrl();
    } catch (err) {
      if (transportSessionSeqRef.current === seq) {
        cleanupTransport();
      }
      throw err;
    }
  };
  quickLocalBootRef.current = () => {
    void handleCreateRoom('local', undefined, undefined, 'monopoly');
  };

  const handleJoinRoom = async (
    mode: TransportMode,
    roomCode: string,
    customServerUrl?: string,
    overrideProfile?: PlayerProfile
  ) => {
    cleanupTransport();
    const seq = transportSessionSeqRef.current;
    const transport = await buildTransport(mode, customServerUrl);
    if (transportSessionSeqRef.current !== seq) {
      transport.leaveRoom();
      return;
    }
    attachTransport(transport);
    try {
      const cleanCode = sanitizeRoomCode(roomCode) ?? roomCode.trim();
      const session = await transport.joinRoom(cleanCode, overrideProfile ?? profile);
      if (transportSessionSeqRef.current !== seq) return;
      setActiveMode(mode);
      setActiveServerUrl(customServerUrl);
      setMyPlayerId(session.playerId);
      setSnapshot(session.snapshot);
      setModalState((prev) => ({ ...prev, open: false }));
      setInviteNotice(null);
      clearRoomInviteFromUrl();
    } catch (err) {
      if (transportSessionSeqRef.current === seq) {
        cleanupTransport();
      }
      throw err;
    }
  };

  const handleUpgradeLocalToOnline = async (gameId: GameId) => {
    const targetMode: TransportMode = defaultMode;
    const nextTransport = await buildTransport(targetMode, activeServerUrl);
    try {
      const session = await nextTransport.createRoom(
        profile,
        { botDifficulty: getBotDifficulty() },
        gameId
      );
      cleanupTransport();
      attachTransport(nextTransport);
      setActiveMode(targetMode);
      setMyPlayerId(session.playerId);
      setSnapshot(session.snapshot);
      setConnectionStatus('connected');
      setConnectionMessage(undefined);
    } catch (err) {
      nextTransport.leaveRoom();
      throw err;
    }
  };

  const handleLeaveRoom = () => {
    if (confettiTimerRef.current) {
      clearTimeout(confettiTimerRef.current);
      confettiTimerRef.current = null;
    }
    setShowVictoryConfetti(false);
    cleanupTransport();
    setSnapshot(null);
    setMyPlayerId(null);
    setConnectionStatus('idle');
    setConnectionMessage(undefined);
    setInviteNotice(null);
    clearRoomInviteFromUrl();
  };

  const handleLaunchTournamentGame = (gameId: GameId) => {
    setShowTournament(false);
    const t = transportRef.current;
    const snap = snapshotRef.current;
    if (
      t &&
      snap &&
      myPlayerId &&
      snap.hostId === myPlayerId &&
      (snap.status === 'lobby' || snap.status === 'finished')
    ) {
      void t.switchGame(gameId);
      return;
    }
    void handleCreateRoom('local', undefined, undefined, gameId);
  };

  const handleStartDateCup = (gameIds: GameId[], title: string, stakeDare: string) => {
    setShowDatePlanner(false);
    createTournament({
      format: 'bo3',
      gameIds,
      player1Name: profile.name,
      stakeDare,
      title,
    });
    if (gameIds[0]) {
      handleLaunchTournamentGame(gameIds[0]);
    }
  };

  const defaultMode: TransportMode = serverAvailable ? 'socket' : 'p2p';

  const renderActiveGame = (snap: RoomSnapshot, playerId: string, t: GameTransport) => {
    const commonProps = {
      snapshot: snap,
      myPlayerId: playerId,
      mode: activeMode,
      connectionStatus,
      customServerUrl: activeServerUrl,
      soundEnabled,
      onToggleSound: handleToggleSound,
      onSendChat: (text: string) => t.sendChat(text),
      onSendReaction: (emoji: ReactionEmoji) => {
        recordReactionSent();
        triggerHaptic('light');
        return t.sendReaction(emoji);
      },
      onBackToLobby: () => t.backToLobby(),
      onLeave: handleLeaveRoom,
    };

    switch (snap.gameId) {
      case 'monopoly':
        return (
          <MonopolyGame
            {...commonProps}
            onAction={(action: MonopolyAction) => t.sendAction(action)}
          />
        );
      case 'caro':
        return (
          <CaroGame
            {...commonProps}
            state={snap.gameState as CaroState}
            onAction={(action: CaroAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'tienlen':
        return (
          <TienLenGame
            {...commonProps}
            state={snap.gameState as TienLenState}
            onAction={(action: TienLenAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'ludo':
        return (
          <LudoGame
            {...commonProps}
            state={snap.gameState as LudoState}
            onAction={(action: LudoAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'drawguess':
        return (
          <DrawGuessGame
            {...commonProps}
            state={snap.gameState as DrawGuessState}
            onAction={(action: DrawGuessAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'lieng':
        return (
          <LiengGame
            {...commonProps}
            state={snap.gameState as LiengState}
            onAction={(action: LiengAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'phom':
        return (
          <PhomGame
            {...commonProps}
            state={snap.gameState as PhomState}
            onAction={(action: PhomAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'xidach':
        return (
          <XiDachGame
            {...commonProps}
            state={snap.gameState as XiDachState}
            onAction={(action: XiDachAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'uno':
        return (
          <UnoGame
            {...commonProps}
            state={snap.gameState as UnoState}
            onAction={(action: UnoAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'battleship':
        return (
          <BattleshipGame
            {...commonProps}
            state={snap.gameState as BattleshipState}
            onAction={(action: BattleshipAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'couplequiz':
        return (
          <CoupleQuizGame
            {...commonProps}
            state={snap.gameState as CoupleQuizState}
            onAction={(action: CoupleQuizAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'memory':
        return (
          <MemoryGame
            {...commonProps}
            state={snap.gameState as MemoryState}
            onAction={(action: MemoryAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'connect4':
        return (
          <Connect4Game
            {...commonProps}
            state={snap.gameState as Connect4State}
            onAction={(action: Connect4Action) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'airhockey':
        return (
          <AirHockeyGame
            {...commonProps}
            state={snap.gameState as AirHockeyState}
            onAction={(action: AirHockeyAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'samloc':
        return (
          <SamLocGame
            {...commonProps}
            state={snap.gameState as SamLocState}
            onAction={(action: SamLocAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'noitu':
        return (
          <NoiTuGame
            {...commonProps}
            state={snap.gameState as NoiTuState}
            onAction={(action: NoiTuAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'maubinh':
        return (
          <MauBinhGame
            {...commonProps}
            state={snap.gameState as MauBinhState}
            onAction={(action: MauBinhAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'poker':
        return (
          <PokerGame
            {...commonProps}
            state={snap.gameState as PokerState}
            onAction={(action: PokerAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'baicao':
        return (
          <BaiCaoGame
            {...commonProps}
            state={snap.gameState as BaiCaoState}
            onAction={(action: BaiCaoAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'catte':
        return (
          <CatTeGame
            {...commonProps}
            state={snap.gameState as CatTeState}
            onAction={(action: CatTeAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'xito':
        return (
          <XiToGame
            {...commonProps}
            state={snap.gameState as XiToState}
            onAction={(action: XiToAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'baitan':
        return (
          <BaiTanGame
            {...commonProps}
            state={snap.gameState as BaiTanState}
            onAction={(action: BaiTanAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'tienlenmb':
        return (
          <TienLenMBGame
            {...commonProps}
            state={snap.gameState as TienLenMBState}
            onAction={(action: TienLenMBAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'blackjack':
        return (
          <BlackjackGame
            {...commonProps}
            state={snap.gameState as BlackjackState}
            onAction={(action: BlackjackAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'crazy8':
        return (
          <Crazy8Game
            {...commonProps}
            state={snap.gameState as Crazy8State}
            onAction={(action: Crazy8Action) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'cardwar':
        return (
          <CardWarGame
            {...commonProps}
            state={snap.gameState as CardWarState}
            onAction={(action: CardWarAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'chess':
        return (
          <ChessGame
            {...commonProps}
            state={snap.gameState as ChessState}
            onAction={(action: ChessAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'xiangqi':
        return (
          <XiangqiGame
            {...commonProps}
            state={snap.gameState as XiangqiState}
            onAction={(action: XiangqiAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'othello':
        return (
          <OthelloGame
            {...commonProps}
            state={snap.gameState as OthelloState}
            onAction={(action: OthelloAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'checkers':
        return (
          <CheckersGame
            {...commonProps}
            state={snap.gameState as CheckersState}
            onAction={(action: CheckersAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'oanquan':
        return (
          <OAnQuanGame
            {...commonProps}
            state={snap.gameState as OanQuanState}
            onAction={(action: OanQuanAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'baucua':
        return (
          <BauCuaGame
            {...commonProps}
            state={snap.gameState as BauCuaState}
            onAction={(action: BauCuaAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'taixiu':
        return (
          <TaiXiuGame
            {...commonProps}
            state={snap.gameState as TaiXiuState}
            onAction={(action: TaiXiuAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'snakesladders':
        return (
          <SnakesLaddersGame
            {...commonProps}
            state={snap.gameState as SnakesLaddersState}
            onAction={(action: SnakesLaddersAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'yahtzee':
        return (
          <YahtzeeGame
            {...commonProps}
            state={snap.gameState as YahtzeeState}
            onAction={(action: YahtzeeAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'billiards':
        return (
          <BilliardsGame
            {...commonProps}
            state={snap.gameState as BilliardsState}
            onAction={(action: BilliardsAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'pong':
        return (
          <PongGame
            {...commonProps}
            state={snap.gameState as PongState}
            onAction={(action: PongAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'minesweeper':
        return (
          <MinesweeperGame
            {...commonProps}
            state={snap.gameState as MinesweeperState}
            onAction={(action: MinesweeperAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'dotsboxes':
        return (
          <DotsBoxesGame
            {...commonProps}
            state={snap.gameState as DotsBoxesState}
            onAction={(action: DotsBoxesAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'hangman':
        return (
          <HangmanGame
            {...commonProps}
            state={snap.gameState as HangmanState}
            onAction={(action: HangmanAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'game2048':
        return (
          <Game2048Game
            {...commonProps}
            state={snap.gameState as Game2048State}
            onAction={(action: Game2048Action) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'truthordare':
        return (
          <TruthOrDareGame
            {...commonProps}
            state={snap.gameState as TruthOrDareState}
            onAction={(action: TruthOrDareAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'minisoccer':
        return (
          <MiniSoccerGame
            {...commonProps}
            state={snap.gameState as MiniSoccerState}
            onAction={(action: MiniSoccerAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'tetrisduel':
        return (
          <TetrisDuelGame
            {...commonProps}
            state={snap.gameState as TetrisDuelState}
            onAction={(action: TetrisDuelAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'bubbleshooter':
        return (
          <BubbleShooterGame
            {...commonProps}
            state={snap.gameState as BubbleShooterState}
            onAction={(action: BubbleShooterAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'lovematch':
        return (
          <LoveMatchGame
            {...commonProps}
            state={snap.gameState as LoveMatchState}
            onAction={(action: LoveMatchAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'snakebattle':
        return (
          <SnakeBattleGame
            {...commonProps}
            state={snap.gameState as SnakeBattleState}
            onAction={(action: SnakeBattleAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'suikaduel':
        return (
          <SuikaDuelGame
            {...commonProps}
            state={snap.gameState as SuikaDuelState}
            onAction={(action: SuikaDuelAction) =>
              t.sendAction({ ...action, playerId: action.playerId ?? playerId } as AnyGameAction)
            }
          />
        );
      case 'darts':
        return (
          <DartsGame
            {...commonProps}
            state={snap.gameState as DartsState}
            onAction={(action: DartsAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'rhythmtap':
        return (
          <RhythmTapGame
            {...commonProps}
            state={snap.gameState as RhythmTapState}
            onAction={(action: RhythmTapAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'whackamole':
        return (
          <WhackAMoleGame
            {...commonProps}
            state={snap.gameState as WhackAMoleState}
            onAction={(action: WhackAMoleAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'flappyduel':
        return (
          <FlappyDuelGame
            {...commonProps}
            state={snap.gameState as FlappyDuelState}
            onAction={(action: FlappyDuelAction) =>
              t.sendAction({ ...action, playerId: action.playerId ?? playerId } as AnyGameAction)
            }
          />
        );
      case 'wordle':
        return (
          <WordleGame
            {...commonProps}
            state={snap.gameState as WordleState}
            onAction={(action: WordleAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'simonsays':
        return (
          <SimonSaysGame
            {...commonProps}
            state={snap.gameState as SimonSaysState}
            onAction={(action: SimonSaysAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'reactionduel':
        return (
          <ReactionDuelGame
            {...commonProps}
            state={snap.gameState as ReactionDuelState}
            onAction={(action: ReactionDuelAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'brickbreaker':
        return (
          <BrickBreakerGame
            {...commonProps}
            state={snap.gameState as BrickBreakerState}
            onAction={(action: BrickBreakerAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'mathduel':
        return (
          <MathDuelGame
            {...commonProps}
            state={snap.gameState as MathDuelState}
            onAction={(action: MathDuelAction) =>
              t.sendAction({ ...action, playerId: action.playerId ?? playerId } as AnyGameAction)
            }
          />
        );
      case 'rpsls':
        return (
          <RpslsGame
            {...commonProps}
            state={snap.gameState as RpslsState}
            onAction={(action: RpslsAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'sudokuduel':
        return (
          <SudokuDuelGame
            {...commonProps}
            state={snap.gameState as SudokuDuelState}
            onAction={(action: SudokuDuelAction) =>
              t.sendAction({ ...action, playerId: action.playerId ?? playerId } as AnyGameAction)
            }
          />
        );
      case 'archeryduel':
        return (
          <ArcheryDuelGame
            {...commonProps}
            state={snap.gameState as ArcheryDuelState}
            onAction={(action: ArcheryDuelAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'heartcatcher':
        return (
          <HeartCatcherGame
            {...commonProps}
            state={snap.gameState as HeartCatcherState}
            onAction={(action: HeartCatcherAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'slidingpuzzle':
        return (
          <SlidingPuzzleGame
            {...commonProps}
            state={snap.gameState as SlidingPuzzleState}
            onAction={(action: SlidingPuzzleAction) =>
              t.sendAction({ ...action, playerId: action.playerId ?? playerId } as AnyGameAction)
            }
          />
        );
      case 'jungleshowdown':
        return (
          <JungleShowdownGame
            {...commonProps}
            state={snap.gameState as JungleState}
            onAction={(action: JungleAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'lovestory':
        return (
          <LoveStoryGame
            {...commonProps}
            state={snap.gameState as LoveStoryState}
            onAction={(action: LoveStoryAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'mancala':
        return (
          <MancalaGame
            {...commonProps}
            state={snap.gameState as MancalaState}
            onAction={(action: MancalaAction) =>
              t.sendAction({ ...action, playerId: action.playerId ?? playerId } as AnyGameAction)
            }
          />
        );
      case 'hexconnect':
        return (
          <HexConnectGame
            {...commonProps}
            state={snap.gameState as HexConnectState}
            onAction={(action: HexConnectAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'spaceinvaders':
        return (
          <SpaceInvadersGame
            {...commonProps}
            state={snap.gameState as SpaceInvadersState}
            onAction={(action: SpaceInvadersAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'thisorthat':
        return (
          <ThisOrThatGame
            {...commonProps}
            state={snap.gameState as ThisOrThatState}
            onAction={(action: ThisOrThatAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'minigo':
        return (
          <MiniGoGame
            {...commonProps}
            state={snap.gameState as MiniGoState}
            onAction={(action: MiniGoAction) =>
              t.sendAction({ ...action, playerId: action.playerId ?? playerId } as AnyGameAction)
            }
          />
        );
      case 'stacktower':
        return (
          <StackTowerGame
            {...commonProps}
            state={snap.gameState as StackTowerState}
            onAction={(action: StackTowerAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'minigolf':
        return (
          <MiniGolfGame
            {...commonProps}
            state={snap.gameState as MiniGolfState}
            onAction={(action: MiniGolfAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'wordscramble':
        return (
          <WordScrambleGame
            {...commonProps}
            state={snap.gameState as WordScrambleState}
            onAction={(action: WordScrambleAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'mastermind':
        return (
          <MastermindGame
            {...commonProps}
            state={snap.gameState as MastermindState}
            onAction={(action: MastermindAction) =>
              t.sendAction({ ...action, playerId: action.playerId ?? playerId } as AnyGameAction)
            }
          />
        );
      case 'bowling2d':
        return (
          <Bowling2DGame
            {...commonProps}
            state={snap.gameState as Bowling2DState}
            onAction={(action: Bowling2DAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'tanks2d':
        return (
          <Tanks2DGame
            {...commonProps}
            state={snap.gameState as Tanks2DState}
            onAction={(action: Tanks2DAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'colormatch':
        return (
          <ColorMatchGame
            {...commonProps}
            state={snap.gameState as ColorMatchState}
            onAction={(action: ColorMatchAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'pikachuconnect':
        return (
          <PikachuConnectGame
            {...commonProps}
            state={snap.gameState as PikachuConnectState}
            onAction={(action: PikachuConnectAction) =>
              t.sendAction({ ...action, playerId: action.playerId ?? playerId } as AnyGameAction)
            }
          />
        );
      case 'plinko':
        return (
          <PlinkoGame
            {...commonProps}
            state={snap.gameState as PlinkoState}
            onAction={(action: PlinkoAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'miniracer':
        return (
          <MiniRacerGame
            {...commonProps}
            state={snap.gameState as MiniRacerState}
            onAction={(action: MiniRacerAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'typinglove':
        return (
          <TypingLoveGame
            {...commonProps}
            state={snap.gameState as TypingLoveState}
            onAction={(action: TypingLoveAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'domino':
        return (
          <DominoGame
            {...commonProps}
            state={snap.gameState as DominoState}
            onAction={(action: DominoAction) =>
              t.sendAction({ ...action, playerId: action.playerId ?? playerId } as AnyGameAction)
            }
          />
        );
      case 'farkle':
        return (
          <FarkleGame
            {...commonProps}
            state={snap.gameState as FarkleState}
            onAction={(action: FarkleAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'fruitninja':
        return (
          <FruitNinjaGame
            {...commonProps}
            state={snap.gameState as FruitNinjaState}
            onAction={(action: FruitNinjaAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'nonogram':
        return (
          <NonogramGame
            {...commonProps}
            state={snap.gameState as NonogramState}
            onAction={(action: NonogramAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'ginrummy':
        return (
          <GinRummyGame
            {...commonProps}
            state={snap.gameState as GinRummyState}
            onAction={(action: GinRummyAction) =>
              t.sendAction({ ...action, playerId: action.playerId ?? playerId } as AnyGameAction)
            }
          />
        );
      case 'hearts':
        return (
          <HeartsGame
            {...commonProps}
            state={snap.gameState as HeartsState}
            onAction={(action: HeartsAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'pinball':
        return (
          <PinballGame
            {...commonProps}
            state={snap.gameState as PinballState}
            onAction={(action: PinballAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'xocdia':
        return (
          <XocDiaGame
            {...commonProps}
            state={snap.gameState as XocDiaState}
            onAction={(action: XocDiaAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'spades':
        return (
          <SpadesGame
            {...commonProps}
            state={snap.gameState as SpadesState}
            onAction={(action: SpadesAction) =>
              t.sendAction({ ...action, playerId: action.playerId ?? playerId } as AnyGameAction)
            }
          />
        );
      case 'backgammon':
        return (
          <BackgammonGame
            {...commonProps}
            state={snap.gameState as BackgammonState}
            onAction={(action: BackgammonAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'basketball':
        return (
          <BasketballGame
            {...commonProps}
            state={snap.gameState as BasketballState}
            onAction={(action: BasketballAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'liarsdice':
        return (
          <LiarsDiceGame
            {...commonProps}
            state={snap.gameState as LiarsDiceState}
            onAction={(action: LiarsDiceAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'solitaireduel':
        return (
          <SolitaireDuelGame
            {...commonProps}
            state={snap.gameState as SolitaireDuelState}
            onAction={(action: SolitaireDuelAction) =>
              t.sendAction({ ...action, playerId: action.playerId ?? playerId } as AnyGameAction)
            }
          />
        );
      case 'ninemenmorris':
        return (
          <NineMenMorrisGame
            {...commonProps}
            state={snap.gameState as NineMenMorrisState}
            onAction={(action: NineMenMorrisAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'doodlejump':
        return (
          <DoodleJumpGame
            {...commonProps}
            state={snap.gameState as DoodleJumpState}
            onAction={(action: DoodleJumpAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'vietriddles':
        return (
          <VietRiddlesGame
            {...commonProps}
            state={snap.gameState as VietRiddlesState}
            onAction={(action: VietRiddlesAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'mahjongsol':
        return (
          <MahjongSolGame
            {...commonProps}
            state={snap.gameState as MahjongSolState}
            onAction={(action: MahjongSolAction) =>
              t.sendAction({ ...action, playerId: action.playerId ?? playerId } as AnyGameAction)
            }
          />
        );
      case 'cribbage':
        return (
          <CribbageGame
            {...commonProps}
            state={snap.gameState as CribbageState}
            onAction={(action: CribbageAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'crossyroad':
        return (
          <CrossyRoadGame
            {...commonProps}
            state={snap.gameState as CrossyRoadState}
            onAction={(action: CrossyRoadAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      case 'lanternsky':
        return (
          <LanternSkyGame
            {...commonProps}
            state={snap.gameState as LanternSkyState}
            onAction={(action: LanternSkyAction) => t.sendAction(action as AnyGameAction)}
          />
        );
      default: {
        const meta = getGameMeta(snap.gameId);
        return (
          <div className="h-[100dvh] w-full flex flex-col items-center justify-center gap-4 p-6 text-center">
            <div className="text-5xl">{meta.emoji}</div>
            <h2 className="font-black text-xl">
              {meta.name} đang được cập nhật giao diện
            </h2>
            <div className="flex gap-3">
              {snap.hostId === playerId && (
                <button
                  type="button"
                  onClick={() => {
                    void t.backToLobby();
                  }}
                  className="px-4 py-2.5 rounded-2xl bg-rose-500 text-white font-extrabold text-sm cursor-pointer"
                >
                  Quay lại sảnh chờ
                </button>
              )}
              <button
                type="button"
                onClick={handleLeaveRoom}
                className="px-4 py-2.5 rounded-2xl bg-white border border-rose-200 text-rose-600 font-extrabold text-sm cursor-pointer"
              >
                Về trang chính
              </button>
            </div>
          </div>
        );
      }
    }
  };

  const syncedLayoutForGame = useMemo<GameUiLayout | undefined>(() => {
    if (!snapshot) return undefined;
    const settingsObj = snapshot.settings as Record<string, unknown> | undefined;
    const rawMap = settingsObj?.uiLayouts;
    if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return undefined;
    const candidate = (rawMap as Record<string, unknown>)[snapshot.gameId];
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return undefined;
    return candidate as GameUiLayout;
  }, [snapshot]);

  const handleSyncLayoutToRoom = useCallback(
    (layout: GameUiLayout) => {
      const t = transportRef.current;
      const snap = snapshotRef.current;
      if (!t || !snap || !myPlayerId) return;
      if (snap.hostId !== myPlayerId) return;
      const settingsObj = (snap.settings as Record<string, unknown> | undefined) ?? {};
      const rawExisting = settingsObj.uiLayouts;
      const existingMap =
        rawExisting && typeof rawExisting === 'object' && !Array.isArray(rawExisting)
          ? (rawExisting as Record<string, GameUiLayout>)
          : {};
      void t.updateSettings({
        uiLayouts: {
          ...existingMap,
          [snap.gameId]: layout,
        },
      } as PartialGameSettings);
    },
    [myPlayerId]
  );

  const studioModals = (
    <Suspense fallback={null}>
      {dareWheelState.open && (
        <CoupleDareWheelModal
          open={dareWheelState.open}
          onClose={() => setDareWheelState({ open: false })}
          winnerName={dareWheelState.winnerName}
          loserName={dareWheelState.loserName}
        />
      )}
      {showTournament && (
        <TournamentModal
          isOpen={showTournament}
          onClose={() => setShowTournament(false)}
          playerName={profile.name}
          isDark={isDarkTheme}
          onLaunchTournamentGame={handleLaunchTournamentGame}
        />
      )}
      {showQuests && (
        <CoupleQuestModal
          isOpen={showQuests}
          onClose={() => setShowQuests(false)}
          isDark={isDarkTheme}
        />
      )}
      {showPetModal && (
        <CouplePetModal
          isOpen={showPetModal}
          onClose={() => setShowPetModal(false)}
          isDark={isDarkTheme}
        />
      )}
      {showScrapbook && (
        <MatchScrapbookModal
          isOpen={showScrapbook}
          onClose={() => setShowScrapbook(false)}
          playerName={profile.name}
          isDark={isDarkTheme}
        />
      )}
      {showLoveNotes && (
        <CoupleLoveNotesModal
          isOpen={showLoveNotes}
          onClose={() => setShowLoveNotes(false)}
          playerName={profile.name}
          isDark={isDarkTheme}
        />
      )}
      {showSettings && (
        <StudioSettingsModal
          isOpen={showSettings}
          onClose={() => setShowSettings(false)}
          isDark={isDarkTheme}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
          musicEnabled={musicEnabled}
          onToggleMusic={handleToggleMusic}
          onOpenGuide={() => setShowGuide(true)}
        />
      )}
      {showCheckin && (
        <DailyCheckinModal
          isOpen={showCheckin}
          onClose={() => setShowCheckin(false)}
          isDark={isDarkTheme}
        />
      )}
      {showDatePlanner && (
        <DateNightPlannerModal
          isOpen={showDatePlanner}
          onClose={() => setShowDatePlanner(false)}
          playerName={profile.name}
          isDark={isDarkTheme}
          onStartDateCup={handleStartDateCup}
          onQuickPlayGame={(gameId) => {
            setShowDatePlanner(false);
            void handleCreateRoom('local', undefined, undefined, gameId);
          }}
        />
      )}
      {showGuide && (
        <ShortcutsGuideModal
          isOpen={showGuide}
          onClose={() => setShowGuide(false)}
          isDark={isDarkTheme}
        />
      )}
      {showBucketList && (
        <CoupleBucketListModal
          isOpen={showBucketList}
          onClose={() => setShowBucketList(false)}
          isDark={isDarkTheme}
        />
      )}
      {showWeekly && (
        <CoupleWeeklyModal
          isOpen={showWeekly}
          onClose={() => setShowWeekly(false)}
          isDark={isDarkTheme}
        />
      )}
      {showPassport && (
        <CouplePassportModal
          isOpen={showPassport}
          onClose={() => setShowPassport(false)}
          playerName={profile.name}
          avatarId={profile.avatarId}
          isDark={isDarkTheme}
        />
      )}
      {showFortune && (
        <CoupleFortuneModal
          isOpen={showFortune}
          onClose={() => setShowFortune(false)}
          isDark={isDarkTheme}
          onSelectGame={(gameId) => {
            setShowFortune(false);
            void handleCreateRoom('local', undefined, undefined, gameId);
          }}
        />
      )}
      {rulesGuideGameId && (
        <LazyGameRulesGuideModal
          gameId={rulesGuideGameId}
          onClose={() => setRulesGuideGameId(null)}
          onSwitchGameGuide={(nextId) => setRulesGuideGameId(nextId)}
          isDark={isDarkTheme}
        />
      )}
      <AchievementUnlockToast />
    </Suspense>
  );

  if (snapshot && myPlayerId && transportRef.current) {
    const t = transportRef.current;

    if (snapshot.status === 'lobby' || !snapshot.gameState) {
      return (
        <>
          <LandscapeGuard />
          <Suspense fallback={<GameLoadingScreen gameId={snapshot.gameId} />}>
            <RoomLobbyView
              snapshot={snapshot}
              myPlayerId={myPlayerId}
              mode={activeMode}
              customServerUrl={activeServerUrl}
              connectionStatus={connectionStatus}
              connectionMessage={connectionMessage}
              onReconnectRoom={
                activeMode === 'p2p' && t.reconnectRoom ? () => t.reconnectRoom!() : undefined
              }
              onUpgradeToOnline={
                activeMode === 'local'
                  ? () => handleUpgradeLocalToOnline(snapshot.gameId)
                  : undefined
              }
              onUpdateSettings={(s: PartialGameSettings) => t.updateSettings(s)}
              onSwitchGame={(gameId: GameId) => t.switchGame(gameId)}
              onAddBot={() => t.addBot()}
              onRemoveBot={(id) => t.removeBot(id)}
              onAddLocalHuman={t.addLocalHuman ? (p) => t.addLocalHuman!(p) : undefined}
              onStartGame={() => t.startGame()}
              onSendChat={(text) => t.sendChat(text)}
              onSendReaction={(emoji: ReactionEmoji) => {
                recordReactionSent();
                triggerHaptic('light');
                return t.sendReaction(emoji);
              }}
              onLeave={handleLeaveRoom}
            />
          </Suspense>
          {studioModals}
          <PerfMonitorPill />
        </>
      );
    }

    return (
      <>
        <LandscapeGuard />
        <LandscapeStudioFrame
          gameId={snapshot.gameId}
          roomSyncedLayout={syncedLayoutForGame}
          serverAvailable={serverAvailable}
          onSyncLayoutToRoom={snapshot.hostId === myPlayerId ? handleSyncLayoutToRoom : undefined}
        >
          <Suspense fallback={<GameLoadingScreen gameId={snapshot.gameId} />}>
            {renderActiveGame(snapshot, myPlayerId, t)}
          </Suspense>

          {/* Global Bot Thinking & Animated Move Spotlight Toast across all 100 games */}
          <Suspense fallback={null}>
            <ActionSpotlightHUD
              gameId={snapshot.gameId}
              state={snapshot.gameState}
              players={snapshot.players}
              myPlayerId={myPlayerId}
            />
          </Suspense>

          {/* Post-game floating Couple Dare Wheel pill (appears when any of the 43 games finishes) */}
          {terminalMatchInfo && !dareWheelState.open && (
            <button
              type="button"
              data-ui-slot="darewheel"
              data-ui-label="Vòng Quay Hình Phạt"
              onClick={() =>
                setDareWheelState({
                  open: true,
                  winnerName: terminalMatchInfo.winnerName,
                  loserName: terminalMatchInfo.loserName,
                })
              }
              className="fixed bottom-12 right-3 sm:bottom-14 z-40 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-gradient-to-r from-[#FF6B8B] via-[#FF8E72] to-[#F59E0B] text-white font-black text-xs shadow-xl shadow-rose-400/50 border-2 border-white/80 hover:scale-105 active:scale-95 transition cursor-pointer animate-pop-in"
            >
              <span className="text-sm leading-none">🎡</span>
              <span>Quay Hình Phạt Vui!</span>
            </button>
          )}
        </LandscapeStudioFrame>

        {showVictoryConfetti && (
          <Suspense fallback={null}>
            <VictoryConfettiOverlay active={showVictoryConfetti} />
          </Suspense>
        )}
        <UiEditorFloatingTrigger />
        {snapshot.status === 'playing' && !isUiEditing && (
          <button
            type="button"
            data-active-game-rules-trigger="true"
            onClick={() => openGameRulesGuide(snapshot.gameId)}
            aria-label="Mở bảng hướng dẫn luật chơi bằng hình ảnh và chữ"
            title="Luật chơi (Hình ảnh & Chữ)"
            className="fixed left-0 top-[calc(50%+26px)] z-[45] inline-flex items-center justify-center rounded-r-xl border border-l-0 border-white/25 bg-slate-900/95 hover:bg-rose-600 text-white px-1.5 py-2 shadow-lg transition-all active:scale-95 cursor-pointer"
          >
            <span aria-hidden="true" className="text-sm leading-none">
              📖
            </span>
          </button>
        )}
        <PerfMonitorPill />

        {studioModals}
      </>
    );
  }

  return (
    <>
      <LandscapeGuard />
      <HubPage
        profile={profile}
        onUpdateProfile={handleUpdateProfile}
        onOpenCreate={(gameId = 'monopoly') =>
          setModalState({ open: true, tab: 'create', mode: defaultMode, gameId })
        }
        onOpenJoin={() =>
          setModalState({ open: true, tab: 'join', mode: defaultMode, gameId: 'monopoly' })
        }
        onStartLocalQuick={(gameId = 'monopoly') => {
          void handleCreateRoom('local', undefined, undefined, gameId);
        }}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        musicEnabled={musicEnabled}
        onToggleMusic={handleToggleMusic}
        themeId={themeId}
        onSelectTheme={handleSelectTheme}
        onOpenScoreboard={() => setShowScoreboard(true)}
        onOpenDareWheel={() => setDareWheelState({ open: true })}
        totalMatchesRecorded={scoreboardData.matches.length}
        serverAvailable={serverAvailable}
        onOpenTournament={() => setShowTournament(true)}
        onOpenQuests={() => setShowQuests(true)}
        unclaimedQuestsCount={unclaimedQuestsCount}
        coupleLevel={coupleRank.level}
        activeTournamentSummary={activeTournamentSummary}
        onOpenPet={() => setShowPetModal(true)}
        petSummary={petSummary}
        petHasTreats={petHasTreats}
        onOpenScrapbook={() => setShowScrapbook(true)}
        scrapbookMatchesCount={scoreboardData.matches.length}
        onOpenLoveNotes={() => setShowLoveNotes(true)}
        loveNotesCount={loveNotes.length}
        onOpenSettings={() => setShowSettings(true)}
        onOpenCheckin={() => setShowCheckin(true)}
        canClaimCheckin={canClaimCheckin}
        checkinStreak={dailyCheckin.streak}
        onOpenDatePlanner={() => setShowDatePlanner(true)}
        onOpenGuide={() => setShowGuide(true)}
        onOpenBucketList={() => setShowBucketList(true)}
        bucketCompletedCount={bucketCompletedCount}
        bucketTotalCount={bucketItems.length}
        onOpenWeekly={() => setShowWeekly(true)}
        weeklyClaimableCount={weeklyClaimableCount}
        onOpenPassport={() => setShowPassport(true)}
        onOpenFortune={() => setShowFortune(true)}
        hasDrawnFortuneToday={dailyFortune.hasDrawnToday}
      />

      {modalState.open && (
        <Suspense fallback={null}>
          <LobbyModal
            key={`${modalState.tab}:${modalState.roomCode ?? ''}:${modalState.mode}`}
            initialTab={modalState.tab}
            initialMode={modalState.mode}
            initialGameId={modalState.gameId}
            initialRoomCode={modalState.roomCode}
            initialServerUrl={modalState.serverUrl}
            serverAvailable={serverAvailable}
            connectionMessage={connectionMessage}
            profile={profile}
            onUpdateProfile={handleUpdateProfile}
            onClose={() => {
              setModalState((prev) => ({ ...prev, open: false }));
              setInviteNotice((prev) => (prev?.kind === 'valid' ? null : prev));
            }}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
          />
        </Suspense>
      )}

      {inviteNotice && (
        <div
          role="status"
          data-invite-notice={inviteNotice.kind}
          style={{
            backgroundColor: 'var(--theme-surface, #FFFFFF)',
            color: 'var(--theme-ink, #2D1B2E)',
            borderColor: inviteNotice.kind === 'valid' ? '#FB7185' : '#F59E0B',
          }}
          className={
            inviteNotice.kind === 'valid'
              ? 'fixed top-1.5 left-2 z-[60] max-w-[min(76vw,430px)] px-3 py-1.5 rounded-2xl border-2 shadow-xl flex items-center gap-2 text-[11px] sm:text-xs font-extrabold animate-pop-in'
              : 'fixed top-2.5 left-1/2 -translate-x-1/2 z-[60] max-w-[92vw] sm:max-w-lg px-3 py-2 rounded-2xl border-2 shadow-2xl flex items-center gap-2 text-xs font-extrabold animate-pop-in'
          }
        >
          <span className="text-sm shrink-0 leading-none">
            {inviteNotice.kind === 'valid' ? '🔗' : '⚠️'}
          </span>
          <span className="leading-snug flex-1 min-w-0">{inviteNotice.message}</span>
          {inviteNotice.kind === 'invalid' && (
            <button
              type="button"
              onClick={() => {
                setInviteNotice(null);
                setModalState({ open: true, tab: 'join', mode: defaultMode, gameId: 'monopoly' });
              }}
              className="shrink-0 px-2.5 py-1 rounded-xl bg-rose-500 text-white font-black text-[11px] hover:bg-rose-600 transition cursor-pointer"
            >
              🚪 Nhập mã
            </button>
          )}
          <button
            type="button"
            onClick={() => setInviteNotice(null)}
            aria-label="Đóng thông báo link mời"
            className="shrink-0 px-1.5 py-0.5 rounded-lg opacity-70 hover:opacity-100 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {showScoreboard && (
        <Suspense fallback={null}>
          <ScoreboardModal
            open={showScoreboard}
            onClose={() => setShowScoreboard(false)}
            data={scoreboardData}
            onReset={() => setScoreboardData(loadScoreboard())}
          />
        </Suspense>
      )}

      {studioModals}
      <PerfMonitorPill />
    </>
  );
}

export default App;
