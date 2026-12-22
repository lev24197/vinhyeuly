import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import {
  DECK_60_SUMMARIES,
  MONTH_CAPSTONE_SUMMARIES,
  SITUATION_COUNT,
  WEEKLY_CHECKPOINT_SUMMARIES,
  getTopMistakeTags,
  type DayDeck,
} from '@mandarin-studio/shared/deck60/summaries';
import { getTopWeakAreas } from '@mandarin-studio/shared/progress';
import { HomePathView } from './components/deck/HomePathView';
import type { LessonDeckCompleteResult } from './components/deck/LessonDeckPlayer';
import { MobileShell, type MainTabId } from './components/shell/MobileShell';
import {
  OfflineChunkBoundary,
  OfflineChunkFallback,
  lazyRecoverable,
} from './components/shell/OfflineChunkBoundary';
import type { PracticeToolId } from './components/shell/PracticeHubView';
import {
  getCurrentWeekStudyDays,
  loadLessonBookmark,
  loadWelcomeDismissed,
  saveWelcomeDismissed,
  useDeck60Progress,
} from './utils/deck60Store';
import { useStudyProgress } from './utils/progressStore';
import {
  ACCOUNT_SCOPE_CHANGE_EVENT,
  getLocalStorageSafe,
  setActiveAccountScope,
} from './utils/studyStorage';

const LazyLessonDeckPlayer = lazyRecoverable(() =>
  import('./components/deck/LessonDeckPlayer').then((m) => ({ default: m.LessonDeckPlayer }))
);
const LazySituationsListView = lazyRecoverable(async () => {
  const [viewMod, extraMod] = await Promise.all([
    import('./components/deck/SituationsListView'),
    import('@mandarin-studio/shared/deck60/extra'),
  ]);
  const SituationsView = viewMod.SituationsListView;
  const BoundSituationsListView: React.FC<
    Omit<React.ComponentProps<typeof SituationsView>, 'situations'>
  > = (props) => <SituationsView {...props} situations={extraMod.REAL_LIFE_SITUATIONS} />;
  return { default: BoundSituationsListView };
});
const LazyPracticeHubView = lazyRecoverable(() =>
  import('./components/shell/PracticeHubView').then((m) => ({ default: m.PracticeHubView }))
);
const LazyProfileAccountView = lazyRecoverable(() =>
  import('./components/shell/ProfileAccountView').then((m) => ({ default: m.ProfileAccountView }))
);
const LazyWritingStudio = lazyRecoverable(() =>
  import('./components/writing/WritingStudio').then((m) => ({ default: m.WritingStudio }))
);
const LazyPronunciationHub = lazyRecoverable(() =>
  import('./components/tones/PronunciationHub').then((m) => ({ default: m.PronunciationHub }))
);
const LazyListeningLab = lazyRecoverable(() =>
  import('./components/listening/ListeningLab').then((m) => ({ default: m.ListeningLab }))
);
const LazyPinyinStudio = lazyRecoverable(() =>
  import('./components/pinyin/PinyinStudio').then((m) => ({ default: m.PinyinStudio }))
);
const LazyResourcesLibrary = lazyRecoverable(() =>
  import('./components/resources/ResourcesLibrary').then((m) => ({ default: m.ResourcesLibrary }))
);

const PRACTICE_TOOL_TITLES: Record<PracticeToolId, string> = {
  situations: 'Tình huống giao tiếp',
  writing: 'Viết chữ chấm điểm %',
  tones: 'Luyện nói & thanh điệu %',
  listening: 'Nghe phân biệt âm',
  pinyin: 'Bảng phát âm & khẩu hình',
  resources: 'Tài liệu & in giấy viết',
};

/**
 * Synchronously reads signed-in display name and restores per-user storage scope
 * WITHOUT statically importing `authService` (keeps `feature-auth` lazy until the Tôi tab opens).
 */
function readLightweightUserName(syncScope = false): string | null {
  const storage = getLocalStorageSafe();
  if (!storage) {
    if (syncScope) setActiveAccountScope(null);
    return null;
  }
  try {
    const rawSession = storage.getItem('hzs_session_v1');
    if (!rawSession) {
      if (syncScope) setActiveAccountScope(null);
      return null;
    }
    const session = JSON.parse(rawSession) as { userId?: unknown };
    const userId = typeof session?.userId === 'string' ? session.userId : '';
    if (!userId) {
      if (syncScope) setActiveAccountScope(null);
      return null;
    }

    const rawAccounts = storage.getItem('hzs_accounts_v1');
    const accounts = rawAccounts ? (JSON.parse(rawAccounts) as Record<string, unknown>[]) : [];
    const rec = Array.isArray(accounts)
      ? accounts.find((a) => a && typeof a === 'object' && a.id === userId)
      : undefined;

    if (!rec) {
      if (syncScope) setActiveAccountScope(null);
      return null;
    }

    if (syncScope) setActiveAccountScope(userId);
    if (typeof rec.displayName === 'string' && rec.displayName.trim()) {
      return rec.displayName.trim();
    }
    if (typeof rec.username === 'string' && rec.username.trim()) {
      return rec.username.trim();
    }
    return 'Bạn';
  } catch {
    if (syncScope) setActiveAccountScope(null);
    return null;
  }
}

interface InitialRoute {
  tab: MainTabId;
  tool: PracticeToolId | null;
  writingChar?: string;
}

function parseInitialRoute(): InitialRoute {
  const defaults: InitialRoute = { tab: 'home', tool: null };
  if (typeof window === 'undefined') return defaults;
  try {
    const params = new URLSearchParams(window.location.search);
    const rawTab = (params.get('tab') || '').trim().toLowerCase();
    const rawTool = (params.get('tool') || '').trim().toLowerCase();
    const rawChar = (params.get('char') || '').trim();

    if (rawTab === 'profile') return { tab: 'profile', tool: null };
    if (rawTab === 'situations' || (rawTab === 'practice' && rawTool === 'situations')) {
      return { tab: 'practice', tool: 'situations' };
    }
    if (rawTab === 'writing' || (rawTab === 'practice' && rawTool === 'writing')) {
      return { tab: 'practice', tool: 'writing', writingChar: rawChar || undefined };
    }
    if (rawTab === 'tones' || rawTab === 'pronunciation' || (rawTab === 'practice' && rawTool === 'tones')) {
      return { tab: 'practice', tool: 'tones' };
    }
    if (rawTab === 'listening' || (rawTab === 'practice' && rawTool === 'listening')) {
      return { tab: 'practice', tool: 'listening' };
    }
    if (rawTab === 'pinyin' || (rawTab === 'practice' && rawTool === 'pinyin')) {
      return { tab: 'practice', tool: 'pinyin' };
    }
    if (rawTab === 'resources' || (rawTab === 'practice' && rawTool === 'resources')) {
      return { tab: 'practice', tool: 'resources' };
    }
    if (rawTab === 'practice') {
      return { tab: 'practice', tool: null };
    }
    return defaults;
  } catch {
    return defaults;
  }
}

function LoadingPanel({ label }: { label: string }) {
  return (
    <div className="px-4 py-12 flex flex-col items-center justify-center gap-3 min-h-[240px]">
      <Loader2 className="w-7 h-7 animate-spin" style={{ color: 'var(--theme-accent)' }} />
      <div className="text-[14px] font-semibold" style={{ color: 'var(--theme-muted-ink)' }}>
        Đang mở {label}...
      </div>
    </div>
  );
}

export default function App() {
  // Synchronously restore active account scope BEFORE loading per-user stores
  const [userName, setUserName] = useState<string | null>(() => readLightweightUserName(true));
  const initialRoute = useMemo(() => parseInitialRoute(), []);

  const [activeTab, setActiveTab] = useState<MainTabId>(initialRoute.tab);
  const [activeTool, setActiveTool] = useState<PracticeToolId | null>(initialRoute.tool);
  const [activeDeck, setActiveDeck] = useState<DayDeck | null>(null);
  const [activeDeckInitialCard, setActiveDeckInitialCard] = useState<number>(0);
  const [offlineDeckRetry, setOfflineDeckRetry] = useState<(() => void) | null>(null);
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );
  const [welcomeDismissed, setWelcomeDismissed] = useState<boolean>(() => loadWelcomeDismissed());
  const [writingChar, setWritingChar] = useState<string | undefined>(initialRoute.writingChar);
  const [toneInitialText, setToneInitialText] = useState<string | undefined>(undefined);
  const [printablePayload, setPrintablePayload] = useState<{
    chars: string[];
    title?: string;
  } | null>(null);

  const ttsLoadedRef = useRef<boolean>(false);
  const deckLoadSeqRef = useRef<number>(0);

  const {
    deckProgress,
    bookmark,
    completedSituationDays,
    studyDates,
    completeDay,
    setLessonBookmark,
    clearBookmark,
    recordWritingBest,
    recordToneBest,
  } = useDeck60Progress();
  const {
    progress,
    recordWriting,
    recordTone,
    recordListening,
    setAnkiQueue,
  } = useStudyProgress();

  // Keep greeting & storage scope synced when user signs in/out on the Tôi tab
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncAuth = () => {
      setUserName(readLightweightUserName(true));
      setWelcomeDismissed(loadWelcomeDismissed());
    };
    window.addEventListener('hzs:auth-change', syncAuth);
    window.addEventListener(ACCOUNT_SCOPE_CHANGE_EVENT, syncAuth);
    window.addEventListener('storage', syncAuth);
    return () => {
      window.removeEventListener('hzs:auth-change', syncAuth);
      window.removeEventListener(ACCOUNT_SCOPE_CHANGE_EVENT, syncAuth);
      window.removeEventListener('storage', syncAuth);
    };
  }, []);

  // Track live browser online/offline state for calm inline Home status pill
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const stopTtsIfUsed = useCallback(() => {
    if (!ttsLoadedRef.current) return;
    void import('./services/ttsService')
      .then(({ stopSpeaking }) => {
        stopSpeaking();
      })
      .catch(() => {
        // Ignore dynamic chunk rejection if user switches views offline before TTS was cached
      });
  }, []);

  useEffect(() => {
    return () => {
      stopTtsIfUsed();
    };
  }, [stopTtsIfUsed]);

  // Reset scroll cleanly when switching sub-tools so users always land at the top
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo(0, 0);
    }
  }, [activeTool]);

  const handleSpeak = useCallback((text: string, slow?: boolean) => {
    ttsLoadedRef.current = true;
    void import('./services/ttsService')
      .then(({ speakMandarin }) => {
        speakMandarin(text, { slow });
      })
      .catch(() => {
        // Ignore offline TTS chunk load failure gracefully
      });
  }, []);

  const handleGoHome = useCallback(() => {
    stopTtsIfUsed();
    deckLoadSeqRef.current++;
    setOfflineDeckRetry(null);
    setActiveDeck(null);
    setActiveTool(null);
    setPrintablePayload(null);
    setActiveTab('home');
  }, [stopTtsIfUsed]);

  const handleSelectTab = useCallback(
    (nextTab: MainTabId) => {
      stopTtsIfUsed();
      setOfflineDeckRetry(null);
      setActiveTab(nextTab);
      if (nextTab !== 'practice') {
        setActiveTool(null);
      }
    },
    [stopTtsIfUsed]
  );

  const loadDayDeckSlice = useCallback(async (day: number): Promise<DayDeck> => {
    if (day <= 30) {
      const { getMonth1DayDeck } = await import('@mandarin-studio/shared/deck60/month1');
      return getMonth1DayDeck(day);
    }
    const { getMonth2DayDeck } = await import('@mandarin-studio/shared/deck60/month2');
    return getMonth2DayDeck(day);
  }, []);

  const handleOpenDay = useCallback(
    (day: number) => {
      stopTtsIfUsed();
      ttsLoadedRef.current = true;
      setOfflineDeckRetry(null);
      const seq = ++deckLoadSeqRef.current;
      void loadDayDeckSlice(day)
        .then((deck) => {
          if (seq !== deckLoadSeqRef.current) return;
          const latestBookmark = loadLessonBookmark();
          const resumeIdx =
            latestBookmark &&
            latestBookmark.day === deck.day &&
            latestBookmark.cardIndex > 0 &&
            latestBookmark.cardIndex < deck.cards.length
              ? latestBookmark.cardIndex
              : 0;
          setActiveDeckInitialCard(resumeIdx);
          setActiveDeck(deck);
        })
        .catch(() => {
          if (seq !== deckLoadSeqRef.current) return;
          setActiveDeck(null);
          setOfflineDeckRetry(() => () => handleOpenDay(day));
        });
    },
    [loadDayDeckSlice, stopTtsIfUsed]
  );

  const handleOpenSpecialDeck = useCallback(
    (deck: DayDeck) => {
      stopTtsIfUsed();
      ttsLoadedRef.current = true;
      setOfflineDeckRetry(null);
      deckLoadSeqRef.current++;
      setActiveDeckInitialCard(0);
      setActiveDeck(deck);
    },
    [stopTtsIfUsed]
  );

  const handleOpenCheckpoint = useCallback(
    (week: number) => {
      stopTtsIfUsed();
      ttsLoadedRef.current = true;
      setOfflineDeckRetry(null);
      const seq = ++deckLoadSeqRef.current;
      void import('@mandarin-studio/shared/deck60/extra')
        .then(({ getWeeklyCheckpoint }) => {
          if (seq !== deckLoadSeqRef.current) return;
          const cp = getWeeklyCheckpoint(week);
          if (!cp) return;
          setActiveDeckInitialCard(0);
          setActiveDeck(cp);
        })
        .catch(() => {
          if (seq !== deckLoadSeqRef.current) return;
          setActiveDeck(null);
          setOfflineDeckRetry(() => () => handleOpenCheckpoint(week));
        });
    },
    [stopTtsIfUsed]
  );

  const handleOpenCapstone = useCallback(
    (day: number) => {
      stopTtsIfUsed();
      ttsLoadedRef.current = true;
      setOfflineDeckRetry(null);
      const seq = ++deckLoadSeqRef.current;
      void import('@mandarin-studio/shared/deck60/extra')
        .then(({ getMonthCapstone }) => {
          if (seq !== deckLoadSeqRef.current) return;
          const capstone = getMonthCapstone(day);
          if (!capstone) return;
          setActiveDeckInitialCard(0);
          setActiveDeck(capstone);
        })
        .catch(() => {
          if (seq !== deckLoadSeqRef.current) return;
          setActiveDeck(null);
          setOfflineDeckRetry(() => () => handleOpenCapstone(day));
        });
    },
    [stopTtsIfUsed]
  );

  const handleOpenMistakeReview = useCallback(() => {
    stopTtsIfUsed();
    ttsLoadedRef.current = true;
    setOfflineDeckRetry(null);
    const seq = ++deckLoadSeqRef.current;
    const counts = deckProgress.mistakeCounts;
    void import('@mandarin-studio/shared/deck60')
      .then(({ buildMistakeReviewDeck }) => {
        if (seq !== deckLoadSeqRef.current) return;
        setActiveDeckInitialCard(0);
        setActiveDeck(buildMistakeReviewDeck(counts, 6));
      })
      .catch(() => {
        if (seq !== deckLoadSeqRef.current) return;
        setActiveDeck(null);
        setOfflineDeckRetry(() => () => handleOpenMistakeReview());
      });
  }, [deckProgress.mistakeCounts, stopTtsIfUsed]);

  const handleDismissWelcome = useCallback(() => {
    saveWelcomeDismissed(true);
    setWelcomeDismissed(true);
  }, []);

  const activeDeckDay = activeDeck?.day ?? null;
  const activeDeckLength = activeDeck?.cards.length ?? 0;

  const handleCardChange = useCallback(
    (cardIndex: number) => {
      if (activeDeckDay === null || activeDeckDay < 1 || activeDeckDay > 60) return;
      if (cardIndex > 0) {
        setLessonBookmark(activeDeckDay, cardIndex, activeDeckLength);
      } else {
        const existing = loadLessonBookmark();
        if (existing && existing.day === activeDeckDay) {
          clearBookmark();
        }
      }
    },
    [activeDeckDay, activeDeckLength, clearBookmark, setLessonBookmark]
  );

  const handleExitDeck = useCallback(() => {
    stopTtsIfUsed();
    setActiveDeck(null);
  }, [stopTtsIfUsed]);

  const handleCompleteDeck = useCallback(
    (result: LessonDeckCompleteResult) => {
      completeDay(result);
      for (const w of result.writingScores) {
        recordWriting({ char: w.char, score: w.score });
      }
    },
    [completeDay, recordWriting]
  );

  const handleOpenTool = useCallback(
    (tool: PracticeToolId) => {
      stopTtsIfUsed();
      if (tool === 'tones' || tool === 'listening' || tool === 'pinyin') {
        ttsLoadedRef.current = true;
      }
      if (tool === 'resources') {
        setPrintablePayload(null);
      }
      setActiveTab('practice');
      setActiveTool(tool);
    },
    [stopTtsIfUsed]
  );

  const handleOpenPrintable = useCallback(
    (chars: string[], title?: string) => {
      stopTtsIfUsed();
      setActiveDeck(null);
      setPrintablePayload({ chars, title });
      setActiveTab('practice');
      setActiveTool('resources');
    },
    [stopTtsIfUsed]
  );

  const handleCloseTool = useCallback(() => {
    stopTtsIfUsed();
    setActiveTool(null);
    setPrintablePayload(null);
  }, [stopTtsIfUsed]);

  const handleJumpToWriting = useCallback(
    (char: string) => {
      stopTtsIfUsed();
      setWritingChar(char);
      setActiveTab('practice');
      setActiveTool('writing');
    },
    [stopTtsIfUsed]
  );

  const handleJumpToTones = useCallback(
    (text: string) => {
      stopTtsIfUsed();
      ttsLoadedRef.current = true;
      setToneInitialText(text);
      setActiveTab('practice');
      setActiveTool('tones');
    },
    [stopTtsIfUsed]
  );

  const handleResourcesJumpToTab = useCallback(
    (rawTab: string) => {
      const normalized = rawTab.trim().toLowerCase();
      if (normalized === 'writing') {
        handleOpenTool('writing');
      } else if (normalized === 'tones' || normalized === 'pronunciation') {
        handleOpenTool('tones');
      } else if (normalized === 'pinyin') {
        handleOpenTool('pinyin');
      } else if (normalized === 'listening') {
        handleOpenTool('listening');
      } else if (normalized === 'situations') {
        handleOpenTool('situations');
      } else if (normalized === 'practice') {
        setActiveTool(null);
        setActiveTab('practice');
      } else {
        setActiveTool(null);
        setActiveTab('home');
      }
    },
    [handleOpenTool]
  );

  const handleRecordWriting = useCallback(
    (res: { char: string; score: number; weakStrokeTypes?: string[] }) => {
      recordWriting(res);
      recordWritingBest(res.char, res.score);
    },
    [recordWriting, recordWritingBest]
  );

  const handleRecordTone = useCallback(
    (res: { tone: 1 | 2 | 3 | 4 | 5; pairKey?: string; score: number; trapId?: string }) => {
      recordTone(res);
      recordToneBest(res.pairKey ?? `T${res.tone}`, res.score);
    },
    [recordTone, recordToneBest]
  );

  const topMistakes = useMemo(
    () => getTopMistakeTags(deckProgress.mistakeCounts, 5),
    [deckProgress.mistakeCounts]
  );

  const currentWeekStudyDays = useMemo(
    () =>
      getCurrentWeekStudyDays({
        studyDates,
        lastStudyDate: deckProgress.lastStudyDate,
      }),
    [studyDates, deckProgress.lastStudyDate]
  );

  const studiedToday = useMemo(
    () => currentWeekStudyDays.some((d) => d.isToday && d.studied),
    [currentWeekStudyDays]
  );

  const completedSituationCount = useMemo(
    () => completedSituationDays.filter((d) => d >= 101 && d <= 199).length,
    [completedSituationDays]
  );

  const completedCheckpointCount = useMemo(
    () => completedSituationDays.filter((d) => d >= 201 && d <= 210).length,
    [completedSituationDays]
  );

  const totalCheckpointCount =
    WEEKLY_CHECKPOINT_SUMMARIES.length + MONTH_CAPSTONE_SUMMARIES.length;

  const masteredWritingScores = useMemo(() => {
    const map: Record<string, number> = { ...deckProgress.writingBestScores };
    for (const [ch, stat] of Object.entries(progress.writingScores)) {
      map[ch] = Math.max(map[ch] ?? 0, stat.best);
    }
    return map;
  }, [deckProgress.writingBestScores, progress.writingScores]);

  const avgWritingScore = useMemo(() => {
    const values = Object.values(masteredWritingScores).filter((v) => Number.isFinite(v) && v > 0);
    if (values.length === 0) return null;
    return Math.round(values.reduce((sum, v) => sum + v, 0) / values.length);
  }, [masteredWritingScores]);

  const weakWritingChars = useMemo(() => {
    const entries = Object.entries(masteredWritingScores)
      .filter(([, score]) => Number.isFinite(score) && score > 0 && score < 85)
      .sort((a, b) => a[1] - b[1]);
    return entries.slice(0, 20).map(([ch]) => ch);
  }, [masteredWritingScores]);

  const avgPronunciationScore = useMemo(() => {
    const map: Record<string, number> = { ...deckProgress.toneBestScores };
    for (const [k, stat] of Object.entries(progress.toneScores)) {
      map[k] = Math.max(map[k] ?? 0, stat.best);
    }
    for (const [k, score] of Object.entries(progress.tonePairScores)) {
      map[k] = Math.max(map[k] ?? 0, score);
    }
    const values = Object.values(map).filter((v) => Number.isFinite(v) && v > 0);
    if (values.length === 0) return null;
    return Math.round(values.reduce((sum, v) => sum + v, 0) / values.length);
  }, [deckProgress.toneBestScores, progress.toneScores, progress.tonePairScores]);

  const weakListeningPairs = useMemo(() => {
    const weak = getTopWeakAreas(progress);
    const out = new Set<string>();
    for (const tp of weak.weakTonePairs) {
      out.add(tp.key);
    }
    for (const lk of weak.weakListeningKeys) {
      const cleaned = lk.key.replace(/^(pair|tone|dictation):/, '');
      if (cleaned) out.add(cleaned);
    }
    return Array.from(out);
  }, [progress]);

  // Calm offline recovery view if a dynamic deck chunk could not be fetched while offline
  if (offlineDeckRetry) {
    return (
      <OfflineChunkFallback
        onRetry={() => {
          const retryFn = offlineDeckRetry;
          setOfflineDeckRetry(null);
          retryFn();
        }}
        onGoHome={handleGoHome}
      />
    );
  }

  // Full-screen Zero-Scroll Portrait Card Deck Player
  if (activeDeck) {
    const deckKey =
      activeDeck.day === 0 ? 'mistake-review' : `day-${activeDeck.day}`;
    const hasNextDay = activeDeck.day >= 1 && activeDeck.day < DECK_60_SUMMARIES.length;

    return (
      <div
        className="w-full min-h-[100dvh]"
        style={{ backgroundColor: 'var(--theme-bg)', color: 'var(--theme-ink)' }}
      >
        <OfflineChunkBoundary resetKey={deckKey} onGoHome={handleGoHome}>
          <Suspense
            fallback={
              <div className="portrait-shell portrait-deck-stage flex items-center justify-center">
                <LoadingPanel label="bài học" />
              </div>
            }
          >
            <LazyLessonDeckPlayer
              key={deckKey}
              deck={activeDeck}
              titleOverride={activeDeck.day === 0 ? 'Ôn nhanh 2 phút' : undefined}
              initialCardIndex={activeDeckInitialCard}
              onCardChange={handleCardChange}
              onComplete={handleCompleteDeck}
              onExit={handleExitDeck}
              onNextDay={
                hasNextDay
                  ? () => {
                      stopTtsIfUsed();
                      const nextDayNum = activeDeck.day + 1;
                      const seq = ++deckLoadSeqRef.current;
                      void loadDayDeckSlice(nextDayNum)
                        .then((nextDeck) => {
                          if (seq !== deckLoadSeqRef.current) return;
                          setActiveDeckInitialCard(0);
                          setActiveDeck(nextDeck);
                        })
                        .catch(() => {
                          if (seq !== deckLoadSeqRef.current) return;
                          setActiveDeck(null);
                          setOfflineDeckRetry(() => () => handleOpenDay(nextDayNum));
                        });
                    }
                  : undefined
              }
              onSpeak={handleSpeak}
              onOpenPrintable={handleOpenPrintable}
            />
          </Suspense>
        </OfflineChunkBoundary>
      </div>
    );
  }

  // Full-screen Practice Tool opened from Luyện thêm (with simple top ← Quay lại bar)
  if (activeTab === 'practice' && activeTool) {
    return (
      <div
        className="w-full min-h-[100dvh]"
        style={{ backgroundColor: 'var(--theme-bg)', color: 'var(--theme-ink)' }}
      >
        <header
          className="no-print sticky top-0 z-30 border-b safe-pt"
          style={{
            backgroundColor: 'var(--theme-surface)',
            borderColor: 'var(--theme-border)',
          }}
        >
          <div className="max-w-5xl mx-auto h-14 px-3 flex items-center gap-2">
            <button
              type="button"
              onClick={handleCloseTool}
              className="studio-press inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl border text-[14px] font-bold shrink-0 cursor-pointer"
              style={{
                backgroundColor: 'var(--theme-surface-subtle)',
                borderColor: 'var(--theme-border)',
                color: 'var(--theme-ink)',
              }}
            >
              <ArrowLeft size={18} />
              <span>Quay lại</span>
            </button>

            <h1
              className="text-[15px] font-bold truncate"
              style={{ color: 'var(--theme-ink)' }}
            >
              {PRACTICE_TOOL_TITLES[activeTool]}
            </h1>
          </div>
        </header>

        <main data-scroll-root="true" className="max-w-5xl mx-auto px-3 sm:px-4 py-4 safe-pb">
          <OfflineChunkBoundary
            resetKey={`tool-${activeTool}`}
            onGoHome={handleGoHome}
            compact
          >
            <Suspense fallback={<LoadingPanel label={PRACTICE_TOOL_TITLES[activeTool]} />}>
              {activeTool === 'situations' && (
                <div className="max-w-[460px] mx-auto">
                  <LazySituationsListView
                    completedSituationDays={completedSituationDays}
                    onSelectSituation={handleOpenSpecialDeck}
                  />
                </div>
              )}

              {activeTool === 'writing' && (
                <LazyWritingStudio
                  initialChar={writingChar}
                  ankiQueue={progress.ankiWritingQueue}
                  masteredScores={masteredWritingScores}
                  onUpdateAnkiQueue={setAnkiQueue}
                  onRecordWritingResult={handleRecordWriting}
                  onSpeak={handleSpeak}
                  onJumpToPronunciation={handleJumpToTones}
                />
              )}

              {activeTool === 'tones' && (
                <LazyPronunciationHub
                  initialSubTab="tones"
                  hidePinyinTab
                  initialText={toneInitialText}
                  tonePairScores={progress.tonePairScores}
                  onRecordToneResult={handleRecordTone}
                  onJumpToWriting={handleJumpToWriting}
                />
              )}

              {activeTool === 'listening' && (
                <LazyListeningLab
                  weakPairs={weakListeningPairs}
                  onRecordListeningResult={recordListening}
                />
              )}

              {activeTool === 'pinyin' && (
                <LazyPinyinStudio
                  onJumpToWriting={handleJumpToWriting}
                  onPracticeInToneLab={(syl) => handleJumpToTones(syl)}
                />
              )}

              {activeTool === 'resources' && (
                <LazyResourcesLibrary
                  ankiChars={progress.ankiWritingQueue}
                  weakChars={weakWritingChars}
                  initialPrintableChars={printablePayload?.chars}
                  initialPrintableTitle={printablePayload?.title}
                  onJumpToWriting={handleJumpToWriting}
                  onJumpToTab={handleResourcesJumpToTab}
                />
              )}
            </Suspense>
          </OfflineChunkBoundary>
        </main>
      </div>
    );
  }

  // Main 3-Tab Portrait Phone Shell
  return (
    <MobileShell activeTab={activeTab} onSelectTab={handleSelectTab}>
      {activeTab === 'home' && (
        <HomePathView
          userName={userName}
          progress={deckProgress}
          days={DECK_60_SUMMARIES}
          topMistakes={topMistakes}
          resumeBookmark={bookmark}
          showFirstTimeTip={!welcomeDismissed}
          studiedToday={studiedToday}
          isOffline={isOffline}
          onDismissWelcome={handleDismissWelcome}
          weeklyCheckpoints={WEEKLY_CHECKPOINT_SUMMARIES}
          monthCapstones={MONTH_CAPSTONE_SUMMARIES}
          completedCheckpointDays={completedSituationDays}
          onOpenCheckpoint={handleOpenCheckpoint}
          onOpenCapstone={handleOpenCapstone}
          onOpenDay={handleOpenDay}
          onOpenMistakeReview={topMistakes.length > 0 ? handleOpenMistakeReview : undefined}
        />
      )}

      {activeTab === 'practice' && (
        <OfflineChunkBoundary resetKey="tab-practice" onGoHome={handleGoHome} compact>
          <Suspense fallback={<LoadingPanel label="phần luyện thêm" />}>
            <LazyPracticeHubView
              situationCount={SITUATION_COUNT}
              completedSituationCount={completedSituationCount}
              onSelectTool={handleOpenTool}
            />
          </Suspense>
        </OfflineChunkBoundary>
      )}

      {activeTab === 'profile' && (
        <OfflineChunkBoundary resetKey="tab-profile" onGoHome={handleGoHome} compact>
          <Suspense fallback={<LoadingPanel label="tài khoản" />}>
            <LazyProfileAccountView
              completedDaysCount={deckProgress.completedDays.length}
              completedSituationCount={completedSituationCount}
              situationCount={SITUATION_COUNT}
              completedCheckpointCount={completedCheckpointCount}
              checkpointCount={totalCheckpointCount}
              avgWritingScore={avgWritingScore}
              avgPronunciationScore={avgPronunciationScore}
              mistakeItems={topMistakes}
              studyDays={currentWeekStudyDays}
              onStartMistakeReview={topMistakes.length > 0 ? handleOpenMistakeReview : undefined}
              onSpeak={handleSpeak}
            />
          </Suspense>
        </OfflineChunkBoundary>
      )}
    </MobileShell>
  );
}
