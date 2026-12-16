import { useId } from 'react';

export type PlayingCardSuitInput =
  | 'spades'
  | 'clubs'
  | 'diamonds'
  | 'hearts'
  | 'S'
  | 'C'
  | 'D'
  | 'H'
  | '♠'
  | '♣'
  | '♦'
  | '♥';

export interface PlayingCardV3Props {
  rank: string;
  suit: PlayingCardSuitInput;
  faceDown?: boolean;
  selected?: boolean;
  disabled?: boolean;
  highlighted?: boolean;
  badge?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  animateFrom?: 'top' | 'bottom' | 'none';
  onClick?: () => void;
  className?: string;
}

type CanonicalSuit = 'spades' | 'clubs' | 'diamonds' | 'hearts';

function normalizeSuit(suit: PlayingCardSuitInput): CanonicalSuit {
  switch (suit) {
    case 'spades':
    case 'S':
    case '♠':
      return 'spades';
    case 'clubs':
    case 'C':
    case '♣':
      return 'clubs';
    case 'diamonds':
    case 'D':
    case '♦':
      return 'diamonds';
    case 'hearts':
    case 'H':
    case '♥':
      return 'hearts';
  }
}

const SUIT_VI_LABELS: Record<CanonicalSuit, string> = {
  spades: 'Bích',
  clubs: 'Chuồn',
  diamonds: 'Rô',
  hearts: 'Cơ',
};

function formatVietnameseCardAriaLabel(
  rank: string,
  suit: CanonicalSuit,
  faceDown: boolean,
  badge?: string,
): string {
  if (faceDown) return 'Lá bài úp';
  const trimmed = rank.trim();
  const upper = trimmed.toUpperCase();
  if (upper === 'JOKER' || upper === 'JK') {
    return badge ? `Bài Joker (${badge})` : 'Bài Joker';
  }
  const rankVi = upper === 'A' ? 'Át' : trimmed;
  const base = `${rankVi} ${SUIT_VI_LABELS[suit]}`;
  return badge ? `${base} (${badge})` : base;
}

function SuitSvg({ suit, className = '' }: { suit: CanonicalSuit; className?: string }) {
  if (suit === 'spades') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <path
          d="M16 2.8C10.8 9.5 4.2 14 4.2 19.3c0 3.5 2.8 6.1 6.1 6.1 2 0 3.7-.9 4.6-2.3-.2 2.4-1.2 4.5-3.1 6.2h8.4c-1.9-1.7-2.9-3.8-3.1-6.2.9 1.4 2.6 2.3 4.6 2.3 3.3 0 6.1-2.6 6.1-6.1C27.8 14 21.2 9.5 16 2.8z"
          fill="currentColor"
        />
      </svg>
    );
  }
  if (suit === 'hearts') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <path
          d="M16 28.6C14.8 27.6 4.2 19.6 4.2 11.7c0-4.1 3.2-7.1 7-7.1 2.3 0 4.2 1.1 4.8 2.9.6-1.8 2.5-2.9 4.8-2.9 3.8 0 7 3 7 7.1 0 7.9-10.6 15.9-11.8 16.9z"
          fill="currentColor"
        />
      </svg>
    );
  }
  if (suit === 'diamonds') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <path d="M16 2.2L27.2 16 16 29.8 4.8 16 16 2.2z" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="16" cy="9.4" r="5.5" fill="currentColor" />
      <circle cx="9.4" cy="18.3" r="5.3" fill="currentColor" />
      <circle cx="22.6" cy="18.3" r="5.3" fill="currentColor" />
      <path d="M15.1 16.8h1.8l3.4 12.6h-8.6l3.4-12.6z" fill="currentColor" />
    </svg>
  );
}

function CourtEmblemSvg({
  rankUpper,
  suit,
  isRed,
}: {
  rankUpper: string;
  suit: CanonicalSuit;
  isRed: boolean;
}) {
  const accent = isRed ? '#DC2626' : '#1E1B4B';
  const gold = '#D97706';

  if (rankUpper === 'K') {
    return (
      <svg viewBox="0 0 64 72" className="w-full h-full" aria-hidden="true">
        <rect x="6" y="6" width="52" height="60" rx="8" fill={isRed ? '#FFF1F2' : '#F1F5F9'} stroke="#EAB308" strokeWidth="1.6" />
        {/* Sovereign Royal Crown */}
        <path
          d="M14 40L18 22l9 8 5-12 5 12 9-8 4 18H14z"
          fill={gold}
          stroke="#92400E"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <rect x="15" y="42" width="34" height="5" rx="2.5" fill="#B45309" />
        <circle cx="32" cy="15" r="2.8" fill={accent} />
        <circle cx="18" cy="19" r="2.2" fill="#FDE047" />
        <circle cx="46" cy="19" r="2.2" fill="#FDE047" />
        {/* Royal scepter diamond */}
        <path d="M32 51l6 6-6 6-6-6 6-6z" fill={accent} opacity="0.88" />
      </svg>
    );
  }

  if (rankUpper === 'Q') {
    return (
      <svg viewBox="0 0 64 72" className="w-full h-full" aria-hidden="true">
        <rect x="6" y="6" width="52" height="60" rx="8" fill={isRed ? '#FFF1F2' : '#F5F3FF'} stroke="#F59E0B" strokeWidth="1.6" />
        {/* Queen Rose Tiara */}
        <path
          d="M16 38c3-11 9-17 16-20 7 3 13 9 16 20H16z"
          fill="none"
          stroke={gold}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path d="M20 38l5-11 7 6 7-6 5 11H20z" fill="#FBBF24" />
        <circle cx="32" cy="17" r="3.2" fill="#F43F5E" />
        {/* Ornate rose bloom */}
        <circle cx="32" cy="52" r="7.5" fill={accent} opacity="0.9" />
        <circle cx="32" cy="52" r="3.6" fill="#FDE68A" />
      </svg>
    );
  }

  if (rankUpper === 'J') {
    return (
      <svg viewBox="0 0 64 72" className="w-full h-full" aria-hidden="true">
        <rect x="6" y="6" width="52" height="60" rx="8" fill={isRed ? '#FFF7ED' : '#F1F5F9'} stroke="#D97706" strokeWidth="1.6" />
        {/* Knight Crest & Shield */}
        <path
          d="M32 14l15 7v14c0 11-6.5 19-15 23-8.5-4-15-12-15-23V21l15-7z"
          fill={accent}
          opacity="0.92"
          stroke={gold}
          strokeWidth="2"
        />
        <path d="M32 22v26M23 32h18" stroke="#FEF08A" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
    );
  }

  // Ornate Ace Medallion
  return (
    <div className="relative flex items-center justify-center w-full h-full">
      <svg viewBox="0 0 64 64" className="absolute inset-0 w-full h-full opacity-35" aria-hidden="true">
        <circle cx="32" cy="32" r="24" fill="none" stroke={gold} strokeWidth="1.5" strokeDasharray="3 2.5" />
        <polygon points="32,6 37,26 58,32 37,38 32,58 27,38 6,32 27,26" fill={gold} opacity="0.22" />
      </svg>
      <SuitSvg suit={suit} className="relative z-10 w-[58%] h-[58%]" />
    </div>
  );
}

const SIZE_CLASSES: Record<
  NonNullable<PlayingCardV3Props['size']>,
  {
    card: string;
    rankText: string;
    cornerSuit: string;
    centerBox: string;
  }
> = {
  xs: {
    card: 'w-9 h-[52px] [@media(min-height:520px)]:w-11 [@media(min-height:520px)]:h-16 rounded-md',
    rankText: 'text-[10px] [@media(min-height:520px)]:text-xs leading-none',
    cornerSuit: 'w-2.5 h-2.5 [@media(min-height:520px)]:w-3 [@media(min-height:520px)]:h-3',
    centerBox: 'w-5 h-6 [@media(min-height:520px)]:w-7 [@media(min-height:520px)]:h-8',
  },
  sm: {
    card: 'w-11 h-16 [@media(min-height:520px)]:w-14 [@media(min-height:520px)]:h-20 rounded-lg',
    rankText: 'text-xs [@media(min-height:520px)]:text-sm leading-none',
    cornerSuit: 'w-3 h-3 [@media(min-height:520px)]:w-3.5 [@media(min-height:520px)]:h-3.5',
    centerBox: 'w-7 h-8 [@media(min-height:520px)]:w-9 [@media(min-height:520px)]:h-10',
  },
  md: {
    card: 'w-[54px] h-[78px] [@media(min-height:520px)]:w-[70px] [@media(min-height:520px)]:h-[100px] rounded-xl',
    rankText: 'text-sm [@media(min-height:520px)]:text-base leading-none',
    cornerSuit: 'w-3.5 h-3.5 [@media(min-height:520px)]:w-4 [@media(min-height:520px)]:h-4',
    centerBox: 'w-9 h-10 [@media(min-height:520px)]:w-12 [@media(min-height:520px)]:h-14',
  },
  lg: {
    card: 'w-16 h-[92px] [@media(min-height:520px)]:w-[86px] [@media(min-height:520px)]:h-[124px] rounded-xl',
    rankText: 'text-base [@media(min-height:520px)]:text-lg leading-none',
    cornerSuit: 'w-4 h-4 [@media(min-height:520px)]:w-4.5 [@media(min-height:520px)]:h-4.5',
    centerBox: 'w-11 h-12 [@media(min-height:520px)]:w-14 [@media(min-height:520px)]:h-16',
  },
};

export function PlayingCardV3({
  rank,
  suit,
  faceDown = false,
  selected = false,
  disabled = false,
  highlighted = false,
  badge,
  size = 'md',
  animateFrom = 'none',
  onClick,
  className = '',
}: PlayingCardV3Props) {
  const patternId = useId();
  const canonicalSuit = normalizeSuit(suit);
  const isRed = canonicalSuit === 'hearts' || canonicalSuit === 'diamonds';
  const rankUpper = rank.toUpperCase();
  const isCourtOrAce = rankUpper === 'A' || rankUpper === 'K' || rankUpper === 'Q' || rankUpper === 'J';
  const sz = SIZE_CLASSES[size];

  const interactiveClasses = onClick && !disabled
    ? 'cursor-pointer hover:-translate-y-1.5 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400'
    : '';

  const stateClasses = selected
    ? '-translate-y-2.5 ring-2 ring-amber-400 shadow-[0_10px_24px_rgba(245,158,11,0.38)]'
    : highlighted
      ? 'ring-2 ring-emerald-400 shadow-[0_8px_20px_rgba(16,185,129,0.34)] shimmer-foil'
      : 'shadow-[0_4px_12px_rgba(15,23,42,0.28)]';

  const disabledClasses = disabled ? 'opacity-50 grayscale-[25%] cursor-not-allowed' : '';

  const cardInner = faceDown ? (
    <div className="relative h-full w-full overflow-hidden rounded-[inherit] border border-amber-300/75 bg-gradient-to-br from-[#881337] via-[#BE123C] to-[#4C0519] p-[3px]">
      <svg viewBox="0 0 80 112" className="h-full w-full rounded-[inherit]" aria-hidden="true">
        <defs>
          <pattern id={patternId} width="16" height="16" patternUnits="userSpaceOnUse">
            <path
              d="M8 0L16 8L8 16L0 8Z"
              fill="none"
              stroke="#FDE68A"
              strokeOpacity="0.28"
              strokeWidth="0.8"
            />
            <circle cx="8" cy="8" r="1.4" fill="#FDA4AF" fillOpacity="0.45" />
          </pattern>
        </defs>
        <rect x="2" y="2" width="76" height="108" rx="6" fill={`url(#${patternId})`} stroke="#FDE68A" strokeWidth="1.2" />
        <polygon points="40,34 54,56 40,78 26,56" fill="#4C0519" stroke="#FBBF24" strokeWidth="1.4" />
        <path
          d="M40 64 C33 58 32 52 36 50 C38 49 40 51 40 52.5 C40 51 42 49 44 50 C48 52 47 58 40 64 Z"
          fill="#FDE68A"
        />
      </svg>
    </div>
  ) : (
    <div
      className={`relative h-full w-full overflow-hidden rounded-[inherit] border bg-gradient-to-br from-[#FFFDF9] via-[#FFF9F0] to-[#F3E9D8] ${
        selected ? 'border-amber-400' : 'border-amber-300/70'
      }`}
    >
      {/* Subtle gilded inner frame */}
      <div className="pointer-events-none absolute inset-[2px] rounded-[calc(inherit-2px)] border border-amber-500/20" />

      {/* Top-left rank & suit index */}
      <div
        className={`absolute left-1 top-0.5 flex flex-col items-center font-black tracking-tighter ${
          isRed ? 'text-[#DC2626]' : 'text-[#18181B]'
        }`}
      >
        <span className={sz.rankText}>{rank}</span>
        <SuitSvg suit={canonicalSuit} className={sz.cornerSuit} />
      </div>

      {/* Center illustration / suit emblem */}
      <div
        className={`absolute inset-0 flex items-center justify-center pointer-events-none ${
          isRed ? 'text-[#DC2626]' : 'text-[#18181B]'
        }`}
      >
        <div className={`${sz.centerBox} flex items-center justify-center`}>
          {isCourtOrAce ? (
            <CourtEmblemSvg rankUpper={rankUpper} suit={canonicalSuit} isRed={isRed} />
          ) : (
            <SuitSvg suit={canonicalSuit} className="w-[78%] h-[78%] drop-shadow-[0_1px_1px_rgba(0,0,0,0.08)]" />
          )}
        </div>
      </div>

      {/* Bottom-right mirrored index (hidden on xs to avoid crowding) */}
      {size !== 'xs' && (
        <div
          className={`absolute right-1 bottom-0.5 flex flex-col items-center rotate-180 font-black tracking-tighter ${
            isRed ? 'text-[#DC2626]' : 'text-[#18181B]'
          }`}
        >
          <span className={sz.rankText}>{rank}</span>
          <SuitSvg suit={canonicalSuit} className={sz.cornerSuit} />
        </div>
      )}

      {/* Optional top badge pill */}
      {badge && (
        <span className="absolute -top-0.5 right-0.5 z-10 rounded-bl-md rounded-tr-[inherit] bg-gradient-to-r from-amber-500 to-rose-500 px-1 py-0.5 text-[8px] font-black uppercase tracking-tight text-white shadow-xs">
          {badge}
        </span>
      )}
    </div>
  );

  const animClass =
    animateFrom === 'top'
      ? 'anim-card-from-top'
      : animateFrom === 'bottom'
        ? 'anim-card-from-bottom'
        : '';

  const sharedClass = `relative inline-flex shrink-0 select-none transition-all duration-150 ${sz.card} ${stateClasses} ${interactiveClasses} ${disabledClasses} ${animClass} ${className}`;
  const cardAriaLabel = formatVietnameseCardAriaLabel(rank, canonicalSuit, faceDown, badge);

  if (onClick) {
    return (
      <button
        type="button"
        onClick={disabled ? undefined : onClick}
        disabled={disabled}
        aria-pressed={selected}
        aria-label={cardAriaLabel}
        className={sharedClass}
      >
        {cardInner}
      </button>
    );
  }

  return (
    <div role="img" className={sharedClass} aria-label={cardAriaLabel}>
      {cardInner}
    </div>
  );
}
