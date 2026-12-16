import { useEffect, useMemo, useRef, useState } from 'react';
import { COUPLE_GAMES, type GameId } from '@couple-games/shared';
import { Gamepad2, Sparkles, X } from 'lucide-react';
import {
  COUPLE_FORTUNE_SLIPS,
  FORTUNE_REWARD_TREATS,
  FORTUNE_REWARD_XP,
  drawTodayFortune,
  useDailyFortune,
  type FortuneTier,
} from '../utils/fortuneStore';
import { soundManager, triggerHaptic } from '../utils/sound';

export interface CoupleFortuneModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectGame?: (gameId: GameId) => void;
  isDark?: boolean;
}

const TIER_STYLES: Record<
  FortuneTier,
  { badgeClass: string; badgeEmoji: string; sealBorder: string }
> = {
  dai_cat: {
    badgeClass: 'bg-gradient-to-r from-amber-500 via-rose-600 to-red-600 text-amber-50 border-amber-300',
    badgeEmoji: '🌟',
    sealBorder: '#F59E0B',
  },
  thuong_cat: {
    badgeClass: 'bg-gradient-to-r from-rose-600 to-pink-600 text-rose-50 border-rose-300',
    badgeEmoji: '💖',
    sealBorder: '#E11D48',
  },
  trung_cat: {
    badgeClass: 'bg-gradient-to-r from-emerald-600 to-teal-600 text-emerald-50 border-emerald-300',
    badgeEmoji: '🍀',
    sealBorder: '#059669',
  },
};

function FortuneTubeIllustration({ shaking }: { shaking: boolean }) {
  return (
    <div className={`relative mx-auto w-28 h-28 sm:w-32 sm:h-32 select-none transition-transform duration-150 ${shaking ? '-rotate-6 scale-105' : 'rotate-0'}`}>
      <svg viewBox="0 0 140 140" className="w-full h-full drop-shadow-md" aria-hidden="true">
        <defs>
          <linearGradient id="ft-tube-red" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#DC2626" />
            <stop offset="55%" stopColor="#991B1B" />
            <stop offset="100%" stopColor="#450A0A" />
          </linearGradient>
          <linearGradient id="ft-gold" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#FDE68A" />
            <stop offset="50%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#FEF08A" />
          </linearGradient>
        </defs>

        {/* Soft festive aura circle */}
        <circle cx="70" cy="74" r="56" fill="#FDE68A" fillOpacity="0.22" />
        <circle cx="70" cy="74" r="46" fill="#DC2626" fillOpacity="0.12" stroke="#F59E0B" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="4 4" />

        {/* Protruding Bamboo Fortune Sticks */}
        <g transform={shaking ? 'translate(0 -6) rotate(4 70 50)' : 'translate(0 0)'}>
          <rect x="52" y="14" width="7" height="44" rx="3" transform="rotate(-14 55 46)" fill="#FDE68A" stroke="#B45309" strokeWidth="1.2" />
          <rect x="61" y="10" width="7" height="46" rx="3" transform="rotate(-5 64 46)" fill="#FEF3C7" stroke="#B45309" strokeWidth="1.2" />
          <rect x="70" y="8" width="8" height="48" rx="3.5" fill="#F59E0B" stroke="#78350F" strokeWidth="1.3" />
          <rect x="80" y="13" width="7" height="44" rx="3" transform="rotate(9 83 46)" fill="#FDE68A" stroke="#B45309" strokeWidth="1.2" />
          <rect x="88" y="18" width="6.5" height="40" rx="3" transform="rotate(18 91 46)" fill="#FEF3C7" stroke="#B45309" strokeWidth="1.2" />
          {/* Crimson tip mark on center lucky stick */}
          <rect x="70" y="8" width="8" height="10" rx="3" fill="#DC2626" />
        </g>

        {/* Rim of Fortune Tube */}
        <ellipse cx="70" cy="52" rx="32" ry="9" fill="#7F1D1D" stroke="url(#ft-gold)" strokeWidth="2.8" />
        <ellipse cx="70" cy="52" rx="25" ry="5.5" fill="#450A0A" />

        {/* Lacquered Crimson Cylinder Body */}
        <path
          d="M38 52 L42 114 C42 122 98 122 98 114 L102 52 C102 60 38 60 38 52 Z"
          fill="url(#ft-tube-red)"
          stroke="url(#ft-gold)"
          strokeWidth="2.4"
        />

        {/* Gold Decorative Bands */}
        <path d="M40 68 Q70 76 100 68" fill="none" stroke="url(#ft-gold)" strokeWidth="2.2" />
        <path d="M42 104 Q70 112 98 104" fill="none" stroke="url(#ft-gold)" strokeWidth="2.2" />

        {/* Center Diamond Gold Medallion + Heart */}
        <g transform="translate(70 86)">
          <polygon points="0,-16 16,0 0,16 -16,0" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="2" />
          <path
            d="M0 7 C-8 1 -8 -5 -3 -6 C-1 -6.5 0 -4.5 0 -3.5 C0 -4.5 1 -6.5 3 -6 C8 -5 8 1 0 7 Z"
            fill="#DC2626"
          />
        </g>

        {/* Festive Golden Stars */}
        <polygon points="24,36 26,41 31,41 27,44 28.5,49 24,46 19.5,49 21,44 17,41 22,41" fill="#FACC15" />
        <polygon points="116,32 117.8,36.2 122,36.2 118.5,38.8 119.8,43 116,40.4 112.2,43 113.5,38.8 110,36.2 114.2,36.2" fill="#FDE047" />
        <circle cx="118" cy="96" r="3" fill="#FDA4AF" />
        <circle cx="22" cy="92" r="2.6" fill="#FDE68A" />
      </svg>
    </div>
  );
}

export function CoupleFortuneModal({
  isOpen,
  onClose,
  onSelectGame,
  isDark = false,
}: CoupleFortuneModalProps) {
  const fortune = useDailyFortune();
  const [isShaking, setIsShaking] = useState(false);
  const [rewardToast, setRewardToast] = useState<string | null>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const luckyGame = useMemo(() => {
    if (!fortune.todaySlip) return null;
    return COUPLE_GAMES.find((g) => g.id === fortune.todaySlip?.luckyGameId) ?? null;
  }, [fortune.todaySlip]);

  if (!isOpen) return null;

  const handleDrawFortune = () => {
    if (isShaking || fortune.hasDrawnToday) return;
    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const completeDraw = () => {
      const result = drawTodayFortune();
      setIsShaking(false);
      shakeTimerRef.current = null;

      if (result.drawn) {
        soundManager.playWin();
        triggerHaptic('success');
        setRewardToast(
          `✨ Đã nhận +${result.xpAwarded} Love XP · +${result.treatsAwarded} 🍪 Bánh Quy Thú Cưng!`,
        );
        if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = window.setTimeout(() => {
          setRewardToast(null);
          toastTimerRef.current = null;
        }, 4200);
      }
    };

    soundManager.playDice();
    triggerHaptic('light');

    if (reducedMotion) {
      completeDraw();
      return;
    }

    setIsShaking(true);
    shakeTimerRef.current = window.setTimeout(completeDraw, 340);
  };

  const handlePlayLuckyGame = () => {
    if (!fortune.todaySlip || !onSelectGame) return;
    soundManager.playCard();
    triggerHaptic('light');
    const gameId = fortune.todaySlip.luckyGameId;
    onClose();
    onSelectGame(gameId);
  };

  const shellClass = isDark
    ? 'bg-slate-900 border-amber-400/50 text-slate-50'
    : 'bg-[#FFFDF8] border-rose-300 text-[#2D1B2E]';
  const mutedTextClass = isDark ? 'text-slate-300' : 'text-slate-600';
  const slip = fortune.todaySlip;
  const tierMeta = slip ? TIER_STYLES[slip.tier] : null;

  return (
    <div
      className="fixed inset-0 z-[76] flex items-center justify-center bg-slate-950/75 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Gieo Quẻ Tình Duyên Hôm Nay"
      data-fortune-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full max-w-2xl max-h-[92dvh] rounded-3xl border-2 shadow-2xl flex flex-col overflow-hidden ${shellClass}`}
      >
        {/* Festive Crimson-Gold Header */}
        <div
          className={`shrink-0 px-4 py-2.5 sm:py-3 [@media(max-height:500px)]:py-2 border-b flex items-center justify-between gap-2 ${
            isDark
              ? 'border-amber-400/25 bg-gradient-to-r from-red-950/90 via-rose-950/85 to-amber-950/80'
              : 'border-amber-200 bg-gradient-to-r from-rose-50 via-amber-50 to-red-50'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-red-600 to-amber-500 text-white flex items-center justify-center shadow-sm shrink-0 text-base">
              🏮
            </span>
            <div className="min-w-0">
              <h2 className="font-black text-sm sm:text-base truncate leading-tight">
                Gieo Quẻ Tình Duyên · Lộc Đôi Hôm Nay
              </h2>
              <p className={`text-[11px] font-semibold truncate ${mutedTextClass}`}>
                Ngày {fortune.todayKey} · Mỗi ngày 1 quẻ thơ nhận +{FORTUNE_REWARD_XP} Love XP &amp; +
                {FORTUNE_REWARD_TREATS} 🍪
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng Gieo Quẻ"
            className={`p-1.5 rounded-xl border transition cursor-pointer shrink-0 ${
              isDark
                ? 'bg-slate-800 hover:bg-slate-700 border-white/15 text-slate-200'
                : 'bg-white hover:bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 [@media(max-height:500px)]:p-2.5 space-y-2.5 sm:space-y-3">
          {rewardToast && (
            <div
              role="status"
              data-fortune-reward-toast="true"
              className="rounded-2xl px-3.5 py-2 bg-gradient-to-r from-amber-500 via-rose-500 to-pink-600 text-white text-xs sm:text-sm font-extrabold text-center shadow-md"
            >
              {rewardToast}
            </div>
          )}

          {!fortune.hasDrawnToday || !slip || !tierMeta ? (
            /* Pre-Draw Festive Fortune Tube View */
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-6 py-2 sm:py-4">
              <div className="shrink-0">
                <FortuneTubeIllustration shaking={isShaking} />
              </div>

              <div className="flex-1 text-center sm:text-left space-y-2.5 max-w-sm">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/45 text-[11px] font-extrabold">
                  <Sparkles className={`w-3.5 h-3.5 shrink-0 ${isDark ? 'text-amber-300' : 'text-amber-600'}`} />
                  <span className={isDark ? 'text-amber-200' : 'text-amber-800'}>
                    {COUPLE_FORTUNE_SLIPS.length} Quẻ Thơ Tình Duyên · Lần gieo #{fortune.totalDraws + 1}
                  </span>
                </div>

                <h3 className="font-black text-lg sm:text-xl leading-snug">
                  Lắc ống xăm mở vận may cho hai đứa hôm nay!
                </h3>

                <p className={`text-xs sm:text-sm leading-relaxed font-medium ${mutedTextClass}`}>
                  Rút ngay 1 lá quẻ tình duyên kèm lời nhắn hẹn hò ngọt ngào, màu sắc may mắn,
                  tựa game hợp rơ nhất hôm nay và quà tặng{' '}
                  <strong className={isDark ? 'text-amber-300' : 'text-rose-700'}>
                    +{FORTUNE_REWARD_XP} Love XP &amp; +{FORTUNE_REWARD_TREATS} 🍪
                  </strong>
                  !
                </p>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={handleDrawFortune}
                    disabled={isShaking}
                    aria-label="Lắc ống gieo quẻ tình duyên hôm nay"
                    data-fortune-draw="true"
                    className="arcade-btn-3d w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 text-white font-black text-xs sm:text-sm border border-amber-200/70 shadow-lg cursor-pointer disabled:opacity-75"
                  >
                    <span aria-hidden="true" className="text-base leading-none">
                      🏮
                    </span>
                    <span>
                      {isShaking ? 'Đang lắc ống gieo quẻ...' : 'Lắc Ống Gieo Quẻ Hôm Nay'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Drawn Ornate Vietnamese Vertical-Scroll Fortune Slip */
            <div
              data-fortune-slip={slip.id}
              className="grid sm:grid-cols-12 gap-3 items-stretch"
            >
              {/* Left Scroll Card — Poetic Slip */}
              <div className="sm:col-span-6 rounded-2xl p-3.5 sm:p-4 bg-[#FFF9EB] text-[#3B1518] border-2 border-amber-400 shadow-inner relative overflow-hidden flex flex-col justify-between gap-2.5">
                {/* Inner classic crimson scroll frame */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-1.5 rounded-xl border border-red-600/30"
                />

                <div className="relative z-10 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-red-800">
                    Quẻ Số #{String(slip.number).padStart(2, '0')}/{COUPLE_FORTUNE_SLIPS.length}
                  </span>
                  <span
                    data-fortune-tier={slip.tier}
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black border shadow-xs ${tierMeta.badgeClass}`}
                  >
                    <span aria-hidden="true">{tierMeta.badgeEmoji}</span>
                    <span>{slip.tierLabel}</span>
                  </span>
                </div>

                <div className="relative z-10 text-center space-y-1.5 py-1">
                  <div className="text-2xl sm:text-3xl leading-none" aria-hidden="true">
                    {slip.emoji}
                  </div>
                  <h3 className="font-black text-base sm:text-lg text-red-900 leading-tight">
                    {slip.title}
                  </h3>
                  <p className="text-xs sm:text-[13px] font-bold italic text-[#6B212A] whitespace-pre-line leading-relaxed px-2 py-1.5 rounded-xl bg-amber-100/75 border border-amber-300/70">
                    “{slip.verse}”
                  </p>
                </div>

                <div className="relative z-10 flex items-center justify-between gap-2 text-[10.5px] font-extrabold text-amber-900 pt-0.5">
                  <span>✨ Tổng đã gieo: {fortune.totalDraws} quẻ</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                    ✓ +{FORTUNE_REWARD_XP} XP · +{FORTUNE_REWARD_TREATS} 🍪
                  </span>
                </div>
              </div>

              {/* Right Column — Advice, Lucky Color & 1-Tap Lucky Game CTA */}
              <div className="sm:col-span-6 flex flex-col justify-between gap-2.5">
                <div
                  className={`rounded-2xl p-3 border space-y-1.5 ${
                    isDark
                      ? 'bg-slate-800/90 border-white/12'
                      : 'bg-rose-50/75 border-rose-200/80'
                  }`}
                >
                  <div className="text-[11px] font-black uppercase tracking-wider flex items-center gap-1">
                    <span aria-hidden="true">💌</span>
                    <span className={isDark ? 'text-rose-300' : 'text-rose-700'}>
                      Lời Nhắn Hẹn Hò Hôm Nay
                    </span>
                  </div>
                  <p className={`text-xs sm:text-[13px] font-semibold leading-relaxed ${isDark ? 'text-slate-100' : 'text-[#2D1B2E]'}`}>
                    {slip.advice}
                  </p>
                </div>

                <div
                  className={`rounded-2xl px-3 py-2 border flex items-center justify-between gap-2 ${
                    isDark
                      ? 'bg-slate-800/90 border-white/12'
                      : 'bg-amber-50/70 border-amber-200/80'
                  }`}
                >
                  <span className={`text-[11px] font-extrabold ${mutedTextClass}`}>
                    🎨 Màu May Mắn Hôm Nay
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-black">
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-white shadow-xs shrink-0"
                      style={{ backgroundColor: slip.luckyColorHex }}
                    />
                    <span>{slip.luckyColor}</span>
                  </span>
                </div>

                {/* Recommended Lucky Game Launch Box */}
                <div
                  className={`rounded-2xl p-3 border-2 space-y-2 ${
                    isDark
                      ? 'bg-gradient-to-br from-rose-950/70 to-amber-950/60 border-amber-400/45'
                      : 'bg-gradient-to-br from-rose-50 to-amber-50 border-amber-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[10.5px] font-black uppercase tracking-wider ${isDark ? 'text-amber-300' : 'text-amber-800'}`}>
                      🎯 Trò Hợp Vận Hôm Nay
                    </span>
                    {luckyGame && (
                      <span className={`text-xs font-black truncate ${isDark ? 'text-amber-100' : 'text-[#2D1B2E]'}`}>
                        {luckyGame.emoji} {luckyGame.name}
                      </span>
                    )}
                  </div>

                  {onSelectGame && (
                    <button
                      type="button"
                      onClick={handlePlayLuckyGame}
                      aria-label={
                        luckyGame
                          ? `Chơi trò may mắn hôm nay: ${luckyGame.name}`
                          : 'Chơi trò may mắn hôm nay'
                      }
                      data-fortune-play-lucky="true"
                      className="arcade-btn-3d w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-rose-600 via-pink-600 to-amber-500 text-white font-black text-xs sm:text-sm shadow-md cursor-pointer"
                    >
                      <Gamepad2 className="w-4 h-4 shrink-0" />
                      <span>🎮 Chơi Trò May Mắn Hôm Nay</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
