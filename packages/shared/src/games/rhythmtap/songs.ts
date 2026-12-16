import type {
  RhythmGrade,
  RhythmLane,
  RhythmNote,
  RhythmSongId,
  RhythmSongMeta,
} from './types.js';

// Musical pitch table (Hz) — bright pentatonic & romantic pop tones
const NOTE_HZ = {
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
  B5: 987.77,
  C6: 1046.5,
  D6: 1174.66,
  E6: 1318.51,
} as const;

type PitchName = keyof typeof NOTE_HZ;

interface StepSpec {
  beatsFromPrev: number;
  lane: RhythmLane;
  pitch: PitchName;
}

// 1) 🌸 Vũ Điệu Anh Đào — 28 gentle melodic C-major pentatonic notes (108 BPM)
const SAKURA_PATTERN: readonly StepSpec[] = [
  { beatsFromPrev: 0, lane: 0, pitch: 'E5' },
  { beatsFromPrev: 1, lane: 1, pitch: 'G5' },
  { beatsFromPrev: 1, lane: 2, pitch: 'A5' },
  { beatsFromPrev: 1, lane: 1, pitch: 'G5' },
  { beatsFromPrev: 1, lane: 0, pitch: 'E5' },
  { beatsFromPrev: 1, lane: 1, pitch: 'D5' },
  { beatsFromPrev: 1, lane: 0, pitch: 'C5' },
  { beatsFromPrev: 1.5, lane: 2, pitch: 'E5' },
  { beatsFromPrev: 0.5, lane: 3, pitch: 'G5' },
  { beatsFromPrev: 1, lane: 2, pitch: 'A5' },
  { beatsFromPrev: 1, lane: 3, pitch: 'C6' },
  { beatsFromPrev: 1, lane: 2, pitch: 'A5' },
  { beatsFromPrev: 1, lane: 1, pitch: 'G5' },
  { beatsFromPrev: 1, lane: 0, pitch: 'E5' },
  { beatsFromPrev: 1.5, lane: 1, pitch: 'G5' },
  { beatsFromPrev: 0.5, lane: 2, pitch: 'A5' },
  { beatsFromPrev: 1, lane: 3, pitch: 'C6' },
  { beatsFromPrev: 1, lane: 2, pitch: 'A5' },
  { beatsFromPrev: 1, lane: 1, pitch: 'G5' },
  { beatsFromPrev: 1, lane: 2, pitch: 'A5' },
  { beatsFromPrev: 1, lane: 1, pitch: 'E5' },
  { beatsFromPrev: 1, lane: 0, pitch: 'D5' },
  { beatsFromPrev: 1.5, lane: 1, pitch: 'E5' },
  { beatsFromPrev: 0.5, lane: 2, pitch: 'G5' },
  { beatsFromPrev: 1, lane: 3, pitch: 'A5' },
  { beatsFromPrev: 1, lane: 2, pitch: 'G5' },
  { beatsFromPrev: 1, lane: 1, pitch: 'E5' },
  { beatsFromPrev: 1, lane: 3, pitch: 'C6' },
];

// 2) 🌙 Đêm Sao Lấp Lánh — 38 dreamy starlight arpeggio notes (126 BPM)
const STARLIGHT_PATTERN: readonly StepSpec[] = [
  { beatsFromPrev: 0, lane: 0, pitch: 'C5' },
  { beatsFromPrev: 0.75, lane: 1, pitch: 'E5' },
  { beatsFromPrev: 0.75, lane: 2, pitch: 'G5' },
  { beatsFromPrev: 1, lane: 3, pitch: 'B5' },
  { beatsFromPrev: 0.75, lane: 2, pitch: 'A5' },
  { beatsFromPrev: 0.75, lane: 1, pitch: 'G5' },
  { beatsFromPrev: 1, lane: 0, pitch: 'E5' },
  { beatsFromPrev: 1, lane: 1, pitch: 'D5' },
  { beatsFromPrev: 0.75, lane: 2, pitch: 'F5' },
  { beatsFromPrev: 0.75, lane: 3, pitch: 'A5' },
  { beatsFromPrev: 1, lane: 2, pitch: 'C6' },
  { beatsFromPrev: 0.75, lane: 1, pitch: 'A5' },
  { beatsFromPrev: 0.75, lane: 0, pitch: 'F5' },
  { beatsFromPrev: 1, lane: 1, pitch: 'G5' },
  { beatsFromPrev: 0.75, lane: 2, pitch: 'A5' },
  { beatsFromPrev: 0.75, lane: 3, pitch: 'C6' },
  { beatsFromPrev: 0.75, lane: 2, pitch: 'D6' },
  { beatsFromPrev: 0.75, lane: 3, pitch: 'E6' },
  { beatsFromPrev: 1, lane: 2, pitch: 'C6' },
  { beatsFromPrev: 1, lane: 1, pitch: 'A5' },
  { beatsFromPrev: 0.75, lane: 0, pitch: 'G5' },
  { beatsFromPrev: 0.75, lane: 1, pitch: 'E5' },
  { beatsFromPrev: 0.75, lane: 2, pitch: 'G5' },
  { beatsFromPrev: 0.75, lane: 3, pitch: 'C6' },
  { beatsFromPrev: 1, lane: 2, pitch: 'B5' },
  { beatsFromPrev: 0.75, lane: 1, pitch: 'A5' },
  { beatsFromPrev: 0.75, lane: 0, pitch: 'G5' },
  { beatsFromPrev: 1, lane: 1, pitch: 'F5' },
  { beatsFromPrev: 0.75, lane: 2, pitch: 'A5' },
  { beatsFromPrev: 0.75, lane: 3, pitch: 'C6' },
  { beatsFromPrev: 0.75, lane: 2, pitch: 'B5' },
  { beatsFromPrev: 0.75, lane: 1, pitch: 'G5' },
  { beatsFromPrev: 1, lane: 0, pitch: 'E5' },
  { beatsFromPrev: 0.75, lane: 1, pitch: 'G5' },
  { beatsFromPrev: 0.75, lane: 2, pitch: 'A5' },
  { beatsFromPrev: 0.75, lane: 3, pitch: 'C6' },
  { beatsFromPrev: 0.75, lane: 2, pitch: 'D6' },
  { beatsFromPrev: 1, lane: 3, pitch: 'E6' },
];

// 3) 🔥 Nhịp Tim Siêu Tốc — 48 upbeat neon-pop arcade notes (148 BPM)
const HEARTBEAT_PATTERN: readonly StepSpec[] = [
  { beatsFromPrev: 0, lane: 0, pitch: 'E5' },
  { beatsFromPrev: 0.75, lane: 1, pitch: 'G5' },
  { beatsFromPrev: 0.5, lane: 2, pitch: 'A5' },
  { beatsFromPrev: 0.75, lane: 3, pitch: 'C6' },
  { beatsFromPrev: 0.75, lane: 2, pitch: 'A5' },
  { beatsFromPrev: 0.5, lane: 1, pitch: 'G5' },
  { beatsFromPrev: 0.75, lane: 0, pitch: 'E5' },
  { beatsFromPrev: 0.75, lane: 2, pitch: 'G5' },
  { beatsFromPrev: 0.5, lane: 3, pitch: 'A5' },
  { beatsFromPrev: 0.5, lane: 2, pitch: 'C6' },
  { beatsFromPrev: 0.75, lane: 1, pitch: 'D6' },
  { beatsFromPrev: 0.75, lane: 3, pitch: 'E6' },
  { beatsFromPrev: 0.75, lane: 2, pitch: 'D6' },
  { beatsFromPrev: 0.5, lane: 1, pitch: 'C6' },
  { beatsFromPrev: 0.75, lane: 0, pitch: 'A5' },
  { beatsFromPrev: 0.75, lane: 1, pitch: 'G5' },
  { beatsFromPrev: 0.5, lane: 2, pitch: 'A5' },
  { beatsFromPrev: 0.5, lane: 3, pitch: 'C6' },
  { beatsFromPrev: 0.75, lane: 2, pitch: 'A5' },
  { beatsFromPrev: 0.75, lane: 0, pitch: 'E5' },
  { beatsFromPrev: 0.5, lane: 1, pitch: 'G5' },
  { beatsFromPrev: 0.5, lane: 2, pitch: 'A5' },
  { beatsFromPrev: 0.5, lane: 3, pitch: 'C6' },
  { beatsFromPrev: 0.75, lane: 1, pitch: 'D6' },
  { beatsFromPrev: 0.75, lane: 2, pitch: 'E6' },
  { beatsFromPrev: 0.5, lane: 3, pitch: 'C6' },
  { beatsFromPrev: 0.75, lane: 1, pitch: 'A5' },
  { beatsFromPrev: 0.75, lane: 0, pitch: 'G5' },
  { beatsFromPrev: 0.5, lane: 2, pitch: 'A5' },
  { beatsFromPrev: 0.5, lane: 3, pitch: 'C6' },
  { beatsFromPrev: 0.75, lane: 2, pitch: 'D6' },
  { beatsFromPrev: 0.75, lane: 1, pitch: 'C6' },
  { beatsFromPrev: 0.5, lane: 0, pitch: 'A5' },
  { beatsFromPrev: 0.5, lane: 1, pitch: 'G5' },
  { beatsFromPrev: 0.75, lane: 2, pitch: 'E5' },
  { beatsFromPrev: 0.75, lane: 3, pitch: 'G5' },
  { beatsFromPrev: 0.5, lane: 2, pitch: 'A5' },
  { beatsFromPrev: 0.5, lane: 1, pitch: 'C6' },
  { beatsFromPrev: 0.5, lane: 0, pitch: 'D6' },
  { beatsFromPrev: 0.75, lane: 2, pitch: 'E6' },
  { beatsFromPrev: 0.75, lane: 3, pitch: 'D6' },
  { beatsFromPrev: 0.5, lane: 2, pitch: 'C6' },
  { beatsFromPrev: 0.5, lane: 1, pitch: 'A5' },
  { beatsFromPrev: 0.75, lane: 0, pitch: 'G5' },
  { beatsFromPrev: 0.5, lane: 1, pitch: 'A5' },
  { beatsFromPrev: 0.5, lane: 2, pitch: 'C6' },
  { beatsFromPrev: 0.5, lane: 3, pitch: 'D6' },
  { beatsFromPrev: 0.75, lane: 2, pitch: 'E6' },
];

const LEAD_IN_MS = 1450;
const OUTRO_MS = 1350;

function buildNotesFromPattern(pattern: readonly StepSpec[], bpm: number): RhythmNote[] {
  const beatMs = 60000 / bpm;
  let cursorMs = LEAD_IN_MS;
  return pattern.map((step, idx) => {
    cursorMs += step.beatsFromPrev * beatMs;
    return {
      id: idx,
      lane: step.lane,
      timeMs: Math.round(cursorMs),
      freqHz: NOTE_HZ[step.pitch],
    };
  });
}

const SONG_CHARTS: Record<RhythmSongId, RhythmNote[]> = {
  sakura_waltz: buildNotesFromPattern(SAKURA_PATTERN, 108),
  starlight_dream: buildNotesFromPattern(STARLIGHT_PATTERN, 126),
  heartbeat_rush: buildNotesFromPattern(HEARTBEAT_PATTERN, 148),
};

function computeChartDurationMs(notes: readonly RhythmNote[]): number {
  const last = notes[notes.length - 1];
  return (last ? last.timeMs : LEAD_IN_MS) + OUTRO_MS;
}

export const RHYTHM_SONGS: readonly RhythmSongMeta[] = [
  {
    id: 'sakura_waltz',
    title: 'Vũ Điệu Anh Đào',
    subtitle: 'Giai điệu ngũ cung ngọt ngào, dễ nhập nhịp',
    emoji: '🌸',
    bpm: 108,
    difficultyLabel: 'Dễ thương',
    noteCount: SONG_CHARTS.sakura_waltz.length,
    durationMs: computeChartDurationMs(SONG_CHARTS.sakura_waltz),
    accentFrom: '#FB7185',
    accentTo: '#F472B6',
  },
  {
    id: 'starlight_dream',
    title: 'Đêm Sao Lấp Lánh',
    subtitle: 'Hợp âm ánh sao lãng mạn, nhịp đều cuốn hút',
    emoji: '🌙',
    bpm: 126,
    difficultyLabel: 'Lãng mạn',
    noteCount: SONG_CHARTS.starlight_dream.length,
    durationMs: computeChartDurationMs(SONG_CHARTS.starlight_dream),
    accentFrom: '#818CF8',
    accentTo: '#38BDF8',
  },
  {
    id: 'heartbeat_rush',
    title: 'Nhịp Tim Siêu Tốc',
    subtitle: 'Tiết tấu sôi động rực lửa cho cao thủ gõ nhịp',
    emoji: '🔥',
    bpm: 148,
    difficultyLabel: 'Thử thách',
    noteCount: SONG_CHARTS.heartbeat_rush.length,
    durationMs: computeChartDurationMs(SONG_CHARTS.heartbeat_rush),
    accentFrom: '#F97316',
    accentTo: '#EC4899',
  },
] as const;

export function isValidRhythmSongId(id: unknown): id is RhythmSongId {
  return id === 'sakura_waltz' || id === 'starlight_dream' || id === 'heartbeat_rush';
}

export function getRhythmSongMeta(songId: RhythmSongId): RhythmSongMeta {
  return RHYTHM_SONGS.find((s) => s.id === songId) ?? RHYTHM_SONGS[0];
}

export function generateSongNotes(songId: RhythmSongId): RhythmNote[] {
  const chart = SONG_CHARTS[songId] ?? SONG_CHARTS.sakura_waltz;
  return chart.map((n) => ({ ...n }));
}

export function computeRhythmHitPoints(
  kind: 'perfect' | 'great',
  comboAfterHit: number
): number {
  const cappedCombo = Math.max(0, Math.min(40, Math.floor(comboAfterHit)));
  if (kind === 'perfect') {
    return 100 + cappedCombo * 5;
  }
  return 60 + cappedCombo * 3;
}

export function computeRhythmGrade(
  perfects: number,
  greats: number,
  misses: number
): { grade: RhythmGrade; accuracy: number; label: string; emoji: string } {
  const total = Math.max(1, perfects + greats + misses);
  const weighted = (perfects * 1 + greats * 0.65) / total;
  const accuracy = Math.max(0, Math.min(100, Math.round(weighted * 100)));

  if (accuracy >= 90) {
    return { grade: 'S', accuracy, label: 'Thiên Tài Nhịp Điệu!', emoji: '👑' };
  }
  if (accuracy >= 75) {
    return { grade: 'A', accuracy, label: 'Ăn Nhịp Cực Đỉnh!', emoji: '✨' };
  }
  if (accuracy >= 55) {
    return { grade: 'B', accuracy, label: 'Bắt Nhịp Ngọt Ngào!', emoji: '💖' };
  }
  return { grade: 'C', accuracy, label: 'Cố Lên Lần Sau Nhé!', emoji: '🎵' };
}
