import React, { Suspense, lazy, useEffect, useState } from 'react';
import { AudioLines, Grid3X3, Languages, Loader2, Mic, ShieldAlert, Volume2 } from 'lucide-react';
import { stripToneMarks, type MandarinTone } from '@mandarin-studio/shared/pinyin';
import {
  getTtsVoiceStatus,
  stopSpeaking,
  subscribeTtsVoices,
  type TtsVoiceStatus,
} from '../../services/ttsService';
import { ConsonantTrapsDrill } from './ConsonantTrapsDrill';
import { PhraseShadowingDrill } from './PhraseShadowingDrill';
import { ToneLab } from './ToneLab';
import { TonePairMatrix } from './TonePairMatrix';

const LazyPinyinStudio = lazy(() =>
  import('../pinyin/PinyinStudio').then((m) => ({ default: m.PinyinStudio }))
);

export interface PronunciationHubProps {
  initialSubTab?: 'pinyin' | 'tones';
  hidePinyinTab?: boolean;
  initialText?: string;
  tonePairScores?: Record<string, number>;
  onRecordToneResult?: (res: {
    tone: 1 | 2 | 3 | 4 | 5;
    pairKey?: string;
    score: number;
    trapId?: string;
  }) => void;
  onJumpToWriting?: (char: string) => void;
}

type ToneToolTab = 'single' | 'pairs' | 'traps' | 'shadowing';

export const PronunciationHub: React.FC<PronunciationHubProps> = ({
  initialSubTab = 'pinyin',
  hidePinyinTab = false,
  initialText,
  tonePairScores,
  onRecordToneResult,
  onJumpToWriting,
}) => {
  const [topTab, setTopTab] = useState<'pinyin' | 'tones'>(hidePinyinTab ? 'tones' : initialSubTab);
  const [toneTab, setToneTab] = useState<ToneToolTab>('single');
  const [selectedSyllable, setSelectedSyllable] = useState<string>('ma');
  const [selectedTone, setSelectedTone] = useState<MandarinTone>(1);
  const [ttsStatus, setTtsStatus] = useState<TtsVoiceStatus>(() => getTtsVoiceStatus());

  useEffect(() => {
    setTopTab(hidePinyinTab ? 'tones' : initialSubTab);
  }, [initialSubTab, hidePinyinTab]);

  useEffect(() => {
    if (!initialText) return;
    const trimmed = initialText.trim();
    if (/^[a-züvāáǎàōóǒòēéěèīíǐìūúǔùǖǘǚǜ1-5]+$/i.test(trimmed)) {
      const parsed = stripToneMarks(trimmed);
      if (parsed.base) {
        setSelectedSyllable(parsed.base);
        if (parsed.tone !== 5) setSelectedTone(parsed.tone);
        setTopTab('tones');
        setToneTab('single');
      }
    }
  }, [initialText]);

  useEffect(() => {
    const unsub = subscribeTtsVoices(setTtsStatus);
    return () => {
      unsub();
      stopSpeaking();
    };
  }, []);

  const handlePracticeFromMatrix = (syllable: string, tone: MandarinTone) => {
    setSelectedSyllable(syllable);
    setSelectedTone(tone);
    setTopTab('tones');
    setToneTab('single');
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4">
      {/* Top Segmented Switch (hidden when launched directly from the Luyện nói & thanh điệu tile) */}
      {!hidePinyinTab && (
        <div className="studio-card flex flex-col gap-3 rounded-2xl p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
          <div
            className="grid grid-cols-2 gap-1.5 rounded-xl p-1"
            style={{ backgroundColor: 'var(--theme-surface-subtle)' }}
          >
            <button
              type="button"
              onClick={() => setTopTab('pinyin')}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors sm:text-sm cursor-pointer"
              style={{
                backgroundColor: topTab === 'pinyin' ? 'var(--theme-surface)' : 'transparent',
                color: topTab === 'pinyin' ? 'var(--theme-accent)' : 'var(--theme-muted-ink)',
              }}
            >
              <Languages size={15} />
              Bảng phát âm &amp; khẩu hình
            </button>

            <button
              type="button"
              onClick={() => setTopTab('tones')}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors sm:text-sm cursor-pointer"
              style={{
                backgroundColor: topTab === 'tones' ? 'var(--theme-surface)' : 'transparent',
                color: topTab === 'tones' ? 'var(--theme-accent)' : 'var(--theme-muted-ink)',
              }}
            >
              <Mic size={15} />
              Luyện thanh điệu %
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
            <Volume2
              size={14}
              style={{
                color: ttsStatus.hasChineseVoice ? 'var(--theme-success)' : 'var(--theme-warning)',
              }}
            />
            <span>
              {ttsStatus.hasChineseVoice
                ? `Giọng đọc: ${ttsStatus.voiceName ?? 'zh-CN'}`
                : 'Đang dùng âm mẫu theo độ cao giọng'}
            </span>
          </div>
        </div>
      )}

      {topTab === 'pinyin' ? (
        <Suspense
          fallback={
            <div className="studio-card rounded-2xl p-8 flex items-center justify-center gap-2 text-sm font-semibold">
              <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'var(--theme-accent)' }} />
              Đang mở Bảng Pinyin &amp; Khẩu Hình...
            </div>
          }
        >
          <LazyPinyinStudio
            onJumpToWriting={onJumpToWriting}
            onPracticeInToneLab={handlePracticeFromMatrix}
          />
        </Suspense>
      ) : (
        <div className="space-y-4">
          {/* Tone Studio Sub-tabs (clean 2x2 mobile grid — zero hidden tabs!) */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(
              [
                { id: 'single', label: 'Thanh Đơn %', icon: Mic },
                { id: 'pairs', label: 'Bảng 16 Cặp Thanh', icon: Grid3X3 },
                { id: 'traps', label: 'Bẫy Phụ Âm VN', icon: ShieldAlert },
                { id: 'shadowing', label: 'Đọc Theo 20 Câu', icon: AudioLines },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = toneTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setToneTab(item.id)}
                  className="studio-press min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold sm:text-sm cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--theme-accent)' : 'var(--theme-surface)',
                    borderColor: active ? 'var(--theme-accent)' : 'var(--theme-border)',
                    color: active ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
                  }}
                >
                  <Icon size={15} />
                  {item.label}
                </button>
              );
            })}
          </div>

          {toneTab === 'single' && (
            <ToneLab
              initialSyllable={selectedSyllable}
              initialTone={selectedTone}
              onRecordToneResult={onRecordToneResult}
            />
          )}

          {toneTab === 'pairs' && (
            <TonePairMatrix
              tonePairScores={tonePairScores}
              onRecordToneResult={onRecordToneResult}
            />
          )}

          {toneTab === 'traps' && (
            <ConsonantTrapsDrill onRecordToneResult={onRecordToneResult} />
          )}

          {toneTab === 'shadowing' && (
            <PhraseShadowingDrill
              onRecordToneResult={onRecordToneResult}
              onJumpToWriting={onJumpToWriting}
            />
          )}
        </div>
      )}
    </div>
  );
};
