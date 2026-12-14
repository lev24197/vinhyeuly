import { useMemo, useState } from 'react';
import {
  COUPLE_GAMES,
  PLAYER_AVATARS,
  getAvatarById,
  type GameCategory,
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
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { CoupleThemeId } from '../utils/themes';
import { FullscreenButton } from './LandscapeGuard';
import { LoveCounterCard } from './LoveCounterCard';
import { PwaInstallButton } from './PwaInstallHint';
import { RandomGameModal } from './RandomGameModal';
import { ThemePicker } from './ThemePicker';

interface HubPageProps {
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
}

type CategoryFilter = 'all' | GameCategory;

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
}: HubPageProps) {
  const [nameInput, setNameInput] = useState(profile.name);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [showRandomPicker, setShowRandomPicker] = useState(false);
  const currentAvatar = getAvatarById(profile.avatarId);

  const handleNameChange = (value: string) => {
    setNameInput(value);
    onUpdateProfile({
      ...profile,
      name: value.slice(0, 24),
    });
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
    []
  );
  const upcomingGames = useMemo(
    () => COUPLE_GAMES.filter((g) => g.status === 'coming_soon'),
    []
  );

  const categoryCounts = useMemo(() => {
    let card = 0;
    let board = 0;
    let couple = 0;
    for (const g of availableGames) {
      if (g.category === 'card') card++;
      else if (g.category === 'board') board++;
      else couple++;
    }
    return { all: availableGames.length, card, board, couple };
  }, [availableGames]);

  const filteredGames = useMemo(() => {
    if (categoryFilter === 'all') return availableGames;
    return availableGames.filter((g) => g.category === categoryFilter);
  }, [availableGames, categoryFilter]);

  const filterTabs: Array<{ id: CategoryFilter; label: string; count: number }> = [
    { id: 'all', label: '✨ Tất cả', count: categoryCounts.all },
    { id: 'card', label: '🃏 Game Bài', count: categoryCounts.card },
    { id: 'board', label: '🎲 Cờ & Chiến Thuật', count: categoryCounts.board },
    { id: 'couple', label: '💕 Cặp Đôi & Vui Nhộn', count: categoryCounts.couple },
  ];

  return (
    <div className="min-h-[100dvh] flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 backdrop-blur-md bg-[#FFF8F3]/90 border-b border-rose-200/60">
        <div className="max-w-6xl mx-auto safe-px h-12 sm:h-16 flex items-center justify-between gap-1.5 sm:gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-br from-[#FF6B8B] to-[#FF9A76] flex items-center justify-center text-white shadow-md shadow-rose-300/50 shrink-0">
              <Heart className="w-4 h-4 sm:w-5 sm:h-5 fill-white" />
            </div>
            <div className="min-w-0 flex items-center gap-2 overflow-hidden">
              <span className="hidden min-[420px]:block font-extrabold text-sm sm:text-lg tracking-tight text-[#2D1B2E] truncate">
                Góc Game Hai Đứa
              </span>
              <span className="hidden lg:inline-block text-xs font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-600 shrink-0">
                Vinh & Ly Edition 💕
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <PwaInstallButton compact />

            <button
              type="button"
              onClick={onOpenDareWheel}
              title="Vòng Quay Hẹn Hò & Hình Phạt Vui"
              className="inline-flex items-center gap-1 px-2 py-1.5 sm:px-2.5 sm:py-2 rounded-xl bg-gradient-to-r from-[#FF6B8B] to-[#FF9A76] text-white font-extrabold text-[11px] sm:text-xs shadow-xs hover:brightness-105 active:scale-[0.98] transition cursor-pointer"
            >
              <span className="leading-none text-sm">🎡</span>
              <span className="hidden md:inline">Vòng Quay</span>
            </button>

            <button
              type="button"
              onClick={onOpenScoreboard}
              title="Bảng Vàng Cặp Đôi & Huy Hiệu"
              className="inline-flex items-center gap-1 px-2 py-1.5 sm:px-3 sm:py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 font-extrabold text-[11px] sm:text-xs transition cursor-pointer shadow-xs"
            >
              <Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className="hidden sm:inline">Bảng Vàng</span>
              {totalMatchesRecorded > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-white text-[10px] font-black leading-tight">
                  {totalMatchesRecorded}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenJoin}
              className="inline-flex items-center gap-1 px-2 py-1.5 sm:px-3 sm:py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 font-extrabold text-[11px] sm:text-xs transition cursor-pointer"
            >
              <DoorOpen className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xs:inline sm:inline">Vào Mã</span>
            </button>

            <span
              className={`hidden xl:inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1.5 rounded-full border ${
                serverAvailable
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-rose-50 border-rose-200 text-rose-600'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  serverAvailable ? 'bg-emerald-500 animate-pulse' : 'bg-rose-400'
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
              className={`p-1.5 sm:p-2 rounded-xl border transition cursor-pointer shadow-xs ${
                musicEnabled && soundEnabled
                  ? 'bg-rose-500 border-rose-500 text-white'
                  : 'bg-white border-rose-200/80 text-rose-500 hover:bg-rose-50'
              }`}
            >
              <Music className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
              className="p-1.5 sm:p-2 rounded-xl bg-white border border-rose-200/80 text-rose-600 hover:bg-rose-50 transition cursor-pointer shadow-xs"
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

      <main className="flex-1 max-w-6xl w-full mx-auto safe-px py-4 sm:py-8 space-y-6 sm:space-y-8">
        {/* Hero + Profile Setup */}
        <section className="grid sm:grid-cols-12 gap-4 sm:gap-6 items-stretch">
          <div className="sm:col-span-7 bg-gradient-to-br from-[#FF6B8B] via-[#FF7E82] to-[#FF9A76] rounded-3xl p-5 sm:p-8 text-white shadow-xl shadow-rose-300/40 relative overflow-hidden flex flex-col justify-between">
            <div className="absolute -right-10 -top-10 w-44 h-44 rounded-full bg-white/15 blur-2xl pointer-events-none" />
            <div className="absolute -left-8 -bottom-12 w-52 h-52 rounded-full bg-amber-200/20 blur-2xl pointer-events-none" />

            <div className="relative space-y-2.5 sm:space-y-4">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-xs text-[11px] sm:text-xs font-bold tracking-wide">
                <Sparkles className="w-3.5 h-3.5" />
                {availableGames.length} TRÒ CHƠI SẴN SÀNG • PHÒNG ONLINE CẶP ĐÔI
              </div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black leading-tight">
                Chơi game cùng nhau, dù ở gần hay xa 💕
              </h1>
              <p className="text-rose-50/95 text-xs sm:text-sm lg:text-base font-medium max-w-xl leading-relaxed">
                Tạo phòng trong 3 giây, gửi link mời cho người thương và đổi mượt giữa{' '}
                <strong>{availableGames.length} trò chơi siêu vui</strong> ngay trong cùng 1 phòng — từ{' '}
                <strong>{categoryCounts.card} Game Bài đỉnh cao</strong> (Tiến Lên, Sâm Lốc, Mậu Binh, Poker, Xì Tố, Bài Cào, Phỏm, Liêng, Cát Tê, Bài Tấn, Xì Dách, UNO) đến{' '}
                <strong>Nối Từ Tiếng Việt</strong>, <strong>Cờ &amp; Chiến Thuật</strong> và <strong>Mini-game Cặp Đôi</strong>!
              </p>
            </div>

            <div className="relative pt-4 sm:pt-6 flex flex-wrap gap-2 sm:gap-2.5">
              <button
                type="button"
                onClick={() => onOpenCreate('monopoly')}
                className="inline-flex items-center gap-2 px-4 py-2.5 sm:px-5 sm:py-3 rounded-2xl bg-white text-rose-600 font-extrabold text-xs sm:text-sm shadow-lg shadow-rose-900/15 hover:scale-[1.02] active:scale-[0.98] transition cursor-pointer"
              >
                <Gamepad2 className="w-4 h-4" />
                Tạo Phòng Chơi Ngay
              </button>
              <button
                type="button"
                onClick={() => setShowRandomPicker(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-2xl bg-amber-300 text-[#2D1B2E] font-black text-xs sm:text-sm shadow-lg shadow-rose-900/15 hover:brightness-105 hover:scale-[1.02] active:scale-[0.98] transition cursor-pointer"
              >
                <span>🎲</span>
                Hôm Nay Chơi Gì?
              </button>
              <button
                type="button"
                onClick={onOpenJoin}
                className="inline-flex items-center gap-2 px-4 py-2.5 sm:px-5 sm:py-3 rounded-2xl bg-white/20 hover:bg-white/30 backdrop-blur-xs text-white border border-white/35 font-extrabold text-xs sm:text-sm transition cursor-pointer"
              >
                <DoorOpen className="w-4 h-4" />
                Vào Bằng Mã
              </button>
              <button
                type="button"
                onClick={onOpenDareWheel}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-2xl bg-white/20 hover:bg-white/30 backdrop-blur-xs text-white border border-white/35 font-extrabold text-xs sm:text-sm transition cursor-pointer"
              >
                <span>🎡</span>
                Vòng Quay
              </button>
              <button
                type="button"
                onClick={onOpenScoreboard}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-2xl bg-amber-300/25 hover:bg-amber-300/35 backdrop-blur-xs text-white border border-white/35 font-extrabold text-xs sm:text-sm transition cursor-pointer"
              >
                <Trophy className="w-4 h-4" />
                Bảng Vàng
              </button>
            </div>
          </div>

          {/* Profile Card */}
          <div className="sm:col-span-5 bg-white/95 rounded-3xl p-4 sm:p-6 border border-rose-200/80 shadow-lg shadow-rose-200/25 flex flex-col justify-between gap-3.5 sm:gap-4">
            <div className="space-y-3 sm:space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-[#2D1B2E]">
                    Hồ sơ của bạn
                  </h2>
                  <p className="text-[11px] sm:text-xs font-semibold text-rose-500/80">
                    Biệt danh & nhân vật đại diện trên bàn chơi
                  </p>
                </div>
                <div
                  className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center text-2xl shadow-inner border-2 shrink-0"
                  style={{
                    backgroundColor: currentAvatar.bgColor,
                    borderColor: currentAvatar.color,
                  }}
                >
                  {currentAvatar.emoji}
                </div>
              </div>

              <div>
                <label className="block text-[11px] sm:text-xs font-bold text-slate-500 mb-1">
                  Biệt danh hiển thị
                </label>
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="Ví dụ: Anh Vinh, Bé Ly..."
                  maxLength={24}
                  className="w-full px-3.5 py-2 rounded-2xl bg-[#FFF8F3] border-2 border-rose-200/80 focus:border-rose-400 focus:outline-none font-bold text-sm text-[#2D1B2E] transition"
                />
              </div>

              <div>
                <label className="block text-[11px] sm:text-xs font-bold text-slate-500 mb-1.5">
                  Chọn nhân vật dễ thương
                </label>
                <div className="grid grid-cols-2 lg:grid-cols-3 gap-1.5 sm:gap-2">
                  {PLAYER_AVATARS.map((av) => {
                    const selected = av.id === profile.avatarId;
                    return (
                      <button
                        key={av.id}
                        type="button"
                        onClick={() => handleSelectAvatar(av.id)}
                        className={`flex items-center gap-1.5 px-2 py-1.5 rounded-xl sm:rounded-2xl border-2 text-left transition cursor-pointer ${
                          selected
                            ? 'shadow-sm scale-[1.02]'
                            : 'bg-white border-rose-100 hover:border-rose-200'
                        }`}
                        style={
                          selected
                            ? { backgroundColor: av.bgColor, borderColor: av.color }
                            : undefined
                        }
                      >
                        <span className="text-base sm:text-lg leading-none shrink-0">{av.emoji}</span>
                        <span className="text-[11px] sm:text-xs font-extrabold text-[#2D1B2E] truncate">
                          {av.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-rose-100 flex items-center justify-between text-[11px] sm:text-xs text-slate-500 font-semibold">
              <span>Tự động lưu trên trình duyệt</span>
              <span className="text-rose-500 font-bold">Sẵn sàng vào trận ✨</span>
            </div>
          </div>
        </section>

        {/* Couple Love Counter & Daily Sweet Prompt */}
        <section>
          <LoveCounterCard defaultPartnerA={profile.name} />
        </section>

        {/* Couple Arcade Grid: All 22 Available Games with Category Filter Pills */}
        <section className="space-y-3.5 sm:space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <h2 className="text-lg sm:text-2xl font-black flex items-center gap-2 shrink-0">
              <span>🌟</span> Kho {availableGames.length} Trò Chơi Hai Đứa
            </h2>

            {/* Category Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {filterTabs.map((tab) => {
                const active = categoryFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCategoryFilter(tab.id)}
                    className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold border transition cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-[#FF6B8B] to-[#FF9A76] text-white border-transparent shadow-sm'
                        : 'bg-white/95 text-[#2D1B2E] border-rose-200/80 hover:border-rose-300 hover:bg-rose-50'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                        active ? 'bg-white/25 text-white' : 'bg-rose-100 text-rose-600'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredGames.map((game) => (
              <div
                key={game.id}
                className="group bg-white rounded-3xl border-2 border-rose-200/75 shadow-lg shadow-rose-200/20 hover:shadow-xl hover:border-rose-300 transition overflow-hidden flex flex-col"
              >
                {/* Colorful Game Card Banner */}
                <div
                  className="px-4 py-3.5 text-white relative overflow-hidden flex items-center justify-between gap-2.5"
                  style={{
                    backgroundImage: `linear-gradient(135deg, ${game.accentFrom}, ${game.accentTo})`,
                  }}
                >
                  <div className="absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/15 blur-xl pointer-events-none" />
                  <div className="flex items-center gap-2.5 min-w-0 relative">
                    <div className="w-11 h-11 rounded-2xl bg-white/20 backdrop-blur-xs border border-white/30 flex items-center justify-center text-2xl shadow-sm shrink-0 group-hover:scale-105 transition">
                      {game.emoji}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-black text-sm sm:text-base leading-tight truncate">
                        {game.name}
                      </h3>
                      <p className="text-[11px] font-bold text-white/90 truncate">
                        {game.subtitle}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-4 flex-1 flex flex-col justify-between gap-3.5">
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap gap-1">
                      {game.tags.map((tag) => (
                        <span
                          key={tag}
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 border border-rose-200/70"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>

                    <p className="text-xs text-slate-600 font-medium leading-relaxed line-clamp-3">
                      {game.description}
                    </p>

                    <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-slate-500 pt-0.5">
                      <span className="inline-flex items-center gap-1 truncate">
                        <Users className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        <span className="truncate">{game.playersLabel}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 shrink-0">
                        <Clock className="w-3.5 h-3.5 text-amber-500" />
                        {game.durationLabel}
                      </span>
                    </div>
                  </div>

                  {/* 1-Click Actions */}
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-rose-100/80">
                    <button
                      type="button"
                      onClick={() => onOpenCreate(game.id)}
                      style={{
                        backgroundImage: `linear-gradient(135deg, ${game.accentFrom}, ${game.accentTo})`,
                      }}
                      className="inline-flex items-center justify-center gap-1 py-2 px-2.5 rounded-xl text-white font-extrabold text-[11px] sm:text-xs shadow-sm hover:brightness-105 active:scale-[0.98] transition cursor-pointer"
                    >
                      <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
                      Tạo Phòng
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartLocalQuick(game.id)}
                      className="inline-flex items-center justify-center gap-1 py-2 px-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-extrabold text-[11px] sm:text-xs active:scale-[0.98] transition cursor-pointer"
                    >
                      <Bot className="w-3.5 h-3.5 shrink-0" />
                      Bot / 1 Máy
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Upcoming Games Roadmap (if any future games are marked coming_soon) */}
        {upcomingGames.length > 0 && (
          <section className="space-y-3 sm:space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base sm:text-xl font-black">
                🎀 Sắp Cập Nhật Thêm Cho Hai Đứa
              </h2>
              <span className="text-xs font-bold opacity-65">Đang hoàn thiện</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {upcomingGames.map((game) => (
                <div
                  key={game.id}
                  className="bg-white/80 rounded-3xl p-4 border border-rose-200/60 flex flex-col justify-between gap-3 opacity-85"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-2xl">{game.emoji}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">
                        Sắp ra mắt
                      </span>
                    </div>
                    <h3 className="font-extrabold text-sm text-[#2D1B2E]">{game.name}</h3>
                    <p className="text-xs text-slate-500 font-medium leading-relaxed">
                      {game.description}
                    </p>
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 pt-2 border-t border-rose-100">
                    <span>{game.playersLabel}</span>
                    <span>{game.durationLabel}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <footer className="py-5 text-center text-xs font-semibold opacity-65 safe-px">
        Làm bằng tất cả sự yêu thương cho Góc Game Hai Đứa 💕 • {availableGames.length} Trò Chơi Online Miễn Phí trên GitHub Pages & Socket.IO
      </footer>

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
    </div>
  );
}
