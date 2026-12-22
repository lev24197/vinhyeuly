import { useEffect, useState } from 'react';
import type { StudyProgressState } from '@mandarin-studio/shared/progress';
import type { DayTask } from '@mandarin-studio/shared/roadmap30';
import { usePlan30Progress } from '../../utils/roadmap30Store';
import { ThirtyDayRoadmap, type AdaptiveBonusMission } from './ThirtyDayRoadmap';

export interface Plan30ContainerProps {
  progress: StudyProgressState;
  onLaunchTask: (task: DayTask) => void;
  onLaunchAdaptiveTarget: (target: {
    tab: string;
    subTab?: string;
    char?: string;
    lessonId?: string;
  }) => void;
  onSpeak?: (text: string, slow?: boolean) => void;
  onJumpToWriting?: (char: string) => void;
}

interface ResolvedAdaptiveBonus {
  mission: AdaptiveBonusMission;
  targetTab: string;
  targetSubTab?: string;
  targetChar?: string;
  targetLessonId?: string;
}

export function Plan30Container({
  progress,
  onLaunchTask,
  onLaunchAdaptiveTarget,
  onSpeak,
  onJumpToWriting,
}: Plan30ContainerProps) {
  const { planState, toggleTask, markTheoryCompleted, selectDay } = usePlan30Progress();
  const [adaptive, setAdaptive] = useState<ResolvedAdaptiveBonus | null>(null);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      import('@mandarin-studio/shared/analytics'),
      import('../../utils/analyticsStore'),
    ])
      .then(([analyticsMod, storeMod]) => {
        if (cancelled) return;
        const events = storeMod.loadAnalyticsEvents();
        const task = analyticsMod.getAdaptiveBonusTaskForAnalytics(events, progress);
        if (!task) {
          setAdaptive(null);
          return;
        }
        setAdaptive({
          mission: {
            title: task.title,
            reason: task.reason,
            targetTab: task.targetTab,
            targetItem: task.targetItem,
          },
          targetTab: task.targetTab,
          targetSubTab: task.targetSubTab,
          targetChar: task.targetChar,
          targetLessonId: task.targetLessonId,
        });
      })
      .catch(() => {
        if (!cancelled) setAdaptive(null);
      });

    return () => {
      cancelled = true;
    };
  }, [progress]);

  return (
    <ThirtyDayRoadmap
      planState={planState}
      adaptiveBonus={adaptive?.mission ?? null}
      onToggleTask={toggleTask}
      onMarkTheoryComplete={markTheoryCompleted}
      onSelectDay={selectDay}
      onLaunchTask={onLaunchTask}
      onLaunchAdaptive={
        adaptive
          ? () =>
              onLaunchAdaptiveTarget({
                tab: adaptive.targetTab,
                subTab: adaptive.targetSubTab,
                char: adaptive.targetChar,
                lessonId: adaptive.targetLessonId,
              })
          : undefined
      }
      onSpeak={onSpeak}
      onJumpToWriting={onJumpToWriting}
    />
  );
}
