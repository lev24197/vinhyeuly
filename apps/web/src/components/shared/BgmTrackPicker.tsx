import { useEffect, useState } from 'react';
import {
  BGM_TRACK_CHANGE_EVENT,
  BGM_TRACK_STORAGE_KEY,
  getBgmTrack,
  setBgmTrack,
  type BgmTrackId,
} from '../../utils/sound';

export const BGM_TRACK_ORDER: readonly BgmTrackId[] = [
  'sakura',
  'piano',
  'cafe',
  'dalat',
  'phuquoc',
  'tokyo',
];

export interface BgmTrackMeta {
  id: BgmTrackId;
  emoji: string;
  label: string;
  shortLabel: string;
  description: string;
}

export const BGM_TRACK_META: Record<BgmTrackId, BgmTrackMeta> = {
  sakura: {
    id: 'sakura',
    emoji: '🌸',
    label: 'Lo-Fi Sakura',
    shortLabel: 'Sakura',
    description: 'Nhạc Lo-Fi nhẹ nhàng ấm áp',
  },
  piano: {
    id: 'piano',
    emoji: '🎹',
    label: 'Piano Đêm',
    shortLabel: 'Piano',
    description: 'Giai điệu piano êm dịu ban đêm',
  },
  cafe: {
    id: 'cafe',
    emoji: '☕',
    label: 'Quán Café',
    shortLabel: 'Café',
    description: 'Hợp âm Rhodes thư giãn kiểu quán cà phê',
  },
  dalat: {
    id: 'dalat',
    emoji: '🌙',
    label: 'Đêm Đà Lạt',
    shortLabel: 'Đà Lạt',
    description: 'Hợp âm Rhodes Em9 mộng mơ giữa đêm Đà Lạt se lạnh',
  },
  phuquoc: {
    id: 'phuquoc',
    emoji: '🌊',
    label: 'Biển Đêm Phú Quốc',
    shortLabel: 'Phú Quốc',
    description: 'Hợp âm Rhodes Fmaj9 êm dịu hòa tiếng sóng biển đêm Phú Quốc',
  },
  tokyo: {
    id: 'tokyo',
    emoji: '🌃',
    label: 'Đêm Tokyo',
    shortLabel: 'Tokyo',
    description: 'Hợp âm Rhodes City-Pop êm ái giữa phố đêm Tokyo',
  },
};

const TRACK_PILL_CLASSES: Record<BgmTrackId, string> = {
  sakura:
    'bg-gradient-to-r from-rose-500/95 to-pink-600/95 text-white border-rose-300/60 shadow-sm shadow-rose-500/20',
  piano:
    'bg-gradient-to-r from-indigo-600/95 to-violet-600/95 text-white border-indigo-300/60 shadow-sm shadow-indigo-500/20',
  cafe: 'bg-gradient-to-r from-amber-600/95 to-orange-700/95 text-white border-amber-300/60 shadow-sm shadow-amber-500/20',
  dalat:
    'bg-gradient-to-r from-teal-600/95 to-indigo-700/95 text-white border-teal-300/60 shadow-sm shadow-teal-500/20',
  phuquoc:
    'bg-gradient-to-r from-cyan-600/95 to-blue-700/95 text-white border-cyan-300/60 shadow-sm shadow-cyan-500/20',
  tokyo:
    'bg-gradient-to-r from-violet-600/95 to-fuchsia-600/95 text-white border-fuchsia-300/60 shadow-sm shadow-fuchsia-500/20',
};

function isValidTrack(value: unknown): value is BgmTrackId {
  return (
    value === 'sakura' ||
    value === 'piano' ||
    value === 'cafe' ||
    value === 'dalat' ||
    value === 'phuquoc' ||
    value === 'tokyo'
  );
}

export function getNextBgmTrack(current: BgmTrackId): BgmTrackId {
  const idx = BGM_TRACK_ORDER.indexOf(current);
  return BGM_TRACK_ORDER[(idx + 1) % BGM_TRACK_ORDER.length];
}

export function useBgmTrack(): readonly [BgmTrackId, (next: BgmTrackId) => void] {
  const [track, setTrackState] = useState<BgmTrackId>(() => getBgmTrack());

  useEffect(() => {
    const handleCustom = (event: Event) => {
      const detail = (event as CustomEvent<BgmTrackId>).detail;
      if (isValidTrack(detail)) {
        setTrackState(detail);
      } else {
        setTrackState(getBgmTrack());
      }
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === BGM_TRACK_STORAGE_KEY) {
        setTrackState(getBgmTrack());
      }
    };

    window.addEventListener(BGM_TRACK_CHANGE_EVENT, handleCustom);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(BGM_TRACK_CHANGE_EVENT, handleCustom);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const update = (next: BgmTrackId) => {
    setTrackState(next);
    setBgmTrack(next);
  };

  return [track, update] as const;
}

export interface BgmTrackPickerProps {
  compact?: boolean;
  className?: string;
  onChange?: (track: BgmTrackId) => void;
}

export function BgmTrackPicker({
  compact = false,
  className = '',
  onChange,
}: BgmTrackPickerProps) {
  const [track, setTrack] = useBgmTrack();
  const meta = BGM_TRACK_META[track];
  const nextTrack = getNextBgmTrack(track);
  const nextMeta = BGM_TRACK_META[nextTrack];

  const handleCycle = () => {
    setTrack(nextTrack);
    onChange?.(nextTrack);
  };

  const titleText = `Nhạc nền: ${meta.label} (${meta.description}) — nhấn để đổi sang ${nextMeta.label}`;

  return (
    <button
      type="button"
      onClick={handleCycle}
      title={titleText}
      aria-label={titleText}
      data-bgm-track={track}
      className={`inline-flex items-center gap-1 rounded-full border font-extrabold transition-all active:scale-95 cursor-pointer select-none whitespace-nowrap ${
        compact ? 'px-2 py-0.5 text-[10px] leading-tight' : 'px-2.5 py-1 text-[11px] leading-tight'
      } ${TRACK_PILL_CLASSES[track]} ${className}`}
    >
      <span aria-hidden="true" className="leading-none">
        {meta.emoji}
      </span>
      <span>{compact ? meta.shortLabel : meta.label}</span>
    </button>
  );
}
