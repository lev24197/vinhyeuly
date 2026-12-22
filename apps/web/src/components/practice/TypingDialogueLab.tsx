import { useEffect, useState } from 'react';
import { Keyboard, MessageSquare } from 'lucide-react';
import { DialogueShadowingLab } from './DialogueShadowingLab';
import { PinyinImeTrainer } from './PinyinImeTrainer';

export interface TypingDialogueLabProps {
  initialSubTab?: 'typing' | 'dialogue';
  completedIds?: Record<string, number>;
  onRecordPracticeResult?: (res: { kind: 'typing' | 'dialogue'; id: string; score: number }) => void;
  onSpeak?: (text: string, slow?: boolean) => void;
  onJumpToGrammar?: (lessonId: string) => void;
  onJumpToWriting?: (char: string) => void;
  onShadowingCheck?: (
    targetHanzi: string,
    targetPinyin: string
  ) => Promise<{ score: number; feedback: string; recognized?: string }> | null;
}

export function TypingDialogueLab({
  initialSubTab = 'typing',
  completedIds = {},
  onRecordPracticeResult,
  onSpeak,
  onJumpToGrammar,
  onJumpToWriting,
  onShadowingCheck,
}: TypingDialogueLabProps) {
  const [subTab, setSubTab] = useState<'typing' | 'dialogue'>(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  return (
    <div className="space-y-4">
      {/* Studio Header + Segmented Switch */}
      <div className="studio-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-extrabold">
            Thực Hành Gõ Pinyin & Hội Thoại Mini
          </h1>
          <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--theme-muted-ink)' }}>
            Rèn kỹ năng gõ tiếng Trung thực chiến (quy tắc v → ü, chọn ứng viên IME) và đóng vai 12 tình huống sinh tồn.
          </p>
        </div>

        <div
          className="inline-flex rounded-xl p-1 border"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            borderColor: 'var(--theme-border)',
          }}
        >
          <button
            type="button"
            onClick={() => setSubTab('typing')}
            className="studio-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer"
            style={{
              backgroundColor: subTab === 'typing' ? 'var(--theme-accent)' : 'transparent',
              color: subTab === 'typing' ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
            }}
          >
            <Keyboard className="w-3.5 h-3.5" />
            Gõ Pinyin IME
          </button>
          <button
            type="button"
            onClick={() => setSubTab('dialogue')}
            className="studio-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer"
            style={{
              backgroundColor: subTab === 'dialogue' ? 'var(--theme-accent)' : 'transparent',
              color: subTab === 'dialogue' ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
            }}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            12 Hội Thoại Mini
          </button>
        </div>
      </div>

      {subTab === 'typing' ? (
        <PinyinImeTrainer
          completedIds={completedIds}
          onRecordPracticeResult={onRecordPracticeResult}
          onSpeak={onSpeak}
        />
      ) : (
        <DialogueShadowingLab
          completedIds={completedIds}
          onRecordPracticeResult={onRecordPracticeResult}
          onSpeak={onSpeak}
          onJumpToGrammar={onJumpToGrammar}
          onJumpToWriting={onJumpToWriting}
          onShadowingCheck={onShadowingCheck}
        />
      )}
    </div>
  );
}
