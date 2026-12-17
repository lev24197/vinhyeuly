import { useEffect, useMemo, useState } from 'react';
import {
  COUPLE_GAMES,
  PLAYER_AVATARS,
  getAvatarById,
  getGameMeta,
  normalizeRoomCode,
  type GameCategory,
  type GameId,
  type PlayerProfile,
  type TransportMode,
} from '@couple-games/shared';
import {
  DoorOpen,
  Globe,
  Loader2,
  Search,
  Server,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { loadCustomServerUrl, saveCustomServerUrl } from '../utils/storage';
import { GameCoverArt } from './shared';

function normalizeLobbySearch(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

type ModalGameFilter = 'all' | GameCategory;

interface LobbyModalProps {
  initialTab: 'create' | 'join';
  initialMode: TransportMode;
  initialGameId?: GameId;
  initialRoomCode?: string;
  initialServerUrl?: string;
  serverAvailable: boolean;
  connectionMessage?: string;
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
  connectionMessage,
  profile,
  onUpdateProfile,
  onClose,
  onCreateRoom,
  onJoinRoom,
}: LobbyModalProps) {
  const [tab, setTab] = useState<'create' | 'join'>(initialTab);
  const [mode, setMode] = useState<TransportMode>(
    initialTab === 'join' && initialMode === 'local'
      ? serverAvailable
        ? 'socket'
        : 'p2p'
      : initialMode
  );
  const [selectedGameId, setSelectedGameId] = useState<GameId>(initialGameId);
  const [gameFilter, setGameFilter] = useState<ModalGameFilter>('all');
  const [gameQuery, setGameQuery] = useState('');
  const [roomCode, setRoomCode] = useState(initialRoomCode);
  const [playerName, setPlayerName] = useState(profile.name);
  const [avatarId, setAvatarId] = useState(profile.avatarId);
  const [customServerUrl, setCustomServerUrl] = useState(
    initialServerUrl ?? loadCustomServerUrl()
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !loading) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [loading, onClose]);

  const availableGames = useMemo(
    () => COUPLE_GAMES.filter((g) => g.status === 'available'),
    []
  );
  const filteredGames = useMemo(() => {
    const q = normalizeLobbySearch(gameQuery);
    return availableGames.filter((g) => {
      if (gameFilter !== 'all' && g.category !== gameFilter) return false;
      if (!q) return true;
      return normalizeLobbySearch(`${g.name} ${g.subtitle} ${g.id} ${g.tags.join(' ')}`).includes(q);
    });
  }, [availableGames, gameFilter, gameQuery]);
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
        if (clean.length !== 3) {
          throw new Error('Hãy nhập đúng mã phòng 3 chữ số (VD: 428)!');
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
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Tạo hoặc tham gia phòng chơi"
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: 'var(--theme-surface, #FFFFFF)',
          color: 'var(--theme-ink, #2D1B2E)',
          borderColor: 'var(--theme-border, #FECDD3)',
        }}
        className="rounded-3xl max-w-xl w-full max-h-[94dvh] flex flex-col shadow-2xl border-2 overflow-hidden animate-pop-in"
      >
        <div
          className="relative px-4 py-3 sm:px-6 sm:py-4 text-white flex items-center justify-between shrink-0 overflow-hidden"
          style={{
            backgroundImage:
              tab === 'create'
                ? `linear-gradient(135deg, ${selectedMeta.accentFrom}, ${selectedMeta.accentTo})`
                : 'linear-gradient(135deg, #FF6B8B, #FF9A76)',
          }}
        >
          {tab === 'create' && (
            <div className="absolute inset-0 opacity-25 pointer-events-none">
              <GameCoverArt
                gameId={selectedMeta.id}
                accentFrom={selectedMeta.accentFrom}
                accentTo={selectedMeta.accentTo}
                className="w-full h-full"
              />
            </div>
          )}
          <div className="relative z-10 min-w-0">
            <h3 className="font-black text-base sm:text-lg flex items-center gap-2 truncate drop-shadow-xs">
              {tab === 'create'
                ? `${selectedMeta.emoji} ${selectedMeta.name} — ${selectedMeta.subtitle}`
                : '🚪 Tham Gia Phòng Chơi Cặp Đôi'}
            </h3>
            <p className="text-xs text-white/95 font-semibold truncate">
              Đang chơi với tên:{' '}
              <strong className="underline">{playerName.trim() || 'Bé Gấu'}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="relative z-10 p-1.5 rounded-xl bg-black/20 hover:bg-black/30 transition cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-3.5 sm:p-5 space-y-3.5 overflow-y-auto">
          {/* Tabs */}
          <div
            style={{
              backgroundColor: 'var(--theme-bg, #FFF8F3)',
              borderColor: 'var(--theme-border, #FECDD3)',
            }}
            className="grid grid-cols-2 p-1 rounded-2xl border"
          >
            <button
              type="button"
              onClick={() => {
                setTab('create');
                setError(null);
              }}
              style={
                tab === 'create'
                  ? {
                      backgroundColor: 'var(--theme-surface, #FFFFFF)',
                      color: 'var(--theme-accent-from, #E11D48)',
                    }
                  : { color: 'var(--theme-muted-ink, #64748B)' }
              }
              className={`py-2 rounded-xl font-extrabold text-xs sm:text-sm transition cursor-pointer flex items-center justify-center gap-1.5 ${
                tab === 'create' ? 'shadow-sm' : 'hover:opacity-90'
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
              style={
                tab === 'join'
                  ? {
                      backgroundColor: 'var(--theme-surface, #FFFFFF)',
                      color: 'var(--theme-accent-from, #E11D48)',
                    }
                  : { color: 'var(--theme-muted-ink, #64748B)' }
              }
              className={`py-2 rounded-xl font-extrabold text-xs sm:text-sm transition cursor-pointer flex items-center justify-center gap-1.5 ${
                tab === 'join' ? 'shadow-sm' : 'hover:opacity-90'
              }`}
            >
              <DoorOpen className="w-4 h-4" />
              Vào Bằng Mã Phòng
            </button>
          </div>

          {/* 42-Game Picker (Create Tab — Search + Category Pills + Compact Scroll Grid) */}
          {tab === 'create' && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <label
                  style={{ color: 'var(--theme-muted-ink, #64748B)' }}
                  className="text-[11px] font-extrabold uppercase tracking-wide"
                >
                  Chọn 1 trong {availableGames.length} trò chơi
                </label>
                <div className="relative w-44 sm:w-48">
                  <Search
                    style={{ color: 'var(--theme-muted-ink, #94A3B8)' }}
                    className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  />
                  <input
                    type="text"
                    value={gameQuery}
                    onChange={(e) => setGameQuery(e.target.value)}
                    placeholder="Tìm nhanh game..."
                    style={{
                      backgroundColor: 'var(--theme-bg, #FFF8F3)',
                      borderColor: 'var(--theme-border, #FECDD3)',
                      color: 'var(--theme-ink, #2D1B2E)',
                    }}
                    className="w-full pl-7 pr-6 py-1 rounded-xl border text-[11px] font-bold focus:outline-none focus:border-rose-400"
                  />
                  {gameQuery && (
                    <button
                      type="button"
                      onClick={() => setGameQuery('')}
                      aria-label="Xóa từ khóa"
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 opacity-60 hover:opacity-100 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                {(
                  [
                    { id: 'all', label: '✨ Tất cả' },
                    { id: 'card', label: '🃏 Bài' },
                    { id: 'board', label: '♟️ Cờ' },
                    { id: 'folk', label: '🎲 Dân Gian' },
                    { id: 'arcade', label: '🕹️ Arcade' },
                    { id: 'couple', label: '💕 Cặp Đôi' },
                  ] as const
                ).map((cat) => {
                  const active = gameFilter === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setGameFilter(cat.id)}
                      style={
                        active
                          ? {
                              background:
                                'linear-gradient(90deg, var(--theme-accent-from, #FF6B8B), var(--theme-accent-to, #FF9A76))',
                              color: '#FFFFFF',
                              borderColor: 'transparent',
                            }
                          : {
                              backgroundColor: 'var(--theme-bg, #FFF8F3)',
                              color: 'var(--theme-ink, #2D1B2E)',
                              borderColor: 'var(--theme-border, #FECDD3)',
                            }
                      }
                      className="shrink-0 px-2 py-1 rounded-lg border text-[10px] font-black transition cursor-pointer"
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>

              <div className="max-h-[126px] sm:max-h-[154px] overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-1.5 pr-1">
                {filteredGames.map((g) => {
                  const active = g.id === selectedGameId;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setSelectedGameId(g.id)}
                      style={
                        active
                          ? {
                              backgroundImage: `linear-gradient(135deg, ${g.accentFrom}, ${g.accentTo})`,
                              color: '#FFFFFF',
                              borderColor: 'transparent',
                            }
                          : {
                              backgroundColor: 'var(--theme-bg, #FFF8F3)',
                              color: 'var(--theme-ink, #2D1B2E)',
                              borderColor: 'var(--theme-border, #FECDD3)',
                            }
                      }
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border transition cursor-pointer min-w-0 text-left ${
                        active ? 'shadow-sm' : 'hover:opacity-90'
                      }`}
                    >
                      <span className="shrink-0">{g.emoji}</span>
                      <span className="truncate">{g.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quick Profile Row */}
          <div
            style={{
              backgroundColor: 'var(--theme-bg, #FFF8F3)',
              borderColor: 'var(--theme-border, #FECDD3)',
            }}
            className="p-2.5 sm:p-3 rounded-2xl border"
          >
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Biệt danh của bạn..."
                maxLength={24}
                style={{
                  backgroundColor: 'var(--theme-surface, #FFFFFF)',
                  borderColor: 'var(--theme-border, #FECDD3)',
                  color: 'var(--theme-ink, #2D1B2E)',
                }}
                className="flex-1 min-w-0 px-3 py-1.5 rounded-xl border text-xs font-extrabold focus:outline-none focus:border-rose-400"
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
                        : 'bg-white/90 border-rose-100 opacity-70 hover:opacity-100'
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
            <label
              style={{ color: 'var(--theme-muted-ink, #64748B)' }}
              className="block text-[11px] font-extrabold uppercase tracking-wide"
            >
              Chế độ kết nối
            </label>
            <div className="grid gap-2">
              <button
                type="button"
                onClick={() => {
                  setMode('p2p');
                  setError(null);
                }}
                style={
                  mode === 'p2p'
                    ? {
                        backgroundColor: 'var(--theme-bg, #FFF1F2)',
                        borderColor: 'var(--theme-accent-from, #FB7185)',
                      }
                    : {
                        backgroundColor: 'var(--theme-surface, #FFFFFF)',
                        borderColor: 'var(--theme-border, #E2E8F0)',
                      }
                }
                className="p-2.5 sm:p-3 rounded-2xl border-2 text-left flex items-start gap-2.5 transition cursor-pointer"
              >
                <div className="p-2 rounded-xl bg-rose-500/15 text-rose-500 shrink-0">
                  <Globe className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="font-extrabold text-xs sm:text-sm flex items-center gap-2">
                    Online P2P (GitHub Pages)
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500 text-white">
                      Miễn phí
                    </span>
                  </div>
                  <p
                    style={{ color: 'var(--theme-muted-ink, #64748B)' }}
                    className="text-[11px] sm:text-xs font-medium mt-0.5"
                  >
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
                style={
                  mode === 'socket'
                    ? {
                        backgroundColor: 'var(--theme-bg, #ECFDF5)',
                        borderColor: '#10B981',
                      }
                    : {
                        backgroundColor: 'var(--theme-surface, #FFFFFF)',
                        borderColor: 'var(--theme-border, #E2E8F0)',
                      }
                }
                className="p-2.5 sm:p-3 rounded-2xl border-2 text-left flex items-start gap-2.5 transition cursor-pointer"
              >
                <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-500 shrink-0">
                  <Server className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-extrabold text-xs sm:text-sm flex items-center gap-2">
                    Server Socket.IO
                    {serverAvailable && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500 text-white">
                        Đang chạy
                      </span>
                    )}
                  </div>
                  <p
                    style={{ color: 'var(--theme-muted-ink, #64748B)' }}
                    className="text-[11px] sm:text-xs font-medium mt-0.5"
                  >
                    Ổn định tối đa trên mọi mạng 4G/5G &amp; Wi-Fi (chạy local hoặc server Render).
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
                  style={
                    mode === 'local'
                      ? {
                          backgroundColor: 'var(--theme-bg, #FFFBEB)',
                          borderColor: '#F59E0B',
                        }
                      : {
                          backgroundColor: 'var(--theme-surface, #FFFFFF)',
                          borderColor: 'var(--theme-border, #E2E8F0)',
                        }
                  }
                  className="p-2.5 sm:p-3 rounded-2xl border-2 text-left flex items-start gap-2.5 transition cursor-pointer"
                >
                  <div className="p-2 rounded-xl bg-amber-500/15 text-amber-500 shrink-0">
                    <Smartphone className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-extrabold text-xs sm:text-sm">
                      Chơi Chung 1 Máy / Đấu Bot AI
                    </div>
                    <p
                      style={{ color: 'var(--theme-muted-ink, #64748B)' }}
                      className="text-[11px] sm:text-xs font-medium mt-0.5"
                    >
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
              <label
                style={{ color: 'var(--theme-muted-ink, #64748B)' }}
                className="block text-xs font-bold mb-1"
              >
                Địa chỉ Server Socket.IO (tùy chọn, vd: https://vinhyeuly.onrender.com)
              </label>
              <input
                type="url"
                value={customServerUrl}
                onChange={(e) => setCustomServerUrl(e.target.value)}
                placeholder="Để trống nếu đang chạy cùng domain"
                style={{
                  backgroundColor: 'var(--theme-bg, #FFF8F3)',
                  borderColor: 'var(--theme-border, #E2E8F0)',
                  color: 'var(--theme-ink, #2D1B2E)',
                }}
                className="w-full px-3.5 py-2 rounded-xl border focus:border-emerald-400 focus:outline-none text-xs font-bold"
              />
            </div>
          )}

          {/* Room Code Input on Join tab (3-digit numeric code) */}
          {tab === 'join' && (
            <div>
              <label
                style={{ color: 'var(--theme-muted-ink, #64748B)' }}
                className="block text-xs font-bold mb-1.5"
              >
                Nhập mã phòng 3 chữ số (VD: 428)
              </label>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={roomCode}
                onChange={(e) => setRoomCode(normalizeRoomCode(e.target.value))}
                placeholder="VD: 428"
                maxLength={3}
                autoFocus
                style={{
                  backgroundColor: 'var(--theme-bg, #FFF8F3)',
                  borderColor: 'var(--theme-accent-from, #FB7185)',
                  color: 'var(--theme-accent-from, #E11D48)',
                }}
                className="w-full px-4 py-2.5 rounded-2xl border-2 focus:outline-none text-center font-black text-2xl tracking-[0.55em]"
              />
              <p
                style={{ color: 'var(--theme-muted-ink, #64748B)' }}
                className="text-[11px] font-semibold mt-1.5 text-center"
              >
                💡 Chủ phòng cần mở chế độ <strong>Online P2P</strong> (không phải 1 Máy/Bot) và giữ
                màn hình web đang mở nhé!
              </p>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-2xl bg-red-500/15 border border-red-400/50 text-red-500 text-xs font-bold">
              ⚠️ {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              backgroundImage:
                tab === 'create'
                  ? `linear-gradient(135deg, ${selectedMeta.accentFrom}, ${selectedMeta.accentTo})`
                  : 'linear-gradient(135deg, #FF6B8B, #FF8E72)',
            }}
            className="arcade-btn-3d w-full py-3 sm:py-3.5 rounded-2xl text-white font-black text-sm disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span className="truncate">{connectionMessage || 'Đang kết nối...'}</span>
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
