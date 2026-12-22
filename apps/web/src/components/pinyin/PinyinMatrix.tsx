import React, { useEffect, useMemo, useState } from 'react';
import { PenTool, Search, Volume2, Waves, X } from 'lucide-react';
import {
  ALL_INITIALS,
  ALL_VALID_SYLLABLES,
  applyToneMark,
  INITIAL_GROUPS,
  type InitialGroupId,
  type MandarinTone,
  type MouthPoseId,
  type PinyinSyllableMeta,
} from '@mandarin-studio/shared/pinyin';
import {
  getCurrentSpeakingText,
  playSyntheticToneGlide,
  speakMandarin,
  stopSpeaking,
  subscribeSpeechState,
} from '../../services/ttsService';

interface PinyinMatrixProps {
  onJumpToWriting?: (char: string) => void;
  onPracticeInToneLab?: (syllable: string, tone: MandarinTone) => void;
}

type FilterKey = 'all' | InitialGroupId | 'zero';

const FILTER_TABS: readonly { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'Tất cả (400+)' },
  { key: 'labial', label: 'b p m f' },
  { key: 'alveolar', label: 'd t n l' },
  { key: 'velar', label: 'g k h' },
  { key: 'palatal', label: 'j q x' },
  { key: 'dental', label: 'z c s' },
  { key: 'retroflex', label: 'zh ch sh r' },
  { key: 'zero', label: 'y, w & đứng riêng' },
];

const TONE_LABELS: Record<1 | 2 | 3 | 4, { name: string; desc: string; colorVar: string }> = {
  1: { name: 'Thanh 1', desc: 'Nghe ngang cao', colorVar: 'var(--tone-1)' },
  2: { name: 'Thanh 2', desc: 'Đi lên', colorVar: 'var(--tone-2)' },
  3: { name: 'Thanh 3', desc: 'Xuống rồi lên', colorVar: 'var(--tone-3)' },
  4: { name: 'Thanh 4', desc: 'Dứt mạnh xuống', colorVar: 'var(--tone-4)' },
};

import { MouthDiagramSvg } from './MouthDiagramSvg';

function resolveMouthPose(meta: PinyinSyllableMeta): { pose: MouthPoseId; aspirated: boolean } {
  const hasUmlaut =
    meta.final.includes('ü') ||
    ((meta.initial === 'j' || meta.initial === 'q' || meta.initial === 'x') &&
      meta.final.startsWith('u')) ||
    (meta.initial === '' && meta.syllable.startsWith('yu'));

  const initialInfo = ALL_INITIALS.find((i) => i.symbol === meta.initial);
  const aspirated = initialInfo?.aspirated ?? false;

  if (hasUmlaut && (meta.initial === '' || meta.initial === 'n' || meta.initial === 'l')) {
    return { pose: 'umlaut', aspirated: false };
  }
  if (meta.groupId === 'zero') {
    return { pose: hasUmlaut ? 'umlaut' : 'labial', aspirated: false };
  }
  return { pose: meta.groupId, aspirated };
}

export const PinyinMatrix: React.FC<PinyinMatrixProps> = ({
  onJumpToWriting,
  onPracticeInToneLab,
}) => {
  const [activeGroup, setActiveGroup] = useState<FilterKey>('labial');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<PinyinSyllableMeta | null>(null);
  const [activeTone, setActiveTone] = useState<1 | 2 | 3 | 4>(1);
  const [slowMode, setSlowMode] = useState(false);
  const [speakingText, setSpeakingText] = useState<string | null>(() => getCurrentSpeakingText());

  useEffect(() => {
    const unsub = subscribeSpeechState(setSpeakingText);
    return () => {
      unsub();
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (!selected) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setSelected(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/v/g, 'ü');
    const pool = ALL_VALID_SYLLABLES.filter((s) => {
      if (q) {
        return s.syllable.includes(q) || s.initial === q || s.final.includes(q);
      }
      if (activeGroup === 'all') return true;
      return s.groupId === activeGroup;
    });

    // Group by initial for crisp row display
    const rowMap = new Map<string, PinyinSyllableMeta[]>();
    for (const item of pool) {
      const key = item.initial || 'Âm đứng riêng (a, o, e…)';
      const arr = rowMap.get(key);
      if (arr) arr.push(item);
      else rowMap.set(key, [item]);
    }
    return Array.from(rowMap.entries());
  }, [activeGroup, query]);

  const handlePlayTone = (meta: PinyinSyllableMeta, tone: 1 | 2 | 3 | 4, slow = slowMode) => {
    setActiveTone(tone);
    const hanzi = meta.sampleHanzi[tone];
    const textToSpeak = hanzi || applyToneMark(meta.syllable, tone);
    speakMandarin(textToSpeak, {
      slow,
      fallbackTones: [{ tone }],
    });
  };

  const selectedInitialInfo = selected
    ? ALL_INITIALS.find((i) => i.symbol === selected.initial)
    : undefined;
  const selectedGroupInfo =
    selected && selected.groupId !== 'zero'
      ? INITIAL_GROUPS.find((g) => g.id === selected.groupId)
      : undefined;

  return (
    <div className="space-y-3">
      {/* Filter chips + quick search */}
      <div
        className="studio-card rounded-2xl p-3 sm:p-4"
      >
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {FILTER_TABS.map((tab) => {
              const active = !query && activeGroup === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setActiveGroup(tab.key);
                  }}
                  className="studio-press min-h-[44px] rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--theme-accent)' : 'var(--theme-surface-subtle)',
                    borderColor: active ? 'var(--theme-accent)' : 'var(--theme-border)',
                    color: active ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-52">
            <Search
              size={14}
              className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2"
              style={{ color: 'var(--theme-muted-ink)' }}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm âm (vd: zhi, nv, xiong)..."
              className="w-full min-h-[44px] rounded-xl border py-2 pr-8 pl-8 text-xs outline-none"
              style={{
                backgroundColor: 'var(--theme-surface-subtle)',
                borderColor: 'var(--theme-border)',
                color: 'var(--theme-ink)',
              }}
            />
            {query && (
              <button
                type="button"
                aria-label="Xóa tìm kiếm"
                onClick={() => setQuery('')}
                className="absolute top-1/2 right-2 -translate-y-1/2"
                style={{ color: 'var(--theme-muted-ink)' }}
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        <div
          className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
          style={{ color: 'var(--theme-muted-ink)' }}
        >
          <span>
            Chạm bất kỳ âm nào bên dưới để nghe 4 dấu giọng, xem hình miệng &amp; mẹo tránh đọc nhầm.
          </span>
          <span className="font-medium">
            {filteredRows.reduce((acc, [, list]) => acc + list.length, 0)} âm tiết hợp lệ
          </span>
        </div>
      </div>

      {/* Responsive Split: Matrix List + Desktop Side Inspector (Top Drawer on Mobile Portrait) */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className={selected ? 'order-2 space-y-2.5 lg:order-1 lg:col-span-7' : 'space-y-2.5 lg:col-span-12'}>
          {filteredRows.length === 0 ? (
            <div
              className="studio-card rounded-2xl p-6 text-center text-sm"
              style={{ color: 'var(--theme-muted-ink)' }}
            >
              Không có âm tiết Pinyin tiêu chuẩn nào khớp "{query}". Hãy kiểm tra quy tắc ghép vần (vd: j/q/x không đi với a, o, e).
            </div>
          ) : (
            filteredRows.map(([initialKey, items]) => (
              <div key={initialKey} className="studio-card rounded-2xl p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-flex h-7 min-w-8 items-center justify-center rounded-lg px-2 text-sm font-bold"
                      style={{
                        backgroundColor: 'var(--theme-accent-soft)',
                        color: 'var(--theme-accent)',
                      }}
                    >
                      {initialKey}
                    </span>
                    <span className="text-xs font-medium" style={{ color: 'var(--theme-muted-ink)' }}>
                      {items.length} âm tiết
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 md:grid-cols-8">
                  {items.map((item) => {
                    const isSelected = selected?.syllable === item.syllable;
                    return (
                      <button
                        key={item.syllable}
                        type="button"
                        onClick={() => {
                          setSelected(item);
                          handlePlayTone(item, 1, slowMode);
                        }}
                        className="studio-press min-h-[44px] rounded-xl border px-1.5 py-2 text-center text-xs font-semibold sm:text-sm cursor-pointer"
                        style={{
                          backgroundColor: isSelected
                            ? 'var(--theme-accent)'
                            : 'var(--theme-surface-subtle)',
                          borderColor: isSelected ? 'var(--theme-accent)' : 'var(--theme-border)',
                          color: isSelected ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
                        }}
                      >
                        {item.syllable}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Syllable Detail Drawer / Sticky Inspector */}
        {selected && (
          <div className="order-1 lg:order-2 lg:col-span-5">
            <div
              className="studio-card animate-pop-in sticky top-14 rounded-2xl p-4 shadow-sm"
              aria-label={`Chi tiết âm tiết ${selected.syllable}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-2xl font-bold" style={{ color: 'var(--theme-ink)' }}>
                      {applyToneMark(selected.syllable, activeTone)}
                    </h3>
                    {selected.sampleHanzi[activeTone] && (
                      <span
                        className="font-hanzi rounded-lg px-2 py-0.5 text-xl"
                        style={{
                          backgroundColor: 'var(--theme-surface-subtle)',
                          color: 'var(--theme-ink)',
                        }}
                      >
                        {selected.sampleHanzi[activeTone]}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
                    Âm đầu: <strong>{selected.initial || 'Không có'}</strong> • Vần:{' '}
                    <strong>{selected.final}</strong>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  aria-label="Đóng chi tiết âm tiết"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border cursor-pointer"
                  style={{
                    borderColor: 'var(--theme-border)',
                    color: 'var(--theme-muted-ink)',
                  }}
                >
                  <X size={16} />
                </button>
              </div>

              {/* Speed toggle + pure tone hum */}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSlowMode((v) => !v)}
                  className="min-h-[44px] rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: slowMode ? 'var(--theme-accent-soft)' : 'var(--theme-surface-subtle)',
                    borderColor: slowMode ? 'var(--theme-accent)' : 'var(--theme-border)',
                    color: slowMode ? 'var(--theme-accent)' : 'var(--theme-ink)',
                  }}
                >
                  Tốc độ: {slowMode ? 'Chậm' : 'Chuẩn'}
                </button>

                <button
                  type="button"
                  onClick={() => playSyntheticToneGlide(activeTone, { slow: slowMode })}
                  className="min-h-[44px] inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--theme-surface-subtle)',
                    borderColor: 'var(--theme-border)',
                    color: 'var(--theme-ink)',
                  }}
                >
                  <Waves size={13} />
                  Nghe âm mẫu độ cao
                </button>
              </div>

              {/* 4-Tone Audio Cards */}
              <div className="mt-3 grid grid-cols-2 gap-2">
                {([1, 2, 3, 4] as const).map((tone) => {
                  const info = TONE_LABELS[tone];
                  const marked = applyToneMark(selected.syllable, tone);
                  const hanzi = selected.sampleHanzi[tone];
                  const expectedSpeech = hanzi || marked;
                  const isCurrent = activeTone === tone;
                  const isSpeakingThis = speakingText === expectedSpeech && isCurrent;
                  return (
                    <button
                      key={tone}
                      type="button"
                      aria-pressed={isSpeakingThis}
                      onClick={() => handlePlayTone(selected, tone, slowMode)}
                      className="flex items-center justify-between rounded-xl border p-2.5 text-left transition-colors cursor-pointer"
                      style={{
                        backgroundColor: isCurrent
                          ? 'var(--theme-accent-soft)'
                          : 'var(--theme-surface-subtle)',
                        borderColor: isCurrent ? info.colorVar : 'var(--theme-border)',
                      }}
                    >
                      <div className="min-w-0">
                        <div className={`text-base font-bold tone-color-${tone}`}>
                          {marked}
                          {hanzi ? (
                            <span className="font-hanzi ml-1.5 text-sm font-normal opacity-80">
                              {hanzi}
                            </span>
                          ) : null}
                        </div>
                        <div className="inline-grid text-[11px]" style={{ color: isSpeakingThis ? 'var(--theme-accent)' : 'var(--theme-muted-ink)' }}>
                          <span className={`col-start-1 row-start-1 ${isSpeakingThis ? 'invisible' : ''}`}>
                            {info.name} • {info.desc}
                          </span>
                          <span className={`col-start-1 row-start-1 font-bold whitespace-nowrap ${isSpeakingThis ? '' : 'invisible'}`}>
                            Đang đọc…
                          </span>
                        </div>
                      </div>
                      <Volume2
                        size={15}
                        className={isSpeakingThis ? 'animate-pulse shrink-0' : 'shrink-0'}
                        style={{ color: info.colorVar }}
                      />
                    </button>
                  );
                })}
              </div>

              {/* Mouth Diagram + Phonetic Anchor */}
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {(() => {
                  const { pose, aspirated } = resolveMouthPose(selected);
                  return (
                    <MouthDiagramSvg
                      pose={pose}
                      aspirated={aspirated}
                      compact
                      label={selectedGroupInfo?.shortNameVi ?? 'Khẩu hình âm tiết'}
                    />
                  );
                })()}

                <div
                  className="flex flex-col justify-between rounded-xl border p-2.5 text-xs"
                  style={{
                    backgroundColor: 'var(--theme-surface-subtle)',
                    borderColor: 'var(--theme-border)',
                  }}
                >
                  <div className="space-y-1.5">
                    {selectedInitialInfo && (
                      <div>
                        <div className="font-semibold" style={{ color: 'var(--theme-ink)' }}>
                          Mỏ neo tiếng Việt ({selectedInitialInfo.symbol}):
                        </div>
                        <p className="leading-snug" style={{ color: 'var(--theme-muted-ink)' }}>
                          {selectedInitialInfo.vietAnchor}
                        </p>
                      </div>
                    )}
                    {selected.vietTip && (
                      <div
                        className="rounded-lg border p-2"
                        style={{
                          backgroundColor: 'var(--theme-surface)',
                          borderColor: 'var(--theme-border)',
                          color: 'var(--theme-ink)',
                        }}
                      >
                        <strong style={{ color: 'var(--theme-accent)' }}>Mẹo tránh lỗi VN: </strong>
                        {selected.vietTip}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Action buttons: Practice in Tone Lab or Jump to Writing */}
              <div className="mt-3 flex flex-wrap gap-2">
                {onPracticeInToneLab && (
                  <button
                    type="button"
                    onClick={() => onPracticeInToneLab(selected.syllable, activeTone)}
                    className="studio-press flex-1 rounded-xl px-3 py-2 text-xs font-bold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--theme-accent)',
                      color: 'var(--theme-accent-ink)',
                    }}
                  >
                    Chấm thanh điệu % cho "{applyToneMark(selected.syllable, activeTone)}"
                  </button>
                )}
                {onJumpToWriting && selected.sampleHanzi[activeTone] && (
                  <button
                    type="button"
                    onClick={() => onJumpToWriting(selected.sampleHanzi[activeTone] as string)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold"
                    style={{
                      backgroundColor: 'var(--theme-surface-subtle)',
                      borderColor: 'var(--theme-border)',
                      color: 'var(--theme-ink)',
                    }}
                  >
                    <PenTool size={14} />
                    Tập viết chữ {selected.sampleHanzi[activeTone]}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
