import React, { Component, createContext, useContext, useRef } from 'react';
import { Home, RefreshCw, WifiOff } from 'lucide-react';

const OfflineRetryContext = createContext<number>(0);

export interface OfflineChunkFallbackProps {
  onRetry: () => void;
  onGoHome: () => void;
  compact?: boolean;
}

/**
 * Calm, plain-Vietnamese offline recovery card when an uncached lesson or tool
 * is tapped without an internet connection.
 */
export const OfflineChunkFallback: React.FC<OfflineChunkFallbackProps> = ({
  onRetry,
  onGoHome,
  compact = false,
}) => {
  return (
    <div
      role="alert"
      className={
        compact
          ? 'px-4 py-8 flex items-center justify-center'
          : 'portrait-shell min-h-[100dvh] px-4 py-10 flex items-center justify-center'
      }
      style={{ backgroundColor: 'var(--theme-bg)', color: 'var(--theme-ink)' }}
    >
      <div
        className="studio-card w-full max-w-[380px] rounded-3xl p-6 text-center space-y-4 border"
        style={{
          backgroundColor: 'var(--theme-surface)',
          borderColor: 'var(--theme-border)',
        }}
      >
        <div
          className="w-14 h-14 mx-auto rounded-2xl flex items-center justify-center"
          style={{
            backgroundColor: 'var(--theme-warning-soft)',
            color: 'var(--theme-warning)',
          }}
          aria-hidden="true"
        >
          <WifiOff size={26} />
        </div>

        <div className="space-y-2">
          <h2
            className="text-[19px] font-extrabold leading-snug"
            style={{ color: 'var(--theme-ink)' }}
          >
            Chưa tải được phần này
          </h2>
          <p
            className="text-[15px] leading-relaxed"
            style={{ color: 'var(--theme-muted-ink)' }}
          >
            Phần này cần có mạng 1 lần để tải về máy. Bạn bật mạng chút xíu rồi bấm Thử lại nhé!
          </p>
        </div>

        <div className="pt-1 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onRetry}
            className="studio-press w-full min-h-[48px] rounded-2xl px-4 py-3 text-[15px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
            style={{
              backgroundColor: 'var(--theme-accent)',
              color: 'var(--theme-accent-ink)',
            }}
          >
            <RefreshCw size={18} aria-hidden="true" />
            <span>Thử lại</span>
          </button>

          <button
            type="button"
            onClick={onGoHome}
            className="studio-press w-full min-h-[48px] rounded-2xl border px-4 py-3 text-[15px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            style={{
              backgroundColor: 'var(--theme-surface-subtle)',
              borderColor: 'var(--theme-border)',
              color: 'var(--theme-ink)',
            }}
          >
            <Home size={18} aria-hidden="true" />
            <span>Về trang chính</span>
          </button>
        </div>
      </div>
    </div>
  );
};

/**
 * Wraps `React.lazy` so tapping "Thử lại" after coming back online constructs a fresh
 * lazy handle instead of replaying React's cached rejected promise.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyRecoverable<T extends React.ComponentType<any>>(
  loader: () => Promise<{ default: T }>
): React.FC<React.ComponentProps<T>> {
  let CurrentLazy = React.lazy(loader);

  const RecoverableLazyComponent: React.FC<React.ComponentProps<T>> = (props) => {
    const retryCount = useContext(OfflineRetryContext);
    const seenRetryRef = useRef<number>(retryCount);
    if (seenRetryRef.current !== retryCount) {
      seenRetryRef.current = retryCount;
      CurrentLazy = React.lazy(loader);
    }
    return <CurrentLazy {...props} />;
  };

  return RecoverableLazyComponent;
}

export interface OfflineChunkBoundaryProps {
  resetKey: string;
  onGoHome: () => void;
  compact?: boolean;
  children: React.ReactNode;
}

interface OfflineChunkBoundaryState {
  hasError: boolean;
  retryCount: number;
}

export class OfflineChunkBoundary extends Component<
  OfflineChunkBoundaryProps,
  OfflineChunkBoundaryState
> {
  state: OfflineChunkBoundaryState = {
    hasError: false,
    retryCount: 0,
  };

  static getDerivedStateFromError(): Partial<OfflineChunkBoundaryState> {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: OfflineChunkBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  private handleRetry = (): void => {
    this.setState((prev) => ({
      hasError: false,
      retryCount: prev.retryCount + 1,
    }));
  };

  private handleGoHome = (): void => {
    this.setState({ hasError: false });
    this.props.onGoHome();
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <OfflineChunkFallback
          compact={this.props.compact}
          onRetry={this.handleRetry}
          onGoHome={this.handleGoHome}
        />
      );
    }
    return (
      <OfflineRetryContext.Provider value={this.state.retryCount}>
        {this.props.children}
      </OfflineRetryContext.Provider>
    );
  }
}
