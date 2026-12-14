import { useState } from 'react';
import {
  COUPLE_GAMES,
  PLAYER_AVATARS,
  getAvatarById,
  getGameMeta,
  normalizeRoomCode,
  type GameId,
  type PlayerProfile,
  type TransportMode,
} from '@couple-games/shared';
import { Globe, Server, Smartphone, X, Loader2, Sparkles, DoorOpen } from 'lucide-react';
import { loadCustomServerUrl, saveCustomServerUrl } from '../utils/storage';

interface LobbyModalProps {
  initialTab: 'create' | 'join';
  initialMode: TransportMode;
  initialGameId?: GameId;
  initialRoomCode?: string;
  initialServerUrl?: string;
  serverAvailable: boolean;
  profile: PlayerProfile;
  onUpdateProfile: (profile: PlayerProfile) => void;
  onClose: () => void;
  onCreateRoom: (
    mode: TransportMode,
    customServerUrl?: string,
    overrideProfile?: PlayerProfile,
    gameId?: GameId
  ) => Promise<void>;
  onJoinRoom: (
    mode: TransportMode,
    roomCode: string,
    customServerUrl?: string,
    overrideProfile?: PlayerProfile
  ) => Promise<void>;
}

export function LobbyModal({
  initialTab,
  initialMode,
  initialGameId = 'monopoly',
  initialRoomCode = '',
  initialServerUrl,
  serverAvailable,
  profile,
  onUpdateProfile,
  onClose,
  onCreateRoom,
  onJoinRoom,
}: LobbyModalProps) {
  const [tab, setTab] = useState<'create' | 'join'>(initialTab);
  const [mode, setMode] = useState<TransportMode>(initialMode);
  const [selectedGameId, setSelectedGameId] = useState<GameId>(initialGameId);
  const [roomCode, setRoomCode] = useState(initialRoomCode);
  const [playerName, setPlayerName] = useState(profile.name);
  const [avatarId, setAvatarId] = useState(profile.avatarId);
  const [customServerUrl, setCustomServerUrl] = useState(
    initialServerUrl ?? loadCustomServerUrl()
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const availableGames = COUPLE_GAMES.filter((g) => g.status === 'available');
  const selectedMeta = getGameMeta(selectedGameId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const av = getAvatarById(avatarId);
    const activeProfile: PlayerProfile = {
      name: playerName.trim().slice(0, 24) || 'Bé Gấu',
      avatarId: av.id,
      color: av.color,
    };
    onUpdateProfile(activeProfile);
    if (mode === 'socket') {
      saveCustomServerUrl(customServerUrl);
    }
    setLoading(true);
    try {
      if (tab === 'create' || mode === 'local') {
        await onCreateRoom(mode, customServerUrl, activeProfile, selectedGameId);
      } else {
        const clean = normalizeRoomCode(roomCode);
        if (clean.length < 4) {
          throw new Error('Hãy nhập mã phòng hợp lệ (6 ký tự)!');
        }
        await onJoinRoom(mode, clean, customServerUrl, activeProfile);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Có lỗi xảy ra khi kết nối.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#2D1B2E]/45 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full max-h-[94dvh] flex flex-col shadow-2xl border-2 border-rose-200/80 overflow-hidden animate-pop-in">
        <div
          className="px-5 py-3.5 sm:px-6 sm:py-4 text-white flex items-center justify-between shrink-0"
          style={{
            backgroundImage:
              tab === 'create'
                ? `linear-gradient(135deg, ${selectedMeta.accentFrom}, ${selectedMeta.accentTo})`
                : 'linear-gradient(135deg, #FF6B8B, #FF9A76)',
          }}
        >
          <div className="min-w-0">
            <h3 className="font-black text-base sm:text-lg flex items-center gap-2 truncate">
              {tab === 'create'
                ? `${selectedMeta.emoji} ${selectedMeta.name} — ${selectedMeta.subtitle}`
                : '🚪 Tham Gia Phòng Chơi Cặp Đôi'}
            </h3>
            <p className="text-xs text-white/90 font-semibold truncate">
              Đang chơi với tên:{' '}
              <strong className="underline">{playerName.trim() || 'Bé Gấu'}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/20 hover:bg-white/30 transition cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 overflow-y-auto">
          {/* Tabs */}
          <div className="grid grid-cols-2 p-1 rounded-2xl bg-rose-50 border border-rose-200/60">
            <button
              type="button"
              onClick={() => {
                setTab('create');
                setError(null);
              }}
              className={`py-2 rounded-xl font-extrabold text-xs sm:text-sm transition cursor-pointer flex items-center justify-center gap-1.5 ${
                tab === 'create'
                  ? 'bg-white text-rose-600 shadow-sm'
                  : 'text-slate-500 hover:text-rose-500'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              Tạo Phòng Mới
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('join');
                if (mode === 'local') setMode(serverAvailable ? 'socket' : 'p2p');
                setError(null);
              }}
              className={`py-2 rounded-xl font-extrabold text-xs sm:text-sm transition cursor-pointer flex items-center justify-center gap-1.5 ${
                tab === 'join'
                  ? 'bg-white text-rose-600 shadow-sm'
                  : 'text-slate-500 hover:text-rose-500'
              }`}
            >
              <DoorOpen className="w-4 h-4" />
              Vào Bằng Mã Phòng
            </button>
          </div>

          {/* Game Picker Pills (Create Tab) */}
          {tab === 'create' && (
            <div className="space-y-1.5">
              <label className="block text-[11px] font-extrabold text-slate-500 uppercase tracking-wide">
                Trò chơi khởi đầu (đổi được ngay trong phòng)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {availableGames.map((g) => {
                  const active = g.id === selectedGameId;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setSelectedGameId(g.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-extrabold border-2 transition cursor-pointer ${
                        active
                          ? 'border-rose-400 bg-rose-50 text-rose-600 shadow-xs'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-rose-200'
                      }`}
                    >
                      <span>{g.emoji}</span>
                      <span>{g.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quick Profile Row */}
          <div className="p-2.5 sm:p-3 rounded-2xl bg-[#FFF8F3] border border-rose-200/70">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Biệt danh của bạn..."
                maxLength={24}
                className="flex-1 min-w-0 px-3 py-1.5 rounded-xl bg-white border border-rose-200 text-xs font-extrabold text-[#2D1B2E] focus:outline-none focus:border-rose-400"
              />
              <div className="flex items-center gap-1 shrink-0">
                {PLAYER_AVATARS.map((av) => (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => setAvatarId(av.id)}
                    title={av.name}
                    className={`w-7 h-7 rounded-lg flex items-center justify-center text-sm border transition cursor-pointer ${
                      avatarId === av.id
                        ? 'scale-110 shadow-xs'
                        : 'bg-white border-rose-100 opacity-65 hover:opacity-100'
                    }`}
                    style={
                      avatarId === av.id
                        ? { backgroundColor: av.bgColor, borderColor: av.color }
                        : undefined
                    }
                  >
                    {av.emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Connection Mode Selector */}
          <div className="space-y-1.5">
            <label className="block text-[11px] font-extrabold text-slate-500 uppercase tracking-wide">
              Chế độ kết nối
            </label>
            <div className="grid gap-2">
              <button
                type="button"
                onClick={() => {
                  setMode('p2p');
                  setError(null);
                }}
                className={`p-2.5 sm:p-3 rounded-2xl border-2 text-left flex items-start gap-2.5 transition cursor-pointer ${
                  mode === 'p2p'
                    ? 'border-rose-400 bg-rose-50/70'
                    : 'border-slate-200 hover:border-rose-200'
                }`}
              >
                <div className="p-2 rounded-xl bg-rose-100 text-rose-600 shrink-0">
                  <Globe className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="font-extrabold text-xs sm:text-sm text-[#2D1B2E] flex items-center gap-2">
                    Online P2P (GitHub Pages)
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500 text-white">
                      Miễn phí
                    </span>
                  </div>
                  <p className="text-[11px] sm:text-xs text-slate-500 font-medium mt-0.5">
                    Chơi online trực tiếp không cần thuê server — gửi link mời cho người yêu là vào ngay!
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode('socket');
                  setError(null);
                }}
                className={`p-2.5 sm:p-3 rounded-2xl border-2 text-left flex items-start gap-2.5 transition cursor-pointer ${
                  mode === 'socket'
                    ? 'border-emerald-400 bg-emerald-50/70'
                    : 'border-slate-200 hover:border-emerald-200'
                }`}
              >
                <div className="p-2 rounded-xl bg-emerald-100 text-emerald-700 shrink-0">
                  <Server className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-extrabold text-xs sm:text-sm text-[#2D1B2E] flex items-center gap-2">
                    Server Socket.IO
                    {serverAvailable && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500 text-white">
                        Đang chạy
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] sm:text-xs text-slate-500 font-medium mt-0.5">
                    Ổn định tối đa trên mọi mạng 4G/5G & Wi-Fi (chạy local hoặc server Render).
                  </p>
                </div>
              </button>

              {tab === 'create' && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('local');
                    setError(null);
                  }}
                  className={`p-2.5 sm:p-3 rounded-2xl border-2 text-left flex items-start gap-2.5 transition cursor-pointer ${
                    mode === 'local'
                      ? 'border-amber-400 bg-amber-50/70'
                      : 'border-slate-200 hover:border-amber-200'
                  }`}
                >
                  <div className="p-2 rounded-xl bg-amber-100 text-amber-700 shrink-0">
                    <Smartphone className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-extrabold text-xs sm:text-sm text-[#2D1B2E]">
                      Chơi Chung 1 Máy / Đấu Bot AI
                    </div>
                    <p className="text-[11px] sm:text-xs text-slate-500 font-medium mt-0.5">
                      Không cần mạng — chơi thử với Bot hoặc chuyền tay nhau trên cùng thiết bị.
                    </p>
                  </div>
                </button>
              )}
            </div>
          </div>

          {/* Optional Custom Server URL */}
          {mode === 'socket' && !serverAvailable && (
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">
                Địa chỉ Server Socket.IO (tùy chọn, vd: https://vinhyeuly.onrender.com)
              </label>
              <input
                type="url"
                value={customServerUrl}
                onChange={(e) => setCustomServerUrl(e.target.value)}
                placeholder="Để trống nếu đang chạy cùng domain"
                className="w-full px-3.5 py-2 rounded-xl bg-[#FFF8F3] border border-slate-200 focus:border-emerald-400 focus:outline-none text-xs font-bold"
              />
            </div>
          )}

          {/* Room Code Input on Join tab */}
          {tab === 'join' && (
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1.5">
                Nhập mã phòng 6 ký tự
              </label>
              <input
                type="text"
                value={roomCode}
                onChange={(e) => setRoomCode(normalizeRoomCode(e.target.value))}
                placeholder="VD: LOVE88"
                maxLength={8}
                autoFocus
                className="w-full px-4 py-2.5 rounded-2xl bg-[#FFF8F3] border-2 border-rose-200 focus:border-rose-400 focus:outline-none text-center font-black text-xl sm:text-2xl tracking-[0.25em] text-rose-600 uppercase"
              />
            </div>
          )}

          {error && (
            <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-600 text-xs font-bold">
              ⚠️ {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 sm:py-3.5 rounded-2xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white font-black text-sm shadow-lg shadow-rose-300/60 hover:brightness-105 active:scale-[0.99] transition disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Đang kết nối...
              </>
            ) : tab === 'create' ? (
              `Mở Phòng ${selectedMeta.emoji} ${selectedMeta.name} 💕`
            ) : (
              'Tham Gia Phòng Chơi 🚀'
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
