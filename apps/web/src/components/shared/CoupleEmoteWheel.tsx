import { useEffect, useRef, useState } from 'react';
import type { ReactionEmoji } from '@couple-games/shared';
import { X } from 'lucide-react';
import { triggerHaptic } from '../../utils/sound';
import { playSoundboardEffect, type SoundboardEffectId } from './CoupleSoundboard';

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

export interface WheelSoundboardButton {
  id: string;
  effectId: SoundboardEffectId;
  emoji: string;
  label: string;
}

export const WHEEL_SOUNDBOARD_BUTTONS: readonly WheelSoundboardButton[] = [
  { id: 'sb_kiss', effectId: 'kiss', emoji: '💕', label: 'Hôn gió' },
  { id: 'sb_clap', effectId: 'clap', emoji: '👏', label: 'Vỗ tay' },
  { id: 'sb_laugh', effectId: 'laugh', emoji: '😂', label: 'Cười giòn' },
  { id: 'sb_drumroll', effectId: 'drumroll', emoji: '🥁', label: 'Hồi hộp' },
  { id: 'sb_fanfare', effectId: 'fanfare', emoji: '🎉', label: 'Pháo hoa' },
  { id: 'sb_plead', effectId: 'gasp', emoji: '😲', label: 'Hết hồn' },
  { id: 'sb_wow', effectId: 'wow_chime', emoji: '🌟', label: 'Đỉnh Quá!' },
  { id: 'sb_oops', effectId: 'oops_slide', emoji: '😱', label: 'Ối Giời Ơi!' },
  { id: 'sb_bloom', effectId: 'heart_bloom', emoji: '💖', label: 'Yêu Quá Đi!' },
] as const;

const QUICK_WHEEL_REACTIONS: readonly ReactionEmoji[] = ['❤️', '😘', '🔥', '😂', '🎉', '😭'];

type WheelTab = 'phrases' | 'soundboard';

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
  const [activeTab, setActiveTab] = useState<WheelTab>('phrases');
  const [justSent, setJustSent] = useState(false);
  const [lastPlayedSfxId, setLastPlayedSfxId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const sentTimerRef = useRef<number | null>(null);
  const sfxTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (sentTimerRef.current !== null) {
        window.clearTimeout(sentTimerRef.current);
      }
      if (sfxTimerRef.current !== null) {
        window.clearTimeout(sfxTimerRef.current);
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
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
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

  const handlePlaySoundboard = (btn: WheelSoundboardButton) => {
    if (disabled) return;
    playSoundboardEffect(btn.effectId);
    triggerHaptic('light');
    setLastPlayedSfxId(btn.id);
    if (sfxTimerRef.current !== null) {
      window.clearTimeout(sfxTimerRef.current);
    }
    sfxTimerRef.current = window.setTimeout(() => {
      setLastPlayedSfxId(null);
      sfxTimerRef.current = null;
    }, 650);
  };

  const positionClass = `${direction === 'up' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'} ${
    align === 'left' ? 'left-0' : 'right-0'
  }`;

  return (
    <div ref={containerRef} className={`relative inline-flex ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Mở bảng biểu cảm, nhắn nhanh và âm thanh cặp đôi"
        title="Biểu cảm, nhắn nhanh & âm thanh vui"
        data-couple-emote-trigger="true"
        className={`inline-flex items-center gap-1 rounded-full border font-extrabold transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 cursor-pointer select-none whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed ${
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
          aria-label="Bảng biểu cảm và âm thanh cặp đôi"
          data-couple-emote-popover="true"
          className={`absolute ${positionClass} z-[65] w-[276px] sm:w-[308px] max-w-[calc(100vw-20px)] rounded-2xl border border-rose-300/45 bg-[#1B1330] text-white shadow-2xl p-2 space-y-2`}
        >
          {/* Compact 2-Tab Header: Biểu Cảm vs Âm Thanh */}
          <div className="flex items-center justify-between gap-1.5 pb-1.5 border-b border-white/10">
            <div
              role="tablist"
              aria-label="Chuyển đổi giữa biểu cảm và bảng âm thanh"
              className="flex items-center gap-1 bg-white/5 rounded-xl p-0.5 flex-1 min-w-0"
            >
              <button
                type="button"
                role="tab"
                onClick={() => setActiveTab('phrases')}
                aria-selected={activeTab === 'phrases'}
                aria-label="Tab Biểu Cảm và nhắn nhanh"
                data-couple-emote-tab="phrases"
                className={`flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg text-[10.5px] font-extrabold transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 cursor-pointer ${
                  activeTab === 'phrases'
                    ? 'bg-rose-500 text-white shadow-xs'
                    : 'text-violet-200 hover:text-white'
                }`}
              >
                <span aria-hidden="true">💕</span>
                <span className="truncate">Biểu Cảm</span>
              </button>
              <button
                type="button"
                role="tab"
                onClick={() => setActiveTab('soundboard')}
                aria-selected={activeTab === 'soundboard'}
                aria-label="Tab Âm Thanh vui nhộn"
                data-couple-emote-tab="soundboard"
                className={`flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg text-[10.5px] font-extrabold transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 cursor-pointer ${
                  activeTab === 'soundboard'
                    ? 'bg-amber-500 text-slate-950 shadow-xs'
                    : 'text-violet-200 hover:text-white'
                }`}
              >
                <span aria-hidden="true">🔊</span>
                <span className="truncate">Âm Thanh</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                triggerRef.current?.focus();
              }}
              aria-label="Đóng bảng biểu cảm"
              className="p-1 rounded-lg text-violet-200 hover:bg-white/10 hover:text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {activeTab === 'phrases' ? (
            <div role="tabpanel" aria-label="Danh sách biểu cảm và câu nhắn nhanh" className="space-y-2">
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
                      className="flex-1 py-1 rounded-lg text-base leading-none hover:bg-white/15 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 transition cursor-pointer"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              )}

              {/* 6 Cute Vietnamese Couple Phrases */}
              <div className="grid grid-cols-2 gap-1.5 max-h-[min(195px,calc(100dvh-130px))] overflow-y-auto">
                {COUPLE_QUICK_PHRASES.map((phrase) => (
                  <button
                    key={phrase.id}
                    type="button"
                    onClick={() => handlePickPhrase(phrase)}
                    aria-label={`Gửi câu nhắn nhanh: ${phrase.text}`}
                    data-couple-phrase-id={phrase.id}
                    className="text-left px-2.5 py-1.5 rounded-xl bg-white/8 hover:bg-rose-500/30 border border-white/10 hover:border-rose-300/60 text-[11px] font-bold text-rose-50 leading-snug transition active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 cursor-pointer"
                  >
                    {phrase.text}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div
              role="tabpanel"
              aria-label="Bảng hiệu ứng âm thanh nhanh"
              data-couple-soundboard-panel="true"
              className="grid grid-cols-3 gap-1 max-h-[min(210px,calc(100dvh-120px))] overflow-y-auto"
            >
              {WHEEL_SOUNDBOARD_BUTTONS.map((btn) => {
                const playing = lastPlayedSfxId === btn.id;
                return (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => handlePlaySoundboard(btn)}
                    aria-label={`Phát hiệu ứng âm thanh: ${btn.label}`}
                    aria-pressed={playing}
                    title={`Phát hiệu ứng ${btn.label}`}
                    data-wheel-sfx-id={btn.effectId}
                    className={`flex flex-col items-center justify-center gap-0.5 px-1.5 py-1.5 rounded-xl border text-center text-[10px] font-extrabold transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 cursor-pointer min-w-0 ${
                      playing
                        ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-sm scale-[1.02]'
                        : 'bg-white/8 hover:bg-amber-500/25 border-white/12 hover:border-amber-300/60 text-amber-50'
                    }`}
                  >
                    <span aria-hidden="true" className="text-sm leading-none shrink-0">
                      {btn.emoji}
                    </span>
                    <span className="truncate max-w-full leading-tight">{btn.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
