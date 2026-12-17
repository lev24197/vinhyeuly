import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  COUPLE_GAMES,
  PLAYER_AVATARS,
  getAvatarById,
  type GameId,
  type PlayerProfile,
} from '@couple-games/shared';
import {
  Bot,
  Clock,
  DoorOpen,
  Gamepad2,
  Heart,
  Music,
  Sparkles,
  Star,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { getCoupleThemeById, type CoupleThemeId } from '../utils/themes';
import { getScoreboardSummary, loadScoreboard } from '../utils/scoreboard';
import {
  AVATAR_FRAMES,
  getAvatarFrameById,
  isAvatarFrameUnlocked,
  useSelectedAvatarFrame,
  type AvatarFrameId,
} from '../utils/avatarFrames';
import { useRecentGameIds } from '../utils/recentGames';
import { openGameRulesGuide } from '../utils/gameRulesEvent';
import { useEffectiveGraphicsProfile } from '../three/quality';
import { BgmTrackPicker } from './shared/BgmTrackPicker';
import { BotDifficultyToggle } from './shared/BotDifficultyToggle';
import { GameCoverArt } from './shared/GameCoverArt';
import { GamePaceToggle } from './shared/GamePaceToggle';
import { GraphicsQualityToggle } from './shared/GraphicsQualityToggle';
import { FpsToggleButton } from './shared/PerfMonitorPill';
import { UiEditorToggleButton } from './editor/UiEditorToggleButton';
import { FullscreenButton } from './LandscapeGuard';
import { LoveCounterCard } from './LoveCounterCard';
import { PwaInstallButton } from './PwaInstallHint';
import { ThemePicker } from './ThemePicker';

const LazyHubHero3D = lazy(() =>
  import('../three/HubHero3D').then((m) => ({ default: m.HubHero3D })),
);
const RandomGameModal = lazy(() =>
  import('./RandomGameModal').then((m) => ({ default: m.RandomGameModal })),
);

export interface HubPageProps {
  profile: PlayerProfile;
  onUpdateProfile: (profile: PlayerProfile) => void;
  onOpenCreate: (gameId?: GameId) => void;
  onOpenJoin: () => void;
  onStartLocalQuick: (gameId?: GameId) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  musicEnabled: boolean;
  onToggleMusic: () => void;
  themeId: CoupleThemeId;
  onSelectTheme: (id: CoupleThemeId) => void;
  onOpenScoreboard: () => void;
  onOpenDareWheel: () => void;
  totalMatchesRecorded: number;
  serverAvailable: boolean;
  onOpenTournament?: () => void;
  onOpenQuests?: () => void;
  unclaimedQuestsCount?: number;
  coupleLevel?: number;
  activeTournamentSummary?: string | null;
  onOpenPet?: () => void;
  petSummary?: string | null;
  petHasTreats?: boolean;
  onOpenScrapbook?: () => void;
  scrapbookMatchesCount?: number;
  onOpenLoveNotes?: () => void;
  loveNotesCount?: number;
  onOpenSettings?: () => void;
  onOpenCheckin?: () => void;
  canClaimCheckin?: boolean;
  checkinStreak?: number;
  onOpenDatePlanner?: () => void;
  onOpenGuide?: () => void;
  onOpenBucketList?: () => void;
  bucketCompletedCount?: number;
  bucketTotalCount?: number;
  onOpenWeekly?: () => void;
  weeklyClaimableCount?: number;
  onOpenPassport?: () => void;
  onOpenFortune?: () => void;
  hasDrawnFortuneToday?: boolean;
}

type CategoryFilter =
  | 'all'
  | 'new'
  | 'favorites'
  | 'card'
  | 'board'
  | 'folk'
  | 'arcade'
  | 'couple';

type HubSortMode = 'default' | 'most_played' | 'az' | 'newest';

const HUB_SORT_OPTIONS: readonly { id: HubSortMode; label: string; ariaLabel: string }[] = [
  { id: 'default', label: '✨ Mặc định', ariaLabel: 'Sắp xếp mặc định' },
  { id: 'most_played', label: '🔥 Chơi nhiều', ariaLabel: 'Sắp xếp theo trò chơi nhiều nhất' },
  { id: 'az', label: '🔤 A→Z', ariaLabel: 'Sắp xếp theo tên từ A đến Z' },
  { id: 'newest', label: '🆕 Mới nhất', ariaLabel: 'Sắp xếp theo trò chơi mới nhất' },
] as const;

const NEW_RELEASE_GAME_IDS = new Set<string>([
  'minisoccer',
  'tetrisduel',
  'bubbleshooter',
  'lovematch',
  'snakebattle',
  'suikaduel',
  'darts',
  'rhythmtap',
  'whackamole',
  'flappyduel',
  'wordle',
  'simonsays',
  'reactionduel',
  'brickbreaker',
  'mathduel',
  'rpsls',
  'sudokuduel',
  'archeryduel',
  'heartcatcher',
  'slidingpuzzle',
  'jungleshowdown',
  'lovestory',
  'mancala',
  'hexconnect',
  'spaceinvaders',
  'thisorthat',
  'minigo',
  'stacktower',
  'minigolf',
  'wordscramble',
  'mastermind',
  'bowling2d',
  'tanks2d',
  'colormatch',
  'pikachuconnect',
  'plinko',
  'miniracer',
  'typinglove',
  'domino',
  'farkle',
  'fruitninja',
  'nonogram',
  'ginrummy',
  'hearts',
  'pinball',
  'xocdia',
  'spades',
  'backgammon',
  'basketball',
  'liarsdice',
  'solitaireduel',
  'ninemenmorris',
  'doodlejump',
  'vietriddles',
  'mahjongsol',
  'cribbage',
  'crossyroad',
  'lanternsky',
]);

const FAVORITES_STORAGE_KEY = 'gg2d_favorite_games_v1';

function loadFavoriteGameIds(): string[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    return [];
  }
}

function saveFavoriteGameIds(ids: string[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function normalizeVietnameseSearch(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim();
}

type TimeOfDayPeriod = 'morning' | 'afternoon' | 'evening' | 'night';

function getTimeOfDayGreeting(): { period: TimeOfDayPeriod; emoji: string; label: string } {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 11) {
    return { period: 'morning', emoji: '🌅', label: 'Sáng sớm ngọt ngào bên nhau!' };
  }
  if (hour >= 11 && hour < 17) {
    return { period: 'afternoon', emoji: '☀️', label: 'Buổi chiều thư giãn cùng người thương!' };
  }
  if (hour >= 17 && hour < 22) {
    return { period: 'evening', emoji: '🌙', label: 'Buổi tối hẹn hò thật lãng mạn!' };
  }
  return { period: 'night', emoji: '🌌', label: 'Đêm muộn dịu êm bên nhau!' };
}

const HERO_STAGE_BG: Record<CoupleThemeId, string> = {
  peach:
    'linear-gradient(135deg, #9F1239 0%, #E11D48 42%, #EA580C 100%)',
  midnight:
    'linear-gradient(135deg, #160B2E 0%, #3B1266 48%, #701A75 100%)',
  ocean:
    'linear-gradient(135deg, #0C4A6E 0%, #0369A1 48%, #0F766E 100%)',
  matcha:
    'linear-gradient(135deg, #064E3B 0%, #047857 48%, #3F6212 100%)',
  sunset:
    'linear-gradient(135deg, #7C2D12 0%, #EA580C 48%, #BE123C 100%)',
  aurora:
    'linear-gradient(135deg, #081B26 0%, #0E7490 48%, #047857 100%)',
  lavender:
    'linear-gradient(135deg, #2E1065 0%, #6D28D9 48%, #BE185D 100%)',
  saigon:
    'linear-gradient(135deg, #2E1508 0%, #78350F 48%, #B45309 100%)',
};

const ACTIVE_PILL_CLASS: Record<CoupleThemeId, string> = {
  peach: 'bg-gradient-to-r from-[#D92D5A] to-[#EA580C] text-white border-transparent shadow-md shadow-rose-500/25',
  midnight: 'bg-gradient-to-r from-[#7C3AED] to-[#DB2777] text-white border-transparent shadow-md shadow-fuchsia-500/30',
  ocean: 'bg-gradient-to-r from-[#0369A1] to-[#0F766E] text-white border-transparent shadow-md shadow-sky-500/25',
  matcha: 'bg-gradient-to-r from-[#047857] to-[#15803D] text-white border-transparent shadow-md shadow-emerald-500/25',
  sunset: 'bg-gradient-to-r from-[#EA580C] to-[#E11D48] text-white border-transparent shadow-md shadow-orange-500/25',
  aurora: 'bg-gradient-to-r from-[#0891B2] to-[#059669] text-white border-transparent shadow-md shadow-cyan-500/30',
  lavender: 'bg-gradient-to-r from-[#6D28D9] to-[#DB2777] text-white border-transparent shadow-md shadow-violet-500/25',
  saigon: 'bg-gradient-to-r from-[#B45309] to-[#D97706] text-white border-transparent shadow-md shadow-amber-600/25',
};

export function HubPage({
  profile,
  onUpdateProfile,
  onOpenCreate,
  onOpenJoin,
  onStartLocalQuick,
  soundEnabled,
  onToggleSound,
  musicEnabled,
  onToggleMusic,
  themeId,
  onSelectTheme,
  onOpenScoreboard,
  onOpenDareWheel,
  totalMatchesRecorded,
  serverAvailable,
  onOpenTournament,
  onOpenQuests,
  unclaimedQuestsCount = 0,
  coupleLevel = 1,
  activeTournamentSummary = null,
  onOpenPet,
  petSummary = null,
  petHasTreats = false,
  onOpenScrapbook,
  scrapbookMatchesCount = 0,
  onOpenLoveNotes,
  loveNotesCount = 0,
  onOpenSettings,
  onOpenCheckin,
  canClaimCheckin = false,
  checkinStreak = 0,
  onOpenDatePlanner,
  onOpenGuide,
  onOpenBucketList,
  bucketCompletedCount = 0,
  bucketTotalCount = 0,
  onOpenWeekly,
  weeklyClaimableCount = 0,
  onOpenPassport,
  onOpenFortune,
  hasDrawnFortuneToday = false,
}: HubPageProps) {
  const [nameInput, setNameInput] = useState(profile.name);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [sortMode, setSortMode] = useState<HubSortMode>('default');
  const [searchQuery, setSearchQuery] = useState('');
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => loadFavoriteGameIds());
  const [showRandomPicker, setShowRandomPicker] = useState(false);
  const [greeting] = useState(getTimeOfDayGreeting);
  const [selectedFrameId, setSelectedFrameId] = useSelectedAvatarFrame();
  const [previewLockedFrame, setPreviewLockedFrame] = useState<AvatarFrameId | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const graphicsProfile = useEffectiveGraphicsProfile();
  const recentGameIds = useRecentGameIds();

  // Keyboard shortcut: press "/" on Hub to focus the 100-game search box cleanly
  useEffect(() => {
    const handleGlobalSlashKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          target.isContentEditable
        ) {
          return;
        }
      }
      if (typeof document !== 'undefined' && document.querySelector('[role="dialog"][aria-modal="true"]')) {
        return;
      }
      const input = searchInputRef.current;
      if (!input) return;
      e.preventDefault();
      input.focus();
      input.select?.();
    };

    window.addEventListener('keydown', handleGlobalSlashKey);
    return () => window.removeEventListener('keydown', handleGlobalSlashKey);
  }, []);

  useEffect(() => {
    if (!previewLockedFrame) return;
    const t = window.setTimeout(() => setPreviewLockedFrame(null), 1900);
    return () => window.clearTimeout(t);
  }, [previewLockedFrame]);

  const displayedFrameId = previewLockedFrame ?? selectedFrameId;
  const activeAvatarFrame = getAvatarFrameById(displayedFrameId);

  const currentAvatar = getAvatarById(profile.avatarId);
  const activeTheme = getCoupleThemeById(themeId);
  const isDark = activeTheme.isDark;

  useEffect(() => {
    setNameInput(profile.name);
  }, [profile.name]);

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const toggleFavorite = (gameId: string) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(gameId)
        ? prev.filter((id) => id !== gameId)
        : [gameId, ...prev];
      saveFavoriteGameIds(next);
      return next;
    });
  };

  const handleNameChange = (value: string) => {
    setNameInput(value);
    onUpdateProfile({
      ...profile,
      name: value.slice(0, 24),
    });
  };

  const handleSurprisePlay = () => {
    if (availableGames.length === 0) return;
    const unplayed = availableGames.filter((g) => (playCountsByGame.get(g.id) ?? 0) === 0);
    const pool = unplayed.length > 0 ? unplayed : availableGames;
    const chosen = pool[Math.floor(Math.random() * pool.length)] ?? availableGames[0];
    if (chosen) {
      onStartLocalQuick(chosen.id);
    }
  };

  const handleSelectAvatar = (avatarId: string) => {
    const av = getAvatarById(avatarId);
    onUpdateProfile({
      ...profile,
      avatarId: av.id,
      color: av.color,
    });
  };

  const availableGames = useMemo(
    () => COUPLE_GAMES.filter((g) => g.status === 'available'),
    [],
  );
  const upcomingGames = useMemo(
    () => COUPLE_GAMES.filter((g) => g.status === 'coming_soon'),
    [],
  );

  const recentGames = useMemo(() => {
    if (recentGameIds.length === 0) return [];
    const byId = new Map(availableGames.map((g) => [g.id, g]));
    return recentGameIds
      .map((id) => byId.get(id))
      .filter((g): g is (typeof availableGames)[number] => Boolean(g));
  }, [availableGames, recentGameIds]);

  const categoryCounts = useMemo(() => {
    const counts: Record<CategoryFilter, number> = {
      all: availableGames.length,
      new: 0,
      favorites: 0,
      card: 0,
      board: 0,
      folk: 0,
      arcade: 0,
      couple: 0,
    };

    for (const g of availableGames) {
      if (NEW_RELEASE_GAME_IDS.has(g.id)) counts.new++;
      if (favoriteSet.has(g.id)) counts.favorites++;
      const cat = g.category as string;
      if (cat === 'card') counts.card++;
      else if (cat === 'board') counts.board++;
      else if (cat === 'folk') counts.folk++;
      else if (cat === 'arcade') counts.arcade++;
      else if (cat === 'couple') counts.couple++;
    }
    return counts;
  }, [availableGames, favoriteSet]);

  const normalizedQuery = useMemo(() => normalizeVietnameseSearch(searchQuery), [searchQuery]);

  const catalogOrderById = useMemo(
    () => new Map<string, number>(availableGames.map((g, idx) => [g.id, idx])),
    [availableGames],
  );

  const { playCountsByGame, unlockedBadgeCount } = useMemo(() => {
    const counts = new Map<string, number>();
    const sb = loadScoreboard();
    for (const match of sb.matches) {
      counts.set(match.gameId, (counts.get(match.gameId) ?? 0) + 1);
    }
    const sbSummary = getScoreboardSummary(sb);
    return {
      playCountsByGame: counts,
      unlockedBadgeCount: sbSummary.unlockedAchievementCount,
    };
  }, [totalMatchesRecorded]);

  const avatarFrameStats = useMemo(
    () => ({
      totalMatches: totalMatchesRecorded,
      uniqueGamesPlayed: playCountsByGame.size,
      unlockedBadges: unlockedBadgeCount,
    }),
    [totalMatchesRecorded, playCountsByGame.size, unlockedBadgeCount],
  );

  const filteredGames = useMemo(() => {
    const matched = availableGames.filter((g) => {
      if (categoryFilter === 'new' && !NEW_RELEASE_GAME_IDS.has(g.id)) {
        return false;
      }
      if (categoryFilter === 'favorites' && !favoriteSet.has(g.id)) {
        return false;
      }
      if (
        categoryFilter !== 'all' &&
        categoryFilter !== 'new' &&
        categoryFilter !== 'favorites' &&
        (g.category as string) !== categoryFilter
      ) {
        return false;
      }

      if (!normalizedQuery) return true;
      const haystack = normalizeVietnameseSearch(
        `${g.name} ${g.subtitle} ${g.description} ${g.id} ${g.tags.join(' ')}`,
      );
      return haystack.includes(normalizedQuery);
    });

    if (sortMode === 'default') return matched;

    const sorted = [...matched];
    if (sortMode === 'most_played') {
      sorted.sort((a, b) => {
        const diff = (playCountsByGame.get(b.id) ?? 0) - (playCountsByGame.get(a.id) ?? 0);
        if (diff !== 0) return diff;
        return (catalogOrderById.get(a.id) ?? 0) - (catalogOrderById.get(b.id) ?? 0);
      });
    } else if (sortMode === 'az') {
      sorted.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
    } else if (sortMode === 'newest') {
      sorted.sort(
        (a, b) => (catalogOrderById.get(b.id) ?? 0) - (catalogOrderById.get(a.id) ?? 0),
      );
    }
    return sorted;
  }, [
    availableGames,
    catalogOrderById,
    categoryFilter,
    favoriteSet,
    normalizedQuery,
    playCountsByGame,
    sortMode,
  ]);

  const filterTabs = useMemo(() => {
    const allTabs: Array<{
      id: CategoryFilter;
      label: string;
      ariaName: string;
      count: number;
      alwaysShow?: boolean;
    }> = [
      { id: 'all', label: '✨ Tất cả', ariaName: 'Tất cả trò chơi', count: categoryCounts.all, alwaysShow: true },
      { id: 'new', label: '🌟 Mới Ra Mắt', ariaName: 'Trò chơi Mới Ra Mắt', count: categoryCounts.new },
      { id: 'favorites', label: '⭐ Yêu thích', ariaName: 'Trò chơi Yêu thích', count: categoryCounts.favorites, alwaysShow: true },
      { id: 'card', label: '🃏 Game Bài', ariaName: 'Game Bài', count: categoryCounts.card },
      { id: 'board', label: '♟️ Cờ & Chiến Thuật', ariaName: 'Cờ và Chiến Thuật', count: categoryCounts.board },
      { id: 'folk', label: '🎲 Dân Gian 3D', ariaName: 'Dân Gian 3D', count: categoryCounts.folk },
      { id: 'arcade', label: '🕹️ Arcade 60fps', ariaName: 'Arcade 60fps', count: categoryCounts.arcade },
      { id: 'couple', label: '💕 Cặp Đôi & Từ Vựng', ariaName: 'Cặp Đôi và Từ Vựng', count: categoryCounts.couple },
    ];
    return allTabs.filter((tab) => tab.alwaysShow || tab.count > 0);
  }, [categoryCounts]);

  return (
    <div className="min-h-[100dvh] flex flex-col">
      {/* Top Navbar — engineered for 0 overflow at 667x375, 844x390, and 1440x900 */}
      <header className="sticky top-0 z-30 bg-[#FFF8F3]/95 border-b border-rose-200/60">
        <div className="max-w-7xl mx-auto safe-px h-12 sm:h-15 flex items-center justify-between gap-1.5 sm:gap-2">
          {/* Brand */}
          <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
            <div
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center text-white shadow-md shrink-0"
              style={{
                background: `linear-gradient(135deg, ${activeTheme.accentFrom}, ${activeTheme.accentTo})`,
              }}
            >
              <Heart className="w-4 h-4 sm:w-5 sm:h-5 fill-white" />
            </div>
            <div className="min-w-0 flex items-center gap-1.5 overflow-hidden">
              <span className="hidden min-[420px]:block font-extrabold text-sm sm:text-base lg:text-lg tracking-tight text-[#2D1B2E] truncate">
                Góc Game Hai Đứa
              </span>
              <span
                className={`hidden lg:inline-flex items-center text-[11px] font-extrabold px-2 py-0.5 rounded-full shrink-0 ${
                  isDark
                    ? 'bg-amber-400/25 text-amber-100 border border-amber-300/50'
                    : 'bg-gradient-to-r from-amber-100 to-rose-100 text-rose-800 border border-amber-300/80'
                }`}
              >
                6.1 • 3D 👑
              </span>
            </div>
          </div>

          {/* Right Action Cluster */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <PwaInstallButton compact />

            <UiEditorToggleButton compact />

            <GamePaceToggle compact />

            <GraphicsQualityToggle compact />

            <button
              type="button"
              onClick={onOpenDareWheel}
              title="Vòng Quay Hẹn Hò & Hình Phạt Vui"
              className="inline-flex items-center gap-1 px-2 py-1.5 sm:px-2.5 rounded-xl bg-gradient-to-r from-[#E11D48] to-[#EA580C] text-white font-extrabold text-[11px] shadow-xs hover:brightness-105 active:scale-[0.97] transition cursor-pointer shrink-0"
            >
              <span className="leading-none text-sm">🎡</span>
              <span className="hidden lg:inline">Vòng Quay</span>
            </button>

            <button
              type="button"
              onClick={onOpenScoreboard}
              title="Bảng Vàng Cặp Đôi & Huy Hiệu"
              className={`inline-flex items-center gap-1 px-2 py-1.5 sm:px-2.5 rounded-xl border font-extrabold text-[11px] transition cursor-pointer shadow-xs shrink-0 ${
                isDark
                  ? 'bg-amber-400/20 hover:bg-amber-400/30 border-amber-300/45 text-amber-100'
                  : 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900'
              }`}
            >
              <Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className="hidden lg:inline">Bảng Vàng</span>
              {totalMatchesRecorded > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-white text-[10px] font-black leading-tight">
                  {totalMatchesRecorded}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenJoin}
              title="Vào phòng bằng mã"
              className={`inline-flex items-center gap-1 px-2 py-1.5 sm:px-2.5 rounded-xl border font-extrabold text-[11px] transition cursor-pointer shrink-0 ${
                isDark
                  ? 'bg-fuchsia-500/20 hover:bg-fuchsia-500/30 border-fuchsia-400/45 text-fuchsia-100'
                  : 'bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-700'
              }`}
            >
              <DoorOpen className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline">Vào Mã</span>
            </button>

            <span
              className={`hidden xl:inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1.5 rounded-full border shrink-0 ${
                serverAvailable
                  ? isDark
                    ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-100'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : isDark
                    ? 'bg-rose-500/20 border-rose-400/40 text-rose-100'
                    : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  serverAvailable ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'
                }`}
              />
              {serverAvailable ? 'P2P + Server' : 'Online P2P'}
            </span>

            <ThemePicker themeId={themeId} onSelectTheme={onSelectTheme} compact />

            <FullscreenButton />

            <button
              type="button"
              onClick={onToggleMusic}
              title={musicEnabled ? 'Tắt nhạc nền Lo-Fi' : 'Bật nhạc nền Lo-Fi'}
              className={`p-1.5 rounded-xl border transition cursor-pointer shadow-xs shrink-0 ${
                musicEnabled && soundEnabled
                  ? 'bg-rose-600 border-rose-500 text-white'
                  : 'bg-white border-rose-200/80 text-rose-600 hover:bg-rose-50'
              }`}
            >
              <Music className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
              className="p-1.5 rounded-xl bg-white border border-rose-200/80 text-rose-600 hover:bg-rose-50 transition cursor-pointer shadow-xs shrink-0"
            >
              {soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto safe-px py-3.5 sm:py-6 space-y-5 sm:space-y-7">
        {/* 3D Interactive Hero Stage + Glassmorphism Profile Showcase */}
        <section
          className="relative rounded-3xl overflow-hidden shadow-2xl border border-white/20 p-3.5 sm:p-6"
          style={{ background: HERO_STAGE_BG[themeId] ?? HERO_STAGE_BG.peach }}
        >
          {/* Real-time Three.js 3D Diorama Backdrop (Desktop / 3D Cao lazy-loaded; instant zero-WebGL SVG on Mobile) */}
          {graphicsProfile.enableAmbient3D ? (
            <Suspense fallback={null}>
              <LazyHubHero3D themeId={themeId} />
            </Suspense>
          ) : (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden"
            >
              <svg
                viewBox="0 0 960 380"
                preserveAspectRatio="xMidYMid slice"
                className="h-full w-full opacity-40"
              >
                <ellipse
                  cx="490"
                  cy="195"
                  rx="310"
                  ry="120"
                  fill="none"
                  stroke="#FDE68A"
                  strokeOpacity="0.24"
                  strokeWidth="1.5"
                  strokeDasharray="6 8"
                />
                <g transform="translate(115 62) rotate(-14)">
                  <rect x="0" y="0" width="68" height="96" rx="10" fill="#FFFDF9" fillOpacity="0.2" stroke="#FDE68A" strokeOpacity="0.55" strokeWidth="2" />
                  <text x="12" y="26" fill="#FDE68A" fontSize="18" fontWeight="900">A♥</text>
                  <text x="23" y="68" fill="#FDA4AF" fontSize="34" fontWeight="900">♥</text>
                </g>
                <g transform="translate(175 186) rotate(11)">
                  <rect x="0" y="0" width="64" height="90" rx="10" fill="#FFFDF9" fillOpacity="0.14" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="1.8" />
                  <text x="11" y="24" fill="#FFFFFF" fontSize="16" fontWeight="900">K♠</text>
                  <text x="22" y="64" fill="#FFFFFF" fillOpacity="0.82" fontSize="30" fontWeight="900">♠</text>
                </g>
                <path
                  d="M490 258 C432 212 424 156 458 140 C476 132 486 146 490 156 C494 146 504 132 522 140 C556 156 548 212 490 258 Z"
                  fill="#FDA4AF"
                  fillOpacity="0.28"
                  stroke="#FFF7ED"
                  strokeOpacity="0.5"
                  strokeWidth="2.5"
                />
                <g transform="translate(765 56) rotate(10)">
                  <path
                    d="M10 46 L18 16 L34 32 L46 10 L58 32 L74 16 L82 46 Z"
                    fill="#FBBF24"
                    fillOpacity="0.42"
                    stroke="#FEF08A"
                    strokeOpacity="0.65"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  <rect x="12" y="48" width="68" height="8" rx="4" fill="#FDE68A" fillOpacity="0.55" />
                </g>
                <g transform="translate(790 228) rotate(-12)">
                  <rect x="0" y="0" width="54" height="54" rx="12" fill="#FFFDF9" fillOpacity="0.2" stroke="#FDE68A" strokeOpacity="0.55" strokeWidth="2" />
                  <circle cx="16" cy="16" r="4" fill="#FEF08A" />
                  <circle cx="38" cy="16" r="4" fill="#FEF08A" />
                  <circle cx="27" cy="27" r="4.5" fill="#FDA4AF" />
                  <circle cx="16" cy="38" r="4" fill="#FEF08A" />
                  <circle cx="38" cy="38" r="4" fill="#FEF08A" />
                </g>
              </svg>
            </div>
          )}

          {/* Subtle legibility gradient scrim so typography pops with AAA contrast */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/60 via-slate-950/25 to-slate-950/40"
          />

          <div className="relative z-10 grid md:grid-cols-12 gap-4 sm:gap-5 items-stretch">
            {/* Welcome Hero Column */}
            <div className="md:col-span-7 flex flex-col justify-between gap-4 p-2 sm:p-3 text-white">
              <div className="space-y-2.5 sm:space-y-3.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-amber-950/85 via-rose-950/80 to-amber-900/85 border border-amber-300/80 text-[11px] sm:text-xs font-black tracking-wide text-amber-200 shadow-sm">
                    <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span>
                      👑 GÓC GAME HAI ĐỨA 6.1 · {availableGames.length} GAMES
                    </span>
                  </div>
                  <div
                    data-hub-greeting="true"
                    data-greeting-period={greeting.period}
                    aria-label={greeting.label}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-950/40 border border-white/30 text-[11px] font-bold text-white shadow-xs"
                  >
                    <span aria-hidden="true">{greeting.emoji}</span>
                    <span>{greeting.label}</span>
                  </div>
                </div>

                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold leading-[1.14] tracking-tight drop-shadow-sm">
                  Chơi game cùng nhau, dù ở gần hay xa 💕
                </h1>

                <p className="text-white/95 text-xs sm:text-sm lg:text-[15px] font-medium max-w-xl leading-relaxed drop-shadow-xs">
                  Tạo phòng trong 3 giây, gửi link mời cho người thương và đổi mượt giữa{' '}
                  <strong className="text-amber-200">{availableGames.length} trò chơi siêu vui</strong>{' '}
                  ngay trong cùng 1 phòng — từ bàn bài 3D sang trọng, cờ chiến thuật, dân gian
                  Việt Nam tới arcade 60fps &amp; thử thách cặp đôi!
                </p>
              </div>

              {/* Primary Hero Action Row (3 bold flagship actions) */}
              <div className="space-y-2.5 pt-1">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenCreate('monopoly')}
                    className="arcade-btn-3d inline-flex items-center gap-2 px-4 py-2.5 sm:px-5 rounded-2xl bg-white text-[#9F1239] font-extrabold text-xs sm:text-sm cursor-pointer"
                  >
                    <Gamepad2 className="w-4 h-4 shrink-0" />
                    Tạo Phòng Chơi Ngay
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRandomPicker(true)}
                    data-hub-cta="matchmaker"
                    className="arcade-btn-3d inline-flex items-center gap-1.5 px-3.5 py-2.5 sm:px-4 rounded-2xl bg-amber-300 text-[#2D1B2E] font-black text-xs sm:text-sm cursor-pointer"
                  >
                    <span>🎭</span>
                    Hôm Nay Chơi Gì?
                  </button>
                  <button
                    type="button"
                    onClick={onOpenJoin}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-slate-950/70 hover:bg-slate-950/85 text-white border border-white/35 font-extrabold text-xs sm:text-sm transition cursor-pointer"
                  >
                    <DoorOpen className="w-4 h-4 shrink-0" />
                    Vào Bằng Mã
                  </button>
                </div>

                {/* Compact Couple Studio Utility Dock (Zero-blur, crisp hierarchy) */}
                <div
                  data-hub-studio-dock="true"
                  className="rounded-2xl bg-slate-950/40 border border-white/20 p-2 space-y-1.5"
                >
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[10px] font-black uppercase tracking-wider text-amber-200/95">
                      ✨ Góc Hẹn Hò &amp; Tiện Ích Cặp Đôi
                    </span>
                    <span className="text-[10px] font-bold text-white/75">
                      Lv.{coupleLevel} · {totalMatchesRecorded} trận
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {onOpenTournament && (
                      <button
                        type="button"
                        onClick={onOpenTournament}
                        data-hub-cta="tournament"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 hover:brightness-105 text-white border border-amber-200/60 font-extrabold text-[11px] sm:text-xs transition cursor-pointer shadow-xs"
                      >
                        <span aria-hidden="true">🏆</span>
                        <span>Cúp BO3/BO5</span>
                        {activeTournamentSummary && (
                          <span className="px-1.5 py-0.5 rounded-full bg-slate-950/40 text-amber-100 text-[9.5px] font-black leading-none">
                            {activeTournamentSummary}
                          </span>
                        )}
                      </button>
                    )}
                    {onOpenQuests && (
                      <button
                        type="button"
                        onClick={onOpenQuests}
                        data-hub-cta="quests"
                        className="relative inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-pink-600/60 hover:bg-pink-600/75 text-pink-50 border border-pink-200/50 font-extrabold text-[11px] sm:text-xs transition cursor-pointer"
                      >
                        <span aria-hidden="true">💖</span>
                        <span>Nhiệm Vụ</span>
                        {unclaimedQuestsCount > 0 && (
                          <span
                            aria-label={`${unclaimedQuestsCount} nhiệm vụ sẵn sàng nhận thưởng`}
                            className="inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 rounded-full bg-rose-500 text-white text-[9.5px] font-black leading-none border border-white/60"
                          >
                            {unclaimedQuestsCount}
                          </span>
                        )}
                      </button>
                    )}
                    {onOpenCheckin && (
                      <button
                        type="button"
                        onClick={onOpenCheckin}
                        data-hub-cta="checkin"
                        className="relative inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-600/60 hover:bg-amber-600/75 text-amber-50 border border-amber-200/55 font-extrabold text-[11px] sm:text-xs transition cursor-pointer"
                      >
                        <span aria-hidden="true">📅</span>
                        <span>Điểm Danh</span>
                        {checkinStreak > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-slate-950/40 text-amber-100 text-[9.5px] font-black leading-none">
                            {checkinStreak}d
                          </span>
                        )}
                        {canClaimCheckin && (
                          <span
                            aria-label="Có quà điểm danh hôm nay"
                            className="w-2 h-2 rounded-full bg-rose-400 animate-pulse border border-white/85 shrink-0"
                          />
                        )}
                      </button>
                    )}
                    {onOpenFortune && (
                      <button
                        type="button"
                        onClick={onOpenFortune}
                        data-hub-cta="fortune"
                        className="relative inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-red-600/65 hover:bg-red-600/80 text-amber-50 border border-amber-200/60 font-extrabold text-[11px] sm:text-xs transition cursor-pointer"
                      >
                        <span aria-hidden="true">🏮</span>
                        <span>Gieo Quẻ</span>
                        {!hasDrawnFortuneToday && (
                          <span
                            aria-label="Chưa gieo quẻ tình duyên hôm nay"
                            className="w-2 h-2 rounded-full bg-amber-300 animate-pulse border border-white/85 shrink-0"
                          />
                        )}
                      </button>
                    )}
                    {onOpenPet && (
                      <button
                        type="button"
                        onClick={onOpenPet}
                        data-hub-cta="pet"
                        className="relative inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600/60 hover:bg-emerald-600/75 text-emerald-50 border border-emerald-200/50 font-extrabold text-[11px] sm:text-xs transition cursor-pointer"
                      >
                        <span aria-hidden="true">🐾</span>
                        <span>Thú Cưng</span>
                        <span className="px-1.5 py-0.5 rounded-full bg-slate-950/40 text-emerald-100 text-[9.5px] font-black leading-none">
                          {petSummary || 'Nuôi!'}
                        </span>
                        {petHasTreats && (
                          <span
                            aria-label="Có bánh quy cho thú cưng"
                            className="w-2 h-2 rounded-full bg-amber-300 border border-white/80 shrink-0"
                          />
                        )}
                      </button>
                    )}
                    {onOpenWeekly && (
                      <button
                        type="button"
                        onClick={onOpenWeekly}
                        data-hub-cta="weekly"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500/60 hover:bg-amber-500/75 text-amber-50 border border-amber-200/60 font-extrabold text-[11px] sm:text-xs transition cursor-pointer"
                      >
                        <span aria-hidden="true">🌟</span>
                        <span>Tuần Này</span>
                        {weeklyClaimableCount > 0 && (
                          <span
                            aria-label={`${weeklyClaimableCount} phần thưởng tuần sẵn sàng nhận`}
                            className="px-1.5 py-0.5 rounded-full bg-amber-300 text-slate-950 text-[9.5px] font-black leading-none"
                          >
                            {weeklyClaimableCount}
                          </span>
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onOpenDareWheel}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900/70 hover:bg-slate-900/85 text-white border border-white/25 font-extrabold text-[11px] sm:text-xs transition cursor-pointer"
                    >
                      <span aria-hidden="true">🎡</span>
                      <span>Vòng Quay</span>
                    </button>
                    <button
                      type="button"
                      onClick={onOpenScoreboard}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500/40 hover:bg-amber-500/55 text-amber-100 border border-amber-300/45 font-extrabold text-[11px] sm:text-xs transition cursor-pointer"
                    >
                      <Trophy className="w-3.5 h-3.5 shrink-0" />
                      <span>Bảng Vàng</span>
                    </button>
                    {onOpenDatePlanner && (
                      <button
                        type="button"
                        onClick={onOpenDatePlanner}
                        data-hub-cta="dateplanner"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-fuchsia-600/55 hover:bg-fuchsia-600/70 text-fuchsia-50 border border-fuchsia-200/50 font-extrabold text-[11px] sm:text-xs transition cursor-pointer"
                      >
                        <span aria-hidden="true">🌹</span>
                        <span>Hẹn Hò</span>
                      </button>
                    )}
                    {onOpenBucketList && (
                      <button
                        type="button"
                        onClick={onOpenBucketList}
                        data-hub-cta="bucketlist"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-teal-600/55 hover:bg-teal-600/70 text-teal-50 border border-teal-200/50 font-extrabold text-[11px] sm:text-xs transition cursor-pointer"
                      >
                        <span aria-hidden="true">🗺️</span>
                        <span>Ước Mơ</span>
                        {bucketTotalCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-slate-950/40 text-teal-100 text-[9.5px] font-black leading-none">
                            {bucketCompletedCount}/{bucketTotalCount}
                          </span>
                        )}
                      </button>
                    )}
                    {onOpenScrapbook && (
                      <button
                        type="button"
                        onClick={onOpenScrapbook}
                        data-hub-cta="scrapbook"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-violet-600/55 hover:bg-violet-600/70 text-violet-50 border border-violet-200/50 font-extrabold text-[11px] sm:text-xs transition cursor-pointer"
                      >
                        <span aria-hidden="true">📖</span>
                        <span>Nhật Ký</span>
                        {scrapbookMatchesCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-slate-950/40 text-violet-100 text-[9.5px] font-black leading-none">
                            {scrapbookMatchesCount}
                          </span>
                        )}
                      </button>
                    )}
                    {onOpenLoveNotes && (
                      <button
                        type="button"
                        onClick={onOpenLoveNotes}
                        data-hub-cta="lovenotes"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-600/55 hover:bg-rose-600/70 text-rose-50 border border-rose-200/50 font-extrabold text-[11px] sm:text-xs transition cursor-pointer"
                      >
                        <span aria-hidden="true">💌</span>
                        <span>Thư Tình</span>
                        {loveNotesCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-slate-950/40 text-rose-100 text-[9.5px] font-black leading-none">
                            {loveNotesCount}
                          </span>
                        )}
                      </button>
                    )}
                    {onOpenPassport && (
                      <button
                        type="button"
                        onClick={onOpenPassport}
                        data-hub-cta="passport"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-indigo-600/55 hover:bg-indigo-600/70 text-indigo-50 border border-indigo-200/50 font-extrabold text-[11px] sm:text-xs transition cursor-pointer"
                      >
                        <span aria-hidden="true">🎫</span>
                        <span>Hộ Chiếu</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Profile Card — Crisp Theme-Aware Solid Studio Card */}
            <div
              className={`md:col-span-5 bg-[var(--card-surface)] border border-[var(--theme-border)] shadow-sm rounded-2xl sm:rounded-3xl p-4 sm:p-5 flex flex-col justify-between gap-3 ${
                isDark ? 'text-[#F8F4FF]' : 'text-[#2D1B2E]'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h2
                      className={`text-base sm:text-lg font-extrabold truncate ${
                        isDark ? 'text-[#F8F4FF]' : 'text-[#2D1B2E]'
                      }`}
                    >
                      Hồ sơ của bạn
                    </h2>
                    <p
                      className={`text-[11px] sm:text-xs font-semibold truncate ${
                        isDark ? 'text-violet-200' : 'text-rose-700'
                      }`}
                    >
                      Biệt danh &amp; nhân vật đại diện trên bàn chơi
                    </p>
                  </div>
                  <div
                    data-avatar-frame={activeAvatarFrame.id}
                    className="p-[3px] rounded-[18px] shrink-0 transition-all"
                    style={{
                      background: activeAvatarFrame.ringGradient,
                      boxShadow: activeAvatarFrame.ringShadow,
                    }}
                    title={`${activeAvatarFrame.emoji} ${activeAvatarFrame.name}`}
                  >
                    <div
                      className="w-10 h-10 rounded-[14px] flex items-center justify-center text-2xl shadow-inner border border-white/75"
                      style={{
                        backgroundColor: currentAvatar.bgColor,
                      }}
                    >
                      {currentAvatar.emoji}
                    </div>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="hub-player-name"
                    className={`block text-[11px] font-bold mb-1 ${
                      isDark ? 'text-violet-200' : 'text-slate-700'
                    }`}
                  >
                    Biệt danh hiển thị
                  </label>
                  <input
                    id="hub-player-name"
                    type="text"
                    value={nameInput}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="Ví dụ: Anh Vinh, Bé Ly..."
                    maxLength={24}
                    className={`w-full px-3.5 py-2 rounded-xl border-2 focus:outline-none font-bold text-sm transition ${
                      isDark
                        ? 'bg-[#18122B]/90 border-violet-400/45 focus:border-fuchsia-400 text-[#F8F4FF] placeholder:text-violet-300/75'
                        : 'bg-white/95 border-rose-200/90 focus:border-rose-500 text-[#2D1B2E] placeholder:text-slate-400'
                    }`}
                  />
                </div>

                <div>
                  <span
                    className={`block text-[11px] font-bold mb-1.5 ${
                      isDark ? 'text-violet-200' : 'text-slate-700'
                    }`}
                  >
                    Chọn nhân vật dễ thương
                  </span>
                  <div className="grid grid-cols-2 lg:grid-cols-3 gap-1.5">
                    {PLAYER_AVATARS.map((av) => {
                      const selected = av.id === profile.avatarId;
                      return (
                        <button
                          key={av.id}
                          type="button"
                          onClick={() => handleSelectAvatar(av.id)}
                          className={`flex items-center gap-1.5 px-2 py-1.5 rounded-xl border-2 text-left transition cursor-pointer ${
                            selected
                              ? 'shadow-sm scale-[1.02]'
                              : isDark
                                ? 'bg-[#1F1736]/85 border-violet-400/30 hover:border-violet-300 text-[#F8F4FF]'
                                : 'bg-white/90 border-rose-100 hover:border-rose-300 text-[#2D1B2E]'
                          }`}
                          style={
                            selected
                              ? { backgroundColor: av.bgColor, borderColor: av.color }
                              : undefined
                          }
                        >
                          <span className="text-base leading-none shrink-0">{av.emoji}</span>
                          <span
                            className={`text-[11px] font-extrabold truncate ${
                              selected
                                ? 'text-[#2D1B2E]'
                                : isDark
                                  ? 'text-[#F8F4FF]'
                                  : 'text-[#2D1B2E]'
                            }`}
                          >
                            {av.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Unlockable Couple Avatar Frame Selector (6 frames) */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[11px] font-bold ${
                        isDark ? 'text-violet-200' : 'text-slate-700'
                      }`}
                    >
                      Khung Avatar
                    </span>
                    <span
                      data-avatar-frame-hint="true"
                      className={`text-[10px] font-extrabold truncate ${
                        previewLockedFrame
                          ? isDark
                            ? 'text-amber-300'
                            : 'text-rose-600'
                          : isDark
                            ? 'text-violet-200'
                            : 'text-slate-600'
                      }`}
                    >
                      {previewLockedFrame
                        ? `🔒 Xem trước · ${getAvatarFrameById(previewLockedFrame).unlockHint}`
                        : `${activeAvatarFrame.emoji} ${activeAvatarFrame.shortName}`}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {AVATAR_FRAMES.map((frame) => {
                      const unlocked = isAvatarFrameUnlocked(frame.id, coupleLevel, avatarFrameStats);
                      const active = selectedFrameId === frame.id && !previewLockedFrame;
                      const previewing = previewLockedFrame === frame.id;
                      return (
                        <button
                          key={frame.id}
                          type="button"
                          onClick={() => {
                            if (unlocked) {
                              setPreviewLockedFrame(null);
                              setSelectedFrameId(frame.id);
                            } else {
                              setPreviewLockedFrame(frame.id);
                            }
                          }}
                          aria-pressed={active}
                          data-frame-option={frame.id}
                          data-frame-unlocked={unlocked ? 'true' : 'false'}
                          title={
                            unlocked
                              ? `${frame.name} — ${frame.description}`
                              : `${frame.name} (${frame.unlockHint} — nhấn để xem trước)`
                          }
                          className={`relative w-7 h-7 rounded-full flex items-center justify-center text-xs transition-all cursor-pointer ${
                            active || previewing
                              ? 'scale-110 ring-2 ring-offset-1 ring-rose-400'
                              : unlocked
                                ? 'opacity-95 hover:scale-105'
                                : 'opacity-65 hover:opacity-90'
                          }`}
                          style={{
                            background: frame.ringGradient,
                            boxShadow: active || previewing ? frame.ringShadow : undefined,
                          }}
                        >
                          <span aria-hidden="true" className="leading-none">
                            {unlocked ? frame.emoji : '🔒'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div
                className={`pt-2.5 border-t space-y-2 ${
                  isDark ? 'border-violet-400/25' : 'border-rose-200/70'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span
                    className={`text-[10px] font-extrabold uppercase tracking-wider ${
                      isDark ? 'text-violet-200/90' : 'text-slate-600'
                    }`}
                  >
                    Tùy chỉnh nhanh
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <BotDifficultyToggle compact />
                    <BgmTrackPicker compact />
                    <FpsToggleButton compact />
                    {onOpenSettings && (
                      <button
                        type="button"
                        onClick={onOpenSettings}
                        data-hub-cta="settings"
                        title="Mở Studio Cài Đặt & Âm Thanh"
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-extrabold text-[10px] leading-tight transition-all active:scale-95 cursor-pointer select-none whitespace-nowrap ${
                          isDark
                            ? 'bg-slate-800/95 border-violet-300/45 text-violet-100 hover:bg-slate-700'
                            : 'bg-white border-rose-300 text-rose-700 hover:bg-rose-50'
                        }`}
                      >
                        <span aria-hidden="true" className="leading-none">⚙️</span>
                        <span>Cài Đặt</span>
                      </button>
                    )}
                    {onOpenGuide && (
                      <button
                        type="button"
                        onClick={onOpenGuide}
                        data-hub-cta="guide"
                        title="Xem Phím Tắt & Mẹo Chơi Pro (?)"
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-extrabold text-[10px] leading-tight transition-all active:scale-95 cursor-pointer select-none whitespace-nowrap ${
                          isDark
                            ? 'bg-slate-800/95 border-amber-300/45 text-amber-100 hover:bg-slate-700'
                            : 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
                        }`}
                      >
                        <span aria-hidden="true" className="leading-none">❓</span>
                        <span>Mẹo</span>
                      </button>
                    )}
                  </div>
                </div>
                <div
                  className={`flex items-center justify-between text-[11px] font-semibold ${
                    isDark ? 'text-violet-200' : 'text-slate-600'
                  }`}
                >
                  <span>Tự động lưu trên trình duyệt</span>
                  <span className={isDark ? 'text-amber-300 font-bold' : 'text-rose-700 font-bold'}>
                    Sẵn sàng vào trận ✨
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Couple Love Counter & Daily Sweet Prompt */}
        <section>
          <LoveCounterCard defaultPartnerA={profile.name} onOpenPassport={onOpenPassport} />
        </section>

        {/* Couple Arcade Grid — Search + 7 Category Filter Pills + Favorites */}
        <section className="space-y-3.5 sm:space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2
                className={`text-lg sm:text-2xl font-extrabold flex items-center gap-2 ${
                  isDark ? 'text-[#F8F4FF]' : 'text-[#2D1B2E]'
                }`}
              >
                <span>🌟</span>
                <span>Kho {availableGames.length} Trò Chơi Hai Đứa</span>
              </h2>
            </div>

            {/* Instant Search Input (Vietnamese accent-insensitive, "/" shortcut + 1-tap clear) */}
            <div className="relative w-full md:w-80 shrink-0">
              <input
                ref={searchInputRef}
                type="search"
                data-hub-search-input="true"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    if (searchQuery.length > 0) {
                      e.preventDefault();
                      setSearchQuery('');
                    } else {
                      searchInputRef.current?.blur();
                    }
                  }
                }}
                placeholder={`🔍 Tìm nhanh trong ${availableGames.length} trò chơi...`}
                aria-label={`Tìm kiếm trong ${availableGames.length} trò chơi (nhấn / để tìm nhanh)`}
                className={`w-full pl-3.5 pr-10 py-2 rounded-2xl border-2 text-xs sm:text-sm font-bold focus:outline-none transition shadow-xs [&::-webkit-search-cancel-button]:appearance-none ${
                  isDark
                    ? 'bg-[#251D3D]/95 border-violet-400/45 focus:border-fuchsia-400 text-[#F8F4FF] placeholder:text-violet-200/75'
                    : 'bg-white/95 border-rose-200/90 focus:border-rose-400 text-[#2D1B2E] placeholder:text-slate-500'
                }`}
              />
              {searchQuery.length > 0 ? (
                <button
                  type="button"
                  data-hub-search-clear="true"
                  onClick={() => {
                    setSearchQuery('');
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Xóa từ khóa tìm kiếm"
                  title="Xóa từ khóa tìm kiếm"
                  className={`absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center rounded-full cursor-pointer transition active:scale-90 ${
                    isDark
                      ? 'bg-violet-500/30 text-violet-100 hover:bg-violet-500/50'
                      : 'bg-rose-100/90 text-rose-700 hover:bg-rose-200'
                  }`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <kbd
                  aria-hidden="true"
                  title="Nhấn phím / để tìm nhanh"
                  className={`pointer-events-none hidden md:inline-flex items-center justify-center absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded-md border text-[10px] font-black leading-none ${
                    isDark
                      ? 'bg-violet-500/20 border-violet-400/40 text-violet-200'
                      : 'bg-rose-50 border-rose-200 text-rose-600'
                  }`}
                >
                  /
                </kbd>
              )}
            </div>
          </div>

          {/* Recently Played Quick-Replay Strip */}
          {recentGames.length > 0 && (
            <div
              role="region"
              aria-label="Trò chơi vừa chơi gần đây"
              data-hub-recent-games="true"
              className={`min-w-0 max-w-full rounded-2xl border px-3 py-2 flex items-center gap-2 overflow-x-auto no-scrollbar shadow-xs ${
                isDark
                  ? 'bg-[#1D1536] border-violet-400/45 text-[#F8F4FF]'
                  : 'bg-white border-rose-200/90 text-[#2D1B2E]'
              }`}
            >
              <span
                className={`shrink-0 inline-flex items-center gap-1 text-[11px] font-extrabold ${
                  isDark ? 'text-amber-300' : 'text-rose-800'
                }`}
              >
                <span aria-hidden="true">⏱️</span>
                <span>Vừa chơi gần đây</span>
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                {recentGames.map((game) => (
                  <div
                    key={game.id}
                    className={`inline-flex items-center rounded-full border overflow-hidden transition shrink-0 ${
                      isDark
                        ? 'bg-[#2A204A] border-violet-300/45 hover:border-fuchsia-300'
                        : 'bg-rose-50 border-rose-300/90 hover:border-rose-500'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onStartLocalQuick(game.id)}
                      title={`Chơi tiếp ${game.name} với Bot`}
                      aria-label={`Chơi tiếp ${game.name} nhanh với Bot`}
                      className={`inline-flex items-center gap-1.5 pl-2.5 pr-2 py-1 text-[11px] font-extrabold transition cursor-pointer ${
                        isDark
                          ? 'text-[#F8F4FF] hover:bg-violet-500/30'
                          : 'text-[#2D1B2E] hover:bg-rose-100'
                      }`}
                    >
                      <span aria-hidden="true" className="text-xs leading-none">
                        {game.emoji}
                      </span>
                      <span className="whitespace-nowrap">{game.name}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenCreate(game.id)}
                      title={`Tạo phòng online cho ${game.name}`}
                      aria-label={`Tạo phòng online cho ${game.name}`}
                      className={`px-2 py-1 border-l transition cursor-pointer ${
                        isDark
                          ? 'border-violet-300/35 text-violet-100 hover:bg-fuchsia-500/35 hover:text-white'
                          : 'border-rose-300/80 text-rose-800 hover:bg-rose-600 hover:text-white'
                      }`}
                    >
                      <Users aria-hidden="true" className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 7 Category Filter Pills (clean wrap with 0 clipping on 844x390 & 667x375) */}
          <div
            role="group"
            aria-label="Lọc trò chơi theo thể loại"
            className="flex flex-wrap items-center gap-1.5 sm:gap-2"
          >
            {filterTabs.map((tab) => {
              const active = categoryFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryFilter(tab.id)}
                  aria-pressed={active}
                  aria-label={`Lọc theo ${tab.ariaName} (${tab.count} trò chơi)`}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold border transition cursor-pointer ${
                    active
                      ? ACTIVE_PILL_CLASS[themeId]
                      : isDark
                        ? 'bg-[#251D3D]/95 text-[#F8F4FF] border-violet-400/40 hover:border-violet-300 hover:bg-[#322752]'
                        : 'bg-white/95 text-[#2D1B2E] border-rose-200/90 hover:border-rose-400 hover:bg-rose-50'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                      active
                        ? 'bg-white/25 text-white'
                        : isDark
                          ? 'bg-violet-500/35 text-violet-100'
                          : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Zero-blur Hub Smart Sort Pill Bar */}
          <div
            role="group"
            aria-label="Sắp xếp danh sách trò chơi"
            data-hub-sort-bar="true"
            className="flex flex-wrap items-center gap-1.5"
          >
            <span
              className={`text-[11px] font-extrabold mr-0.5 ${
                isDark ? 'text-violet-200/90' : 'text-slate-600'
              }`}
            >
              Sắp xếp:
            </span>
            {HUB_SORT_OPTIONS.map((opt) => {
              const active = sortMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSortMode(opt.id)}
                  aria-pressed={active}
                  aria-label={opt.ariaLabel}
                  data-hub-sort={opt.id}
                  className={`shrink-0 inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-extrabold border transition cursor-pointer ${
                    active
                      ? isDark
                        ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-xs'
                        : 'bg-[#2D1B2E] text-white border-[#2D1B2E] shadow-xs'
                      : isDark
                        ? 'bg-[#251D3D]/90 text-violet-100 border-violet-400/35 hover:border-violet-300'
                        : 'bg-white/95 text-slate-700 border-rose-200/85 hover:border-rose-400 hover:bg-rose-50'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleSurprisePlay}
              data-hub-surprise-play="true"
              aria-label={`Mở nhanh một trò chơi bất ngờ từ ${availableGames.length} trò chơi`}
              title="Mở nhanh 1 trò chơi mới lạ hoặc ngẫu nhiên từ 100 trò!"
              className="shrink-0 inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-black bg-gradient-to-r from-rose-500 via-pink-500 to-amber-500 text-white border border-amber-200/80 shadow-xs hover:brightness-105 active:scale-[0.97] transition cursor-pointer ml-auto"
            >
              <span aria-hidden="true">🎲</span>
              <span>Bất Ngờ!</span>
            </button>
          </div>

          {/* Empty State for Search / Favorites */}
          {filteredGames.length === 0 ? (
            <div
              role="status"
              data-hub-empty-state={
                categoryFilter === 'favorites' && !normalizedQuery ? 'favorites' : 'search'
              }
              className={`bg-[var(--card-surface)] border border-[var(--theme-border)] shadow-sm rounded-3xl p-6 sm:p-8 text-center space-y-3 ${
                isDark ? 'text-[#F8F4FF]' : 'text-[#2D1B2E]'
              }`}
            >
              <div aria-hidden="true" className="text-3xl">
                {categoryFilter === 'favorites' && !normalizedQuery ? '⭐' : '🔍'}
              </div>
              <h3 className="text-base sm:text-lg font-extrabold">
                {categoryFilter === 'favorites' && !normalizedQuery
                  ? 'Chưa có trò chơi yêu thích nào'
                  : 'Không tìm thấy trò chơi phù hợp'}
              </h3>
              <p
                className={`text-xs sm:text-sm font-medium max-w-md mx-auto leading-relaxed ${
                  isDark ? 'text-violet-100/90' : 'text-slate-700'
                }`}
              >
                {categoryFilter === 'favorites' && !normalizedQuery
                  ? 'Nhấn vào biểu tượng ngôi sao trên góc phải mỗi thẻ game để ghim những trò hai đứa hay chơi nhất!'
                  : `Không có game nào khớp với "${searchQuery}". Thử tìm theo tên khác hoặc xem tất cả nhé!`}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setCategoryFilter('all');
                  }}
                  aria-label={`Xem tất cả ${availableGames.length} trò chơi`}
                  className="arcade-btn-3d inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#D92D5A] to-[#EA580C] text-white font-extrabold text-xs cursor-pointer"
                >
                  <span aria-hidden="true">✨</span>
                  <span>Xem tất cả {availableGames.length} trò chơi</span>
                </button>
                {categoryFilter === 'favorites' && !normalizedQuery && (
                  <button
                    type="button"
                    onClick={handleSurprisePlay}
                    aria-label="Mở nhanh một trò chơi ngẫu nhiên"
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border font-extrabold text-xs transition cursor-pointer ${
                      isDark
                        ? 'bg-[#2A204A] border-amber-300/45 text-amber-200 hover:bg-violet-500/30'
                        : 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
                    }`}
                  >
                    <span aria-hidden="true">🎲</span>
                    <span>Chơi Bất Ngờ</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredGames.map((game) => {
                const isFav = favoriteSet.has(game.id);
                return (
                  <article
                    key={game.id}
                    className={`hub-game-card group bg-[var(--card-surface)] border shadow-sm rounded-3xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-1 hover:shadow-xl ${
                      isDark
                        ? 'border-violet-400/35 hover:border-fuchsia-400/70'
                        : 'border-[var(--theme-border)] hover:border-rose-400'
                    }`}
                  >
                    {/* Custom Illustrated SVG Cover Banner */}
                    <div className="relative h-28 sm:h-31 overflow-hidden">
                      <GameCoverArt
                        gameId={game.id}
                        accentFrom={game.accentFrom}
                        accentTo={game.accentTo}
                        className="h-full w-full transition-transform duration-300 group-hover:scale-105"
                      />

                      {/* Bottom dark scrim for crisp white title overlay */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent"
                      />

                      {/* Illustrated Visual + Text Rules Guide Trigger */}
                      <button
                        type="button"
                        data-hub-game-rules={game.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          openGameRulesGuide(game.id);
                        }}
                        aria-label={`Xem hướng dẫn luật chơi bằng hình ảnh và chữ: ${game.name}`}
                        title="Xem luật chơi bằng hình ảnh & chữ"
                        className="absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-1 px-2.5 h-7 rounded-full bg-slate-950/75 hover:bg-rose-600 text-amber-100 hover:text-white border border-amber-300/50 hover:border-white/60 text-[11px] font-black shadow-sm transition active:scale-95 cursor-pointer"
                      >
                        <span aria-hidden="true" className="leading-none">
                          📖
                        </span>
                        <span>Luật</span>
                      </button>

                      {/* Favorite Star Toggle */}
                      <button
                        type="button"
                        onClick={() => toggleFavorite(game.id)}
                        aria-pressed={isFav}
                        aria-label={
                          isFav
                            ? `Bỏ yêu thích ${game.name}`
                            : `Yêu thích ${game.name}`
                        }
                        title={isFav ? `Bỏ yêu thích ${game.name}` : `Yêu thích ${game.name}`}
                        className={`absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full flex items-center justify-center border transition active:scale-90 cursor-pointer ${
                          isFav
                            ? 'bg-amber-400 text-amber-950 border-amber-200 shadow-md'
                            : 'bg-slate-950/65 text-white/90 border-white/25 hover:bg-slate-950/80'
                        }`}
                      >
                        <Star
                          className={`w-4 h-4 ${isFav ? 'fill-amber-950' : ''}`}
                        />
                      </button>

                      {/* Emoji + Title & Subtitle overlaid on Cover Banner */}
                      <div className="absolute inset-x-3 bottom-2.5 z-10 flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-slate-950/65 border border-white/30 flex items-center justify-center text-xl shadow-sm shrink-0">
                          {game.emoji}
                        </div>
                        <div className="min-w-0 text-white">
                          <h3 className="font-extrabold text-sm sm:text-[15px] leading-tight truncate drop-shadow-xs">
                            {game.name}
                          </h3>
                          <p className="text-[11px] font-bold text-white/90 truncate drop-shadow-xs">
                            {game.subtitle}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Card Body */}
                    <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-2">
                        <div className="flex flex-wrap gap-1">
                          {game.tags.map((tag) => (
                            <span
                              key={tag}
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                isDark
                                  ? 'bg-violet-500/20 text-violet-100 border-violet-400/35'
                                  : 'bg-rose-50 text-rose-800 border-rose-200/80'
                              }`}
                            >
                              {tag}
                            </span>
                          ))}
                        </div>

                        <p
                          className={`text-xs font-medium leading-relaxed line-clamp-3 ${
                            isDark ? 'text-violet-100/90' : 'text-slate-700'
                          }`}
                        >
                          {game.description}
                        </p>

                        <div
                          className={`flex items-center justify-between gap-2 text-[11px] font-bold pt-0.5 ${
                            isDark ? 'text-violet-200' : 'text-slate-600'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1 truncate">
                            <Users
                              className={`w-3.5 h-3.5 shrink-0 ${
                                isDark ? 'text-fuchsia-300' : 'text-rose-500'
                              }`}
                            />
                            <span className="truncate">{game.playersLabel}</span>
                          </span>
                          <span className="inline-flex items-center gap-1 shrink-0">
                            <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            {game.durationLabel}
                          </span>
                        </div>
                      </div>

                      {/* 1-Click Tactile Arcade Actions */}
                      <div
                        className={`grid grid-cols-2 gap-2 pt-2.5 border-t ${
                          isDark ? 'border-violet-400/25' : 'border-rose-100'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onOpenCreate(game.id)}
                          aria-label={`Tạo phòng online chơi ${game.name}`}
                          style={{
                            backgroundImage: `linear-gradient(135deg, ${game.accentFrom}, ${game.accentTo})`,
                          }}
                          className="arcade-btn-3d inline-flex items-center justify-center gap-1 py-2 px-2.5 rounded-xl text-white font-extrabold text-[11px] sm:text-xs cursor-pointer"
                        >
                          <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
                          Tạo Phòng
                        </button>
                        <button
                          type="button"
                          onClick={() => onStartLocalQuick(game.id)}
                          aria-label={`Chơi nhanh ${game.name} với Bot hoặc trên 1 máy`}
                          className={`arcade-btn-3d inline-flex items-center justify-center gap-1 py-2 px-2.5 rounded-xl border font-extrabold text-[11px] sm:text-xs cursor-pointer ${
                            isDark
                              ? 'bg-amber-400/20 hover:bg-amber-400/30 text-amber-100 border-amber-300/45'
                              : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300/90'
                          }`}
                        >
                          <Bot className="w-3.5 h-3.5 shrink-0" />
                          Bot / 1 Máy
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Upcoming Games Roadmap (if any future games are marked coming_soon) */}
        {upcomingGames.length > 0 && (
          <section className="space-y-3 sm:space-y-4">
            <div className="flex items-center justify-between">
              <h2
                className={`text-base sm:text-xl font-extrabold ${
                  isDark ? 'text-[#F8F4FF]' : 'text-[#2D1B2E]'
                }`}
              >
                🎀 Sắp Cập Nhật Thêm Cho Hai Đứa
              </h2>
              <span
                className={`text-xs font-bold ${
                  isDark ? 'text-violet-200' : 'text-slate-600'
                }`}
              >
                Đang hoàn thiện
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {upcomingGames.map((game) => (
                <div
                  key={game.id}
                  className={`bg-[var(--card-surface)] border border-[var(--theme-border)] shadow-sm rounded-3xl p-4 flex flex-col justify-between gap-3 opacity-90 ${
                    isDark ? 'text-[#F8F4FF]' : 'text-[#2D1B2E]'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-2xl">{game.emoji}</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          isDark
                            ? 'bg-violet-500/30 text-violet-100'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        Sắp ra mắt
                      </span>
                    </div>
                    <h3 className="font-extrabold text-sm">{game.name}</h3>
                    <p
                      className={`text-xs font-medium leading-relaxed ${
                        isDark ? 'text-violet-200' : 'text-slate-600'
                      }`}
                    >
                      {game.description}
                    </p>
                  </div>
                  <div
                    className={`flex items-center justify-between text-[11px] font-bold pt-2 border-t ${
                      isDark
                        ? 'border-violet-400/25 text-violet-200'
                        : 'border-rose-100 text-slate-600'
                    }`}
                  >
                    <span>{game.playersLabel}</span>
                    <span>{game.durationLabel}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <footer
        className={`py-5 text-center text-xs font-semibold safe-px ${
          isDark ? 'text-violet-200/85' : 'text-slate-600'
        }`}
      >
        Làm bằng tất cả sự yêu thương cho Góc Game Hai Đứa 6.1 💕 • {availableGames.length} Trò
        Chơi 3D Online Miễn Phí trên GitHub Pages &amp; Socket.IO
      </footer>

      {showRandomPicker && (
        <Suspense fallback={null}>
          <RandomGameModal
            open={showRandomPicker}
            games={availableGames}
            onClose={() => setShowRandomPicker(false)}
            onCreateRoomForGame={(gameId) => {
              setShowRandomPicker(false);
              onOpenCreate(gameId);
            }}
            onQuickBotForGame={(gameId) => {
              setShowRandomPicker(false);
              onStartLocalQuick(gameId);
            }}
          />
        </Suspense>
      )}
    </div>
  );
}
