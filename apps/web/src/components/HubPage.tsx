import { useState } from 'react';
import {
  COUPLE_GAMES,
  PLAYER_AVATARS,
  getAvatarById,
  type PlayerProfile,
} from '@couple-games/shared';
import {
  Heart,
  Sparkles,
  Users,
  Clock,
  Gamepad2,
  DoorOpen,
  Bot,
  Volume2,
  VolumeX,
} from 'lucide-react';

interface HubPageProps {
  profile: PlayerProfile;
  onUpdateProfile: (profile: PlayerProfile) => void;
  onOpenCreate: () => void;
  onOpenJoin: () => void;
  onStartLocalQuick: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  serverAvailable: boolean;
}

export function HubPage({
  profile,
  onUpdateProfile,
  onOpenCreate,
  onOpenJoin,
  onStartLocalQuick,
  soundEnabled,
  onToggleSound,
  serverAvailable,
}: HubPageProps) {
  const [nameInput, setNameInput] = useState(profile.name);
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

  const monopolyGame = COUPLE_GAMES[0];
  const upcomingGames = COUPLE_GAMES.slice(1);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 backdrop-blur-md bg-[#FFF8F3]/85 border-b border-rose-200/60">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#FF6B8B] to-[#FF9A76] flex items-center justify-center text-white shadow-md shadow-rose-300/50">
              <Heart className="w-5 h-5 fill-white" />
            </div>
            <div>
              <span className="font-extrabold text-lg tracking-tight text-[#2D1B2E]">
                Góc Game Hai Đứa
              </span>
              <span className="hidden sm:inline-block ml-2 text-xs font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-600">
                Vinh & Ly Edition 💕
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full border ${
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
              {serverAvailable ? 'Online P2P + Server sẵn sàng' : 'Chế độ Online P2P sẵn sàng'}
            </span>

            <button
              type="button"
              onClick={onToggleSound}
              title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
              className="p-2.5 rounded-xl bg-white border border-rose-200/80 text-rose-600 hover:bg-rose-50 transition cursor-pointer shadow-xs"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-10">
        {/* Hero + Profile Setup */}
        <section className="grid lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 bg-gradient-to-br from-[#FF6B8B] via-[#FF7E82] to-[#FF9A76] rounded-3xl p-7 sm:p-9 text-white shadow-xl shadow-rose-300/40 relative overflow-hidden flex flex-col justify-between">
            <div className="absolute -right-10 -top-10 w-44 h-44 rounded-full bg-white/15 blur-2xl pointer-events-none" />
            <div className="absolute -left-8 -bottom-12 w-52 h-52 rounded-full bg-amber-200/20 blur-2xl pointer-events-none" />

            <div className="relative space-y-4">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-xs text-xs font-bold tracking-wide">
                <Sparkles className="w-3.5 h-3.5" />
                PHÒNG GAME ONLINE RIÊNG CHO CẶP ĐÔI
              </div>
              <h1 className="text-3xl sm:text-4xl font-black leading-tight">
                Chơi game cùng nhau, dù ở gần hay xa 💕
              </h1>
              <p className="text-rose-50/95 text-sm sm:text-base font-medium max-w-xl leading-relaxed">
                Tạo phòng trong 3 giây, gửi link mời cho người thương và cùng nhau tận hưởng những buổi tối cười thả ga — bắt đầu với trò đầu tiên: <strong>Cờ Tỷ Phú Du Lịch Việt Nam</strong>!
              </p>
            </div>

            <div className="relative pt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onOpenCreate}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-white text-rose-600 font-extrabold text-sm shadow-lg shadow-rose-900/15 hover:scale-[1.02] active:scale-[0.98] transition cursor-pointer"
              >
                <Gamepad2 className="w-4 h-4" />
                Tạo Phòng Chơi Ngay
              </button>
              <button
                type="button"
                onClick={onOpenJoin}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-white/20 hover:bg-white/30 backdrop-blur-xs text-white border border-white/35 font-extrabold text-sm transition cursor-pointer"
              >
                <DoorOpen className="w-4 h-4" />
                Vào Phòng Bằng Mã
              </button>
            </div>
          </div>

          {/* Profile Card */}
          <div className="lg:col-span-5 bg-white/95 rounded-3xl p-6 sm:p-7 border border-rose-200/80 shadow-lg shadow-rose-200/25 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-extrabold text-[#2D1B2E]">Hồ sơ của bạn</h2>
                  <p className="text-xs font-semibold text-rose-500/80">
                    Biệt danh & quân cờ đại diện trên bàn chơi
                  </p>
                </div>
                <div
                  className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shadow-inner border-2"
                  style={{
                    backgroundColor: currentAvatar.bgColor,
                    borderColor: currentAvatar.color,
                  }}
                >
                  {currentAvatar.emoji}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5">
                  Biệt danh hiển thị
                </label>
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="Ví dụ: Anh Vinh, Bé Ly..."
                  maxLength={24}
                  className="w-full px-4 py-2.5 rounded-2xl bg-[#FFF8F3] border-2 border-rose-200/80 focus:border-rose-400 focus:outline-none font-bold text-[#2D1B2E] transition"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-2">
                  Chọn nhân vật dễ thương
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {PLAYER_AVATARS.map((av) => {
                    const selected = av.id === profile.avatarId;
                    return (
                      <button
                        key={av.id}
                        type="button"
                        onClick={() => handleSelectAvatar(av.id)}
                        className={`flex items-center gap-2 px-2.5 py-2 rounded-2xl border-2 text-left transition cursor-pointer ${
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
                        <span className="text-xl">{av.emoji}</span>
                        <span className="text-xs font-extrabold text-[#2D1B2E] truncate">
                          {av.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-rose-100 flex items-center justify-between text-xs text-slate-500 font-semibold">
              <span>Tự động lưu trên trình duyệt</span>
              <span className="text-rose-500 font-bold">Sẵn sàng vào trận ✨</span>
            </div>
          </div>
        </section>

        {/* Featured Game #1: Monopoly */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl sm:text-2xl font-black text-[#2D1B2E] flex items-center gap-2">
              <span>🌟</span> Trò Chơi Đang Mở
            </h2>
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-100 text-emerald-700">
              Trò #1 — Đã hoàn thiện
            </span>
          </div>

          <div className="bg-white rounded-3xl border-2 border-rose-200/80 shadow-xl shadow-rose-200/25 overflow-hidden grid md:grid-cols-12">
            <div className="md:col-span-5 bg-gradient-to-br from-[#FFF0E6] via-[#FFE4EC] to-[#E0F2FE] p-7 flex flex-col items-center justify-center relative min-h-[230px]">
              <div className="grid grid-cols-3 gap-2.5 rotate-[-4deg]">
                {[
                  { emoji: '🌸', name: 'Đà Lạt', color: '#10B981' },
                  { emoji: '🏮', name: 'Hội An', color: '#F97316' },
                  { emoji: '🌇', name: 'Phú Quốc', color: '#10B981' },
                  { emoji: '🏔️', name: 'Sa Pa', color: '#EF4444' },
                  { emoji: '🎲', name: 'Tỷ Phú', color: '#FF6B8B' },
                  { emoji: '🛳️', name: 'Hạ Long', color: '#EAB308' },
                ].map((card) => (
                  <div
                    key={card.name}
                    className="bg-white/95 rounded-2xl p-2.5 shadow-md border border-white flex flex-col items-center w-24"
                  >
                    <div
                      className="w-full h-2 rounded-full mb-1.5"
                      style={{ backgroundColor: card.color }}
                    />
                    <span className="text-2xl">{card.emoji}</span>
                    <span className="text-[11px] font-extrabold text-[#2D1B2E] mt-0.5">
                      {card.name}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  {monopolyGame.tags.map((tag) => (
                    <span
                      key={tag}
                      className="text-xs font-bold px-2.5 py-1 rounded-full bg-rose-50 text-rose-600 border border-rose-200/70"
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                <div>
                  <h3 className="text-2xl sm:text-3xl font-black text-[#2D1B2E]">
                    {monopolyGame.emoji} {monopolyGame.name} —{' '}
                    <span className="text-rose-500">{monopolyGame.subtitle}</span>
                  </h3>
                  <p className="text-slate-600 font-medium text-sm sm:text-base mt-2 leading-relaxed">
                    {monopolyGame.description}
                  </p>
                </div>

                <div className="flex flex-wrap gap-4 text-xs font-bold text-slate-500 pt-1">
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-rose-400" />
                    {monopolyGame.playersLabel}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-amber-500" />
                    {monopolyGame.durationLabel}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={onOpenCreate}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white font-extrabold text-sm shadow-lg shadow-rose-300/60 hover:brightness-105 active:scale-[0.98] transition cursor-pointer"
                >
                  <Gamepad2 className="w-4 h-4" />
                  Tạo Phòng Online
                </button>
                <button
                  type="button"
                  onClick={onOpenJoin}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 font-extrabold text-sm transition cursor-pointer"
                >
                  <DoorOpen className="w-4 h-4" />
                  Nhập Mã Phòng
                </button>
                <button
                  type="button"
                  onClick={onStartLocalQuick}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 font-extrabold text-sm transition cursor-pointer"
                >
                  <Bot className="w-4 h-4" />
                  Chơi Thử / Đấu Bot AI
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Upcoming Couple Games Roadmap */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg sm:text-xl font-black text-[#2D1B2E]">
              🎀 Kho Game Sắp Cập Nhật Cho Hai Đứa
            </h2>
            <span className="text-xs font-bold text-slate-400">Dễ dàng thêm trò mới vào cổng</span>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            {upcomingGames.map((game) => (
              <div
                key={game.id}
                className="bg-white/75 rounded-3xl p-5 border border-rose-200/60 flex flex-col justify-between gap-4 opacity-85"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-3xl">{game.emoji}</span>
                    <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-500">
                      Sắp ra mắt
                    </span>
                  </div>
                  <h3 className="font-extrabold text-base text-[#2D1B2E]">{game.name}</h3>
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
      </main>

      <footer className="py-6 text-center text-xs font-semibold text-slate-400">
        Làm bằng tất cả sự yêu thương cho Góc Game Hai Đứa 💕 • Chơi trực tuyến miễn phí trên GitHub Pages & Socket.IO
      </footer>
    </div>
  );
}
