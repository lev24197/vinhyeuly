export type CardIllustrationId =
  // Month 1 (1..22)
  | 'tone-4-paths'
  | 'tone-vs-viet'
  | 'mouth-vowels-6'
  | 'mouth-u-round'
  | 'mouth-puff-paper'
  | 'mouth-tongue-curl'
  | 'mouth-tongue-flat-vs-curl'
  | 'mouth-jqx-smile'
  | 'mouth-nose-n-ng'
  | 'strokes-first-4'
  | 'strokes-last-4'
  | 'strokes-rules-top'
  | 'strokes-rules-box'
  | 'tone-change-33'
  | 'tone-change-bu-yi'
  | 'tone-half-3'
  | 'tone-pairs-flow'
  | 'char-parts-layout'
  | 'sentence-svo'
  | 'sentence-shi-vs-hen'
  | 'sentence-de-flip'
  | 'sentence-measure-bridge'
  | 'sentence-bu-vs-mei'
  | 'sentence-questions-3'
  | 'sentence-time-place-train'
  | 'space-positions-6'
  | 'verb-want-can-may'
  | 'time-zai-le-guo'
  | 'sentence-de-bi-link'
  | 'typing-v-to-u'
  // Month 2 (23..40)
  | 'state-zhe-ongoing'
  | 'result-verb-done'
  | 'ability-de-bu'
  | 'direction-in-out'
  | 'direction-up-down'
  | 'sentence-ba-handle'
  | 'sentence-bei-passive'
  | 'compare-meiyou-yue'
  | 'focus-shi-de'
  | 'duration-frequency'
  | 'distance-li-cong'
  | 'logic-if-notonly'
  | 'dialogue-shop-food'
  | 'dialogue-travel-help'
  | 'milestone-trophy'
  // Wave 10 Bespoke Situation & Graduation SVGs (46..51)
  | 'clinic-body-symptoms'
  | 'hotel-room-wifi'
  | 'train-ticket-gate'
  | 'restaurant-order-menu'
  | 'price-bargain-jin'
  | 'month-graduation-seal'
  // Wave 11 Bespoke Real-Life Communication SVGs (52..57)
  | 'taxi-directions-turn'
  | 'coffee-phone-wechat'
  | 'polite-sorry-thanks'
  | 'ask-repeat-slowly'
  | 'family-dinner-warm'
  | 'numbers-money-kuai'
  // Wave 12 Bespoke Weather, Classifier & Grammar SVGs (58..63)
  | 'weather-seasons-4'
  | 'measure-ge-ben-bei'
  | 'modal-hui-neng-keyi'
  | 'experience-ever-guo'
  | 'duration-le-double'
  | 'concession-suiran-danshi'
  // Wave 13 Bespoke Daily-Life & Grammar SVGs (64..69)
  | 'time-clock-half-quarter'
  | 'money-change-qr'
  | 'family-titles-tree'
  | 'body-parts-ache'
  | 'hobbies-sports-play'
  | 'calendar-week-month'
  // Wave 14 Crowning Grammar & Daily-Life SVGs (70..75)
  | 'complement-hao-wan-dong'
  | 'conjunction-yinwei-suoyi'
  | 'location-zhe-na-nar'
  | 'transport-bus-subway-walk'
  | 'comparison-bi-geng'
  | 'frequency-always-never'
  // Wave 16 Milestone 80/80 Daily-Life & Numbers SVGs (76..80)
  | 'delivery-package-door'
  | 'sightseeing-ticket-photo'
  | 'park-tea-hobby-chat'
  | 'phone-number-digits'
  | 'time-morning-evening';

export type LessonCard =
  | {
      id: string;
      stage: 'theory';
      kind: 'intro';
      heading: string;
      summary: string;
      goals: string[]; // exactly 2-3 short lines
      illustrationId: CardIllustrationId;
    }
  | {
      id: string;
      stage: 'theory';
      kind: 'theory';
      badge: string; // e.g. "Phát âm", "Viết nét", "Mẫu câu"
      heading: string;
      body: string; // <= 180 chars, super plain Vietnamese!
      tip?: string; // 1 short tip (<= 110 chars)
      illustrationId: CardIllustrationId;
      audioSample?: {
        hanzi: string;
        pinyin: string;
        meaning: string;
        speakText?: string;
      };
      miniExamples?: Array<{
        hanzi: string;
        pinyin: string;
        meaning: string;
      }>; // max 2 compact chips so ZERO scroll!
    }
  | {
      id: string;
      stage: 'practice';
      kind: 'bridge';
      heading: string;
      body: string;
      practiceCount: number;
    }
  | {
      id: string;
      stage: 'practice';
      kind: 'quiz';
      prompt: string;
      highlight?: string; // optional big Hanzi/Pinyin cue
      speakText?: string;
      options: string[]; // 3-4 short options
      correctIndex: number;
      explain: string; // 1 short plain sentence!
      mistakeTag?: string; // e.g. 'tone-1-4', 'bu-vs-mei', 'puff-bp'
    }
  | {
      id: string;
      stage: 'practice';
      kind: 'listen';
      prompt: string; // e.g. "Nghe và chọn đúng dấu giọng"
      speakText: string; // Chinese text for TTS
      displayHint?: string; // optional base syllable like "ma"
      options: Array<{ label: string; sub?: string }>; // 2-4 big buttons
      correctIndex: number;
      explain: string;
      mistakeTag?: string;
    }
  | {
      id: string;
      stage: 'practice';
      kind: 'sentence';
      prompt: string; // Vietnamese sentence to assemble
      tiles: Array<{ id: string; hanzi: string; pinyin: string; gloss: string }>; // 3-6 tiles
      answerIds: string[]; // correct tile order
      explain: string;
      mistakeTag?: string;
    }
  | {
      id: string;
      stage: 'practice';
      kind: 'write';
      prompt: string;
      char: string; // MUST exist in hanziCoreA/B.json!
      pinyin: string;
      hint: string; // short stroke/structure hint (not a vocab drill!)
      mode: 'trace' | 'guided' | 'freehand';
      minScore?: number; // default 70
      mistakeTag?: string;
    }
  | {
      id: string;
      stage: 'practice';
      kind: 'speak';
      prompt: string;
      hanzi: string;
      pinyin: string;
      meaning: string;
      targetTone?: 1 | 2 | 3 | 4 | 5;
      targetPair?: [1 | 2 | 3 | 4, 1 | 2 | 3 | 4];
      tip: string;
      mistakeTag?: string;
    };

export interface DayDeck {
  day: number; // 1..60
  month: 1 | 2;
  week: number; // 1..8
  title: string;
  subtitle: string;
  minutes: number;
  tag: string; // plain Vietnamese tag e.g. "Phát âm & Nét", "Mẫu câu"
  cards: LessonCard[]; // Theory cards FIRST, then bridge, then Practice cards!
}

export interface Deck60Progress {
  completedDays: number[];
  dayBestScores: Record<number, number>; // 0..100
  currentDay: number;
  streakDays: number;
  lastStudyDate: string | null;
  totalMinutes: number;
  mistakeCounts: Record<string, number>; // mistakeTag -> count (for "Chỗ bạn hay nhầm")
  writingBestScores: Record<string, number>;
  toneBestScores: Record<string, number>;
}
