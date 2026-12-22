import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import {
  getSkillMasterySummary,
  getTopWeakAreas,
  type StudioTabId,
} from '@mandarin-studio/shared/progress';
import { OverviewPage } from './components/dashboard/OverviewPage';
import { AppShell } from './components/layout/AppShell';
import { useStudyProgress } from './utils/progressStore';
import { STUDY_BACKUP_RESTORED_EVENT } from './utils/studyBackup';
import {
  TONE_COLORS_CHANGE_EVENT,
  loadToneColorsEnabled,
  saveToneColorsEnabled,
} from './utils/themes';

const LazyPronunciationHub = lazy(() =>
  import('./components/tones/PronunciationHub').then((m) => ({ default: m.PronunciationHub }))
);
const LazyWritingStudio = lazy(() =>
  import('./components/writing/WritingStudio').then((m) => ({ default: m.WritingStudio }))
);
const LazyGrammarStudio = lazy(() =>
  import('./components/grammar/GrammarStudio').then((m) => ({ default: m.GrammarStudio }))
);
const LazyListeningLab = lazy(() =>
  import('./components/listening/ListeningLab').then((m) => ({ default: m.ListeningLab }))
);
const LazyTypingDialogueLab = lazy(() =>
  import('./components/practice/TypingDialogueLab').then((m) => ({
    default: m.TypingDialogueLab,
  }))
);
const LazyThemeSettingsModal = lazy(() =>
  import('./components/layout/ThemeSettingsModal').then((m) => ({
    default: m.ThemeSettingsModal,
  }))
);

interface InitialRouteState {
  tab: StudioTabId;
  pronunciationSubTab: 'pinyin' | 'tones';
  practiceSubTab: 'typing' | 'dialogue';
  writingChar?: string;
  grammarLessonId?: string;
}

function parseInitialRouteFromUrl(): InitialRouteState {
  const defaults: InitialRouteState = {
    tab: 'roadmap',
    pronunciationSubTab: 'pinyin',
    practiceSubTab: 'typing',
  };
  if (typeof window === 'undefined') return defaults;
  try {
    const params = new URLSearchParams(window.location.search);
    const rawTab = (params.get('tab') || '').trim().toLowerCase();
    const rawChar = (params.get('char') || '').trim();
    const rawLesson = (params.get('lesson') || '').trim();

    if (rawTab === 'writing') {
      return { ...defaults, tab: 'writing', writingChar: rawChar || undefined };
    }
    if (rawTab === 'tones') {
      return { ...defaults, tab: 'pronunciation', pronunciationSubTab: 'tones' };
    }
    if (rawTab === 'pinyin' || rawTab === 'pronunciation') {
      return { ...defaults, tab: 'pronunciation', pronunciationSubTab: 'pinyin' };
    }
    if (rawTab === 'grammar') {
      return { ...defaults, tab: 'grammar', grammarLessonId: rawLesson || undefined };
    }
    if (rawTab === 'listening') {
      return { ...defaults, tab: 'listening' };
    }
    if (rawTab === 'dialogue') {
      return { ...defaults, tab: 'practice', practiceSubTab: 'dialogue' };
    }
    if (rawTab === 'practice' || rawTab === 'typing') {
      return { ...defaults, tab: 'practice', practiceSubTab: 'typing' };
    }
    return defaults;
  } catch {
    return defaults;
  }
}

function StudioFallback({ label }: { label: string }) {
  return (
    <div className="studio-card rounded-2xl p-8 flex flex-col items-center justify-center gap-3 min-h-[260px]">
      <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'var(--theme-accent)' }} />
      <div className="text-sm font-bold" style={{ color: 'var(--theme-muted-ink)' }}>
        Đang tải {label}...
      </div>
    </div>
  );
}

export default function App() {
  const initialRoute = useMemo(() => parseInitialRouteFromUrl(), []);

  const [activeTab, setActiveTab] = useState<StudioTabId>(initialRoute.tab);
  const [pronunciationSubTab, setPronunciationSubTab] = useState<'pinyin' | 'tones'>(
    initialRoute.pronunciationSubTab
  );
  const [pronunciationText, setPronunciationText] = useState<string | undefined>(undefined);
  const [writingTargetChar, setWritingTargetChar] = useState<string | undefined>(
    initialRoute.writingChar
  );
  const [grammarTargetLessonId, setGrammarTargetLessonId] = useState<string | undefined>(
    initialRoute.grammarLessonId
  );
  const [practiceSubTab, setPracticeSubTab] = useState<'typing' | 'dialogue'>(
    initialRoute.practiceSubTab
  );
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [toneColorsEnabled, setToneColorsEnabled] = useState<boolean>(() =>
    loadToneColorsEnabled()
  );

  const ttsLoadedRef = useRef<boolean>(false);
  const {
    progress,
    recordWriting,
    recordTone,
    recordGrammar,
    recordListening,
    recordPractice,
    setAnkiQueue,
    addAnkiInput,
    deleteAnkiChar,
  } = useStudyProgress();

  // Keep top-bar tone-color button synced when changed via Settings or JSON restore
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncToneColors = () => setToneColorsEnabled(loadToneColorsEnabled());
    window.addEventListener(TONE_COLORS_CHANGE_EVENT, syncToneColors);
    window.addEventListener(STUDY_BACKUP_RESTORED_EVENT, syncToneColors);
    return () => {
      window.removeEventListener(TONE_COLORS_CHANGE_EVENT, syncToneColors);
      window.removeEventListener(STUDY_BACKUP_RESTORED_EVENT, syncToneColors);
    };
  }, []);

  // Stop any active speech synthesis cleanly on tab switch / unmount without eager-loading ttsService
  const stopTtsIfUsed = useCallback(() => {
    if (!ttsLoadedRef.current) return;
    void import('./services/ttsService').then(({ stopSpeaking }) => {
      stopSpeaking();
    });
  }, []);

  useEffect(() => {
    return () => {
      stopTtsIfUsed();
    };
  }, [stopTtsIfUsed]);

  const handleSelectTab = useCallback(
    (nextTab: StudioTabId) => {
      if (nextTab !== activeTab) {
        stopTtsIfUsed();
      }
      if (nextTab === 'pronunciation' || nextTab === 'listening') {
        ttsLoadedRef.current = true;
      }
      setActiveTab(nextTab);
    },
    [activeTab, stopTtsIfUsed]
  );

  const handleNavigate = useCallback(
    (
      tab: StudioTabId,
      options?: { subTab?: string; char?: string; lessonId?: string; text?: string }
    ) => {
      if (tab !== activeTab) {
        stopTtsIfUsed();
      }
      if (tab === 'pronunciation') {
        ttsLoadedRef.current = true;
        if (options?.subTab === 'tones' || options?.subTab === 'pinyin') {
          setPronunciationSubTab(options.subTab);
        }
        if (options?.text) {
          setPronunciationText(options.text);
        }
      } else if (tab === 'writing') {
        if (options?.char) {
          setWritingTargetChar(options.char);
        }
      } else if (tab === 'grammar') {
        if (options?.lessonId) {
          setGrammarTargetLessonId(options.lessonId);
        }
      } else if (tab === 'listening') {
        ttsLoadedRef.current = true;
      } else if (tab === 'practice') {
        if (options?.subTab === 'typing' || options?.subTab === 'dialogue') {
          setPracticeSubTab(options.subTab);
        }
      }
      setActiveTab(tab);
    },
    [activeTab, stopTtsIfUsed]
  );

  const handleJumpToWriting = useCallback(
    (char: string) => {
      stopTtsIfUsed();
      setWritingTargetChar(char);
      setActiveTab('writing');
    },
    [stopTtsIfUsed]
  );

  const handleJumpToPronunciation = useCallback(
    (text: string) => {
      ttsLoadedRef.current = true;
      setPronunciationSubTab('tones');
      setPronunciationText(text);
      setActiveTab('pronunciation');
    },
    []
  );

  const handleJumpToGrammar = useCallback(
    (lessonId: string) => {
      stopTtsIfUsed();
      setGrammarTargetLessonId(lessonId);
      setActiveTab('grammar');
    },
    [stopTtsIfUsed]
  );

  const handleQuickAnkiClick = useCallback(() => {
    stopTtsIfUsed();
    setActiveTab('writing');
  }, [stopTtsIfUsed]);

  const handleToggleToneColors = useCallback(() => {
    setToneColorsEnabled((prev) => saveToneColorsEnabled(!prev));
  }, []);

  const handleSpeak = useCallback((text: string, slow?: boolean) => {
    ttsLoadedRef.current = true;
    void import('./services/ttsService').then(({ speakMandarin }) => {
      speakMandarin(text, { slow });
    });
  }, []);

  const handleShadowingCheck = useCallback(
    async (targetHanzi: string, targetPinyin: string) => {
      ttsLoadedRef.current = true;
      const { recognizeAndEvaluateMandarin } = await import(
        './services/speechRecognitionService'
      );
      const evalRes = await recognizeAndEvaluateMandarin(targetHanzi, targetPinyin);
      return {
        score: evalRes.ok ? evalRes.blendedScore : 0,
        feedback: evalRes.messageVi,
        recognized: evalRes.rawTranscript || undefined,
      };
    },
    []
  );

  const masteredWritingScores = useMemo(() => {
    const map: Record<string, number> = {};
    for (const [ch, stat] of Object.entries(progress.writingScores)) {
      map[ch] = stat.best;
    }
    return map;
  }, [progress.writingScores]);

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

  const tabBadges = useMemo(() => {
    const summary = getSkillMasterySummary(progress);
    const badges: Partial<Record<StudioTabId, string>> = {};
    if (summary.writingMasteredCount > 0) {
      badges.writing = `${summary.writingMasteredCount} chữ`;
    }
    if (summary.tonePairsGreenCount > 0) {
      badges.pronunciation = `${summary.tonePairsGreenCount}/16`;
    }
    if (summary.grammarCompletedCount > 0) {
      badges.grammar = `${summary.grammarCompletedCount}/${summary.grammarTotalCount}`;
    }
    if (summary.practiceCompletedCount > 0) {
      badges.practice = `${summary.practiceCompletedCount}/15`;
    }
    return badges;
  }, [progress]);

  return (
    <AppShell
      activeTab={activeTab}
      onSelectTab={handleSelectTab}
      toneColorsEnabled={toneColorsEnabled}
      onToggleToneColors={handleToggleToneColors}
      onQuickAnkiClick={handleQuickAnkiClick}
      onOpenSettings={() => setSettingsOpen(true)}
      tabBadges={tabBadges}
    >
      {activeTab === 'roadmap' && (
        <OverviewPage
          progress={progress}
          onNavigate={handleNavigate}
          onAddAnkiChars={addAnkiInput}
          onRemoveAnkiChar={deleteAnkiChar}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}

      {activeTab === 'pronunciation' && (
        <Suspense fallback={<StudioFallback label="Phòng Phát Âm & Thanh Điệu %" />}>
          <LazyPronunciationHub
            initialSubTab={pronunciationSubTab}
            initialText={pronunciationText}
            tonePairScores={progress.tonePairScores}
            onRecordToneResult={recordTone}
            onJumpToWriting={handleJumpToWriting}
          />
        </Suspense>
      )}

      {activeTab === 'writing' && (
        <Suspense fallback={<StudioFallback label="Phòng Viết Chữ Hán Chấm %" />}>
          <LazyWritingStudio
            initialChar={writingTargetChar}
            ankiQueue={progress.ankiWritingQueue}
            masteredScores={masteredWritingScores}
            onUpdateAnkiQueue={setAnkiQueue}
            onRecordWritingResult={recordWriting}
            onSpeak={handleSpeak}
            onJumpToPronunciation={handleJumpToPronunciation}
          />
        </Suspense>
      )}

      {activeTab === 'grammar' && (
        <Suspense fallback={<StudioFallback label="Phòng Ngữ Pháp Siêu Cơ Bản" />}>
          <LazyGrammarStudio
            initialLessonId={grammarTargetLessonId}
            completedLessons={progress.grammarCompleted}
            onRecordGrammarResult={recordGrammar}
            onSpeak={handleSpeak}
            onJumpToWriting={handleJumpToWriting}
          />
        </Suspense>
      )}

      {activeTab === 'listening' && (
        <Suspense fallback={<StudioFallback label="Phòng Luyện Tai Nghe Phản Xạ" />}>
          <LazyListeningLab
            weakPairs={weakListeningPairs}
            onRecordListeningResult={recordListening}
          />
        </Suspense>
      )}

      {activeTab === 'practice' && (
        <Suspense fallback={<StudioFallback label="Phòng Gõ Pinyin & Hội Thoại" />}>
          <LazyTypingDialogueLab
            initialSubTab={practiceSubTab}
            completedIds={progress.practiceCompleted}
            onRecordPracticeResult={recordPractice}
            onSpeak={handleSpeak}
            onJumpToGrammar={handleJumpToGrammar}
            onJumpToWriting={handleJumpToWriting}
            onShadowingCheck={handleShadowingCheck}
          />
        </Suspense>
      )}

      {settingsOpen && (
        <Suspense fallback={null}>
          <LazyThemeSettingsModal
            open={settingsOpen}
            onClose={() => setSettingsOpen(false)}
            onToneColorsChanged={setToneColorsEnabled}
          />
        </Suspense>
      )}
    </AppShell>
  );
}
