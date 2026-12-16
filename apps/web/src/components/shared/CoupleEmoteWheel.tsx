import { useEffect, useRef, useState } from 'react';
import type { ReactionEmoji } from '@couple-games/shared';
import { X } from 'lucide-react';
import { triggerHaptic } from '../../utils/sound';

export interface CoupleQuickPhrase {
  id: string;
  text: string;
  reaction: ReactionEmoji;
}

export const COUPLE_QUICK_PHRASES: readonly CoupleQuickPhrase[] = [
  { id: 'nice', text: 'Đánh hay quá! 💕', reaction: '❤️' },
  { id: 'mercy', text: 'Nhường đi mà 🥺', reaction: '😭' },
  { id: 'intense', text: 'Gắt thế!! 🔥', reaction: '🔥' },
  { id: 'cheer', text: 'Cố lên người thương! ✨', reaction: '🎉' },
  { id: 'tease', text: 'Haha thua chắc rồi 😆', reaction: '😂' },
  { id: 'love', text: 'Yêu quá đi ❤️', reaction: '😘' },
] as const;

const QUICK_WHEEL_REACTIONS: readonly ReactionEmoji[] = ['❤️', '😘', '🔥', '😂', '🎉', '😭'];

export interface CoupleEmoteWheelProps {
  onSendChat?: (text: string) => void;
  onSendReaction?: (emoji: ReactionEmoji) => void;
  onSendPhrase?: (phrase: CoupleQuickPhrase) => void;
  compact?: boolean;
  align?: 'left' | 'right';
  direction?: 'up' | 'down';
  disabled?: boolean;
  className?: string;
}

export function CoupleEmoteWheel({
  onSendChat,
  onSendReaction,
  onSendPhrase,
  compact = false,
  align = 'right',
  direction = 'down',
  disabled = false,
  className = '',
}: CoupleEmoteWheelProps) {
  const [open, setOpen] = useState(false);
  const [justSent, setJustSent] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sentTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (sentTimerRef.current !== null) {
        window.clearTimeout(sentTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (containerRef.current && target && !containerRef.current.contains(target)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const flashSentFeedback = () => {
    setJustSent(true);
    if (sentTimerRef.current !== null) {
      window.clearTimeout(sentTimerRef.current);
    }
    sentTimerRef.current = window.setTimeout(() => {
      setJustSent(false);
      sentTimerRef.current = null;
    }, 1100);
  };

  const handlePickPhrase = (phrase: CoupleQuickPhrase) => {
    if (disabled) return;
    onSendChat?.(phrase.text);
    onSendReaction?.(phrase.reaction);
    onSendPhrase?.(phrase);
    triggerHaptic('light');
    setOpen(false);
    flashSentFeedback();
  };

  const handlePickReaction = (emoji: ReactionEmoji) => {
    if (disabled) return;
    onSendReaction?.(emoji);
    triggerHaptic('light');
    setOpen(false);
    flashSentFeedback();
  };

  const positionClass = `${direction === 'up' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'} ${
    align === 'left' ? 'left-0' : 'right-0'
  }`;

  return (
    <div ref={containerRef} className={`relative inline-flex ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Mở bảng nhắn nhanh và biểu cảm cặp đôi"
        title="Nhắn nhanh & thả cảm xúc cho người thương"
        data-couple-emote-trigger="true"
        className={`inline-flex items-center gap-1 rounded-full border font-extrabold transition-all active:scale-95 cursor-pointer select-none whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed ${
          compact ? 'px-2 py-0.5 text-[10px] leading-tight' : 'px-2.5 py-1 text-[11px] leading-tight'
        } ${
          open || justSent
            ? 'bg-gradient-to-r from-rose-500 to-pink-600 text-white border-rose-200/80 shadow-sm shadow-rose-500/30'
            : 'bg-gradient-to-r from-rose-600/95 to-fuchsia-600/95 text-white border-rose-300/60 hover:brightness-110 shadow-sm shadow-rose-500/20'
        }`}
      >
        <span aria-hidden="true" className="leading-none">
          {justSent ? '💖' : '💌'}
        </span>
        <span>{justSent ? 'Đã gửi' : compact ? 'Nhắn' : 'Nhắn nhanh'}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Tin nhắn nhanh cặp đôi"
          data-couple-emote-popover="true"
          className={`absolute ${positionClass} z-[65] w-[264px] sm:w-[292px] max-w-[calc(100vw-20px)] rounded-2xl border border-rose-300/45 bg-[#1B1330] text-white shadow-2xl p-2.5 space-y-2`}
        >
          <div className="flex items-center justify-between gap-2 pb-1 border-b border-white/10">
            <span className="text-[11px] font-extrabold text-rose-200 flex items-center gap-1">
              <span aria-hidden="true">💌</span>
              <span>Nhắn nhanh hai đứa</span>
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Đóng bảng nhắn nhanh"
              className="p-0.5 rounded-lg text-violet-200 hover:bg-white/10 hover:text-white transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* 1-tap Reaction Strip */}
          {onSendReaction && (
            <div className="flex items-center justify-between gap-1 bg-white/5 rounded-xl px-1.5 py-1">
              {QUICK_WHEEL_REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => handlePickReaction(emoji)}
                  title={`Thả cảm xúc ${emoji}`}
                  aria-label={`Thả cảm xúc ${emoji}`}
                  className="flex-1 py-1 rounded-lg text-base leading-none hover:bg-white/15 active:scale-90 transition cursor-pointer"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}

          {/* 6 Cute Vietnamese Couple Phrases */}
          <div className="grid grid-cols-2 gap-1.5 max-h-[200px] overflow-y-auto">
            {COUPLE_QUICK_PHRASES.map((phrase) => (
              <button
                key={phrase.id}
                type="button"
                onClick={() => handlePickPhrase(phrase)}
                data-couple-phrase-id={phrase.id}
                className="text-left px-2.5 py-1.5 rounded-xl bg-white/8 hover:bg-rose-500/30 border border-white/10 hover:border-rose-300/60 text-[11px] font-bold text-rose-50 leading-snug transition active:scale-[0.97] cursor-pointer"
              >
                {phrase.text}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
