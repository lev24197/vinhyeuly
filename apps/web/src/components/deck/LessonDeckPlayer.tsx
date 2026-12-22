import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  Headphones,
  Lightbulb,
  Mic,
  PenTool,
  Printer,
  RotateCcw,
  Sparkles,
  Square,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import type { PitchFrame, SpeakerBaseline } from '@mandarin-studio/shared/audio';
import type { DayDeck, LessonCard } from '@mandarin-studio/shared/deck60';
import type { HanziGradeResult, NormalizedHanziData, WritingMode } from '@mandarin-studio/shared/hanzi';
import { stripToneMarks, type MandarinTone } from '@mandarin-studio/shared/pinyin';
import { getCurrentSpeakingText, subscribeSpeechState } from '../../services/ttsService';
import { soundManager } from '../../utils/sound';
import { readStorageBoolean, writeStorageBoolean } from '../../utils/studyStorage';
import { CardIllustrationSvg } from './CardIllustrationSvg';

type AudioCaptureModule = typeof import('../../services/audioCaptureService');
type SharedAudioModule = typeof import('@mandarin-studio/shared/audio');

const LazyQuickAudioRecapModal = React.lazy(() =>
  import('./QuickAudioRecapModal').then((m) => ({ default: m.QuickAudioRecapModal }))
);
const LazyHanziCanvas = React.lazy(() =>
  import('../writing/HanziCanvas').then((m) => ({ default: m.HanziCanvas }))
);
const LazyPitchCanvas = React.lazy(() =>
  import('../tones/PitchCanvas').then((m) => ({ default: m.PitchCanvas }))
);

const FIRST_TAP_HINT_KEY = 'hzs_first_tap_hint_done_v1';

export interface LessonDeckCompleteResult {
  day: number;
  scorePercent: number;
  durationSec: number;
  mistakes: string[];
  writingScores: Array<{ char: string; score: number }>;
  toneScores: Array<{ key: string; score: number }>;
}

export interface LessonDeckPlayerProps {
  deck: DayDeck;
  titleOverride?: string;
  initialCardIndex?: number;
  onCardChange?: (cardIndex: number) => void;
  onComplete: (result: LessonDeckCompleteResult) => void;
  onExit: () => void;
  onNextDay?: () => void;
  onSpeak: (text: string, slow?: boolean) => void;
  onOpenPrintable?: (chars: string[], title?: string) => void;
}

interface SentenceAttemptState {
  selectedIds: string[];
  checked: boolean;
  isCorrect: boolean;
}

interface SpeakAttemptState {
  score: number;
  enoughSpeech: boolean;
  tipVi: string;
  userPoints: Array<{ t: number; chao: number }>;
  key: string;
}

const TONE_SHORT_LABELS: Record<MandarinTone, string> = {
  1: 'Giọng 1 (Cao đều)',
  2: 'Giọng 2 (Đi lên)',
  3: 'Giọng 3 (Trầm)',
  4: 'Giọng 4 (Rơi mạnh)',
  5: 'Giọng nhẹ',
};

/** Bind Vietnamese unit words (Ngày/Tuần/Tháng/Tình huống) to their trailing number so a lone digit never orphans onto a wrapped line. */
function bindNumberedUnits(text: string): string {
  return text.replace(/(Ngày|Tuần|Tháng|huống)\s+(\d+)/g, '$1\u00A0$2');
}

function renderToneColoredPinyin(pinyin: string): React.ReactNode {
  const parts = pinyin.split(/(\s+)/);
  return parts.map((part, idx) => {
    if (!part.trim()) return <React.Fragment key={idx}>{part}</React.Fragment>;
    const { tone } = stripToneMarks(part);
    return (
      <span key={idx} className={`tone-color-${tone}`}>
        {part}
      </span>
    );
  });
}

function inferSpeakTargets(card: Extract<LessonCard, { kind: 'speak' }>): {
  mode: 'single' | 'pair';
  singleTone: MandarinTone;
  pair?: [1 | 2 | 3 | 4, 1 | 2 | 3 | 4];
  syllables: string[];
} {
  const rawTokens = card.pinyin
    .trim()
    .split(/[\s,!?。！？]+/)
    .filter(Boolean);

  if (card.targetPair) {
    return {
      mode: 'pair',
      singleTone: card.targetPair[0],
      pair: card.targetPair,
      syllables: [
        stripToneMarks(rawTokens[0] ?? 'ma').base || 'ma',
        stripToneMarks(rawTokens[1] ?? 'ma').base || 'ma',
      ],
    };
  }

  if (card.targetTone) {
    return {
      mode: 'single',
      singleTone: card.targetTone,
      syllables: [stripToneMarks(rawTokens[0] ?? 'ma').base || 'ma'],
    };
  }

  if (rawTokens.length === 2) {
    const p1 = stripToneMarks(rawTokens[0]);
    const p2 = stripToneMarks(rawTokens[1]);
    if (p1.tone !== 5 && p2.tone !== 5) {
      return {
        mode: 'pair',
        singleTone: p1.tone,
        pair: [p1.tone, p2.tone],
        syllables: [p1.base || 'ma', p2.base || 'ma'],
      };
    }
  }

  const first = stripToneMarks(rawTokens[0] ?? 'ma');
  return {
    mode: 'single',
    singleTone: first.tone,
    syllables: [first.base || 'ma'],
  };
}

function getScoreBadgeColors(score: number): {
  bg: string;
  border: string;
  fg: string;
} {
  if (score >= 80) {
    return {
      bg: 'var(--theme-success-soft)',
      border: 'var(--theme-success)',
      fg: 'var(--theme-success)',
    };
  }
  if (score >= 60) {
    return {
      bg: 'var(--theme-warning-soft)',
      border: 'var(--theme-warning)',
      fg: 'var(--theme-warning)',
    };
  }
  return {
    bg: 'var(--theme-danger-soft)',
    border: 'var(--theme-danger)',
    fg: 'var(--theme-danger)',
  };
}

function formatFriendlyMicError(raw: string): string {
  const lower = raw.toLowerCase();
  if (
    lower.includes('notallowed') ||
    lower.includes('permission') ||
    lower.includes('quyền') ||
    lower.includes('micro')
  ) {
    return 'Điện thoại chưa bật quyền ghi âm. Bạn có thể bật trong Cài đặt hoặc bấm qua thẻ này.';
  }
  if (lower.includes('notfound') || lower.includes('không tìm thấy')) {
    return 'Không tìm thấy micro trên máy này. Bạn cứ bấm qua thẻ này để học tiếp nhé.';
  }
  return 'Chưa mở được micro lúc này. Bạn có thể thử lại hoặc bấm qua thẻ này.';
}

export const LessonDeckPlayer: React.FC<LessonDeckPlayerProps> = ({
  deck,
  titleOverride,
  initialCardIndex = 0,
  onCardChange,
  onComplete,
  onExit,
  onNextDay,
  onSpeak,
  onOpenPrintable,
}) => {
  const clampCardIdx = useCallback(
    (idx: number) => Math.max(0, Math.min(Math.max(0, deck.cards.length - 1), Math.floor(idx || 0))),
    [deck.cards.length]
  );

  const [cardIndex, setCardIndex] = useState(() => clampCardIdx(initialCardIndex));
  const [isCompleted, setIsCompleted] = useState(false);
  const [recapModalOpen, setRecapModalOpen] = useState(false);
  const [firstTapHintDone, setFirstTapHintDone] = useState<boolean>(() =>
    readStorageBoolean(FIRST_TAP_HINT_KEY, false)
  );
  const [isShortScreen, setIsShortScreen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerHeight <= 700 : false
  );
  const [speakingText, setSpeakingText] = useState<string | null>(() => getCurrentSpeakingText());
  const [speakingSlow, setSpeakingSlow] = useState(false);

  useEffect(() => {
    return subscribeSpeechState((next) => {
      setSpeakingText(next);
      if (!next) setSpeakingSlow(false);
    });
  }, []);

  const triggerSpeak = useCallback(
    (text: string, slow = false) => {
      setSpeakingSlow(slow);
      onSpeak(text, slow);
    },
    [onSpeak]
  );

  const isSpeakingMatch = useCallback(
    (text: string | undefined, slow?: boolean): boolean => {
      if (!text || !speakingText) return false;
      if (speakingText.trim() !== text.trim()) return false;
      if (slow !== undefined && speakingSlow !== slow) return false;
      return true;
    },
    [speakingText, speakingSlow]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => setIsShortScreen(window.innerHeight <= 700);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Per-card progress maps (preserved if user taps "← Thẻ trước")
  const [choiceAnswers, setChoiceAnswers] = useState<Record<string, number>>({});
  const [sentenceStates, setSentenceStates] = useState<Record<string, SentenceAttemptState>>({});
  const [writeGrades, setWriteGrades] = useState<Record<string, HanziGradeResult>>({});
  const [writeSkipped, setWriteSkipped] = useState<Record<string, boolean>>({});
  const [speakResults, setSpeakResults] = useState<Record<string, SpeakAttemptState>>({});
  const [speakSkipped, setSpeakSkipped] = useState<Record<string, boolean>>({});
  const [mistakesMap, setMistakesMap] = useState<Record<string, string>>({});

  // Write card local UI state
  const [hanziData, setHanziData] = useState<NormalizedHanziData | null>(null);
  const [hanziLoading, setHanziLoading] = useState(false);
  const [hanziError, setHanziError] = useState<string | null>(null);
  const [showWriteModel, setShowWriteModel] = useState(false);
  const [writeModeOverride, setWriteModeOverride] = useState<WritingMode | null>(null);
  const [writeRetryHintVisible, setWriteRetryHintVisible] = useState(false);
  const [selectedDiffStroke, setSelectedDiffStroke] = useState<number | null>(null);
  const [highlightRadical, setHighlightRadical] = useState(false);

  // Speak card live capture state (lazy-loaded on demand ONLY on 'speak' cards)
  const [baseline, setBaseline] = useState<SpeakerBaseline | null>(null);
  const [sharedAudioReady, setSharedAudioReady] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [livePoints, setLivePoints] = useState<Array<{ t: number; chao: number }>>([]);
  const [liveLevel, setLiveLevel] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);

  const audioCaptureModRef = useRef<AudioCaptureModule | null>(null);
  const sharedAudioModRef = useRef<SharedAudioModule | null>(null);
  const startedAtRef = useRef<number>(Date.now());
  const completionFiredRef = useRef<boolean>(false);
  const livePointsRef = useRef<Array<{ timeMs: number; chao: number }>>([]);
  const activeCardIdRef = useRef<string>('');
  const lastNavAtRef = useRef<number>(0);
  const onCardChangeRef = useRef(onCardChange);
  onCardChangeRef.current = onCardChange;
  const writeResetGuardUntilRef = useRef<number>(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const initialCardIndexRef = useRef<number>(initialCardIndex);
  initialCardIndexRef.current = initialCardIndex;

  const stopAudioCaptureIfLoaded = useCallback(() => {
    const mod = audioCaptureModRef.current;
    if (!mod) return;
    void mod.stopPitchCapture();
    mod.stopRecordedAudioPlayback();
  }, []);

  const cards = deck.cards;
  const currentCard: LessonCard | undefined = cards[cardIndex];
  activeCardIdRef.current = currentCard?.id ?? '';

  // Reset all deck state cleanly ONLY when switching to a different DayDeck
  useEffect(() => {
    const startIdx = clampCardIdx(initialCardIndexRef.current);

    stopAudioCaptureIfLoaded();
    setCardIndex(startIdx);
    setIsCompleted(false);
    setRecapModalOpen(false);
    setChoiceAnswers({});
    setSentenceStates({});
    setWriteGrades({});
    setWriteSkipped({});
    setSpeakResults({});
    setSpeakSkipped({});
    setMistakesMap({});
    setShowWriteModel(false);
    setWriteModeOverride(null);
    setWriteRetryHintVisible(false);
    writeResetGuardUntilRef.current = Date.now() + 300;
    setSelectedDiffStroke(null);
    setIsRecording(false);
    setLivePoints([]);
    setLiveLevel(0);
    setMicError(null);
    startedAtRef.current = Date.now();
    completionFiredRef.current = false;
    lastNavAtRef.current = 0;
  }, [deck, clampCardIdx, stopAudioCaptureIfLoaded]);

  // Notify caller whenever active card index changes so mid-lesson resume stays saved.
  // Read onCardChange via ref and guard on completionFiredRef so clearing the bookmark
  // on deck completion can NEVER re-run this effect and resurrect a stale bookmark.
  useEffect(() => {
    if (isCompleted || completionFiredRef.current) return;
    onCardChangeRef.current?.(cardIndex);
  }, [cardIndex, isCompleted]);

  // Stop any microphone recording cleanly on unmount or card switch
  useEffect(() => {
    return () => {
      stopAudioCaptureIfLoaded();
    };
  }, [stopAudioCaptureIfLoaded]);

  useEffect(() => {
    stopAudioCaptureIfLoaded();
    setIsRecording(false);
    setLivePoints([]);
    setLiveLevel(0);
    setMicError(null);
    setShowWriteModel(false);
    setWriteModeOverride(null);
    setWriteRetryHintVisible(false);
    writeResetGuardUntilRef.current = Date.now() + 300;
    setSelectedDiffStroke(null);
  }, [cardIndex, stopAudioCaptureIfLoaded]);

  // Lazy-load Hanzi stroke data ONLY when landing on a 'write' card
  useEffect(() => {
    if (!currentCard || currentCard.kind !== 'write') {
      setHanziData(null);
      setHanziError(null);
      setHanziLoading(false);
      return;
    }

    let cancelled = false;
    setHanziLoading(true);
    setHanziError(null);
    void import('../../services/hanziDataService')
      .then(({ loadHanziCharacter }) => loadHanziCharacter(currentCard.char))
      .then((res) => {
        if (cancelled) return;
        setHanziLoading(false);
        if (res.data) {
          writeResetGuardUntilRef.current = Date.now() + 300;
          setHanziData(res.data);
        } else {
          setHanziData(null);
          setHanziError(res.errorVi ?? 'Chưa tải được mẫu nét chữ này.');
        }
      })
      .catch(() => {
        if (cancelled) return;
        setHanziLoading(false);
        setHanziData(null);
        setHanziError('Chưa tải được mẫu nét chữ này.');
      });

    return () => {
      cancelled = true;
    };
  }, [currentCard]);

  // Lazy-load speech capture & tone scoring modules ONLY when landing on a 'speak' card
  useEffect(() => {
    if (!currentCard || currentCard.kind !== 'speak') return;
    if (audioCaptureModRef.current && sharedAudioModRef.current) {
      if (!sharedAudioReady) setSharedAudioReady(true);
      return;
    }

    let cancelled = false;
    void Promise.all([
      audioCaptureModRef.current
        ? Promise.resolve(audioCaptureModRef.current)
        : import('../../services/audioCaptureService'),
      sharedAudioModRef.current
        ? Promise.resolve(sharedAudioModRef.current)
        : import('@mandarin-studio/shared/audio'),
    ]).then(([capMod, audioMod]) => {
      if (cancelled) return;
      audioCaptureModRef.current = capMod;
      sharedAudioModRef.current = audioMod;
      setBaseline(capMod.loadSpeakerBaseline());
      setSharedAudioReady(true);
    });

    return () => {
      cancelled = true;
    };
  }, [currentCard, sharedAudioReady]);

  // Compute section progress label ("Phần 1: Lý thuyết (3/5)" or "Phần 2: Thực hành (2/6)")
  const progressInfo = useMemo(() => {
    const theoryIndices: number[] = [];
    const practiceIndices: number[] = [];
    cards.forEach((c, i) => {
      if (c.stage === 'theory') {
        theoryIndices.push(i);
      } else if (c.kind !== 'bridge') {
        practiceIndices.push(i);
      }
    });

    const percent =
      cards.length > 0 ? Math.min(100, Math.round(((cardIndex + 1) / cards.length) * 100)) : 100;

    if (!currentCard) {
      return { label: titleOverride ?? `Ngày ${deck.day}`, percent: 100 };
    }

    if (currentCard.stage === 'theory') {
      const pos = theoryIndices.indexOf(cardIndex) + 1;
      return {
        label: `Phần 1: Lý thuyết (${pos}/${theoryIndices.length})`,
        percent,
      };
    }

    if (currentCard.kind === 'bridge') {
      return {
        label: 'Chuyển sang Thực hành',
        percent,
      };
    }

    const pos = practiceIndices.indexOf(cardIndex) + 1;
    if (theoryIndices.length === 0) {
      return {
        label: `${titleOverride ?? 'Ôn nhanh'} (${pos}/${practiceIndices.length})`,
        percent,
      };
    }
    return {
      label: `Phần 2: Thực hành (${pos}/${practiceIndices.length})`,
      percent,
    };
  }, [cards, cardIndex, currentCard, deck.day, titleOverride]);

  // Summary calculation when finishing the deck
  const buildCompletionResult = useCallback((): LessonDeckCompleteResult => {
    const practiceCards = cards.filter((c) => c.stage === 'practice' && c.kind !== 'bridge');
    let earnedPoints = 0;
    let countedItems = 0;

    const writingScores: Array<{ char: string; score: number }> = [];
    const toneScores: Array<{ key: string; score: number }> = [];

    for (const c of practiceCards) {
      if (c.kind === 'quiz' || c.kind === 'listen') {
        const picked = choiceAnswers[c.id];
        if (picked !== undefined) {
          countedItems += 1;
          if (picked === c.correctIndex) earnedPoints += 100;
        }
      } else if (c.kind === 'sentence') {
        const st = sentenceStates[c.id];
        if (st?.checked) {
          countedItems += 1;
          if (st.isCorrect) earnedPoints += 100;
        }
      } else if (c.kind === 'write') {
        const gr = writeGrades[c.id];
        if (gr) {
          countedItems += 1;
          earnedPoints += gr.totalScore;
          writingScores.push({ char: c.char, score: gr.totalScore });
        }
      } else if (c.kind === 'speak') {
        const sp = speakResults[c.id];
        if (sp && sp.enoughSpeech) {
          countedItems += 1;
          earnedPoints += sp.score;
          toneScores.push({ key: sp.key, score: sp.score });
        }
      }
    }

    const scorePercent =
      countedItems > 0 ? Math.max(0, Math.min(100, Math.round(earnedPoints / countedItems))) : 100;
    const durationSec = Math.max(5, Math.round((Date.now() - startedAtRef.current) / 1000));
    const mistakes = Object.values(mistakesMap);

    return {
      day: deck.day,
      scorePercent,
      durationSec,
      mistakes,
      writingScores,
      toneScores,
    };
  }, [cards, choiceAnswers, sentenceStates, writeGrades, speakResults, mistakesMap, deck.day]);

  const [finalSummary, setFinalSummary] = useState<LessonDeckCompleteResult | null>(null);

  const finishDeck = useCallback(() => {
    stopAudioCaptureIfLoaded();
    const summary = buildCompletionResult();
    setFinalSummary(summary);
    setIsCompleted(true);
    soundManager.playCharComplete();
    if (!completionFiredRef.current) {
      completionFiredRef.current = true;
      onComplete(summary);
    }
  }, [buildCompletionResult, onComplete, stopAudioCaptureIfLoaded]);

  const dismissFirstTapHint = useCallback(() => {
    if (!firstTapHintDone) {
      setFirstTapHintDone(true);
      writeStorageBoolean(FIRST_TAP_HINT_KEY, true);
    }
  }, [firstTapHintDone]);

  const handleAdvance = useCallback(() => {
    const now = Date.now();
    if (now - lastNavAtRef.current < 260) return;
    lastNavAtRef.current = now;
    dismissFirstTapHint();
    if (cardIndex + 1 >= cards.length) {
      finishDeck();
      return;
    }
    setCardIndex((prev) => prev + 1);
  }, [cardIndex, cards.length, dismissFirstTapHint, finishDeck]);

  const handleBack = useCallback(() => {
    const now = Date.now();
    if (now - lastNavAtRef.current < 260) return;
    lastNavAtRef.current = now;
    if (cardIndex > 0) {
      setCardIndex((prev) => prev - 1);
    }
  }, [cardIndex]);

  const recordMistake = useCallback((cardId: string, tag?: string) => {
    if (!tag) return;
    setMistakesMap((prev) => ({ ...prev, [cardId]: tag }));
  }, []);

  // Quiz & Listen selection handler
  const handleSelectOption = useCallback(
    (card: Extract<LessonCard, { kind: 'quiz' | 'listen' }>, optIdx: number) => {
      if (choiceAnswers[card.id] !== undefined) return;
      setChoiceAnswers((prev) => ({ ...prev, [card.id]: optIdx }));
      if (optIdx === card.correctIndex) {
        soundManager.playCorrect();
      } else {
        soundManager.playWrong();
        recordMistake(card.id, card.mistakeTag);
      }
    },
    [choiceAnswers, recordMistake]
  );

  // Sentence builder handlers
  const handleAddTile = useCallback(
    (cardId: string, tileId: string, hanzi?: string) => {
      const existing = sentenceStates[cardId];
      if (existing && (existing.checked || existing.selectedIds.includes(tileId))) {
        return;
      }
      if (hanzi) {
        triggerSpeak(hanzi, false);
      }
      setSentenceStates((prev) => {
        const cur = prev[cardId] ?? { selectedIds: [], checked: false, isCorrect: false };
        if (cur.checked || cur.selectedIds.includes(tileId)) return prev;
        return {
          ...prev,
          [cardId]: { ...cur, selectedIds: [...cur.selectedIds, tileId] },
        };
      });
    },
    [sentenceStates, triggerSpeak]
  );

  const handleRemoveTile = useCallback((cardId: string, tileId: string) => {
    setSentenceStates((prev) => {
      const cur = prev[cardId];
      if (!cur || cur.checked) return prev;
      return {
        ...prev,
        [cardId]: { ...cur, selectedIds: cur.selectedIds.filter((id) => id !== tileId) },
      };
    });
  }, []);

  const handleResetSentence = useCallback((cardId: string) => {
    setSentenceStates((prev) => {
      const cur = prev[cardId];
      if (!cur || cur.checked) return prev;
      return {
        ...prev,
        [cardId]: { selectedIds: [], checked: false, isCorrect: false },
      };
    });
  }, []);

  const handleCheckSentence = useCallback(
    (card: Extract<LessonCard, { kind: 'sentence' }>) => {
      const cur = sentenceStates[card.id] ?? { selectedIds: [], checked: false, isCorrect: false };
      if (cur.checked || cur.selectedIds.length === 0) return;

      const isCorrect =
        cur.selectedIds.length === card.answerIds.length &&
        cur.selectedIds.every((id, i) => id === card.answerIds[i]);

      setSentenceStates((prev) => ({
        ...prev,
        [card.id]: { ...cur, checked: true, isCorrect },
      }));

      if (isCorrect) {
        soundManager.playCorrect();
      } else {
        soundManager.playWrong();
        recordMistake(card.id, card.mistakeTag);
      }
    },
    [sentenceStates, recordMistake]
  );

  // Write card grade handler
  const handleWriteGradeComplete = useCallback(
    (card: Extract<LessonCard, { kind: 'write' }>, result: HanziGradeResult) => {
      setWriteRetryHintVisible(false);
      setWriteGrades((prev) => ({ ...prev, [card.id]: result }));
      const minScore = card.minScore ?? 70;
      if (result.totalScore < minScore) {
        recordMistake(card.id, card.mistakeTag);
      }
    },
    [recordMistake]
  );

  const handleWriteClearGrade = useCallback(() => {
    const id = activeCardIdRef.current;
    if (!id) return;
    if (Date.now() > writeResetGuardUntilRef.current) {
      setWriteRetryHintVisible(true);
    }
    setWriteGrades((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  // Speak card evaluation & recording
  const finishSpeakEvaluation = useCallback(
    async (card: Extract<LessonCard, { kind: 'speak' }>, frames: PitchFrame[]) => {
      setIsRecording(false);
      setLiveLevel(0);

      const audioMod =
        sharedAudioModRef.current ?? (await import('@mandarin-studio/shared/audio'));
      sharedAudioModRef.current = audioMod;

      const target = inferSpeakTargets(card);
      const activeBaseline = baseline?.calibrated ? baseline : undefined;

      if (target.mode === 'pair' && target.pair) {
        const [t1, t2] = target.pair;
        const hanziChars = Array.from(card.hanzi);
        const pairRes = audioMod.scoreTwoSyllablePair(
          frames,
          [
            { syllable: target.syllables[0] ?? 'ma', tone: t1, hanzi: hanziChars[0] },
            { syllable: target.syllables[1] ?? 'ma', tone: t2, hanzi: hanziChars[1] },
          ],
          activeBaseline
        );

        const enoughSpeech =
          pairRes.syllables[0].enoughSpeech || pairRes.syllables[1].enoughSpeech;
        const score = enoughSpeech ? pairRes.overallScore : 0;
        const tipVi = enoughSpeech
          ? score >= 80
            ? 'Giọng đọc rất rõ và tự nhiên!'
            : pairRes.syllables[0].score <= pairRes.syllables[1].score
              ? pairRes.syllables[0].coachingTipVi
              : pairRes.syllables[1].coachingTipVi
          : 'Chưa nghe rõ giọng — bạn đọc to hơn một chút gần điện thoại nhé.';

        setSpeakResults((prev) => ({
          ...prev,
          [card.id]: {
            score,
            enoughSpeech,
            tipVi,
            userPoints: pairRes.fullUserChaoPoints.map((p) => ({ t: p.t, chao: p.chao })),
            key: `${t1}-${t2}`,
          },
        }));

        if (enoughSpeech) {
          if (score >= 72) {
            soundManager.playCorrect();
          } else {
            soundManager.playWrong();
            recordMistake(card.id, card.mistakeTag);
          }
        }
        return;
      }

      const evalRes = audioMod.scoreSingleTone(frames, target.singleTone, {
        baseline: activeBaseline,
      });

      const tipVi = evalRes.enoughSpeech
        ? evalRes.score >= 80
          ? 'Độ cao giọng rất chuẩn! Giữ nhịp này nhé.'
          : evalRes.coachingTipVi
        : 'Chưa thu đủ âm thanh — bạn thử đọc rõ hơn khoảng nửa giây nhé.';

      setSpeakResults((prev) => ({
        ...prev,
        [card.id]: {
          score: evalRes.score,
          enoughSpeech: evalRes.enoughSpeech,
          tipVi,
          userPoints: evalRes.userChaoPoints.map((p) => ({ t: p.t, chao: p.chao })),
          key: `T${target.singleTone}`,
        },
      }));

      if (evalRes.enoughSpeech) {
        if (evalRes.score >= 72) {
          soundManager.playCorrect();
        } else {
          soundManager.playWrong();
          recordMistake(card.id, card.mistakeTag);
        }
      }
    },
    [baseline, recordMistake]
  );

  const handleToggleSpeakRecord = useCallback(
    async (card: Extract<LessonCard, { kind: 'speak' }>) => {
      setMicError(null);
      const capMod =
        audioCaptureModRef.current ?? (await import('../../services/audioCaptureService'));
      audioCaptureModRef.current = capMod;
      capMod.stopRecordedAudioPlayback();

      if (isRecording) {
        const session = await capMod.stopPitchCapture();
        await finishSpeakEvaluation(card, session.frames);
        return;
      }

      const resolvedBaseline = baseline ?? capMod.loadSpeakerBaseline();
      if (!baseline) {
        setBaseline(resolvedBaseline);
      }

      livePointsRef.current = [];
      setLivePoints([]);

      const started = await capMod.startPitchCapture({
        baseline: resolvedBaseline.calibrated ? resolvedBaseline : undefined,
        maxDurationMs: 3800,
        onLevel: (rms) => setLiveLevel(rms),
        onFrame: (frame, level) => {
          if (frame.voiced && level !== null) {
            livePointsRef.current.push({ timeMs: frame.timeMs, chao: level });
            const arr = livePointsRef.current;
            const t0 = arr[0].timeMs;
            const span = Math.max(280, arr[arr.length - 1].timeMs - t0);
            setLivePoints(
              arr.map((p) => ({
                t: Math.min(1, (p.timeMs - t0) / span),
                chao: p.chao,
              }))
            );
          }
        },
        onAutoStop: (session) => {
          if (activeCardIdRef.current === card.id) {
            void finishSpeakEvaluation(card, session.frames);
          }
        },
        onError: (msg) => {
          setMicError(formatFriendlyMicError(msg));
          setIsRecording(false);
        },
      });

      if (started) {
        setIsRecording(true);
      }
    },
    [baseline, finishSpeakEvaluation, isRecording]
  );

  // Determine whether the bottom CTA button is enabled and what label it should show
  const bottomCta = useMemo((): { label: string; disabled: boolean } => {
    if (!currentCard) return { label: 'Tiếp tục', disabled: false };
    const isLast = cardIndex + 1 >= cards.length;
    const nextLabel = isLast ? 'Hoàn thành bài học' : 'Tiếp tục';

    switch (currentCard.kind) {
      case 'intro': {
        const introLabel =
          deck.day === 209 || deck.day === 210
            ? 'Bắt đầu tổng kết'
            : deck.day >= 201
              ? 'Bắt đầu ôn chốt'
              : deck.day >= 101 && deck.day <= 199
                ? 'Bắt đầu tình huống'
                : 'Bắt đầu xem lý thuyết';
        return { label: introLabel, disabled: false };
      }
      case 'theory':
        return { label: nextLabel, disabled: false };
      case 'bridge':
        return { label: 'Vào phần Thực hành', disabled: false };
      case 'quiz':
      case 'listen': {
        const answered = choiceAnswers[currentCard.id] !== undefined;
        return answered
          ? { label: nextLabel, disabled: false }
          : { label: 'Hãy chọn đáp án ở trên', disabled: true };
      }
      case 'sentence': {
        const checked = Boolean(sentenceStates[currentCard.id]?.checked);
        return checked
          ? { label: nextLabel, disabled: false }
          : { label: 'Xếp câu rồi bấm Kiểm tra', disabled: true };
      }
      case 'write': {
        const done =
          Boolean(writeGrades[currentCard.id]) ||
          Boolean(writeSkipped[currentCard.id]) ||
          Boolean(hanziError);
        return done
          ? { label: nextLabel, disabled: false }
          : { label: 'Viết xong chữ để tiếp tục', disabled: true };
      }
      case 'speak': {
        const done =
          Boolean(speakResults[currentCard.id]?.enoughSpeech) ||
          Boolean(speakSkipped[currentCard.id]);
        return done
          ? { label: nextLabel, disabled: false }
          : { label: 'Bấm micro ở trên để đọc thử', disabled: true };
      }
    }
  }, [
    currentCard,
    cardIndex,
    cards.length,
    deck.day,
    choiceAnswers,
    sentenceStates,
    writeGrades,
    writeSkipped,
    hanziError,
    speakResults,
    speakSkipped,
  ]);

  // Precompute speak target curves cleanly once lazy shared audio module resolves
  const speakCurves = useMemo(() => {
    if (!currentCard || currentCard.kind !== 'speak' || !sharedAudioReady) return null;
    const audioMod = sharedAudioModRef.current;
    if (!audioMod) return null;
    const target = inferSpeakTargets(currentCard);
    if (target.mode === 'pair' && target.pair) {
      const [t1, t2] = target.pair;
      const eff1: MandarinTone = t1 === 3 && t2 === 3 ? 2 : t1;
      const half1 = t1 === 3 && t2 !== 3;
      return {
        pairTargetCurves: [
          audioMod.getToneTemplate(eff1, half1, 20),
          audioMod.getToneTemplate(t2, false, 20),
        ] as [Array<{ t: number; chao: number }>, Array<{ t: number; chao: number }>],
        leftLabel: half1 ? 'Nửa giọng 3' : TONE_SHORT_LABELS[eff1],
        rightLabel: TONE_SHORT_LABELS[t2],
      };
    }
    return {
      targetCurve: audioMod.getToneTemplate(target.singleTone, false, 20),
      leftLabel: TONE_SHORT_LABELS[target.singleTone],
    };
  }, [currentCard, sharedAudioReady]);

  // Effortless desktop keyboard shortcuts (zero visual clutter on phones, respects 260ms cooldown & native button focus)
  useEffect(() => {
    if (typeof window === 'undefined' || isCompleted || recapModalOpen || !currentCard) {
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'ArrowRight') {
        if (!bottomCta.disabled) {
          e.preventDefault();
          handleAdvance();
        }
        return;
      }

      if (e.key === 'Enter') {
        const isInteractiveEl = Boolean(
          target && target.closest('button, a, [role="button"], input, textarea, select')
        );
        if (!isInteractiveEl && !bottomCta.disabled) {
          e.preventDefault();
          handleAdvance();
        }
        return;
      }

      if (e.key === 'ArrowLeft') {
        if (cardIndex > 0) {
          e.preventDefault();
          handleBack();
        }
        return;
      }

      if (
        (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') &&
        (currentCard.kind === 'quiz' || currentCard.kind === 'listen') &&
        choiceAnswers[currentCard.id] === undefined
      ) {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < currentCard.options.length) {
          e.preventDefault();
          handleSelectOption(currentCard, idx);
        }
        return;
      }

      if (e.key === 'r' || e.key === 'R') {
        let speakTarget: string | undefined;
        if (currentCard.kind === 'theory') {
          speakTarget =
            currentCard.audioSample?.speakText ??
            currentCard.audioSample?.hanzi ??
            currentCard.miniExamples?.[0]?.hanzi;
        } else if (currentCard.kind === 'listen' || currentCard.kind === 'quiz') {
          speakTarget = currentCard.speakText;
        } else if (currentCard.kind === 'speak') {
          speakTarget = currentCard.hanzi;
        } else if (currentCard.kind === 'write') {
          speakTarget = currentCard.char;
        } else if (currentCard.kind === 'sentence' && sentenceStates[currentCard.id]?.checked) {
          const tileMap = new Map(currentCard.tiles.map((t) => [t.id, t]));
          speakTarget = currentCard.answerIds.map((id) => tileMap.get(id)?.hanzi ?? '').join('');
        }
        if (speakTarget) {
          e.preventDefault();
          triggerSpeak(speakTarget, false);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isCompleted,
    recapModalOpen,
    currentCard,
    bottomCta.disabled,
    cardIndex,
    choiceAnswers,
    sentenceStates,
    handleAdvance,
    handleBack,
    handleSelectOption,
    triggerSpeak,
  ]);

  // =================== COMPLETION SCREEN ===================
  if (isCompleted && finalSummary) {
    const scoreColors = getScoreBadgeColors(finalSummary.scorePercent);
    const mins = Math.floor(finalSummary.durationSec / 60);
    const secs = finalSummary.durationSec % 60;
    const durationText = mins > 0 ? `${mins} phút ${secs} giây` : `${secs} giây`;
    const isMonthCapstone = deck.day === 209 || deck.day === 210;
    const isWeeklyCheckpoint = deck.day >= 201 && deck.day <= 208;
    const weekNum = Math.max(1, Math.min(8, deck.week || deck.day - 200));
    const capstoneMonth = deck.day === 210 ? 2 : 1;
    const canGoNext = Boolean(onNextDay) && !titleOverride && deck.day >= 1 && deck.day < 60;
    const canReplayAudio =
      (deck.day >= 1 && deck.day <= 60) ||
      (deck.day >= 101 && deck.day <= 199) ||
      isMonthCapstone;
    const completionTitle = titleOverride
      ? `Xong ${bindNumberedUnits(titleOverride)}!`
      : deck.day === 0
        ? 'Hoàn thành ôn nhanh!'
        : isMonthCapstone
          ? `Hoàn thành Tổng kết Tháng\u00A0${capstoneMonth}!`
          : isWeeklyCheckpoint
            ? `Hoàn thành Ôn Tuần\u00A0${weekNum}!`
            : deck.day >= 1 && deck.day <= 60
              ? `Hoàn thành Ngày\u00A0${deck.day}!`
              : 'Hoàn thành bài tập!';

    return (
      <div
        className="h-[100dvh] w-full max-w-[460px] mx-auto flex flex-col overflow-hidden"
        style={{ backgroundColor: 'var(--theme-bg)', color: 'var(--theme-ink)' }}
      >
        {/* Minimal top bar */}
        <div className="h-12 shrink-0 px-3 flex items-center justify-between">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1 px-2.5 min-h-[40px] rounded-xl text-sm font-semibold cursor-pointer"
            style={{ color: 'var(--theme-muted-ink)' }}
          >
            <X className="w-4 h-4" />
            <span>Đóng</span>
          </button>
          <span className="text-xs font-bold" style={{ color: 'var(--theme-success)' }}>
            100% Hoàn thành
          </span>
        </div>

        {/* Center celebration card */}
        <div className="flex-1 min-h-0 flex flex-col justify-center px-4 py-1.5 overflow-hidden">
          <div
            className="motion-safe:animate-pop-in rounded-[24px] border p-3.5 [@media(min-height:701px)]:p-5 flex flex-col items-center text-center gap-2 [@media(min-height:701px)]:gap-3.5 overflow-hidden"
            style={{
              backgroundColor: 'var(--theme-surface)',
              borderColor: 'var(--theme-border)',
              boxShadow: 'var(--theme-shadow-sm)',
            }}
          >
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold"
              style={{
                backgroundColor: 'var(--theme-success-soft)',
                color: 'var(--theme-success)',
              }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Tuyệt vời!</span>
            </span>

            <h1 className="text-[20px] [@media(min-height:701px)]:text-[22px] font-extrabold leading-tight">
              {completionTitle}
            </h1>

            <p className="text-[13.5px] [@media(min-height:701px)]:text-sm leading-snug line-clamp-2" style={{ color: 'var(--theme-muted-ink)' }}>
              {bindNumberedUnits(deck.title)}
            </p>

            <CardIllustrationSvg
              id={isMonthCapstone ? 'month-graduation-seal' : 'milestone-trophy'}
              compact={isShortScreen}
              onSpeak={triggerSpeak}
            />

            <div className="grid grid-cols-2 gap-2 w-full">
              <div
                className="rounded-2xl border p-2.5 [@media(min-height:701px)]:p-3 flex flex-col items-center"
                style={{
                  backgroundColor: scoreColors.bg,
                  borderColor: scoreColors.border,
                }}
              >
                <span
                  className="text-xl [@media(min-height:701px)]:text-2xl font-extrabold tabular-nums leading-none"
                  style={{ color: scoreColors.fg }}
                >
                  {finalSummary.scorePercent}%
                </span>
                <span className="text-xs font-semibold mt-1" style={{ color: 'var(--theme-ink)' }}>
                  Độ chính xác
                </span>
              </div>

              <div
                className="rounded-2xl border p-2.5 [@media(min-height:701px)]:p-3 flex flex-col items-center"
                style={{
                  backgroundColor: 'var(--theme-surface-subtle)',
                  borderColor: 'var(--theme-border)',
                }}
              >
                <span
                  className="text-base [@media(min-height:701px)]:text-lg font-extrabold tabular-nums leading-tight mt-0.5"
                  style={{ color: 'var(--theme-ink)' }}
                >
                  {durationText}
                </span>
                <span className="text-xs font-semibold mt-1" style={{ color: 'var(--theme-muted-ink)' }}>
                  Thời gian học
                </span>
              </div>
            </div>

            <p className="text-[13px] [@media(min-height:701px)]:text-[13.5px] leading-snug" style={{ color: 'var(--theme-muted-ink)' }}>
              {deck.day === 0
                ? 'Tuyệt vời! Bạn vừa gỡ gọn những chỗ hay nhầm nhất!'
                : finalSummary.scorePercent >= 85
                  ? 'Bạn nắm bài rất chắc! Giữ đều nhịp mỗi ngày một chút nhé.'
                  : 'Làm tốt lắm! Những chỗ còn nhầm đã được lưu để ôn nhanh lại sau.'}
            </p>
          </div>
        </div>

        {/* Bottom big action buttons */}
        <div className="shrink-0 px-4 pt-1.5 pb-[max(12px,env(safe-area-inset-bottom))] flex flex-col gap-2">
          {canGoNext && onNextDay && (
            <button
              type="button"
              onClick={onNextDay}
              className="min-h-[50px] [@media(min-height:701px)]:min-h-[54px] w-full rounded-2xl text-[15.5px] [@media(min-height:701px)]:text-[16px] font-bold inline-flex items-center justify-center gap-2 transition-transform active:scale-[0.98] cursor-pointer"
              style={{
                backgroundColor: 'var(--theme-accent)',
                color: 'var(--theme-accent-ink)',
              }}
            >
              <span>Học tiếp Ngày {deck.day + 1}</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          )}

          {canReplayAudio && (
            <button
              type="button"
              onClick={() => setRecapModalOpen(true)}
              className="min-h-[44px] [@media(min-height:701px)]:min-h-[48px] w-full rounded-2xl border text-[14.5px] font-bold inline-flex items-center justify-center gap-2 transition-transform active:scale-[0.98] cursor-pointer"
              style={{
                backgroundColor: 'var(--theme-accent-soft)',
                borderColor: 'var(--theme-accent)',
                color: 'var(--theme-accent)',
              }}
            >
              <Headphones className="w-4 h-4 shrink-0" />
              <span>Nghe lại các câu bài này (1 phút)</span>
            </button>
          )}

          {deck.day >= 201 && onOpenPrintable && (
            <button
              type="button"
              onClick={() => {
                void import('@mandarin-studio/shared/deck60').then(({ getWeekPracticeChars }) => {
                  if (isMonthCapstone) {
                    const slot = deck.day === 210 ? 10 : 9;
                    onOpenPrintable(
                      getWeekPracticeChars(slot),
                      `Luyện viết Tháng ${capstoneMonth}`
                    );
                  } else {
                    const weekNum = Math.max(1, Math.min(8, deck.week || deck.day - 200));
                    onOpenPrintable(getWeekPracticeChars(weekNum), `Luyện viết Tuần ${weekNum}`);
                  }
                });
              }}
              className="min-h-[44px] [@media(min-height:701px)]:min-h-[48px] w-full rounded-2xl border text-[14.5px] [@media(min-height:701px)]:text-[15px] font-bold inline-flex items-center justify-center gap-2 transition-transform active:scale-[0.98] cursor-pointer"
              style={{
                backgroundColor: 'var(--theme-surface)',
                borderColor: 'var(--theme-accent)',
                color: 'var(--theme-accent)',
              }}
            >
              <Printer className="w-5 h-5" />
              <span>
                {isMonthCapstone
                  ? `In giấy luyện viết Tháng ${capstoneMonth}`
                  : `In giấy luyện viết Tuần ${Math.max(1, Math.min(8, deck.week || deck.day - 200))}`}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onExit}
            className="min-h-[46px] [@media(min-height:701px)]:min-h-[50px] w-full rounded-2xl border text-[15px] font-bold inline-flex items-center justify-center gap-2 transition-transform active:scale-[0.98] cursor-pointer"
            style={{
              backgroundColor: canGoNext ? 'var(--theme-surface)' : 'var(--theme-accent)',
              borderColor: canGoNext ? 'var(--theme-border-strong)' : 'var(--theme-accent)',
              color: canGoNext ? 'var(--theme-ink)' : 'var(--theme-accent-ink)',
            }}
          >
            <span>Về trang chính</span>
          </button>
        </div>

        {recapModalOpen && (
          <Suspense fallback={null}>
            <LazyQuickAudioRecapModal
              day={deck.day}
              onClose={() => setRecapModalOpen(false)}
            />
          </Suspense>
        )}
      </div>
    );
  }

  // =================== ACTIVE CARD RENDERER ===================
  const renderCardBody = (card: LessonCard): React.ReactNode => {
    switch (card.kind) {
      case 'intro':
        return (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span
                className="inline-flex items-center px-3 py-1 rounded-full text-xs font-extrabold"
                style={{
                  backgroundColor: 'var(--theme-accent-soft)',
                  color: 'var(--theme-accent)',
                }}
              >
                {titleOverride
                  ? bindNumberedUnits(titleOverride)
                  : deck.day === 209
                    ? 'Tổng kết Tháng\u00A01'
                    : deck.day === 210
                      ? 'Tổng kết Tháng\u00A02'
                      : deck.day >= 1 && deck.day <= 60
                        ? `Ngày\u00A0${deck.day} · Tháng\u00A0${deck.month}`
                        : bindNumberedUnits(deck.tag)}
              </span>
              <span
                className="text-xs font-semibold px-2.5 py-1 rounded-full"
                style={{
                  backgroundColor: 'var(--theme-surface-subtle)',
                  color: 'var(--theme-muted-ink)',
                }}
              >
                ~{deck.minutes} phút
              </span>
            </div>

            <div>
              <h1 className="text-[20px] font-extrabold leading-tight">
                {bindNumberedUnits(card.heading)}
              </h1>
              <p className="text-[14px] leading-snug mt-1" style={{ color: 'var(--theme-muted-ink)' }}>
                {card.summary}
              </p>
            </div>

            <CardIllustrationSvg id={card.illustrationId} onSpeak={triggerSpeak} />

            <div
              className="rounded-2xl border p-3 flex flex-col gap-1.5"
              style={{
                backgroundColor: 'var(--theme-surface-subtle)',
                borderColor: 'var(--theme-border)',
              }}
            >
              <div className="text-xs font-bold" style={{ color: 'var(--theme-muted-ink)' }}>
                Hôm nay bạn sẽ nắm chắc:
              </div>
              {card.goals.slice(0, 3).map((goal, i) => (
                <div key={i} className="flex items-start gap-2 text-[13.5px] leading-snug font-medium">
                  <span
                    className="mt-0.5 w-4 h-4 rounded-full shrink-0 inline-flex items-center justify-center"
                    style={{
                      backgroundColor: 'var(--theme-success-soft)',
                      color: 'var(--theme-success)',
                    }}
                  >
                    <Check className="w-3 h-3" strokeWidth={3} />
                  </span>
                  <span>{goal}</span>
                </div>
              ))}
            </div>
          </div>
        );

      case 'theory': {
        const hasAudioSample = Boolean(card.audioSample);
        const hasExamples = Boolean(card.miniExamples && card.miniExamples.length > 0);
        const hasTip = Boolean(card.tip);
        const isDenseTheory =
          (hasAudioSample && hasExamples) ||
          (hasAudioSample && hasTip) ||
          (isShortScreen && hasAudioSample);
        const examples = card.miniExamples ? card.miniExamples.slice(0, 2) : [];
        const useStackedExamples = examples.some(
          (ex) => ex.hanzi.length >= 4 || ex.pinyin.length >= 13
        );
        const stackPinyinBelowHanzi = examples.some(
          (ex) => ex.hanzi.length >= 3 || ex.pinyin.length >= 10
        );
        const primarySpeakText =
          card.audioSample?.speakText ??
          card.audioSample?.hanzi ??
          card.miniExamples?.[0]?.hanzi;

        return (
          <div className={isDenseTheory ? 'flex flex-col gap-1.5' : 'flex flex-col gap-2'}>
            <div className="flex items-center gap-2">
              <span
                className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold"
                style={{
                  backgroundColor: 'var(--theme-accent-soft)',
                  color: 'var(--theme-accent)',
                }}
              >
                {card.badge}
              </span>
            </div>

            <h2 className="text-[17px] font-extrabold leading-snug">
              {bindNumberedUnits(card.heading)}
            </h2>

            <CardIllustrationSvg
              id={card.illustrationId}
              compact={isDenseTheory}
              onSpeak={triggerSpeak}
            />

            <p className="text-[14px] leading-snug" style={{ color: 'var(--theme-ink)' }}>
              {card.body}
            </p>

            {card.tip && (
              <div
                className="rounded-xl border px-3 py-1.5 flex items-start gap-2 text-[12.5px] leading-snug"
                style={{
                  backgroundColor: 'var(--theme-warning-soft)',
                  borderColor: 'var(--theme-warning)',
                  color: 'var(--theme-ink)',
                }}
              >
                <Lightbulb
                  className="w-4 h-4 shrink-0 mt-0.5"
                  style={{ color: 'var(--theme-warning)' }}
                />
                <span className="font-medium">{card.tip}</span>
              </div>
            )}

            {hasAudioSample && card.audioSample && (
              <div
                className="rounded-2xl border px-3 py-2 flex flex-col gap-1.5"
                style={{
                  backgroundColor: 'var(--theme-surface-subtle)',
                  borderColor: 'var(--theme-border)',
                }}
              >
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="font-hanzi text-xl font-bold leading-tight">
                      {card.audioSample.hanzi}
                    </span>
                    <span className="text-[13.5px] font-bold leading-snug">
                      {renderToneColoredPinyin(card.audioSample.pinyin)}
                    </span>
                  </div>
                  <div
                    className="text-xs leading-snug line-clamp-2 mt-0.5"
                    style={{ color: 'var(--theme-muted-ink)' }}
                  >
                    {card.audioSample.meaning}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 w-full">
                  {(() => {
                    const sampleText = card.audioSample!.speakText ?? card.audioSample!.hanzi;
                    const normalActive = isSpeakingMatch(sampleText, false);
                    const slowActive = isSpeakingMatch(sampleText, true);
                    return (
                      <>
                        <button
                          type="button"
                          onClick={() => triggerSpeak(sampleText, false)}
                          className="min-h-[44px] w-full px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-transform active:scale-[0.98] cursor-pointer"
                          style={{
                            backgroundColor: 'var(--theme-accent)',
                            color: 'var(--theme-accent-ink)',
                          }}
                        >
                          <Volume2
                            className={`w-4 h-4 shrink-0 ${normalActive ? 'motion-safe:animate-pulse' : ''}`}
                          />
                          <span>{normalActive ? 'Đang đọc…' : 'Nghe'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => triggerSpeak(sampleText, true)}
                          className="min-h-[44px] w-full px-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-transform active:scale-[0.98] cursor-pointer"
                          style={{
                            backgroundColor: slowActive
                              ? 'var(--theme-accent-soft)'
                              : 'var(--theme-surface)',
                            borderColor: slowActive
                              ? 'var(--theme-accent)'
                              : 'var(--theme-border-strong)',
                            color: slowActive ? 'var(--theme-accent)' : 'var(--theme-ink)',
                          }}
                        >
                          <Volume2
                            className={`w-3.5 h-3.5 shrink-0 ${slowActive ? 'motion-safe:animate-pulse' : ''}`}
                          />
                          <span>{slowActive ? 'Chậm…' : 'Nghe chậm'}</span>
                        </button>
                      </>
                    );
                  })()}
                </div>
              </div>
            )}

            {hasExamples && examples.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <div className={useStackedExamples ? 'flex flex-col gap-1.5' : 'grid grid-cols-2 gap-2'}>
                  {examples.map((ex, i) => {
                    const exActive = isSpeakingMatch(ex.hanzi);
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => triggerSpeak(ex.hanzi, false)}
                        className="min-h-[44px] rounded-xl border px-2.5 py-1.5 text-left flex items-center justify-between gap-2 transition-transform active:scale-[0.98] cursor-pointer"
                        style={{
                          backgroundColor: 'var(--theme-surface-subtle)',
                          borderColor: exActive ? 'var(--theme-accent)' : 'var(--theme-border)',
                        }}
                      >
                        <div className="min-w-0 flex-1">
                          {stackPinyinBelowHanzi && !useStackedExamples ? (
                            <div className="flex flex-col">
                              <span className="font-hanzi text-base font-bold leading-tight">
                                {ex.hanzi}
                              </span>
                              <span className="text-[11.5px] font-bold leading-snug">
                                {renderToneColoredPinyin(ex.pinyin)}
                              </span>
                            </div>
                          ) : (
                            <div className="flex items-baseline gap-1.5 flex-wrap">
                              <span className="font-hanzi text-base font-bold leading-tight">
                                {ex.hanzi}
                              </span>
                              <span className="text-xs font-bold leading-snug">
                                {renderToneColoredPinyin(ex.pinyin)}
                              </span>
                            </div>
                          )}
                          <div
                            className="text-[11px] leading-snug line-clamp-2 mt-0.5"
                            style={{ color: 'var(--theme-muted-ink)' }}
                          >
                            {ex.meaning}
                          </div>
                        </div>
                        <Volume2
                          className={`w-4 h-4 shrink-0 ${exActive ? 'motion-safe:animate-pulse' : ''}`}
                          style={{ color: 'var(--theme-accent)' }}
                        />
                      </button>
                    );
                  })}
                </div>

                {!hasAudioSample && primarySpeakText && (() => {
                  const normalActive = isSpeakingMatch(primarySpeakText, false);
                  const slowActive = isSpeakingMatch(primarySpeakText, true);
                  return (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => triggerSpeak(primarySpeakText, false)}
                        className="min-h-[40px] flex-1 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-transform active:scale-[0.98] cursor-pointer"
                        style={{
                          backgroundColor: 'var(--theme-accent)',
                          color: 'var(--theme-accent-ink)',
                        }}
                      >
                        <Volume2
                          className={`w-4 h-4 shrink-0 ${normalActive ? 'motion-safe:animate-pulse' : ''}`}
                        />
                        <span>{normalActive ? 'Đang đọc…' : 'Nghe'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerSpeak(primarySpeakText, true)}
                        className="min-h-[40px] flex-1 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-transform active:scale-[0.98] cursor-pointer"
                        style={{
                          backgroundColor: slowActive
                            ? 'var(--theme-accent-soft)'
                            : 'var(--theme-surface)',
                          borderColor: slowActive
                            ? 'var(--theme-accent)'
                            : 'var(--theme-border-strong)',
                          color: slowActive ? 'var(--theme-accent)' : 'var(--theme-ink)',
                        }}
                      >
                        <Volume2
                          className={`w-3.5 h-3.5 shrink-0 ${slowActive ? 'motion-safe:animate-pulse' : ''}`}
                        />
                        <span>{slowActive ? 'Chậm…' : 'Nghe chậm'}</span>
                      </button>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        );
      }

      case 'bridge': {
        const hasTheoryBefore = cards.some((c) => c.stage === 'theory');
        return (
          <div className="py-4 [@media(min-height:701px)]:py-5 px-2 flex flex-col items-center text-center gap-3.5">
            <div
              className="w-16 h-16 rounded-full flex items-center justify-center border-2"
              style={{
                backgroundColor: 'var(--theme-success-soft)',
                borderColor: 'var(--theme-success)',
                color: 'var(--theme-success)',
              }}
            >
              <CheckCircle2 className="w-9 h-9" />
            </div>

            <span
              className="px-3.5 py-1 rounded-full text-xs font-extrabold"
              style={{
                backgroundColor: 'var(--theme-success-soft)',
                color: 'var(--theme-success)',
              }}
            >
              {hasTheoryBefore ? 'Hoàn tất phần 1' : deck.tag || 'Ôn nhanh 2 phút'}
            </span>

            <h2 className="text-[22px] font-extrabold leading-tight">{card.heading}</h2>

            <p className="text-[15px] leading-snug max-w-[300px]" style={{ color: 'var(--theme-muted-ink)' }}>
              {card.body}
            </p>

            <div
              className="w-full rounded-2xl border px-4 py-3 text-[14px] font-bold leading-snug"
              style={{
                backgroundColor: 'var(--theme-surface-subtle)',
                borderColor: 'var(--theme-border)',
                color: 'var(--theme-ink)',
              }}
            >
              Sai cũng không sao — học xong app sẽ gom riêng câu dễ nhầm để bạn ôn lại trong 2 phút!
            </div>
          </div>
        );
      }

      case 'quiz': {
        const picked = choiceAnswers[card.id];
        const answered = picked !== undefined;
        const isCorrect = picked === card.correctIndex;

        return (
          <div className="flex flex-col gap-2.5">
            <span
              className="self-start px-2.5 py-0.5 rounded-full text-xs font-bold"
              style={{
                backgroundColor: 'var(--theme-surface-subtle)',
                color: 'var(--theme-muted-ink)',
              }}
            >
              Câu hỏi nhanh
            </span>

            <h2 className="text-[16.5px] font-bold leading-snug">{card.prompt}</h2>

            {(card.highlight || card.speakText) && (
              <div
                className="rounded-2xl border px-3.5 py-2.5 flex items-center justify-center gap-3"
                style={{
                  backgroundColor: 'var(--theme-surface-subtle)',
                  borderColor: 'var(--theme-border)',
                }}
              >
                {card.highlight && (
                  <span className="font-hanzi text-[24px] font-bold leading-tight">
                    {card.highlight}
                  </span>
                )}
                {card.speakText && (() => {
                  const quizSpeaking = isSpeakingMatch(card.speakText, false);
                  return (
                    <button
                      type="button"
                      onClick={() => triggerSpeak(card.speakText!, false)}
                      className="min-h-[40px] min-w-[92px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-transform active:scale-95 cursor-pointer"
                      style={{
                        backgroundColor: 'var(--theme-accent)',
                        color: 'var(--theme-accent-ink)',
                      }}
                    >
                      <Volume2
                        className={`w-4 h-4 shrink-0 ${quizSpeaking ? 'motion-safe:animate-pulse' : ''}`}
                      />
                      <span>{quizSpeaking ? 'Đang đọc…' : 'Nghe'}</span>
                    </button>
                  );
                })()}
              </div>
            )}

            <div className="flex flex-col gap-2">
              {card.options.map((opt, idx) => {
                const isThisCorrect = idx === card.correctIndex;
                const isThisPicked = idx === picked;
                let borderColor = 'var(--theme-border-strong)';
                let bgColor = 'var(--theme-surface)';
                let textColor = 'var(--theme-ink)';
                let opacity = 1;

                if (answered) {
                  if (isThisCorrect) {
                    borderColor = 'var(--theme-success)';
                    bgColor = 'var(--theme-success-soft)';
                    textColor = 'var(--theme-success)';
                  } else if (isThisPicked) {
                    borderColor = 'var(--theme-danger)';
                    bgColor = 'var(--theme-danger-soft)';
                    textColor = 'var(--theme-danger)';
                  } else {
                    opacity = 0.52;
                  }
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={answered}
                    onClick={() => handleSelectOption(card, idx)}
                    className="min-h-[48px] w-full rounded-2xl border-2 px-3.5 py-2 text-left text-[15px] font-semibold flex items-center justify-between gap-2 transition-transform active:scale-[0.98] cursor-pointer disabled:cursor-default"
                    style={{
                      backgroundColor: bgColor,
                      borderColor,
                      color: textColor,
                      opacity,
                    }}
                  >
                    <span className="leading-snug">{opt}</span>
                    {answered && isThisCorrect && <CheckCircle2 className="w-5 h-5 shrink-0" />}
                    {answered && isThisPicked && !isThisCorrect && (
                      <XCircle className="w-5 h-5 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {answered && (
              <div
                className="motion-safe:animate-pop-in rounded-xl border px-3 py-2 text-[13px] leading-snug font-medium"
                style={{
                  backgroundColor: isCorrect
                    ? 'var(--theme-success-soft)'
                    : 'var(--theme-danger-soft)',
                  borderColor: isCorrect ? 'var(--theme-success)' : 'var(--theme-danger)',
                  color: 'var(--theme-ink)',
                }}
              >
                <span
                  className="font-extrabold mr-1.5"
                  style={{ color: isCorrect ? 'var(--theme-success)' : 'var(--theme-danger)' }}
                >
                  {isCorrect ? 'Chính xác!' : 'Gần đúng rồi:'}
                </span>
                {card.explain}
              </div>
            )}
          </div>
        );
      }

      case 'listen': {
        const picked = choiceAnswers[card.id];
        const answered = picked !== undefined;
        const isCorrect = picked === card.correctIndex;
        const useTwoColGrid =
          card.options.length === 4 &&
          card.options.every((o) => o.label.length <= 14 && (o.sub?.length ?? 0) <= 18);

        return (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span
                className="px-2.5 py-0.5 rounded-full text-xs font-bold"
                style={{
                  backgroundColor: 'var(--theme-accent-soft)',
                  color: 'var(--theme-accent)',
                }}
              >
                Luyện nghe
              </span>
              {card.displayHint && (
                <span
                  className="px-2.5 py-0.5 rounded-full text-xs font-bold"
                  style={{
                    backgroundColor: 'var(--theme-surface-subtle)',
                    color: 'var(--theme-ink)',
                  }}
                >
                  Gợi ý: {card.displayHint}
                </span>
              )}
            </div>

            <h2 className="text-[16.5px] font-bold leading-snug">{card.prompt}</h2>

            {/* Giant Play + Slow Play row */}
            {(() => {
              const normalActive = isSpeakingMatch(card.speakText, false);
              const slowActive = isSpeakingMatch(card.speakText, true);
              return (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => triggerSpeak(card.speakText, false)}
                    className="min-h-[54px] flex-1 rounded-2xl text-[16px] font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-transform active:scale-[0.98] cursor-pointer"
                    style={{
                      backgroundColor: 'var(--theme-accent)',
                      color: 'var(--theme-accent-ink)',
                    }}
                  >
                    <Volume2
                      className={`w-6 h-6 shrink-0 ${normalActive ? 'motion-safe:animate-pulse' : ''}`}
                    />
                    <span>{normalActive ? 'Đang đọc…' : 'Nghe'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => triggerSpeak(card.speakText, true)}
                    className="min-h-[54px] min-w-[116px] px-4 rounded-2xl border-2 text-[14px] font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-transform active:scale-[0.98] cursor-pointer"
                    style={{
                      backgroundColor: slowActive
                        ? 'var(--theme-accent-soft)'
                        : 'var(--theme-surface-subtle)',
                      borderColor: slowActive
                        ? 'var(--theme-accent)'
                        : 'var(--theme-border-strong)',
                      color: slowActive ? 'var(--theme-accent)' : 'var(--theme-ink)',
                    }}
                  >
                    <Volume2
                      className={`w-4 h-4 shrink-0 ${slowActive ? 'motion-safe:animate-pulse' : ''}`}
                    />
                    <span>{slowActive ? 'Chậm…' : 'Nghe chậm'}</span>
                  </button>
                </div>
              );
            })()}

            {/* Answer options */}
            <div className={useTwoColGrid ? 'grid grid-cols-2 gap-2.5' : 'flex flex-col gap-2'}>
              {card.options.map((opt, idx) => {
                const isThisCorrect = idx === card.correctIndex;
                const isThisPicked = idx === picked;
                let borderColor = 'var(--theme-border-strong)';
                let bgColor = 'var(--theme-surface)';
                let textColor = 'var(--theme-ink)';
                let opacity = 1;

                if (answered) {
                  if (isThisCorrect) {
                    borderColor = 'var(--theme-success)';
                    bgColor = 'var(--theme-success-soft)';
                    textColor = 'var(--theme-success)';
                  } else if (isThisPicked) {
                    borderColor = 'var(--theme-danger)';
                    bgColor = 'var(--theme-danger-soft)';
                    textColor = 'var(--theme-danger)';
                  } else {
                    opacity = 0.52;
                  }
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={answered}
                    onClick={() => handleSelectOption(card, idx)}
                    className={`${
                      useTwoColGrid
                        ? 'min-h-[60px] flex-col justify-center text-center'
                        : 'min-h-[50px] justify-between text-left'
                    } rounded-2xl border-2 px-3.5 py-2 flex items-center gap-1 transition-transform active:scale-[0.98] cursor-pointer disabled:cursor-default`}
                    style={{
                      backgroundColor: bgColor,
                      borderColor,
                      color: textColor,
                      opacity,
                    }}
                  >
                    <div className={useTwoColGrid ? 'text-center' : 'min-w-0'}>
                      <div className="text-[16px] font-bold leading-snug">{opt.label}</div>
                      {opt.sub && (
                        <div
                          className="text-xs leading-snug mt-0.5"
                          style={{
                            color: answered ? textColor : 'var(--theme-muted-ink)',
                          }}
                        >
                          {opt.sub}
                        </div>
                      )}
                    </div>
                    {!useTwoColGrid && answered && isThisCorrect && (
                      <CheckCircle2 className="w-5 h-5 shrink-0" />
                    )}
                    {!useTwoColGrid && answered && isThisPicked && !isThisCorrect && (
                      <XCircle className="w-5 h-5 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {answered && (
              <div
                className="motion-safe:animate-pop-in rounded-xl border px-3 py-2 text-[13px] leading-snug font-medium"
                style={{
                  backgroundColor: isCorrect
                    ? 'var(--theme-success-soft)'
                    : 'var(--theme-danger-soft)',
                  borderColor: isCorrect ? 'var(--theme-success)' : 'var(--theme-danger)',
                  color: 'var(--theme-ink)',
                }}
              >
                <span
                  className="font-extrabold mr-1.5"
                  style={{ color: isCorrect ? 'var(--theme-success)' : 'var(--theme-danger)' }}
                >
                  {isCorrect ? 'Nghe chuẩn rồi!' : 'Chưa đúng:'}
                </span>
                {card.explain}
              </div>
            )}
          </div>
        );
      }

      case 'sentence': {
        const st = sentenceStates[card.id] ?? {
          selectedIds: [],
          checked: false,
          isCorrect: false,
        };
        const tileById = new Map(card.tiles.map((t) => [t.id, t]));
        const correctSentenceHanzi = card.answerIds
          .map((id) => tileById.get(id)?.hanzi ?? '')
          .join('');

        return (
          <div className="flex flex-col gap-2.5">
            <span
              className="self-start px-2.5 py-0.5 rounded-full text-xs font-bold"
              style={{
                backgroundColor: 'var(--theme-accent-soft)',
                color: 'var(--theme-accent)',
              }}
            >
              Ghép câu đúng thứ tự
            </span>

            <h2 className="text-[16.5px] font-bold leading-snug">{card.prompt}</h2>

            {/* Answer tray */}
            <div
              className="min-h-[64px] rounded-2xl border-2 border-dashed p-2 flex flex-wrap items-center gap-1.5"
              style={{
                backgroundColor: st.checked
                  ? st.isCorrect
                    ? 'var(--theme-success-soft)'
                    : 'var(--theme-danger-soft)'
                  : 'var(--theme-surface-subtle)',
                borderColor: st.checked
                  ? st.isCorrect
                    ? 'var(--theme-success)'
                    : 'var(--theme-danger)'
                  : 'var(--theme-border-strong)',
              }}
            >
              {st.selectedIds.length === 0 ? (
                <span
                  className="text-xs font-medium px-1.5"
                  style={{ color: 'var(--theme-muted-ink)' }}
                >
                  Chạm các mảnh từ bên dưới để xếp thành câu...
                </span>
              ) : (
                st.selectedIds.map((id) => {
                  const tile = tileById.get(id);
                  if (!tile) return null;
                  return (
                    <button
                      key={id}
                      type="button"
                      disabled={st.checked}
                      onClick={() => handleRemoveTile(card.id, id)}
                      className="rounded-xl border px-2.5 py-1 text-center transition-transform active:scale-95 cursor-pointer disabled:cursor-default"
                      style={{
                        backgroundColor: 'var(--theme-surface)',
                        borderColor: 'var(--theme-accent)',
                      }}
                    >
                      <div className="font-hanzi text-[16px] font-bold leading-tight">
                        {tile.hanzi}
                      </div>
                      <div className="text-[11px] font-bold leading-tight">
                        {renderToneColoredPinyin(tile.pinyin)}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Word tiles */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              {card.tiles.map((tile) => {
                const used = st.selectedIds.includes(tile.id);
                return (
                  <button
                    key={tile.id}
                    type="button"
                    disabled={used || st.checked}
                    onClick={() => handleAddTile(card.id, tile.id, tile.hanzi)}
                    className="min-h-[54px] min-w-[76px] rounded-2xl border-2 px-3 py-1.5 text-center transition-transform active:scale-95 cursor-pointer disabled:cursor-default"
                    style={{
                      backgroundColor: used ? 'var(--theme-surface-subtle)' : 'var(--theme-surface)',
                      borderColor: used ? 'var(--theme-border)' : 'var(--theme-border-strong)',
                      opacity: used ? 0.35 : 1,
                    }}
                  >
                    <div className="font-hanzi text-[17px] font-bold leading-tight">
                      {tile.hanzi}
                    </div>
                    <div className="text-[11.5px] font-bold leading-tight mt-0.5">
                      {renderToneColoredPinyin(tile.pinyin)}
                    </div>
                    <div
                      className="text-[10.5px] leading-tight mt-0.5"
                      style={{ color: 'var(--theme-muted-ink)' }}
                    >
                      {tile.gloss}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Check / Reset row */}
            {!st.checked ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={st.selectedIds.length === 0}
                  onClick={() => handleResetSentence(card.id)}
                  className="min-h-[46px] px-4 rounded-xl border text-sm font-bold inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--theme-surface)',
                    borderColor: 'var(--theme-border-strong)',
                    color: 'var(--theme-ink)',
                  }}
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Xếp lại</span>
                </button>

                <button
                  type="button"
                  disabled={st.selectedIds.length === 0}
                  onClick={() => handleCheckSentence(card)}
                  className="min-h-[46px] flex-1 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-40 transition-transform active:scale-[0.98] cursor-pointer"
                  style={{
                    backgroundColor: 'var(--theme-accent)',
                    color: 'var(--theme-accent-ink)',
                  }}
                >
                  <Check className="w-4 h-4" />
                  <span>Kiểm tra</span>
                </button>
              </div>
            ) : (
              <div
                className="motion-safe:animate-pop-in rounded-xl border px-3 py-2 flex items-start justify-between gap-2"
                style={{
                  backgroundColor: st.isCorrect
                    ? 'var(--theme-success-soft)'
                    : 'var(--theme-danger-soft)',
                  borderColor: st.isCorrect ? 'var(--theme-success)' : 'var(--theme-danger)',
                }}
              >
                <div className="text-[13px] leading-snug">
                  <div
                    className="font-extrabold"
                    style={{ color: st.isCorrect ? 'var(--theme-success)' : 'var(--theme-danger)' }}
                  >
                    {st.isCorrect ? 'Ghép chuẩn rồi!' : `Câu đúng: ${correctSentenceHanzi}`}
                  </div>
                  <div className="mt-0.5">{card.explain}</div>
                </div>
                {(() => {
                  const sentenceSpeaking = isSpeakingMatch(correctSentenceHanzi, false);
                  return (
                    <button
                      type="button"
                      onClick={() => triggerSpeak(correctSentenceHanzi, false)}
                      className="min-h-[38px] min-w-[88px] px-2.5 rounded-xl border text-xs font-bold shrink-0 inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
                      style={{
                        backgroundColor: sentenceSpeaking
                          ? 'var(--theme-accent-soft)'
                          : 'var(--theme-surface)',
                        borderColor: sentenceSpeaking
                          ? 'var(--theme-accent)'
                          : 'var(--theme-border-strong)',
                        color: sentenceSpeaking ? 'var(--theme-accent)' : 'var(--theme-ink)',
                      }}
                    >
                      <Volume2
                        className={`w-3.5 h-3.5 shrink-0 ${sentenceSpeaking ? 'motion-safe:animate-pulse' : ''}`}
                      />
                      <span>{sentenceSpeaking ? 'Đang đọc…' : 'Nghe'}</span>
                    </button>
                  );
                })()}
              </div>
            )}
          </div>
        );
      }

      case 'write': {
        const grade = writeGrades[card.id] ?? null;
        const minScore = card.minScore ?? 70;
        const scoreStyle = grade ? getScoreBadgeColors(grade.totalScore) : null;
        const effectiveWriteMode = writeModeOverride ?? card.mode;
        const isEasyTrace = effectiveWriteMode === 'trace';

        return (
          <div className="flex flex-col gap-1.5">
            {/* Compact top info row */}
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2 min-w-0 flex-1">
                <span
                  className="font-hanzi text-2xl font-bold w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: 'var(--theme-surface-subtle)',
                    borderColor: 'var(--theme-border)',
                  }}
                >
                  {card.char}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-extrabold">
                      {renderToneColoredPinyin(card.pinyin)}
                    </span>
                    <button
                      type="button"
                      onClick={() => triggerSpeak(card.char, false)}
                      aria-label={`Nghe chữ ${card.char}`}
                      className="min-h-[40px] min-w-[40px] -my-2 inline-flex items-center justify-center rounded-lg cursor-pointer"
                      style={{ color: 'var(--theme-accent)' }}
                    >
                      <Volume2
                        className={`w-4 h-4 ${isSpeakingMatch(card.char, false) ? 'motion-safe:animate-pulse' : ''}`}
                      />
                    </button>
                  </div>
                  <div
                    className="text-[12.5px] font-semibold leading-snug line-clamp-2"
                    style={{ color: 'var(--theme-ink)' }}
                  >
                    {card.prompt}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  writeResetGuardUntilRef.current = Date.now() + 300;
                  setShowWriteModel((v) => {
                    const next = !v;
                    if (next) setWriteRetryHintVisible(false);
                    return next;
                  });
                }}
                className="min-h-[42px] px-2.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                style={{
                  backgroundColor: showWriteModel
                    ? 'var(--theme-accent)'
                    : 'var(--theme-surface-subtle)',
                  borderColor: showWriteModel ? 'var(--theme-accent)' : 'var(--theme-border-strong)',
                  color: showWriteModel ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
                }}
              >
                {showWriteModel ? <PenTool className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{showWriteModel ? 'Tập viết' : 'Chạy mẫu'}</span>
              </button>
            </div>

            {/* 1-Tap Gentle Assist Mode Switch: Tô theo (dễ hơn) <-> Tự viết chấm % */}
            <div
              role="group"
              aria-label="Chọn chế độ luyện viết"
              className="grid grid-cols-2 p-0.5 rounded-xl border gap-1"
              style={{
                backgroundColor: 'var(--theme-surface-subtle)',
                borderColor: 'var(--theme-border)',
              }}
            >
              <button
                type="button"
                aria-pressed={!showWriteModel && isEasyTrace}
                onClick={() => {
                  writeResetGuardUntilRef.current = Date.now() + 300;
                  setShowWriteModel(false);
                  setWriteModeOverride('trace');
                }}
                className="min-h-[42px] rounded-lg px-2 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer"
                style={
                  !showWriteModel && isEasyTrace
                    ? {
                        backgroundColor: 'var(--theme-surface)',
                        color: 'var(--theme-accent)',
                        boxShadow: 'var(--theme-shadow-sm)',
                      }
                    : {
                        backgroundColor: 'transparent',
                        color: 'var(--theme-muted-ink)',
                      }
                }
              >
                Tô theo (dễ hơn)
              </button>
              <button
                type="button"
                aria-pressed={!showWriteModel && !isEasyTrace}
                onClick={() => {
                  writeResetGuardUntilRef.current = Date.now() + 300;
                  setShowWriteModel(false);
                  setWriteModeOverride(card.mode === 'guided' ? 'guided' : 'freehand');
                }}
                className="min-h-[42px] rounded-lg px-2 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer"
                style={
                  !showWriteModel && !isEasyTrace
                    ? {
                        backgroundColor: 'var(--theme-surface)',
                        color: 'var(--theme-accent)',
                        boxShadow: 'var(--theme-shadow-sm)',
                      }
                    : {
                        backgroundColor: 'transparent',
                        color: 'var(--theme-muted-ink)',
                      }
                }
              >
                Tự viết chấm %
              </button>
            </div>

            <div
              className="flex items-center gap-1.5 text-[12px] leading-snug"
              style={{
                color:
                  writeRetryHintVisible && !grade && !showWriteModel
                    ? 'var(--theme-accent)'
                    : 'var(--theme-muted-ink)',
              }}
            >
              {!grade && !showWriteModel && (
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0 motion-safe:animate-pulse"
                  style={{ backgroundColor: 'var(--theme-accent)' }}
                  aria-hidden="true"
                />
              )}
              <span className={writeRetryHintVisible && !grade && !showWriteModel ? 'font-bold' : ''}>
                {showWriteModel
                  ? 'Xem thứ tự từng nét rồi bấm Tập viết'
                  : grade
                    ? card.hint
                    : writeRetryHintVisible
                      ? "Cứ bình tĩnh, bấm 'Chạy mẫu' để xem thứ tự nét nhé!"
                      : effectiveWriteMode === 'freehand'
                        ? `${card.hint} · Viết xong bấm Chấm điểm %`
                        : `${card.hint} · Chạm chấm đỏ để bắt đầu`}
              </span>
            </div>

            {/* Full-width wrapper so action buttons sit side-by-side cleanly while square canvas stays 172px/228px */}
            <div className="w-full flex flex-col items-center">
              {hanziLoading ? (
                <div
                  className="w-[172px] h-[172px] [@media(min-height:701px)]:w-[228px] [@media(min-height:701px)]:h-[228px] rounded-2xl border flex items-center justify-center text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--theme-surface-subtle)',
                    borderColor: 'var(--theme-border)',
                    color: 'var(--theme-muted-ink)',
                  }}
                >
                  Đang mở bảng viết...
                </div>
              ) : hanziError || !hanziData ? (
                <div
                  className="w-full rounded-2xl border p-4 text-center text-xs font-medium"
                  style={{
                    backgroundColor: 'var(--theme-surface-subtle)',
                    borderColor: 'var(--theme-border)',
                    color: 'var(--theme-muted-ink)',
                  }}
                >
                  {hanziError ?? 'Chưa tải được dữ liệu nét chữ này. Bạn có thể bấm Tiếp tục.'}
                </div>
              ) : (
                <div className="w-full [&>div]:gap-2 [&>div>div:first-child]:max-w-[172px] [@media(min-height:701px)]:[&>div>div:first-child]:max-w-[228px] [&>div>div:first-child_svg_circle[r='26']]:motion-safe:animate-pulse [&>div>div:last-child_button]:min-h-[42px]">
                  <Suspense
                    fallback={
                      <div
                        className="mx-auto w-[172px] h-[172px] [@media(min-height:701px)]:w-[228px] [@media(min-height:701px)]:h-[228px] rounded-2xl border flex items-center justify-center text-xs font-semibold"
                        style={{
                          backgroundColor: 'var(--theme-surface-subtle)',
                          borderColor: 'var(--theme-border)',
                          color: 'var(--theme-muted-ink)',
                        }}
                      >
                        Đang mở bảng viết...
                      </div>
                    }
                  >
                    <LazyHanziCanvas
                      data={hanziData}
                      mode={showWriteModel ? 'demo' : effectiveWriteMode}
                      gridStyle="mizige"
                      highlightRadical={highlightRadical}
                      onToggleRadical={() => setHighlightRadical((v) => !v)}
                      selectedDiffStroke={selectedDiffStroke}
                      onSelectDiffStroke={setSelectedDiffStroke}
                      onGradeComplete={(res) => handleWriteGradeComplete(card, res)}
                      gradeResult={grade}
                      onClearGrade={handleWriteClearGrade}
                    />
                  </Suspense>
                </div>
              )}
            </div>

            {grade && scoreStyle ? (
              <div
                className="motion-safe:animate-pop-in rounded-xl border px-3 py-1.5 flex items-center justify-between gap-2 text-xs font-semibold"
                style={{
                  backgroundColor: scoreStyle.bg,
                  borderColor: scoreStyle.border,
                  color: 'var(--theme-ink)',
                }}
              >
                <span className="leading-snug">
                  {grade.totalScore >= minScore
                    ? 'Nét chữ gọn gàng và đúng thứ tự!'
                    : 'Ổn rồi — bạn có thể bấm Viết lại hoặc Tiếp tục.'}
                </span>
                <span
                  className="text-sm font-extrabold tabular-nums shrink-0"
                  style={{ color: scoreStyle.fg }}
                >
                  {grade.totalScore}%
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setWriteSkipped((prev) => ({ ...prev, [card.id]: true }));
                  handleAdvance();
                }}
                className="self-center min-h-[40px] px-3 text-xs font-medium underline underline-offset-2 cursor-pointer"
                style={{ color: 'var(--theme-muted-ink)' }}
              >
                Đang không tiện viết? Bỏ qua
              </button>
            )}
          </div>
        );
      }

      case 'speak': {
        const sp = speakResults[card.id];
        const displayedPoints = isRecording ? livePoints : sp?.userPoints ?? [];
        const scoreStyle = sp && sp.enoughSpeech ? getScoreBadgeColors(sp.score) : null;
        const speakPitchHeight = isShortScreen ? (micError ? 58 : 72) : 96;
        const normalActive = isSpeakingMatch(card.hanzi, false);
        const slowActive = isSpeakingMatch(card.hanzi, true);

        return (
          <div className={isShortScreen ? 'flex flex-col gap-1.5' : 'flex flex-col gap-2'}>
            <div
              className="text-[13px] [@media(min-height:701px)]:text-[13.5px] font-bold leading-snug"
              style={{ color: 'var(--theme-muted-ink)' }}
            >
              {card.prompt}
            </div>

            {/* Target phrase card: full-width Hanzi/Pinyin/Meaning + zero-jitter grid-stack audio row */}
            <div
              className="rounded-2xl border px-3 py-2 flex flex-col gap-1.5"
              style={{
                backgroundColor: 'var(--theme-surface-subtle)',
                borderColor: 'var(--theme-border)',
              }}
            >
              <div className="min-w-0">
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="font-hanzi text-[22px] [@media(min-height:701px)]:text-[26px] font-bold leading-tight">
                    {card.hanzi}
                  </span>
                  <span className="text-[14.5px] [@media(min-height:701px)]:text-[15.5px] font-extrabold leading-snug">
                    {renderToneColoredPinyin(card.pinyin)}
                  </span>
                </div>
                <div
                  className="text-xs leading-snug truncate mt-0.5"
                  style={{ color: 'var(--theme-muted-ink)' }}
                >
                  {card.meaning}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 w-full">
                <button
                  type="button"
                  onClick={() => triggerSpeak(card.hanzi, false)}
                  className="min-h-[42px] [@media(min-height:701px)]:min-h-[44px] w-full px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-transform active:scale-[0.98] cursor-pointer"
                  style={{
                    backgroundColor: 'var(--theme-accent)',
                    color: 'var(--theme-accent-ink)',
                  }}
                >
                  <Volume2
                    className={`w-4 h-4 shrink-0 ${normalActive ? 'motion-safe:animate-pulse' : ''}`}
                  />
                  <span>{normalActive ? 'Đang đọc…' : 'Nghe mẫu'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => triggerSpeak(card.hanzi, true)}
                  className="min-h-[42px] [@media(min-height:701px)]:min-h-[44px] w-full px-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-transform active:scale-[0.98] cursor-pointer"
                  style={{
                    backgroundColor: slowActive
                      ? 'var(--theme-accent-soft)'
                      : 'var(--theme-surface)',
                    borderColor: slowActive
                      ? 'var(--theme-accent)'
                      : 'var(--theme-border-strong)',
                    color: slowActive ? 'var(--theme-accent)' : 'var(--theme-ink)',
                  }}
                >
                  <Volume2
                    className={`w-3.5 h-3.5 shrink-0 ${slowActive ? 'motion-safe:animate-pulse' : ''}`}
                  />
                  <span>{slowActive ? 'Chậm…' : 'Nghe chậm'}</span>
                </button>
              </div>
            </div>

            <p
              className="text-[12px] [@media(min-height:701px)]:text-[12.5px] leading-snug line-clamp-2"
              style={{ color: 'var(--theme-muted-ink)' }}
            >
              Mẹo: {card.tip}
            </p>

            {/* Compact live pitch curve (fixed height placeholder while lazy-loading) */}
            {speakCurves ? (
              <Suspense
                fallback={
                  <div
                    className="w-full rounded-2xl border"
                    style={{
                      height: speakPitchHeight,
                      backgroundColor: 'var(--theme-surface-subtle)',
                      borderColor: 'var(--theme-border)',
                    }}
                  />
                }
              >
                <LazyPitchCanvas
                  targetCurve={speakCurves.targetCurve}
                  pairTargetCurves={speakCurves.pairTargetCurves}
                  userPoints={displayedPoints}
                  liveLevel={liveLevel}
                  isRecording={isRecording}
                  height={speakPitchHeight}
                  leftLabel={speakCurves.leftLabel}
                  rightLabel={speakCurves.rightLabel}
                />
              </Suspense>
            ) : (
              <div
                className="w-full rounded-2xl border"
                style={{
                  height: speakPitchHeight,
                  backgroundColor: 'var(--theme-surface-subtle)',
                  borderColor: 'var(--theme-border)',
                }}
              />
            )}

            {/* Big Mic Record Button */}
            <button
              type="button"
              onClick={() => void handleToggleSpeakRecord(card)}
              className="min-h-[46px] [@media(min-height:701px)]:min-h-[50px] w-full rounded-2xl text-[15px] font-bold inline-flex items-center justify-center gap-2 transition-transform active:scale-[0.98] cursor-pointer"
              style={{
                backgroundColor: isRecording ? 'var(--theme-danger)' : 'var(--theme-accent)',
                color: 'var(--theme-accent-ink)',
              }}
            >
              {isRecording ? <Square className="w-4 h-4" /> : <Mic className="w-5 h-5" />}
              <span>{isRecording ? 'Đang nghe... Bấm để chấm điểm' : 'Bấm để đọc thử'}</span>
            </button>

            {micError && (
              <div
                className="rounded-xl border px-3 py-1.5 text-xs font-semibold leading-snug"
                style={{
                  backgroundColor: 'var(--theme-warning-soft)',
                  borderColor: 'var(--theme-warning)',
                  color: 'var(--theme-ink)',
                }}
              >
                {micError}
              </div>
            )}

            {sp && (
              <div
                className="motion-safe:animate-pop-in rounded-xl border px-3 py-1.5 flex items-center justify-between gap-2 text-xs font-medium"
                style={{
                  backgroundColor: scoreStyle ? scoreStyle.bg : 'var(--theme-surface-subtle)',
                  borderColor: scoreStyle ? scoreStyle.border : 'var(--theme-border)',
                  color: 'var(--theme-ink)',
                }}
              >
                <span className="leading-snug">{sp.tipVi}</span>
                {sp.enoughSpeech && scoreStyle && (
                  <span
                    className="text-sm font-extrabold tabular-nums shrink-0"
                    style={{ color: scoreStyle.fg }}
                  >
                    {sp.score}%
                  </span>
                )}
              </div>
            )}

            {/* Always-available gentle skip button (prominent if mic is unavailable/denied) */}
            <button
              type="button"
              onClick={() => {
                stopAudioCaptureIfLoaded();
                setIsRecording(false);
                setSpeakSkipped((prev) => ({ ...prev, [card.id]: true }));
                handleAdvance();
              }}
              className={
                micError
                  ? 'min-h-[44px] w-full rounded-xl border text-[14px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer'
                  : 'self-center min-h-[40px] px-3 text-[13px] font-medium underline underline-offset-2 cursor-pointer'
              }
              style={
                micError
                  ? {
                      backgroundColor: 'var(--theme-surface-subtle)',
                      borderColor: 'var(--theme-border-strong)',
                      color: 'var(--theme-ink)',
                    }
                  : { color: 'var(--theme-muted-ink)' }
              }
            >
              Không tiện nói? Qua thẻ này
            </button>
          </div>
        );
      }
    }
  };

  return (
    <div
      className="h-[100dvh] w-full max-w-[460px] mx-auto flex flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--theme-bg)', color: 'var(--theme-ink)' }}
    >
      {/* Top Progress & Navigation Bar (h-12 shrink-0) */}
      <header className="h-12 shrink-0 px-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            stopAudioCaptureIfLoaded();
            onExit();
          }}
          className="min-h-[40px] px-2 rounded-xl text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
          style={{ color: 'var(--theme-muted-ink)' }}
          aria-label="Thoát bài học"
        >
          <X className="w-4 h-4" />
          <span>Thoát</span>
        </button>

        <div className="flex-1 min-w-0 flex flex-col gap-1">
          <div
            className="text-[11.5px] font-bold text-center truncate"
            style={{ color: 'var(--theme-ink)' }}
          >
            {progressInfo.label}
          </div>
          <div
            className="h-2 w-full rounded-full overflow-hidden"
            style={{ backgroundColor: 'var(--theme-surface-subtle)' }}
            role="progressbar"
            aria-valuenow={progressInfo.percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Tiến độ bài học"
          >
            <div
              className="h-full rounded-full transition-[width] duration-300"
              style={{
                width: `${progressInfo.percent}%`,
                backgroundColor: 'var(--theme-accent)',
              }}
            />
          </div>
        </div>

        {cardIndex > 0 ? (
          <button
            type="button"
            onClick={handleBack}
            className="min-h-[40px] px-1.5 rounded-xl text-[11.5px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
            style={{ color: 'var(--theme-ink)' }}
            aria-label="Thẻ trước"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Thẻ trước</span>
          </button>
        ) : (
          <div className="w-[74px] shrink-0" aria-hidden="true" />
        )}
      </header>

      {/* Center Stage: Zero-Scroll Card Container (supports horizontal swipe ONLY on intro/theory/bridge) */}
      <main
        className="flex-1 min-h-0 flex flex-col justify-center px-3.5 py-1.5 overflow-hidden"
        onTouchStart={(e) => {
          if (
            !currentCard ||
            (currentCard.kind !== 'intro' &&
              currentCard.kind !== 'theory' &&
              currentCard.kind !== 'bridge')
          ) {
            touchStartRef.current = null;
            return;
          }
          const t = e.touches[0];
          if (t) {
            touchStartRef.current = { x: t.clientX, y: t.clientY };
          }
        }}
        onTouchEnd={(e) => {
          const start = touchStartRef.current;
          touchStartRef.current = null;
          if (!start) return;
          const t = e.changedTouches[0];
          if (!t) return;
          const dx = t.clientX - start.x;
          const dy = Math.abs(t.clientY - start.y);
          if (Math.abs(dx) >= 64 && dy < 40) {
            if (dx < 0) {
              handleAdvance();
            } else if (dx > 0 && cardIndex > 0) {
              handleBack();
            }
          }
        }}
        onTouchCancel={() => {
          touchStartRef.current = null;
        }}
      >
        {currentCard && (
          <div
            key={currentCard.id}
            className="deck-card-body motion-safe:animate-pop-in w-full max-h-full rounded-[24px] border p-3 [@media(min-height:701px)]:p-4 flex flex-col overflow-hidden"
            style={{
              backgroundColor: 'var(--theme-surface)',
              borderColor: 'var(--theme-border)',
              boxShadow: 'var(--theme-shadow-sm)',
              animationDuration: '140ms',
            }}
          >
            {renderCardBody(currentCard)}
          </div>
        )}
      </main>

      {/* Bottom Thumb Zone (Single Giant Primary CTA + First-Time Hint on Day 1 Card 1) */}
      <footer className="shrink-0 px-4 pt-1.5 pb-[max(14px,env(safe-area-inset-bottom))] flex flex-col gap-1.5">
        {deck.day === 1 && cardIndex === 0 && !firstTapHintDone && (
          <div
            className="self-center px-3 py-0.5 rounded-full text-[12px] font-bold"
            style={{
              backgroundColor: 'var(--theme-accent-soft)',
              color: 'var(--theme-accent)',
            }}
          >
            Chạm nút bên dưới để sang thẻ tiếp theo
          </div>
        )}
        <button
          type="button"
          disabled={bottomCta.disabled}
          onClick={handleAdvance}
          className="min-h-[54px] w-full rounded-2xl text-[16px] font-bold inline-flex items-center justify-center gap-2 transition-transform active:scale-[0.98] cursor-pointer disabled:cursor-not-allowed"
          style={
            bottomCta.disabled
              ? {
                  backgroundColor: 'var(--theme-surface-subtle)',
                  color: 'var(--theme-muted-ink)',
                  border: '1.5px solid var(--theme-border)',
                }
              : {
                  backgroundColor: 'var(--theme-accent)',
                  color: 'var(--theme-accent-ink)',
                }
          }
        >
          <span>{bottomCta.label}</span>
          {!bottomCta.disabled && <ArrowRight className="w-5 h-5" />}
        </button>
      </footer>
    </div>
  );
};
