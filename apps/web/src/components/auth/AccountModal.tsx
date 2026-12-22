import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudOff,
  CloudUpload,
  Copy,
  Download,
  KeyRound,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Trash2,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import {
  clearGistSync,
  configureGistSync,
  deleteAccount,
  exportSyncCode,
  getGistSyncInfo,
  importSyncCode,
  listLocalAccounts,
  loginAccount,
  logoutAccount,
  pullFromGistCloud,
  pushToGistCloud,
  registerAccount,
  syncWithGistCloud,
  updateProfile,
  useAuth,
  type AuthUserPublic,
  type SyncStatus,
} from '../../services/authService';
import { soundManager } from '../../utils/sound';
import { downloadStudyBackupFile } from '../../utils/studyBackup';

export interface AccountModalProps {
  open: boolean;
  onClose: () => void;
  onOpenBackupSettings?: () => void;
  onAuthChanged?: (user: AuthUserPublic | null) => void;
}

type GuestTab = 'login' | 'register' | 'synccode';
type SignedInTab = 'profile' | 'gist' | 'synccode';

const GOAL_PRESETS = [10, 15, 20, 30, 45] as const;

function formatLastSynced(iso: string | null): string {
  if (!iso) return 'Chưa đồng bộ đám mây';
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return 'Chưa đồng bộ đám mây';
    return dt.toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
    });
  } catch {
    return iso.slice(0, 16).replace('T', ' ');
  }
}

function getSyncBadgeStyle(syncState: SyncStatus): {
  label: string;
  color: string;
  bg: string;
} {
  switch (syncState) {
    case 'synced':
      return {
        label: 'Đã đồng bộ',
        color: 'var(--theme-success)',
        bg: 'var(--theme-success-soft)',
      };
    case 'syncing':
      return {
        label: 'Đang đồng bộ...',
        color: 'var(--theme-accent)',
        bg: 'var(--theme-accent-soft)',
      };
    case 'offline':
      return {
        label: 'Ngoại tuyến',
        color: 'var(--theme-warning)',
        bg: 'var(--theme-warning-soft)',
      };
    case 'error':
      return {
        label: 'Lỗi đồng bộ',
        color: 'var(--theme-danger)',
        bg: 'var(--theme-danger-soft)',
      };
    case 'local':
      return {
        label: 'Lưu cục bộ',
        color: 'var(--theme-muted-ink)',
        bg: 'var(--theme-surface-subtle)',
      };
    default:
      return {
        label: 'Chế độ Khách',
        color: 'var(--theme-muted-ink)',
        bg: 'var(--theme-surface-subtle)',
      };
  }
}

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    if (typeof document !== 'undefined') {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', 'true');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    }
  } catch {
    // Ignore fallback error
  }
  return false;
}

export function AccountModal({
  open,
  onClose,
  onOpenBackupSettings,
  onAuthChanged,
}: AccountModalProps) {
  const { user, syncState, lastSyncedAt, syncError } = useAuth();

  const [guestTab, setGuestTab] = useState<GuestTab>('login');
  const [signedTab, setSignedTab] = useState<SignedInTab>('profile');
  const [localAccounts, setLocalAccounts] = useState<AuthUserPublic[]>([]);

  // Auth form fields
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [dailyGoalMin, setDailyGoalMin] = useState<number>(15);
  const [busy, setBusy] = useState(false);

  // Profile editing fields
  const [editName, setEditName] = useState('');
  const [editGoal, setEditGoal] = useState<number>(15);
  const [confirmDeleteStep, setConfirmDeleteStep] = useState(false);

  // GitHub Gist config fields
  const [gistToken, setGistToken] = useState('');
  const [gistIdInput, setGistIdInput] = useState('');
  const [gistInfo, setGistInfo] = useState(() => getGistSyncInfo());

  // Portable Sync Code fields
  const [generatedCode, setGeneratedCode] = useState('');
  const [importCodeInput, setImportCodeInput] = useState('');

  // Status banner & 220ms sync confirmation pulse
  const [notice, setNotice] = useState<{ kind: 'success' | 'error' | 'info'; text: string } | null>(
    null
  );
  const [syncPulseActive, setSyncPulseActive] = useState(false);
  const pulseTimerRef = useRef<number | null>(null);

  const triggerSyncPulse = () => {
    if (pulseTimerRef.current !== null) {
      window.clearTimeout(pulseTimerRef.current);
      pulseTimerRef.current = null;
    }
    setSyncPulseActive(true);
    pulseTimerRef.current = window.setTimeout(() => {
      setSyncPulseActive(false);
      pulseTimerRef.current = null;
    }, 320);
  };

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
        pulseTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    setNotice(null);
    setConfirmDeleteStep(false);
    setLocalAccounts(listLocalAccounts());
    setGistInfo(getGistSyncInfo());
    if (user) {
      setEditName(user.displayName);
      setEditGoal(user.dailyGoalMin);
      setGistIdInput(user.gistId ?? '');
    } else {
      const existing = listLocalAccounts();
      setGuestTab(existing.length > 0 ? 'login' : 'register');
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, user, onClose]);

  if (!open) return null;

  const badge = getSyncBadgeStyle(syncState);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const res = await loginAccount({ username, password });
      if (res.ok && res.user) {
        setPassword('');
        setNotice({
          kind: 'success',
          text: `Chào mừng ${res.user.displayName} quay lại phòng học!`,
        });
        soundManager.playCorrect();
        onAuthChanged?.(res.user);
      } else {
        setNotice({ kind: 'error', text: res.error ?? 'Đăng nhập thất bại.' });
        soundManager.playWrong();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const res = await registerAccount({
        username,
        displayName: displayName || username,
        password,
        dailyGoalMin,
      });
      if (res.ok && res.user) {
        setPassword('');
        const migratedMsg =
          res.migratedKeys && res.migratedKeys > 0
            ? ` Đã tự động chuyển ${res.migratedKeys} mục tiến độ khách vào tài khoản mới.`
            : '';
        setNotice({
          kind: 'success',
          text: `Đã tạo tài khoản @${res.user.username}!${migratedMsg}`,
        });
        soundManager.playCorrect();
        onAuthChanged?.(res.user);
      } else {
        setNotice({ kind: 'error', text: res.error ?? 'Không thể tạo tài khoản.' });
        soundManager.playWrong();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const res = await updateProfile({
        displayName: editName,
        dailyGoalMin: editGoal,
      });
      if (res.ok && res.user) {
        setNotice({ kind: 'success', text: 'Đã lưu hồ sơ và mục tiêu phút học mỗi ngày.' });
        soundManager.playCorrect();
        onAuthChanged?.(res.user);
      } else {
        setNotice({ kind: 'error', text: res.error ?? 'Không thể cập nhật hồ sơ.' });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSyncNow = async () => {
    if (!gistInfo.configured) {
      setSignedTab('gist');
      setNotice({
        kind: 'info',
        text: 'Hãy dán GitHub Token (quyền gist) bên dưới để kích hoạt đồng bộ đám mây miễn phí.',
      });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await syncWithGistCloud();
      setGistInfo(getGistSyncInfo());
      if (res.ok) {
        triggerSyncPulse();
        setNotice({
          kind: 'success',
          text: `Đồng bộ đám mây thành công! Đã gộp thông minh ${res.mergedKeys ?? 0} nhóm dữ liệu.`,
        });
        soundManager.playCorrect();
      } else {
        setNotice({ kind: 'error', text: res.error ?? 'Đồng bộ thất bại.' });
        soundManager.playWrong();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAndSyncGist = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      if (gistToken.trim().length > 0) {
        const cfg = configureGistSync({
          token: gistToken,
          gistId: gistIdInput.trim() || undefined,
        });
        if (!cfg.ok) {
          setNotice({ kind: 'error', text: cfg.error ?? 'Token không hợp lệ.' });
          return;
        }
        setGistToken('');
      }
      const res = await syncWithGistCloud();
      setGistInfo(getGistSyncInfo());
      if (res.ok) {
        setGistIdInput(res.gistId ?? '');
        triggerSyncPulse();
        setNotice({
          kind: 'success',
          text: `Đã kết nối & đồng bộ Private Gist (${res.gistId?.slice(0, 8) ?? 'OK'}) thành công!`,
        });
        soundManager.playCorrect();
      } else {
        setNotice({ kind: 'error', text: res.error ?? 'Không thể đồng bộ Gist.' });
        soundManager.playWrong();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleManualPush = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await pushToGistCloud();
      setGistInfo(getGistSyncInfo());
      if (res.ok) {
        triggerSyncPulse();
        setNotice({ kind: 'success', text: 'Đã đẩy bản mới nhất lên GitHub Private Gist.' });
        soundManager.playCorrect();
      } else {
        setNotice({ kind: 'error', text: res.error ?? 'Đẩy dữ liệu thất bại.' });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleManualPull = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await pullFromGistCloud();
      setGistInfo(getGistSyncInfo());
      if (res.ok) {
        triggerSyncPulse();
        setNotice({
          kind: 'success',
          text: `Đã tải & gộp thông minh ${res.mergedKeys ?? 0} nhóm tiến độ từ Gist.`,
        });
        soundManager.playCorrect();
      } else {
        setNotice({ kind: 'error', text: res.error ?? 'Tải dữ liệu thất bại.' });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnectGist = () => {
    clearGistSync();
    setGistInfo(getGistSyncInfo());
    setGistIdInput('');
    setNotice({
      kind: 'info',
      text: 'Đã ngắt kết nối GitHub Gist trên máy này. Dữ liệu cục bộ vẫn được giữ nguyên.',
    });
  };

  const handleExportSyncCode = async () => {
    const res = exportSyncCode();
    if (!res.ok) {
      setNotice({ kind: 'error', text: res.error ?? 'Không thể tạo mã đồng bộ.' });
      return;
    }
    setGeneratedCode(res.code);
    const copied = await copyTextSafe(res.code);
    setNotice({
      kind: 'success',
      text: copied
        ? `Đã sao chép Mã Đồng Bộ Nhanh (${res.keyCount} nhóm dữ liệu). Dán sang máy khác để gộp trong 2 giây!`
        : 'Đã tạo Mã Đồng Bộ Nhanh bên dưới — hãy bôi đen và sao chép sang máy khác.',
    });
    soundManager.playCorrect();
  };

  const handleImportSyncCode = () => {
    const res = importSyncCode(importCodeInput, 'merge');
    if (res.ok) {
      setImportCodeInput('');
      triggerSyncPulse();
      setNotice({
        kind: 'success',
        text: `Đã gộp thông minh ${res.mergedKeys} nhóm tiến độ từ "${res.sourceUsername ?? 'thiết bị khác'}"!`,
      });
      soundManager.playCorrect();
    } else {
      setNotice({ kind: 'error', text: res.error ?? 'Mã đồng bộ không hợp lệ.' });
      soundManager.playWrong();
    }
  };

  const handleDownloadJson = () => {
    const res = downloadStudyBackupFile();
    setNotice({
      kind: 'success',
      text: `Đã tải file ${res.filename} (${res.keyCount} mục tiến độ & cài đặt).`,
    });
  };

  const handleLogout = () => {
    logoutAccount();
    setLocalAccounts(listLocalAccounts());
    setNotice({ kind: 'info', text: 'Đã đăng xuất về chế độ Khách cục bộ.' });
    onAuthChanged?.(null);
  };

  const handleDeleteCurrentAccount = () => {
    if (!user) return;
    if (!confirmDeleteStep) {
      setConfirmDeleteStep(true);
      return;
    }
    const res = deleteAccount(user.id);
    if (res.ok) {
      setConfirmDeleteStep(false);
      setLocalAccounts(listLocalAccounts());
      setNotice({ kind: 'info', text: `Đã xóa tài khoản @${user.username} khỏi thiết bị này.` });
      onAuthChanged?.(null);
    }
  };

  const renderNotice = () => {
    if (!notice && !syncError) return null;
    const text = notice?.text ?? syncError ?? '';
    const kind = notice?.kind ?? 'error';
    const styles =
      kind === 'success'
        ? {
            bg: 'var(--theme-success-soft)',
            border: 'var(--theme-success)',
            color: 'var(--theme-success)',
          }
        : kind === 'error'
          ? {
              bg: 'var(--theme-danger-soft)',
              border: 'var(--theme-danger)',
              color: 'var(--theme-danger)',
            }
          : {
              bg: 'var(--theme-surface-subtle)',
              border: 'var(--theme-border-strong)',
              color: 'var(--theme-ink)',
            };
    return (
      <div
        role="status"
        className="rounded-xl px-3.5 py-2.5 text-xs font-medium border flex items-start gap-2"
        style={{
          backgroundColor: styles.bg,
          borderColor: styles.border,
          color: styles.color,
        }}
      >
        {kind === 'success' ? (
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
        ) : (
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
        )}
        <span className="leading-relaxed">{text}</span>
      </div>
    );
  };

  const renderSyncCodePanel = () => (
    <div className="space-y-4">
      <div className="studio-card-subtle rounded-2xl p-3.5 space-y-2.5">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Smartphone className="w-4 h-4" style={{ color: 'var(--theme-accent)' }} />
          Chuyển tiến độ iPhone ↔ Máy tính trong 2 giây (không cần GitHub)
        </div>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
          Tạo một chuỗi mã gọn chứa toàn bộ điểm viết %, 16 cặp thanh, lộ trình 30 ngày, lịch sử phân tích &amp; danh sách Kèm Anki để gửi qua tin nhắn tự lưu rồi dán vào máy kia.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleExportSyncCode()}
            className="studio-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--theme-accent)',
              color: 'var(--theme-accent-ink)',
            }}
          >
            <Copy className="w-3.5 h-3.5" />
            Tạo &amp; Sao chép Mã Đồng Bộ
          </button>
          <button
            type="button"
            onClick={handleDownloadJson}
            className="studio-press inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
            style={{
              backgroundColor: 'var(--theme-surface)',
              borderColor: 'var(--theme-border)',
              color: 'var(--theme-ink)',
            }}
          >
            <Download className="w-3.5 h-3.5" />
            Sao lưu JSON
          </button>
        </div>

        {generatedCode && (
          <textarea
            readOnly
            rows={3}
            value={generatedCode}
            onFocus={(e) => e.currentTarget.select()}
            aria-label="Mã đồng bộ vừa tạo"
            className="w-full rounded-xl p-2.5 text-[11px] font-mono border"
            style={{
              backgroundColor: 'var(--theme-surface)',
              borderColor: 'var(--theme-border)',
              color: 'var(--theme-ink)',
            }}
          />
        )}
      </div>

      <div className="studio-card-subtle rounded-2xl p-3.5 space-y-2.5">
        <label
          htmlFor="hzs-import-sync-code"
          className="block text-xs font-semibold"
        >
          Dán Mã Đồng Bộ (`HZS1:...`) từ thiết bị khác
        </label>
        <textarea
          id="hzs-import-sync-code"
          rows={3}
          value={importCodeInput}
          onChange={(e) => setImportCodeInput(e.target.value)}
          placeholder="Dán mã bắt đầu bằng HZS1:... vào đây để gộp thông minh (luôn giữ điểm % cao nhất)"
          className="w-full rounded-xl p-2.5 text-xs font-mono border"
          style={{
            backgroundColor: 'var(--theme-surface)',
            borderColor: 'var(--theme-border)',
            color: 'var(--theme-ink)',
          }}
        />
        <button
          type="button"
          disabled={!importCodeInput.trim()}
          onClick={handleImportSyncCode}
          className="studio-press inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border cursor-pointer disabled:opacity-45"
          style={{
            backgroundColor: 'var(--theme-surface)',
            borderColor: 'var(--theme-accent)',
            color: 'var(--theme-accent)',
          }}
        >
          <Check className="w-3.5 h-3.5" />
          Gộp mã vào tài khoản hiện tại
        </button>
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Tài khoản và Đồng bộ Đám mây"
        className="studio-card-raised w-full sm:max-w-xl max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-5 space-y-4 animate-pop-in"
      >
        {/* Modal Header */}
        <div
          className="flex items-center justify-between gap-2 pb-3 border-b"
          style={{ borderColor: 'var(--theme-border)' }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="studio-seal w-8 h-8 rounded-lg flex items-center justify-center font-hanzi font-bold text-sm shrink-0"
              aria-hidden="true"
            >
              印
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold truncate">
                {user ? 'Tài Khoản & Đồng Bộ Đám Mây' : 'Tài Khoản Học Viên'}
              </h2>
              <p className="text-xs truncate" style={{ color: 'var(--theme-muted-ink)' }}>
                Lưu riêng theo tài khoản · Đồng bộ miễn phí giữa điện thoại &amp; máy tính
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="studio-press p-2 rounded-xl border cursor-pointer shrink-0"
            style={{
              backgroundColor: 'var(--theme-surface-subtle)',
              borderColor: 'var(--theme-border)',
              color: 'var(--theme-ink)',
            }}
            aria-label="Đóng hộp thoại tài khoản"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {renderNotice()}

        {!user ? (
          /* ===================== SIGNED-OUT VIEW ===================== */
          <div className="space-y-4">
            <div
              className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl border"
              style={{
                backgroundColor: 'var(--theme-surface-subtle)',
                borderColor: 'var(--theme-border)',
              }}
              role="tablist"
              aria-label="Chế độ tài khoản"
            >
              {(
                [
                  { id: 'login' as const, label: 'Đăng nhập', Icon: LogIn },
                  { id: 'register' as const, label: 'Tạo tài khoản', Icon: UserPlus },
                  { id: 'synccode' as const, label: 'Mã đồng bộ', Icon: Smartphone },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = guestTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setGuestTab(id);
                      setNotice(null);
                    }}
                    className="studio-press inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-semibold cursor-pointer"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--theme-accent)',
                            color: 'var(--theme-accent-ink)',
                          }
                        : {
                            backgroundColor: 'transparent',
                            color: 'var(--theme-muted-ink)',
                          }
                    }
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{label}</span>
                  </button>
                );
              })}
            </div>

            {guestTab !== 'synccode' && (
              <div
                className="studio-card-subtle rounded-2xl p-3 flex items-start gap-2.5 text-xs leading-relaxed"
                style={{ color: 'var(--theme-muted-ink)' }}
              >
                <ShieldCheck
                  className="w-4 h-4 shrink-0 mt-0.5"
                  style={{ color: 'var(--theme-success)' }}
                />
                <span>
                  100% riêng tư trên máy bạn: mật khẩu được băm PBKDF2 cục bộ, dữ liệu học tách riêng theo tài khoản, và có thể bật đồng bộ đám mây miễn phí qua GitHub Private Gist bất cứ lúc nào.
                </span>
              </div>
            )}

            {guestTab === 'login' && (
              <form onSubmit={(e) => void handleLogin(e)} className="space-y-3.5">
                {localAccounts.length > 0 && (
                  <div className="space-y-1.5">
                    <div
                      className="text-xs font-semibold"
                      style={{ color: 'var(--theme-muted-ink)' }}
                    >
                      Tài khoản sẵn có trên thiết bị này:
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {localAccounts.map((acc) => (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => setUsername(acc.username)}
                          className="studio-press inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer"
                          style={{
                            backgroundColor:
                              username === acc.username
                                ? 'var(--theme-accent-soft)'
                                : 'var(--theme-surface)',
                            borderColor:
                              username === acc.username
                                ? 'var(--theme-accent)'
                                : 'var(--theme-border)',
                            color: 'var(--theme-ink)',
                          }}
                        >
                          <User className="w-3.5 h-3.5" style={{ color: 'var(--theme-accent)' }} />
                          {acc.displayName}
                          <span style={{ color: 'var(--theme-muted-ink)' }}>@{acc.username}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-1">
                  <label htmlFor="hzs-login-user" className="block text-xs font-semibold">
                    Tên đăng nhập
                  </label>
                  <input
                    id="hzs-login-user"
                    type="text"
                    autoComplete="username"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="vd: minh_anh"
                    className="w-full rounded-xl px-3 py-2.5 text-sm border"
                    style={{
                      backgroundColor: 'var(--theme-surface)',
                      borderColor: 'var(--theme-border)',
                      color: 'var(--theme-ink)',
                    }}
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="hzs-login-pass" className="block text-xs font-semibold">
                    Mật khẩu
                  </label>
                  <input
                    id="hzs-login-pass"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Nhập mật khẩu tài khoản"
                    className="w-full rounded-xl px-3 py-2.5 text-sm border"
                    style={{
                      backgroundColor: 'var(--theme-surface)',
                      borderColor: 'var(--theme-border)',
                      color: 'var(--theme-ink)',
                    }}
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="studio-press w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--theme-accent)',
                    color: 'var(--theme-accent-ink)',
                  }}
                >
                  <LogIn className="w-4 h-4" />
                  {busy ? 'Đang xác thực...' : 'Đăng nhập vào phòng học'}
                </button>
              </form>
            )}

            {guestTab === 'register' && (
              <form onSubmit={(e) => void handleRegister(e)} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="hzs-reg-user" className="block text-xs font-semibold">
                      Tên đăng nhập (3–24 ký tự)
                    </label>
                    <input
                      id="hzs-reg-user"
                      type="text"
                      autoComplete="username"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="vd: minh_anh"
                      className="w-full rounded-xl px-3 py-2.5 text-sm border"
                      style={{
                        backgroundColor: 'var(--theme-surface)',
                        borderColor: 'var(--theme-border)',
                        color: 'var(--theme-ink)',
                      }}
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="hzs-reg-name" className="block text-xs font-semibold">
                      Tên hiển thị
                    </label>
                    <input
                      id="hzs-reg-name"
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="vd: Minh Anh"
                      className="w-full rounded-xl px-3 py-2.5 text-sm border"
                      style={{
                        backgroundColor: 'var(--theme-surface)',
                        borderColor: 'var(--theme-border)',
                        color: 'var(--theme-ink)',
                      }}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="hzs-reg-pass" className="block text-xs font-semibold">
                    Mật khẩu (tối thiểu 6 ký tự)
                  </label>
                  <input
                    id="hzs-reg-pass"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Tối thiểu 6 ký tự"
                    className="w-full rounded-xl px-3 py-2.5 text-sm border"
                    style={{
                      backgroundColor: 'var(--theme-surface)',
                      borderColor: 'var(--theme-border)',
                      color: 'var(--theme-ink)',
                    }}
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold">
                    Mục tiêu luyện tập mỗi ngày (phút)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {GOAL_PRESETS.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setDailyGoalMin(m)}
                        className="studio-press px-3 py-1.5 rounded-xl text-xs font-semibold border tabular-nums cursor-pointer"
                        style={
                          dailyGoalMin === m
                            ? {
                                backgroundColor: 'var(--theme-accent)',
                                borderColor: 'var(--theme-accent)',
                                color: 'var(--theme-accent-ink)',
                              }
                            : {
                                backgroundColor: 'var(--theme-surface)',
                                borderColor: 'var(--theme-border)',
                                color: 'var(--theme-ink)',
                              }
                        }
                      >
                        {m} phút
                      </button>
                    ))}
                  </div>
                </div>

                <p className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
                  Nếu bạn đã luyện ở chế độ Khách trên máy này, toàn bộ điểm viết %, thanh điệu &amp; lộ trình 30 ngày sẽ tự động chuyển vào tài khoản mới.
                </p>

                <button
                  type="submit"
                  disabled={busy}
                  className="studio-press w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--theme-accent)',
                    color: 'var(--theme-accent-ink)',
                  }}
                >
                  <UserPlus className="w-4 h-4" />
                  {busy ? 'Đang tạo tài khoản...' : 'Tạo tài khoản & Lưu tiến độ'}
                </button>
              </form>
            )}

            {guestTab === 'synccode' && renderSyncCodePanel()}

            {/* Local JSON Backup Shortcut */}
            <div
              className="pt-3 border-t flex flex-wrap items-center justify-between gap-2"
              style={{ borderColor: 'var(--theme-border)' }}
            >
              <span className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
                Muốn xuất nhanh file sao lưu offline?
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className="studio-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer"
                  style={{
                    backgroundColor: 'var(--theme-surface)',
                    borderColor: 'var(--theme-border)',
                    color: 'var(--theme-ink)',
                  }}
                >
                  <Download className="w-3.5 h-3.5" />
                  Sao lưu JSON
                </button>
                {onOpenBackupSettings && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenBackupSettings();
                    }}
                    className="studio-press px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer"
                    style={{
                      backgroundColor: 'var(--theme-surface-subtle)',
                      borderColor: 'var(--theme-border)',
                      color: 'var(--theme-ink)',
                    }}
                  >
                    Cài đặt đầy đủ
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* ===================== SIGNED-IN VIEW ===================== */
          <div className="space-y-4">
            {/* Active User + Sync Status Hero */}
            <div className="studio-card-subtle rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-11 h-11 rounded-2xl flex items-center justify-center font-bold text-sm shrink-0"
                  style={{
                    backgroundColor: 'var(--theme-accent)',
                    color: 'var(--theme-accent-ink)',
                  }}
                  aria-hidden="true"
                >
                  {(user.displayName || user.username).slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold truncate">{user.displayName}</span>
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold"
                      style={{ backgroundColor: badge.bg, color: badge.color }}
                    >
                      {syncState === 'synced' ? (
                        <CheckCircle2
                          className={`w-3 h-3 ${syncPulseActive ? 'animate-sync-pulse' : ''}`}
                        />
                      ) : syncState === 'syncing' ? (
                        <RefreshCw className="w-3 h-3 motion-safe:animate-spin" />
                      ) : syncState === 'offline' ? (
                        <CloudOff className="w-3 h-3" />
                      ) : (
                        <Cloud className="w-3 h-3" />
                      )}
                      {badge.label}
                    </span>
                  </div>
                  <div className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--theme-muted-ink)' }}>
                    @{user.username} · Mục tiêu {user.dailyGoalMin}p/ngày · {formatLastSynced(lastSyncedAt)}
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={busy || syncState === 'syncing'}
                onClick={() => void handleSyncNow()}
                className="studio-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--theme-accent)',
                  color: 'var(--theme-accent-ink)',
                }}
              >
                {syncPulseActive ? (
                  <CheckCircle2 className="w-3.5 h-3.5 animate-sync-pulse" />
                ) : (
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${syncState === 'syncing' ? 'motion-safe:animate-spin' : ''}`}
                  />
                )}
                {syncState === 'syncing' ? 'Đang đồng bộ...' : 'Đồng bộ ngay'}
              </button>
            </div>

            {/* Signed-in Tabs */}
            <div
              className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl border"
              style={{
                backgroundColor: 'var(--theme-surface-subtle)',
                borderColor: 'var(--theme-border)',
              }}
              role="tablist"
              aria-label="Quản lý tài khoản và đồng bộ"
            >
              {(
                [
                  { id: 'profile' as const, label: 'Hồ sơ', Icon: User },
                  { id: 'gist' as const, label: 'GitHub Gist', Icon: Cloud },
                  { id: 'synccode' as const, label: 'Mã đồng bộ', Icon: Smartphone },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = signedTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setSignedTab(id);
                      setNotice(null);
                    }}
                    className="studio-press inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-semibold cursor-pointer"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--theme-accent)',
                            color: 'var(--theme-accent-ink)',
                          }
                        : {
                            backgroundColor: 'transparent',
                            color: 'var(--theme-muted-ink)',
                          }
                    }
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{label}</span>
                  </button>
                );
              })}
            </div>

            {signedTab === 'profile' && (
              <div className="space-y-4">
                <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-3">
                  <div className="space-y-1">
                    <label htmlFor="hzs-edit-name" className="block text-xs font-semibold">
                      Tên hiển thị
                    </label>
                    <input
                      id="hzs-edit-name"
                      type="text"
                      required
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full rounded-xl px-3 py-2 text-sm border"
                      style={{
                        backgroundColor: 'var(--theme-surface)',
                        borderColor: 'var(--theme-border)',
                        color: 'var(--theme-ink)',
                      }}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-xs font-semibold">
                      Mục tiêu luyện tập mỗi ngày (phút)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {GOAL_PRESETS.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setEditGoal(m)}
                          className="studio-press px-3 py-1.5 rounded-xl text-xs font-semibold border tabular-nums cursor-pointer"
                          style={
                            editGoal === m
                              ? {
                                  backgroundColor: 'var(--theme-accent)',
                                  borderColor: 'var(--theme-accent)',
                                  color: 'var(--theme-accent-ink)',
                                }
                              : {
                                  backgroundColor: 'var(--theme-surface)',
                                  borderColor: 'var(--theme-border)',
                                  color: 'var(--theme-ink)',
                                }
                          }
                        >
                          {m} phút
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="studio-press inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
                    style={{
                      backgroundColor: 'var(--theme-surface)',
                      borderColor: 'var(--theme-accent)',
                      color: 'var(--theme-accent)',
                    }}
                  >
                    <Check className="w-3.5 h-3.5" />
                    Lưu thay đổi hồ sơ
                  </button>
                </form>

                {/* Smart-Merge Rule Card */}
                <div className="studio-card-subtle rounded-2xl p-3.5 space-y-1.5">
                  <div className="text-xs font-semibold flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" style={{ color: 'var(--theme-success)' }} />
                    Quy tắc Gộp Thông Minh (Smart-Merge)
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
                    Khi đồng bộ giữa điện thoại và máy tính, hệ thống luôn giữ điểm % cao nhất cho từng chữ/cặp thanh, gộp ngày hoàn thành Lộ trình 30 Ngày, gộp danh sách Kèm Anki và hợp nhất lịch sử phiên theo mã ID — không bao giờ ghi đè mất tiến độ.
                  </p>
                </div>

                {/* Actions Row: JSON Backup + Logout + Safe Delete */}
                <div
                  className="pt-3 border-t flex flex-wrap items-center justify-between gap-2"
                  style={{ borderColor: 'var(--theme-border)' }}
                >
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadJson}
                      className="studio-press inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
                      style={{
                        backgroundColor: 'var(--theme-surface)',
                        borderColor: 'var(--theme-border)',
                        color: 'var(--theme-ink)',
                      }}
                    >
                      <Download className="w-3.5 h-3.5" />
                      Sao lưu JSON
                    </button>
                    {onOpenBackupSettings && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenBackupSettings();
                        }}
                        className="studio-press px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
                        style={{
                          backgroundColor: 'var(--theme-surface-subtle)',
                          borderColor: 'var(--theme-border)',
                          color: 'var(--theme-ink)',
                        }}
                      >
                        Khôi phục JSON
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="studio-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
                    style={{
                      backgroundColor: 'var(--theme-surface)',
                      borderColor: 'var(--theme-border-strong)',
                      color: 'var(--theme-ink)',
                    }}
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Đăng xuất
                  </button>
                </div>

                {/* Inline 2-step Account Removal (Zero window.confirm) */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  {!confirmDeleteStep ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteStep(true)}
                      className="inline-flex items-center gap-1 text-xs font-medium cursor-pointer hover:underline"
                      style={{ color: 'var(--theme-danger)' }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Xóa tài khoản này khỏi thiết bị
                    </button>
                  ) : (
                    <div
                      className="w-full rounded-xl p-3 border flex flex-wrap items-center justify-between gap-2"
                      style={{
                        backgroundColor: 'var(--theme-danger-soft)',
                        borderColor: 'var(--theme-danger)',
                      }}
                    >
                      <span className="text-xs font-semibold" style={{ color: 'var(--theme-danger)' }}>
                        Xác nhận xóa cục bộ @{user.username} và dữ liệu trên máy này?
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteStep(false)}
                          className="px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer"
                          style={{
                            backgroundColor: 'var(--theme-surface)',
                            borderColor: 'var(--theme-border)',
                            color: 'var(--theme-ink)',
                          }}
                        >
                          Hủy
                        </button>
                        <button
                          type="button"
                          onClick={handleDeleteCurrentAccount}
                          className="px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer"
                          style={{
                            backgroundColor: 'var(--theme-danger)',
                            color: 'var(--theme-seal-ink)',
                          }}
                        >
                          Xóa vĩnh viễn
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {signedTab === 'gist' && (
              <div className="space-y-4">
                <div className="studio-card-subtle rounded-2xl p-3.5 space-y-2">
                  <div className="text-xs font-semibold flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4" style={{ color: 'var(--theme-accent)' }} />
                    3 bước bật Đồng bộ Đám mây GitHub Private Gist (miễn phí 100%)
                  </div>
                  <ol
                    className="list-decimal list-inside text-xs space-y-1 leading-relaxed"
                    style={{ color: 'var(--theme-muted-ink)' }}
                  >
                    <li>
                      Mở GitHub → Settings → Developer settings → Personal access tokens (Classic).
                    </li>
                    <li>
                      Tạo token mới và chỉ tích duy nhất 1 quyền <strong style={{ color: 'var(--theme-ink)' }}>gist</strong> (không cần quyền repo).
                    </li>
                    <li>
                      Dán token vào đây (và dán cùng token trên điện thoại — ứng dụng tự tìm file Gist riêng tư của bạn!).
                    </li>
                  </ol>
                  <p className="text-[11px] leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
                    Bảo mật: Token chỉ lưu cục bộ trong trình duyệt cho riêng tài khoản này và gửi trực tiếp tới api.github.com (không qua máy chủ trung gian).
                  </p>
                </div>

                {gistInfo.configured && (
                  <div
                    className="rounded-2xl p-3 border flex flex-wrap items-center justify-between gap-2 text-xs"
                    style={{
                      backgroundColor: 'var(--theme-success-soft)',
                      borderColor: 'var(--theme-success)',
                    }}
                  >
                    <div className="space-y-0.5">
                      <div className="font-semibold" style={{ color: 'var(--theme-success)' }}>
                        Đang kết nối GitHub Gist ({gistInfo.tokenPreview})
                      </div>
                      <div className="tabular-nums" style={{ color: 'var(--theme-ink)' }}>
                        Gist ID: {gistInfo.gistId ?? 'Tự tạo khi đồng bộ lần đầu'} · {formatLastSynced(gistInfo.lastSyncedAt)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleDisconnectGist}
                      className="studio-press px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer"
                      style={{
                        backgroundColor: 'var(--theme-surface)',
                        borderColor: 'var(--theme-border)',
                        color: 'var(--theme-danger)',
                      }}
                    >
                      Ngắt kết nối
                    </button>
                  </div>
                )}

                <form onSubmit={(e) => void handleSaveAndSyncGist(e)} className="space-y-3">
                  <div className="space-y-1">
                    <label htmlFor="hzs-gist-token" className="block text-xs font-semibold">
                      GitHub Personal Access Token (quyền gist)
                    </label>
                    <input
                      id="hzs-gist-token"
                      type="password"
                      value={gistToken}
                      onChange={(e) => setGistToken(e.target.value)}
                      placeholder={
                        gistInfo.configured
                          ? 'Để trống để giữ token cũ, hoặc dán token mới...'
                          : 'ghp_xxxxxxxxxxxxxxxxxxxx'
                      }
                      className="w-full rounded-xl px-3 py-2 text-xs font-mono border"
                      style={{
                        backgroundColor: 'var(--theme-surface)',
                        borderColor: 'var(--theme-border)',
                        color: 'var(--theme-ink)',
                      }}
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="hzs-gist-id" className="block text-xs font-semibold">
                      Gist ID (tùy chọn — để trống sẽ tự tìm hoặc tạo Private Gist mới)
                    </label>
                    <input
                      id="hzs-gist-id"
                      type="text"
                      value={gistIdInput}
                      onChange={(e) => setGistIdInput(e.target.value)}
                      placeholder="Tự động nhận diện hanzi-studio-sync.json"
                      className="w-full rounded-xl px-3 py-2 text-xs font-mono border"
                      style={{
                        backgroundColor: 'var(--theme-surface)',
                        borderColor: 'var(--theme-border)',
                        color: 'var(--theme-ink)',
                      }}
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="submit"
                      disabled={busy || (!gistInfo.configured && !gistToken.trim())}
                      className="studio-press inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-45"
                      style={{
                        backgroundColor: 'var(--theme-accent)',
                        color: 'var(--theme-accent-ink)',
                      }}
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Lưu &amp; Đồng bộ 2 chiều
                    </button>

                    {gistInfo.configured && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleManualPull()}
                          className="studio-press inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
                          style={{
                            backgroundColor: 'var(--theme-surface)',
                            borderColor: 'var(--theme-border)',
                            color: 'var(--theme-ink)',
                          }}
                        >
                          <CloudDownload className="w-3.5 h-3.5" />
                          Tải từ Gist
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleManualPush()}
                          className="studio-press inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
                          style={{
                            backgroundColor: 'var(--theme-surface)',
                            borderColor: 'var(--theme-border)',
                            color: 'var(--theme-ink)',
                          }}
                        >
                          <CloudUpload className="w-3.5 h-3.5" />
                          Đẩy lên Gist
                        </button>
                      </>
                    )}
                  </div>
                </form>
              </div>
            )}

            {signedTab === 'synccode' && renderSyncCodePanel()}
          </div>
        )}
      </div>
    </div>
  );
}
