import { useState } from 'react';
import {
  PLAYER_AVATARS,
  REACTION_EMOJIS,
  getAvatarById,
  type MonopolySettings,
  type PlayerProfile,
  type ReactionEmoji,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  ArrowLeft,
  Bot,
  Check,
  Copy,
  Crown,
  Link2,
  Play,
  Send,
  Settings2,
  Trash2,
  UserPlus,
  Wifi,
} from 'lucide-react';
import { buildInviteUrl } from '../../utils/storage';

interface RoomLobbyViewProps {
  snapshot: RoomSnapshot;
  myPlayerId: string;
  mode: TransportMode;
  customServerUrl?: string;
  onUpdateSettings: (settings: Partial<MonopolySettings>) => Promise<{ ok: boolean; error?: string }>;
  onAddBot: () => Promise<{ ok: boolean; error?: string }>;
  onRemoveBot: (botId: string) => Promise<{ ok: boolean; error?: string }>;
  onAddLocalHuman?: (profile: PlayerProfile) => Promise<{ ok: boolean; error?: string }>;
  onStartGame: () => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

export function RoomLobbyView({
  snapshot,
  myPlayerId,
  mode,
  customServerUrl,
  onUpdateSettings,
  onAddBot,
  onRemoveBot,
  onAddLocalHuman,
  onStartGame,
  onSendChat,
  onSendReaction,
  onLeave,
}: RoomLobbyViewProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [chatText, setChatText] = useState('');
  const [partnerName, setPartnerName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const isHost = snapshot.hostId === myPlayerId;
  const inviteUrl = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);

  const copyText = async (text: string, which: 'link' | 'code') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    if (which === 'link') {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } else {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const handleStart = async () => {
    setError(null);
    setStarting(true);
    const res = await onStartGame();
    if (!res.ok && res.error) setError(res.error);
    setStarting(false);
  };

  const handleAddLocal = async () => {
    if (!onAddLocalHuman) return;
    setError(null);
    const usedAvatars = new Set(snapshot.players.map((p) => p.avatarId));
    const nextAvatar =
      PLAYER_AVATARS.find((a) => !usedAvatars.has(a.id)) ?? PLAYER_AVATARS[1];
    const res = await onAddLocalHuman({
      name: partnerName.trim() || 'Người thương 💕',
      avatarId: nextAvatar.id,
      color: nextAvatar.color,
    });
    if (!res.ok && res.error) setError(res.error);
    else setPartnerName('');
  };

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    await onSendChat(chatText);
    setChatText('');
  };

  const modeBadge =
    mode === 'p2p'
      ? { label: 'Online P2P (GitHub Pages)', cls: 'bg-rose-100 text-rose-600' }
      : mode === 'socket'
      ? { label: 'Server Socket.IO', cls: 'bg-emerald-100 text-emerald-700' }
      : { label: 'Chơi 1 Máy / Bot AI', cls: 'bg-amber-100 text-amber-700' };

  return (
    <div className="min-h-screen py-6 px-4 sm:px-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onLeave}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-white border border-rose-200 text-rose-600 font-bold text-sm hover:bg-rose-50 transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Rời phòng
        </button>

        <div className="flex items-center gap-2">
          <span className={`text-xs font-extrabold px-3 py-1.5 rounded-full flex items-center gap-1.5 ${modeBadge.cls}`}>
            <Wifi className="w-3.5 h-3.5" />
            {modeBadge.label}
          </span>
        </div>
      </div>

      {/* Invite Banner */}
      <div className="bg-gradient-to-r from-[#FF6B8B] via-[#FF7E82] to-[#FF9A76] rounded-3xl p-6 sm:p-7 text-white shadow-xl shadow-rose-300/40 flex flex-col md:flex-row items-center justify-between gap-5">
        <div className="space-y-1 text-center md:text-left">
          <div className="text-xs font-bold uppercase tracking-wider text-rose-100">
            Sảnh chờ • Cờ Tỷ Phú Hành Trình Yêu Thương
          </div>
          <div className="flex items-center justify-center md:justify-start gap-3">
            <span className="text-sm font-bold text-rose-50">Mã phòng:</span>
            <span className="text-3xl sm:text-4xl font-black tracking-[0.2em] bg-white/20 px-4 py-1 rounded-2xl">
              {snapshot.roomCode}
            </span>
          </div>
          {mode !== 'local' && (
            <p className="text-xs text-rose-50/90 font-medium pt-1">
              Gửi link mời hoặc đọc mã phòng cho người thương vào chơi cùng ngay!
            </p>
          )}
        </div>

        {mode !== 'local' && (
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => copyText(inviteUrl, 'link')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-white text-rose-600 font-extrabold text-sm shadow-lg hover:scale-[1.02] active:scale-[0.98] transition cursor-pointer"
            >
              {copiedLink ? <Check className="w-4 h-4 text-emerald-600" /> : <Link2 className="w-4 h-4" />}
              {copiedLink ? 'Đã sao chép Link!' : 'Sao chép Link Mời 💕'}
            </button>
            <button
              type="button"
              onClick={() => copyText(snapshot.roomCode, 'code')}
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-2xl bg-white/20 hover:bg-white/30 text-white border border-white/30 font-extrabold text-sm transition cursor-pointer"
            >
              {copiedCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copiedCode ? 'Đã chép mã' : 'Chép mã'}
            </button>
          </div>
        )}
      </div>

      {/* Main Grid */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left: Players + Rules */}
        <div className="lg:col-span-7 space-y-6">
          {/* Players Card */}
          <div className="bg-white rounded-3xl p-6 border border-rose-200/80 shadow-md space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-black text-lg text-[#2D1B2E]">
                Người chơi ({snapshot.players.length}/4)
              </h2>
              {isHost && snapshot.players.length < 4 && (
                <button
                  type="button"
                  onClick={async () => {
                    setError(null);
                    const res = await onAddBot();
                    if (!res.ok && res.error) setError(res.error);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 font-extrabold text-xs transition cursor-pointer"
                >
                  <Bot className="w-3.5 h-3.5" />
                  + Thêm Bot AI
                </button>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              {snapshot.players.map((p) => {
                const av = getAvatarById(p.avatarId);
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between p-3.5 rounded-2xl border-2 bg-[#FFFDFB]"
                    style={{ borderColor: p.id === myPlayerId ? p.color : '#FCE7F3' }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-11 h-11 rounded-2xl flex items-center justify-center text-2xl shrink-0 border-2"
                        style={{ backgroundColor: av.bgColor, borderColor: p.color }}
                      >
                        {av.emoji}
                      </div>
                      <div className="min-w-0">
                        <div className="font-extrabold text-sm text-[#2D1B2E] flex items-center gap-1.5 truncate">
                          {p.name}
                          {p.id === myPlayerId && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-600">
                              Bạn
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-bold text-slate-400 flex items-center gap-1.5">
                          {p.isHost && (
                            <span className="inline-flex items-center gap-0.5 text-amber-600">
                              <Crown className="w-3 h-3" /> Chủ phòng
                            </span>
                          )}
                          {p.isBot && <span className="text-indigo-500">🤖 Bot AI</span>}
                          {!p.isBot && !p.isHost && (
                            <span className={p.connected ? 'text-emerald-600' : 'text-slate-400'}>
                              {p.connected ? '● Đã sẵn sàng' : '○ Đang nối lại'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {isHost && (p.isBot || (mode === 'local' && !p.isHost)) && (
                      <button
                        type="button"
                        onClick={() => onRemoveBot(p.id)}
                        title="Xóa khỏi phòng"
                        className="p-2 rounded-xl text-slate-400 hover:text-red-500 hover:bg-red-50 transition cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                );
              })}

              {snapshot.players.length < 2 && (
                <div className="p-4 rounded-2xl border-2 border-dashed border-rose-200 flex flex-col items-center justify-center text-center text-xs font-bold text-rose-400 min-h-[76px]">
                  {mode === 'local'
                    ? 'Thêm người yêu hoặc Bot AI để bắt đầu'
                    : 'Đang chờ người thương vào phòng... 💕'}
                </div>
              )}
            </div>

            {mode === 'local' && snapshot.players.length < 4 && onAddLocalHuman && (
              <div className="pt-2 flex gap-2">
                <input
                  type="text"
                  value={partnerName}
                  onChange={(e) => setPartnerName(e.target.value)}
                  placeholder="Tên người chơi thứ 2 (chơi chung máy)..."
                  maxLength={24}
                  className="flex-1 px-3.5 py-2 rounded-xl bg-[#FFF8F3] border border-rose-200 text-sm font-bold focus:outline-none focus:border-rose-400"
                />
                <button
                  type="button"
                  onClick={handleAddLocal}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-extrabold text-xs transition cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Thêm người
                </button>
              </div>
            )}
          </div>

          {/* Rules Config */}
          <div className="bg-white rounded-3xl p-6 border border-rose-200/80 shadow-md space-y-4">
            <h2 className="font-black text-lg text-[#2D1B2E] flex items-center gap-2">
              <Settings2 className="w-5 h-5 text-rose-500" />
              Cài đặt luật chơi
            </h2>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5">
                  Chế độ thời lượng
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'classic', label: 'Cổ điển' },
                      { id: 'quick', label: 'Nhanh (25 vòng)' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!isHost}
                      onClick={() => onUpdateSettings({ mode: opt.id })}
                      className={`py-2 px-2.5 rounded-xl border-2 text-xs font-extrabold transition ${
                        snapshot.settings.mode === opt.id
                          ? 'border-rose-400 bg-rose-50 text-rose-600'
                          : 'border-slate-200 text-slate-500'
                      } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5">
                  Xu khởi điểm
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {[1500, 2000].map((money) => (
                    <button
                      key={money}
                      type="button"
                      disabled={!isHost}
                      onClick={() => onUpdateSettings({ startingMoney: money })}
                      className={`py-2 px-2.5 rounded-xl border-2 text-xs font-extrabold transition ${
                        snapshot.settings.startingMoney === money
                          ? 'border-rose-400 bg-rose-50 text-rose-600'
                          : 'border-slate-200 text-slate-500'
                      } ${isHost ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                    >
                      {money.toLocaleString('vi-VN')} Xu
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 pt-1">
              <label className="flex items-center justify-between p-3 rounded-2xl bg-[#FFF8F3] border border-rose-100 cursor-pointer">
                <div>
                  <div className="text-xs font-extrabold text-[#2D1B2E]">Quỹ thưởng Trạm Nghỉ</div>
                  <div className="text-[11px] text-slate-400 font-semibold">Tiền thuế dồn vào ô Trạm Nghỉ</div>
                </div>
                <input
                  type="checkbox"
                  disabled={!isHost}
                  checked={snapshot.settings.freeParkingBonus}
                  onChange={(e) => onUpdateSettings({ freeParkingBonus: e.target.checked })}
                  className="w-4 h-4 accent-rose-500"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-2xl bg-[#FFF8F3] border border-rose-100 cursor-pointer">
                <div>
                  <div className="text-xs font-extrabold text-[#2D1B2E]">Đấu giá đất trống</div>
                  <div className="text-[11px] text-slate-400 font-semibold">Mở đấu giá khi từ chối mua</div>
                </div>
                <input
                  type="checkbox"
                  disabled={!isHost}
                  checked={snapshot.settings.auctionEnabled}
                  onChange={(e) => onUpdateSettings({ auctionEnabled: e.target.checked })}
                  className="w-4 h-4 accent-rose-500"
                />
              </label>
            </div>

            {error && (
              <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-600 text-xs font-bold">
                ⚠️ {error}
              </div>
            )}

            {isHost ? (
              <button
                type="button"
                disabled={starting || snapshot.players.length < 2}
                onClick={handleStart}
                className="w-full py-4 rounded-2xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white font-black text-base shadow-lg shadow-rose-300/60 hover:brightness-105 active:scale-[0.99] transition disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-5 h-5 fill-white" />
                {snapshot.players.length < 2
                  ? 'Cần ít nhất 2 người chơi để bắt đầu'
                  : 'Bắt Đầu Hành Trình Yêu Thương! 🎲'}
              </button>
            ) : (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-center text-sm font-extrabold text-rose-600">
                ⏳ Đang chờ chủ phòng nhấn Bắt Đầu...
              </div>
            )}
          </div>
        </div>

        {/* Right: Lobby Chat & Reactions */}
        <div className="lg:col-span-5 bg-white rounded-3xl p-5 border border-rose-200/80 shadow-md flex flex-col h-[480px]">
          <h3 className="font-black text-base text-[#2D1B2E] pb-3 border-b border-rose-100">
            💬 Trò chuyện trong phòng
          </h3>

          <div className="flex-1 overflow-y-auto py-3 space-y-2.5 pr-1">
            {snapshot.chat.map((msg) => (
              <div
                key={msg.id}
                className={
                  msg.system
                    ? 'text-center text-[11px] font-bold text-rose-400 bg-rose-50/70 py-1.5 px-3 rounded-xl'
                    : `flex flex-col ${msg.senderId === myPlayerId ? 'items-end' : 'items-start'}`
                }
              >
                {msg.system ? (
                  msg.text
                ) : (
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs font-semibold ${
                      msg.senderId === myPlayerId
                        ? 'bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white rounded-br-sm'
                        : 'bg-[#FFF5EE] text-[#2D1B2E] border border-rose-100 rounded-bl-sm'
                    }`}
                  >
                    <div className="text-[10px] font-extrabold opacity-80 mb-0.5">
                      {getAvatarById(msg.senderAvatarId).emoji} {msg.senderName}
                    </div>
                    {msg.text}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-rose-100 space-y-2">
            <div className="flex items-center justify-between gap-1">
              {REACTION_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => onSendReaction(em)}
                  className="text-lg hover:scale-125 active:scale-95 transition p-1 cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </div>
            <form onSubmit={handleChatSubmit} className="flex gap-2">
              <input
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Nhắn gì đó cho người thương..."
                maxLength={240}
                className="flex-1 px-3.5 py-2 rounded-xl bg-[#FFF8F3] border border-rose-200 text-xs font-bold focus:outline-none focus:border-rose-400"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white transition cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
