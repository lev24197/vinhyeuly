import type { StudyProgressState } from '@mandarin-studio/shared/progress';
import type { AuthUserPublic } from '../../services/authService';
import { useStudyAnalytics } from '../../utils/analyticsStore';
import { AnalyticsDashboard } from './AnalyticsDashboard';

export interface AnalyticsContainerProps {
  progress: StudyProgressState;
  user: AuthUserPublic | null;
  onOpenAuth: () => void;
  onNavigate: (
    tab: string,
    opts?: { char?: string; lessonId?: string; subTab?: string }
  ) => void;
}

export function AnalyticsContainer({
  progress,
  user,
  onOpenAuth,
  onNavigate,
}: AnalyticsContainerProps) {
  const { events } = useStudyAnalytics();

  return (
    <AnalyticsDashboard
      progress={progress}
      events={events}
      user={user}
      onOpenAuth={onOpenAuth}
      onNavigate={onNavigate}
    />
  );
}
