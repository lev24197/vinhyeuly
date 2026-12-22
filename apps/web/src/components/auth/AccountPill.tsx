import { RefreshCw, User } from 'lucide-react';
import {
  useAuth,
  type AuthUserPublic,
  type SyncStatus,
} from '../../services/authService';

export interface AccountPillProps {
  user?: AuthUserPublic | null;
  syncState?: SyncStatus;
  onClick: () => void;
}

function getInitials(user: AuthUserPublic): string {
  const source = (user.displayName || user.username || 'U').trim();
  const words = source.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function getSyncMeta(syncState: SyncStatus): {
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

export function AccountPill({ user: userProp, syncState: syncProp, onClick }: AccountPillProps) {
  const auth = useAuth();
  const user = userProp !== undefined ? userProp : auth.user;
  const syncState = syncProp ?? (user ? user.syncState : auth.syncState);
  const meta = getSyncMeta(syncState);

  if (!user) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="studio-press inline-flex items-center justify-center gap-1.5 min-h-[38px] min-w-[38px] px-2.5 rounded-xl text-xs font-semibold border cursor-pointer"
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

  const initials = getInitials(user);

  return (
    <button
      type="button"
      onClick={onClick}
      className="studio-press inline-flex items-center gap-2 min-h-[38px] pl-1.5 pr-2 sm:pr-2.5 rounded-xl text-xs font-semibold border cursor-pointer"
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
          {initials}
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
