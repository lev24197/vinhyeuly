import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, RefreshCw, User } from 'lucide-react';
import {
  getSkillMasterySummary,
  getTopWeakAreas,
} from '@mandarin-studio/shared/progress';
import type { AuthUserPublic, SyncStatus } from './services/authService';
import type { DayTask } from '@mandarin-studio/shared/roadmap30';
import { OverviewPage } from './components/dashboard/OverviewPage';
import { AppShell, type StudyTabId } from './components/layout/AppShell';
import { useStudyProgress } from './utils/progressStore';
import { STUDY_BACKUP_RESTORED_EVENT } from './utils/studyBackup';
import {
  ACCOUNT_SCOPE_CHANGE_EVENT,
  HZS_STORAGE_KEYS,
  getLocalStorageSafe,
  readStorageJson,
  setActiveAccountScope,
} from './utils/studyStorage';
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
const LazyPlan30Container = lazy(() =>
  import('./components/roadmap/Plan30Container').then((m) => ({
    default: m.Plan30Container,
  }))
);
const LazyAnalyticsContainer = lazy(() =>
  import('./components/analytics/AnalyticsContainer').then((m) => ({
    default: m.AnalyticsContainer,
  }))
);
const LazyResourcesLibrary = lazy(() =>
  import('./components/resources/ResourcesLibrary').then((m) => ({
    default: m.ResourcesLibrary,
  }))
);
const LazyAccountModal = lazy(() =>
  import('./components/auth/AccountModal').then((m) => ({
    default: m.AccountModal,
  }))
);
const LazyThemeSettingsModal = lazy(() =>
  import('./components/layout/ThemeSettingsModal').then((m) => ({
    default: m.ThemeSettingsModal,
  }))
);

interface LightweightAuthHeader {
  user: AuthUserPublic | null;
  syncState: SyncStatus;
}

interface LightweightPlan30Summary {
  currentDay: number;
  completedDays: number;
}

/**
 * Reads active session metadata from localStorage synchronously WITHOUT importing `authService`
 * (keeps `feature-auth` & `feature-analytics` 100% out of cold boot while immediately restoring
 * per-account storage scope on reload!).
 */
function readLightweightAuthHeader(syncScope = false): LightweightAuthHeader {
  const storage = getLocalStorageSafe();
  if (!storage) {
    if (syncScope) setActiveAccountScope(null);
    return { user: null, syncState: 'guest' };
  }
  try {
    const rawSession = storage.getItem('hzs_session_v1');
    if (!rawSession) {
      if (syncScope) setActiveAccountScope(null);
      return { user: null, syncState: 'guest' };
    }
    const session = JSON.parse(rawSession) as { userId?: unknown };
    const userId = typeof session?.userId === 'string' ? session.userId : '';
    if (!userId) {
      if (syncScope) setActiveAccountScope(null);
      return { user: null, syncState: 'guest' };
    }

    const rawAccounts = storage.getItem('hzs_accounts_v1');
    const accounts = rawAccounts ? (JSON.parse(rawAccounts) as Record<string, unknown>[]) : [];
    const rec = Array.isArray(accounts)
      ? accounts.find((a) => a && typeof a === 'object' && a.id === userId)
      : undefined;

    if (!rec) {
      if (syncScope) setActiveAccountScope(null);
      return { user: null, syncState: 'guest' };
    }

    if (syncScope) setActiveAccountScope(userId);

    const hasGistSync = typeof rec.gistToken === 'string' && rec.gistToken.length > 0;
    const lastSyncedAt = typeof rec.lastSyncedAt === 'string' ? rec.lastSyncedAt : null;
    const syncState: SyncStatus = hasGistSync && lastSyncedAt ? 'synced' : 'local';

    return {
      syncState,
      user: {
        id: userId,
        username: typeof rec.username === 'string' ? rec.username : 'user',
        displayName:
          typeof rec.displayName === 'string' && rec.displayName.trim()
            ? rec.displayName
            : typeof rec.username === 'string'
              ? rec.username
              : 'Học viên',
        dailyGoalMin: typeof rec.dailyGoalMin === 'number' ? rec.dailyGoalMin : 20,
        createdAt: typeof rec.createdAt === 'string' ? rec.createdAt : '',
        updatedAt: typeof rec.updatedAt === 'string' ? rec.updatedAt : '',
        hasGistSync,
        gistId: typeof rec.gistId === 'string' ? rec.gistId : null,
        lastSyncedAt,
        syncState,
        syncError: null,
      },
    };
  } catch {
    if (syncScope) setActiveAccountScope(null);
    return { user: null, syncState: 'guest' };
  }
}

function readLightweightPlan30Summary(): LightweightPlan30Summary {
  const raw = readStorageJson<{ currentDay?: unknown; completedDays?: unknown } | null>(
    HZS_STORAGE_KEYS.PLAN30,
    null
  );
  const completedSet = new Set<number>();
  if (raw && Array.isArray(raw.completedDays)) {
    for (const d of raw.completedDays) {
      if (typeof d === 'number' && Number.isInteger(d) && d >= 1 && d <= 30) {
        completedSet.add(d);
      }
    }
  }
  const currentDay =
    raw && typeof raw.currentDay === 'number' && Number.isInteger(raw.currentDay)
      ? Math.max(1, Math.min(30, raw.currentDay))
      : 1;
  return {
    currentDay,
    completedDays: completedSet.size,
  };
}

function getAccountInitials(user: AuthUserPublic): string {
  const source = (user.displayName || user.username || 'U').trim();
  const words = source.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function getSyncPillMeta(syncState: SyncStatus): {
  label: string;
  dotColor: string;
  title: string;
} {
  switch (syncState) {
    case 'synced':
      return {
        label: 'Đã đồng bộ',
        dotColor: 'var(--theme-success)',
        title: 'Đã đồng bộ đám mây GitHub Gist',
      };
    case 'syncing':
      return {
        label: 'Đang đồng bộ',
        dotColor: 'var(--theme-accent)',
        title: 'Đang đồng bộ tiến độ lên đám mây...',
      };
    case 'offline':
      return {
        label: 'Ngoại tuyến',
        dotColor: 'var(--theme-warning)',
        title: 'Đang ngoại tuyến — dữ liệu lưu an toàn trên máy',
      };
    case 'error':
      return {
        label: 'Lỗi đồng bộ',
        dotColor: 'var(--theme-danger)',
        title: 'Đồng bộ đám mây gặp sự cố — nhấn để kiểm tra',
      };
    case 'local':
      return {
        label: 'Lưu cục bộ',
        dotColor: 'var(--theme-muted-ink)',
        title: 'Tài khoản cục bộ — nhấn để bật đồng bộ đám mây hoặc mã đồng bộ',
      };
    default:
      return {
        label: 'Đăng nhập',
        dotColor: 'var(--theme-muted-ink)',
        title: 'Đăng nhập hoặc tạo tài khoản để tách dữ liệu & đồng bộ đám mây',
      };
  }
}

/**
 * Zero-overhead TopBar Account & Sync Pill (keeps `feature-auth` lazy until clicked!).
 */
function TopBarAccountPill({
  user,
  syncState,
  onClick,
}: {
  user: AuthUserPublic | null;
  syncState: SyncStatus;
  onClick: () => void;
}) {
  const meta = getSyncPillMeta(syncState);

  if (!user) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="studio-press inline-flex items-center justify-center gap-1.5 min-h-[38px] min-w-[38px] [@media(max-height:500px)]:min-h-[30px] [@media(max-height:500px)]:min-w-[30px] px-2.5 rounded-xl text-xs font-semibold border cursor-pointer"
        style={{
          backgroundColor: 'var(--theme-surface-subtle)',
          borderColor: 'var(--theme-border)',
          color: 'var(--theme-ink)',
        }}
        aria-label="Đăng nhập hoặc tạo tài khoản học viên"
        title={meta.title}
      >
        <span className="relative inline-flex items-center justify-center shrink-0">
          <User className="w-4 h-4" style={{ color: 'var(--theme-muted-ink)' }} />
          <span
            className="w-2 h-2 rounded-full absolute -top-0.5 -right-0.5 border"
            style={{
              backgroundColor: 'var(--theme-muted-ink)',
              borderColor: 'var(--theme-surface-subtle)',
            }}
            aria-hidden="true"
          />
        </span>
        <span className="hidden sm:inline whitespace-nowrap">Đăng nhập</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="studio-press inline-flex items-center gap-2 min-h-[38px] [@media(max-height:500px)]:min-h-[30px] pl-1.5 pr-2 sm:pr-2.5 rounded-xl text-xs font-semibold border cursor-pointer"
      style={{
        backgroundColor: 'var(--theme-surface-subtle)',
        borderColor: 'var(--theme-border)',
        color: 'var(--theme-ink)',
      }}
      aria-label={`Tài khoản ${user.displayName} — ${meta.label}`}
      title={`${user.displayName} (@${user.username}) · ${meta.title}`}
    >
      <span className="relative inline-flex items-center justify-center shrink-0">
        <span
          className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold tracking-tight"
          style={{
            backgroundColor: 'var(--theme-accent)',
            color: 'var(--theme-accent-ink)',
          }}
          aria-hidden="true"
        >
          {getAccountInitials(user)}
        </span>
        {syncState === 'syncing' ? (
          <RefreshCw
            className="w-3 h-3 absolute -bottom-0.5 -right-1 rounded-full motion-safe:animate-spin"
            style={{
              color: 'var(--theme-accent)',
              backgroundColor: 'var(--theme-surface)',
            }}
            aria-hidden="true"
          />
        ) : (
          <span
            className="w-2.5 h-2.5 rounded-full absolute -bottom-0.5 -right-0.5 border-2"
            style={{
              backgroundColor: meta.dotColor,
              borderColor: 'var(--theme-surface-subtle)',
            }}
            aria-hidden="true"
          />
        )}
      </span>
      <span className="hidden lg:inline whitespace-nowrap max-w-[104px] truncate">
        {syncState === 'local' ? user.displayName : meta.label}
      </span>
    </button>
  );
}

interface InitialRouteState {
  tab: StudyTabId;
  pronunciationSubTab: 'pinyin' | 'tones';
  practiceSubTab: 'typing' | 'dialogue';
  writingChar?: string;
  grammarLessonId?: string;
  resourceId?: string;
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
    const rawResource = (params.get('resource') || '').trim();

    if (rawTab === 'plan30' || rawTab === '30days') {
      return { ...defaults, tab: 'plan30' };
    }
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
    if (rawTab === 'analytics') {
      return { ...defaults, tab: 'analytics' };
    }
    if (rawTab === 'resources') {
      return { ...defaults, tab: 'resources', resourceId: rawResource || undefined };
    }
    return defaults;
  } catch {
    return defaults;
  }
}

function normalizeTargetTab(raw: string): StudyTabId {
  switch (raw) {
    case 'roadmap':
    case 'plan30':
    case 'pronunciation':
    case 'writing':
    case 'grammar':
    case 'listening':
    case 'practice':
    case 'analytics':
    case 'resources':
      return raw;
    case 'pinyin':
    case 'tones':
      return 'pronunciation';
    case 'typing':
    case 'dialogue':
      return 'practice';
    default:
      return 'roadmap';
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
  // Synchronously restore active account scope BEFORE reading scoped progress/plan30 stores!
  const [authHeader, setAuthHeader] = useState<LightweightAuthHeader>(() =>
    readLightweightAuthHeader(true)
  );
  const [plan30Summary, setPlan30Summary] = useState<LightweightPlan30Summary>(() =>
    readLightweightPlan30Summary()
  );

  const initialRoute = useMemo(() => parseInitialRouteFromUrl(), []);

  const [activeTab, setActiveTab] = useState<StudyTabId>(initialRoute.tab);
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
  const [resourceTargetId, setResourceTargetId] = useState<string | undefined>(
    initialRoute.resourceId
  );
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [accountOpen, setAccountOpen] = useState<boolean>(false);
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

  // Keep lightweight auth pill & plan30 summary synced across modal actions, backup restores & tabs
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncAuth = (ev?: Event) => {
      const custom = ev as CustomEvent<{ user?: AuthUserPublic | null; syncState?: SyncStatus }> | undefined;
      if (custom?.detail && 'syncState' in custom.detail && 'user' in custom.detail) {
        const nextUser = custom.detail.user ?? null;
        setActiveAccountScope(nextUser?.id ?? null);
        setAuthHeader({
          user: nextUser,
          syncState: custom.detail.syncState ?? (nextUser ? nextUser.syncState : 'guest'),
        });
      } else {
        setAuthHeader(readLightweightAuthHeader(true));
      }
      setPlan30Summary(readLightweightPlan30Summary());
    };
    const syncPlan = () => setPlan30Summary(readLightweightPlan30Summary());
    const syncToneColors = () => setToneColorsEnabled(loadToneColorsEnabled());

    window.addEventListener('hzs:auth-change', syncAuth);
    window.addEventListener(ACCOUNT_SCOPE_CHANGE_EVENT, syncPlan);
    window.addEventListener('hzs:plan30-change', syncPlan);
    window.addEventListener(TONE_COLORS_CHANGE_EVENT, syncToneColors);
    window.addEventListener(STUDY_BACKUP_RESTORED_EVENT, syncToneColors);
    window.addEventListener(STUDY_BACKUP_RESTORED_EVENT, syncPlan);
    window.addEventListener('storage', syncAuth);
    return () => {
      window.removeEventListener('hzs:auth-change', syncAuth);
      window.removeEventListener(ACCOUNT_SCOPE_CHANGE_EVENT, syncPlan);
      window.removeEventListener('hzs:plan30-change', syncPlan);
      window.removeEventListener(TONE_COLORS_CHANGE_EVENT, syncToneColors);
      window.removeEventListener(STUDY_BACKUP_RESTORED_EVENT, syncToneColors);
      window.removeEventListener(STUDY_BACKUP_RESTORED_EVENT, syncPlan);
      window.removeEventListener('storage', syncAuth);
    };
  }, []);

  // Lazily emit real study telemetry into analyticsStore (0 bytes loaded on cold boot!)
  const emitTelemetry = useCallback(
    (payload: {
      tab: 'pronunciation' | 'writing' | 'grammar' | 'listening' | 'practice';
      skill: 'writing' | 'tones' | 'grammar' | 'listening' | 'practice';
      score: number;
      durationSec: number;
      itemKey?: string;
      mistakeTags?: string[];
    }) => {
      void import('./utils/analyticsStore').then(({ recordStudyEvent }) => {
        recordStudyEvent({
          ...payload,
          dayNumber: plan30Summary.currentDay,
        });
      });
    },
    [plan30Summary.currentDay]
  );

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
    (nextTab: StudyTabId) => {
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
      rawTab: StudyTabId | string,
      options?: {
        subTab?: string;
        char?: string;
        lessonId?: string;
        text?: string;
        resourceId?: string;
      }
    ) => {
      const tab = normalizeTargetTab(rawTab);
      if (tab !== activeTab) {
        stopTtsIfUsed();
      }
      if (tab === 'pronunciation') {
        ttsLoadedRef.current = true;
        if (options?.subTab === 'tones' || options?.subTab === 'pinyin') {
          setPronunciationSubTab(options.subTab);
        } else if (rawTab === 'tones') {
          setPronunciationSubTab('tones');
        } else if (rawTab === 'pinyin') {
          setPronunciationSubTab('pinyin');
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
        } else if (rawTab === 'dialogue') {
          setPracticeSubTab('dialogue');
        } else if (rawTab === 'typing') {
          setPracticeSubTab('typing');
        }
      } else if (tab === 'resources') {
        if (options?.resourceId) {
          setResourceTargetId(options.resourceId);
        }
      }
      setActiveTab(tab);
    },
    [activeTab, stopTtsIfUsed]
  );

  const handleLaunchPlan30Task = useCallback(
    (task: DayTask) => {
      handleNavigate(task.targetTab, {
        subTab: task.targetSubTab,
        char: task.targetChar,
        lessonId: task.targetLessonId,
        resourceId: task.targetResourceId,
      });
    },
    [handleNavigate]
  );

  const handleJumpToWriting = useCallback(
    (char: string) => {
      stopTtsIfUsed();
      setWritingTargetChar(char);
      setActiveTab('writing');
    },
    [stopTtsIfUsed]
  );

  const handleJumpToPronunciation = useCallback((text: string) => {
    ttsLoadedRef.current = true;
    setPronunciationSubTab('tones');
    setPronunciationText(text);
    setActiveTab('pronunciation');
  }, []);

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

  // Studio completion handlers wired to BOTH progressStore & live Analytics telemetry
  const handleRecordWritingWithTelemetry = useCallback(
    (res: { char: string; score: number; weakStrokeTypes?: string[] }) => {
      recordWriting(res);
      const mistakeTags: string[] = [];
      if (res.score < 85 && res.weakStrokeTypes && res.weakStrokeTypes.length > 0) {
        mistakeTags.push('reversed-stroke');
      }
      if (res.score < 70) {
        mistakeTags.push('off-center');
      }
      emitTelemetry({
        tab: 'writing',
        skill: 'writing',
        score: res.score,
        durationSec: 45,
        itemKey: res.char,
        mistakeTags,
      });
    },
    [recordWriting, emitTelemetry]
  );

  const handleRecordToneWithTelemetry = useCallback(
    (res: { tone: 1 | 2 | 3 | 4 | 5; pairKey?: string; score: number; trapId?: string }) => {
      recordTone(res);
      const mistakeTags: string[] = [];
      if (res.score < 80) {
        if (res.trapId) mistakeTags.push(res.trapId);
        else if (res.tone === 2 || res.tone === 3) mistakeTags.push('t2-vs-t3');
        else if (res.tone === 4) mistakeTags.push('t2-vs-t4');
      }
      emitTelemetry({
        tab: 'pronunciation',
        skill: 'tones',
        score: res.score,
        durationSec: 30,
        itemKey: res.pairKey ?? `T${res.tone}`,
        mistakeTags,
      });
    },
    [recordTone, emitTelemetry]
  );

  const handleRecordGrammarWithTelemetry = useCallback(
    (res: { lessonId: string; drillScore: number; completed?: boolean }) => {
      recordGrammar(res);
      const mistakeTags: string[] = [];
      if (res.drillScore < 80) {
        if (res.lessonId === 'g12') mistakeTags.push('bu-vs-mei');
        else if (res.lessonId === 'g15' || res.lessonId === 'g16') {
          mistakeTags.push('word-order-time-place');
        }
      }
      emitTelemetry({
        tab: 'grammar',
        skill: 'grammar',
        score: res.drillScore,
        durationSec: 60,
        itemKey: res.lessonId,
        mistakeTags,
      });
    },
    [recordGrammar, emitTelemetry]
  );

  const handleRecordListeningWithTelemetry = useCallback(
    (res: { kind: 'tone' | 'pair' | 'dictation'; key: string; correct: boolean }) => {
      recordListening(res);
      const mistakeTags: string[] = [];
      if (!res.correct) {
        if (res.key.includes('b-p') || res.key.includes('b/p')) mistakeTags.push('b-vs-p');
        else if (res.key.includes('z-zh') || res.key.includes('zh')) mistakeTags.push('zh-vs-z');
      }
      emitTelemetry({
        tab: 'listening',
        skill: 'listening',
        score: res.correct ? 100 : 35,
        durationSec: 20,
        itemKey: `${res.kind}:${res.key}`,
        mistakeTags,
      });
    },
    [recordListening, emitTelemetry]
  );

  const handleRecordPracticeWithTelemetry = useCallback(
    (res: { kind: 'typing' | 'dialogue'; id: string; score: number }) => {
      recordPractice(res);
      emitTelemetry({
        tab: 'practice',
        skill: 'practice',
        score: res.score,
        durationSec: 50,
        itemKey: `${res.kind}:${res.id}`,
      });
    },
    [recordPractice, emitTelemetry]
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
    const badges: Partial<Record<StudyTabId, string>> = {
      plan30: `N${plan30Summary.currentDay}/30`,
    };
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
  }, [progress, plan30Summary.currentDay]);

  const shellPlan30Summary = useMemo(
    () => ({
      currentDay: plan30Summary.currentDay,
      completedDays: plan30Summary.completedDays,
      streakDays: progress.streak.current,
    }),
    [plan30Summary.currentDay, plan30Summary.completedDays, progress.streak.current]
  );

  return (
    <AppShell
      activeTab={activeTab}
      onSelectTab={handleSelectTab}
      toneColorsEnabled={toneColorsEnabled}
      onToggleToneColors={handleToggleToneColors}
      onQuickAnkiClick={handleQuickAnkiClick}
      onOpenSettings={() => setSettingsOpen(true)}
      tabBadges={tabBadges}
      plan30Summary={shellPlan30Summary}
      accountSlot={
        <TopBarAccountPill
          user={authHeader.user}
          syncState={authHeader.syncState}
          onClick={() => setAccountOpen(true)}
        />
      }
    >
      {activeTab === 'roadmap' && (
        <OverviewPage
          progress={progress}
          userDisplayName={authHeader.user?.displayName ?? null}
          plan30Summary={plan30Summary}
          onNavigate={handleNavigate}
          onAddAnkiChars={addAnkiInput}
          onRemoveAnkiChar={deleteAnkiChar}
        />
      )}

      {activeTab === 'plan30' && (
        <Suspense fallback={<StudioFallback label="Lộ Trình 30 Ngày Học Thực Chiến" />}>
          <LazyPlan30Container
            progress={progress}
            onLaunchTask={handleLaunchPlan30Task}
            onLaunchAdaptiveTarget={(t) =>
              handleNavigate(t.tab, {
                subTab: t.subTab,
                char: t.char,
                lessonId: t.lessonId,
              })
            }
            onSpeak={handleSpeak}
            onJumpToWriting={handleJumpToWriting}
          />
        </Suspense>
      )}

      {activeTab === 'pronunciation' && (
        <Suspense fallback={<StudioFallback label="Phòng Phát Âm & Thanh Điệu %" />}>
          <LazyPronunciationHub
            initialSubTab={pronunciationSubTab}
            initialText={pronunciationText}
            tonePairScores={progress.tonePairScores}
            onRecordToneResult={handleRecordToneWithTelemetry}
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
            onRecordWritingResult={handleRecordWritingWithTelemetry}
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
            onRecordGrammarResult={handleRecordGrammarWithTelemetry}
            onSpeak={handleSpeak}
            onJumpToWriting={handleJumpToWriting}
          />
        </Suspense>
      )}

      {activeTab === 'listening' && (
        <Suspense fallback={<StudioFallback label="Phòng Luyện Tai Nghe Phản Xạ" />}>
          <LazyListeningLab
            weakPairs={weakListeningPairs}
            onRecordListeningResult={handleRecordListeningWithTelemetry}
          />
        </Suspense>
      )}

      {activeTab === 'practice' && (
        <Suspense fallback={<StudioFallback label="Phòng Gõ Pinyin & Hội Thoại" />}>
          <LazyTypingDialogueLab
            initialSubTab={practiceSubTab}
            completedIds={progress.practiceCompleted}
            onRecordPracticeResult={handleRecordPracticeWithTelemetry}
            onSpeak={handleSpeak}
            onJumpToGrammar={handleJumpToGrammar}
            onJumpToWriting={handleJumpToWriting}
            onShadowingCheck={handleShadowingCheck}
          />
        </Suspense>
      )}

      {activeTab === 'analytics' && (
        <Suspense fallback={<StudioFallback label="Phân Tích & Tối Ưu Quá Trình Học" />}>
          <LazyAnalyticsContainer
            progress={progress}
            user={authHeader.user}
            onOpenAuth={() => setAccountOpen(true)}
            onNavigate={(tab, opts) => handleNavigate(tab, opts)}
          />
        </Suspense>
      )}

      {activeTab === 'resources' && (
        <Suspense fallback={<StudioFallback label="Thư Viện Tài Nguyên Học Tập" />}>
          <LazyResourcesLibrary
            initialResourceId={resourceTargetId}
            ankiChars={progress.ankiWritingQueue}
            onJumpToWriting={handleJumpToWriting}
            onJumpToTab={(tab) => handleNavigate(tab)}
          />
        </Suspense>
      )}

      {accountOpen && (
        <Suspense fallback={null}>
          <LazyAccountModal
            open={accountOpen}
            onClose={() => setAccountOpen(false)}
            onOpenBackupSettings={() => {
              setAccountOpen(false);
              setSettingsOpen(true);
            }}
            onAuthChanged={(nextUser) => {
              setActiveAccountScope(nextUser?.id ?? null);
              setAuthHeader({
                user: nextUser,
                syncState: nextUser ? nextUser.syncState : 'guest',
              });
              setPlan30Summary(readLightweightPlan30Summary());
            }}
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
