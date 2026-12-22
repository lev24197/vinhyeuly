import React, { useEffect, useState } from 'react';
import { AudioLines, Ear, Headphones, ShieldAlert, Volume2 } from 'lucide-react';
import {
  getTtsVoiceStatus,
  stopSpeaking,
  subscribeTtsVoices,
  type TtsVoiceStatus,
} from '../../services/ttsService';
import { MinimalPairsDrill } from './MinimalPairsDrill';
import { SentenceDictationDrill } from './SentenceDictationDrill';
import { ToneIdDrill } from './ToneIdDrill';

export interface ListeningLabProps {
  weakPairs?: string[];
  onRecordListeningResult?: (res: {
    kind: 'tone' | 'pair' | 'dictation';
    key: string;
    correct: boolean;
  }) => void;
}

type ListeningTab = 'tones' | 'pairs' | 'dictation';

export const ListeningLab: React.FC<ListeningLabProps> = ({
  weakPairs,
  onRecordListeningResult,
}) => {
  const [activeTab, setActiveTab] = useState<ListeningTab>('tones');
  const [ttsStatus, setTtsStatus] = useState<TtsVoiceStatus>(() => getTtsVoiceStatus());

  useEffect(() => {
    const unsub = subscribeTtsVoices(setTtsStatus);
    return () => {
      unsub();
      stopSpeaking();
    };
  }, []);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4">
      {/* Studio Header + Segmented Switch */}
      <div className="studio-card flex flex-col gap-3 rounded-2xl p-3.5 sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <div className="flex items-center gap-2.5">
          <div
            className="rounded-xl p-2"
            style={{
              backgroundColor: 'var(--theme-accent-soft)',
              color: 'var(--theme-accent)',
            }}
          >
            <Headphones size={18} />
          </div>
          <div>
            <h2 className="text-base font-bold sm:text-lg" style={{ color: 'var(--theme-ink)' }}>
              Nghe Phân Biệt Âm
            </h2>
            <p className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
              Phân biệt 4 thanh điệu, 10 cặp phụ âm bẫy người Việt & gắn dấu thanh câu ngắn.
            </p>
          </div>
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

      {/* Mode Tabs (clean mobile grid — zero hidden/clipped tabs!) */}
      <div
        role="tablist"
        aria-label="Chế độ luyện nghe phân biệt âm"
        className="grid grid-cols-1 gap-2 sm:grid-cols-3"
      >
        {(
          [
            { id: 'tones', label: 'Nghe Nhận Thanh Điệu', icon: Ear },
            { id: 'pairs', label: '10 Cặp Âm Dễ Nhầm', icon: ShieldAlert },
            { id: 'dictation', label: 'Chép Phiên Âm Ngắn', icon: AudioLines },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className="studio-press min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold sm:text-sm cursor-pointer"
              style={{
                backgroundColor: active ? 'var(--theme-accent)' : 'var(--theme-surface)',
                borderColor: active ? 'var(--theme-accent)' : 'var(--theme-border)',
                color: active ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
              }}
            >
              <Icon size={15} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'tones' && (
        <ToneIdDrill
          weakPairs={weakPairs}
          onRecordListeningResult={onRecordListeningResult}
        />
      )}

      {activeTab === 'pairs' && (
        <MinimalPairsDrill onRecordListeningResult={onRecordListeningResult} />
      )}

      {activeTab === 'dictation' && (
        <SentenceDictationDrill onRecordListeningResult={onRecordListeningResult} />
      )}
    </div>
  );
};
