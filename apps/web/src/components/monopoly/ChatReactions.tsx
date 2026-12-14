import { useEffect, useRef, useState } from 'react';
import {
  REACTION_EMOJIS,
  getAvatarById,
  type ChatMessage,
  type GameLogEntry,
  type ReactionEmoji,
} from '@couple-games/shared';
import { History, MessageCircleHeart, Send } from 'lucide-react';

interface ChatReactionsProps {
  chat: ChatMessage[];
  logs: GameLogEntry[];
  myPlayerId: string;
  onSendChat: (text: string) => void;
  onSendReaction: (emoji: ReactionEmoji) => void;
}

export function ChatReactions({
  chat,
  logs,
  myPlayerId,
  onSendChat,
  onSendReaction,
}: ChatReactionsProps) {
  const [tab, setTab] = useState<'chat' | 'logs'>('chat');
  const [text, setText] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (tab === 'chat') {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chat.length, tab]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    onSendChat(text);
    setText('');
  };

  return (
    <div className="bg-white rounded-3xl border border-rose-200/80 shadow-md flex flex-col overflow-hidden h-[340px]">
      {/* Reaction Bar */}
      <div className="px-3 py-2 bg-gradient-to-r from-rose-50 to-amber-50 border-b border-rose-100 flex items-center justify-between gap-1">
        {REACTION_EMOJIS.map((em) => (
          <button
            key={em}
            type="button"
            onClick={() => onSendReaction(em)}
            title={`Thả ${em}`}
            className="text-lg hover:scale-125 active:scale-90 transition p-0.5 cursor-pointer"
          >
            {em}
          </button>
        ))}
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-2 border-b border-rose-100 text-xs font-extrabold">
        <button
          type="button"
          onClick={() => setTab('chat')}
          className={`py-2 flex items-center justify-center gap-1.5 transition cursor-pointer ${
            tab === 'chat'
              ? 'text-rose-600 border-b-2 border-rose-500 bg-rose-50/40'
              : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <MessageCircleHeart className="w-3.5 h-3.5" />
          Chat Cặp Đôi
        </button>
        <button
          type="button"
          onClick={() => setTab('logs')}
          className={`py-2 flex items-center justify-center gap-1.5 transition cursor-pointer ${
            tab === 'logs'
              ? 'text-rose-600 border-b-2 border-rose-500 bg-rose-50/40'
              : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          Nhật Ký ({logs.length})
        </button>
      </div>

      {/* Content */}
      {tab === 'chat' ? (
        <>
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {chat.map((msg) => (
              <div
                key={msg.id}
                className={
                  msg.system
                    ? 'text-center text-[10px] font-bold text-rose-400 bg-rose-50/60 py-1 px-2.5 rounded-xl'
                    : `flex flex-col ${msg.senderId === myPlayerId ? 'items-end' : 'items-start'}`
                }
              >
                {msg.system ? (
                  msg.text
                ) : (
                  <div
                    className={`max-w-[88%] rounded-2xl px-3 py-1.5 text-xs font-semibold ${
                      msg.senderId === myPlayerId
                        ? 'bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white rounded-br-sm'
                        : 'bg-[#FFF5EE] text-[#2D1B2E] border border-rose-100 rounded-bl-sm'
                    }`}
                  >
                    <div className="text-[10px] font-extrabold opacity-80">
                      {getAvatarById(msg.senderAvatarId).emoji} {msg.senderName}
                    </div>
                    {msg.text}
                  </div>
                )}
              </div>
            ))}
            <div ref={endRef} />
          </div>

          <form onSubmit={handleSubmit} className="p-2.5 border-t border-rose-100 flex gap-1.5">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Nhắn trêu người yêu..."
              maxLength={240}
              className="flex-1 px-3 py-1.5 rounded-xl bg-[#FFF8F3] border border-rose-200 text-xs font-bold focus:outline-none focus:border-rose-400"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white transition cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </>
      ) : (
        <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
          {logs.map((entry) => (
            <div
              key={entry.id}
              className="text-[11px] font-semibold text-slate-600 bg-[#FFFDFB] border border-rose-50 px-2.5 py-1.5 rounded-xl leading-snug"
            >
              <span className="mr-1.5">{entry.emoji}</span>
              {entry.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
