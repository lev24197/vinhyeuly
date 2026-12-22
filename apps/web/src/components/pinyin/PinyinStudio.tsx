import React, { useEffect, useState } from 'react';
import { BookOpen, Grid3X3, Sparkles, Volume2 } from 'lucide-react';
import {
  applyToneMark,
  INITIAL_GROUPS,
  MANDARIN_FINALS,
  PINYIN_SPELLING_RULES,
  YW_SPELLING_EXPLANATION,
  type FinalCategoryId,
  type MandarinTone,
} from '@mandarin-studio/shared/pinyin';
import { speakMandarin, stopSpeaking } from '../../services/ttsService';
import { MouthDiagramSvg } from './MouthDiagramSvg';
import { PinyinMatrix } from './PinyinMatrix';
import { SandhiLab } from './SandhiLab';

interface PinyinStudioProps {
  onJumpToWriting?: (char: string) => void;
  onPracticeInToneLab?: (syllable: string, tone: MandarinTone) => void;
}

type PinyinSubTab = 'matrix' | 'articulation' | 'sandhi';

const FINAL_CATEGORY_TABS: readonly { id: FinalCategoryId; label: string }[] = [
  { id: 'simple', label: '6 Vận mẫu đơn' },
  { id: 'compound', label: '13 Vận mẫu kép' },
  { id: 'nasal-n', label: '8 Âm mũi trước (-n)' },
  { id: 'nasal-ng', label: '8 Âm mũi sau (-ng)' },
  { id: 'special', label: 'er (Uốn lưỡi)' },
];

export const PinyinStudio: React.FC<PinyinStudioProps> = ({
  onJumpToWriting,
  onPracticeInToneLab,
}) => {
  const [subTab, setSubTab] = useState<PinyinSubTab>('matrix');
  const [activeGroupId, setActiveGroupId] = useState(INITIAL_GROUPS[0].id);
  const [activeFinalCat, setActiveFinalCat] = useState<FinalCategoryId>('simple');

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const currentGroup =
    INITIAL_GROUPS.find((g) => g.id === activeGroupId) ?? INITIAL_GROUPS[0];
  const currentFinals = MANDARIN_FINALS.filter((f) => f.category === activeFinalCat);

  return (
    <div className="space-y-4">
      {/* Sub-navigation pills */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'matrix', label: 'Bảng Ghép Âm Pinyin', icon: Grid3X3 },
            { id: 'articulation', label: 'Khẩu Hình 21+36 & 5 Quy Tắc', icon: BookOpen },
            { id: 'sandhi', label: 'Biến Điệu (Sandhi)', icon: Sparkles },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className="studio-press inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold sm:text-sm cursor-pointer"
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

      {subTab === 'matrix' && (
        <PinyinMatrix
          onJumpToWriting={onJumpToWriting}
          onPracticeInToneLab={onPracticeInToneLab}
        />
      )}

      {subTab === 'articulation' && (
        <div className="space-y-4">
          {/* 21 Initials in 6 Articulatory Groups */}
          <div className="studio-card rounded-2xl p-4">
            <h3 className="text-base font-bold" style={{ color: 'var(--theme-ink)' }}>
              21 Thanh mẫu chia theo 6 nhóm khẩu hình
            </h3>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {INITIAL_GROUPS.map((g) => {
                const active = g.id === activeGroupId;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setActiveGroupId(g.id)}
                    className="studio-press rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--theme-accent)' : 'var(--theme-surface-subtle)',
                      borderColor: active ? 'var(--theme-accent)' : 'var(--theme-border)',
                      color: active ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
                    }}
                  >
                    {g.initials.map((i) => i.symbol).join(' ')}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-12">
              <div className="md:col-span-4">
                <MouthDiagramSvg
                  pose={currentGroup.svgPoseId}
                  aspirated={currentGroup.initials.some((i) => i.aspirated)}
                  label={currentGroup.nameVi}
                />
                <p
                  className="mt-2 text-xs leading-relaxed"
                  style={{ color: 'var(--theme-muted-ink)' }}
                >
                  {currentGroup.articulationSummaryVi}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:col-span-8">
                {currentGroup.initials.map((ini) => (
                  <div
                    key={ini.symbol}
                    className="flex flex-col justify-between rounded-xl border p-3"
                    style={{
                      backgroundColor: 'var(--theme-surface-subtle)',
                      borderColor: 'var(--theme-border)',
                    }}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-baseline gap-2">
                          <span className="text-xl font-bold" style={{ color: 'var(--theme-accent)' }}>
                            {ini.symbol}
                          </span>
                          <span className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
                            {ini.ipa}
                          </span>
                          {ini.aspirated && (
                            <span
                              className="rounded px-1.5 py-0.5 text-[10px] font-bold"
                              style={{
                                backgroundColor: 'var(--theme-accent-soft)',
                                color: 'var(--theme-accent)',
                              }}
                            >
                              Bật hơi
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            speakMandarin(ini.exampleHanzi, {
                              fallbackTones: [{ tone: ini.exampleTone }],
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold"
                          style={{
                            backgroundColor: 'var(--theme-surface)',
                            borderColor: 'var(--theme-border)',
                            color: 'var(--theme-ink)',
                          }}
                        >
                          <Volume2 size={13} />
                          {applyToneMark(ini.exampleSyllable, ini.exampleTone)}
                        </button>
                      </div>

                      <p className="mt-1.5 text-xs font-medium" style={{ color: 'var(--theme-ink)' }}>
                        {ini.vietAnchor}
                      </p>
                      <p className="mt-1 text-[11px] leading-snug" style={{ color: 'var(--theme-muted-ink)' }}>
                        {ini.mouthTip}
                      </p>
                    </div>

                    {ini.confusionTrap && (
                      <div
                        className="mt-2 rounded-lg border px-2 py-1.5 text-[11px]"
                        style={{
                          backgroundColor: 'var(--theme-surface)',
                          borderColor: 'var(--theme-border)',
                          color: 'var(--theme-accent)',
                        }}
                      >
                        Lưu ý: {ini.confusionTrap}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* y / w Spelling Note */}
            <div
              className="mt-3 rounded-xl border p-3 text-xs"
              style={{
                backgroundColor: 'var(--theme-surface-subtle)',
                borderColor: 'var(--theme-border)',
              }}
            >
              <div className="font-bold" style={{ color: 'var(--theme-ink)' }}>
                {YW_SPELLING_EXPLANATION.titleVi}
              </div>
              <p className="mt-1 leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
                {YW_SPELLING_EXPLANATION.bodyVi}
              </p>
              <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {YW_SPELLING_EXPLANATION.examples.map((ex) => (
                  <div
                    key={ex.written}
                    className="rounded-lg border px-2.5 py-1.5"
                    style={{
                      backgroundColor: 'var(--theme-surface)',
                      borderColor: 'var(--theme-border)',
                    }}
                  >
                    <span className="font-semibold" style={{ color: 'var(--theme-ink)' }}>
                      {ex.raw} → <span style={{ color: 'var(--theme-accent)' }}>{ex.written}</span>
                    </span>
                    <div className="text-[11px]" style={{ color: 'var(--theme-muted-ink)' }}>
                      {ex.noteVi}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 36 Finals */}
          <div className="studio-card rounded-2xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold" style={{ color: 'var(--theme-ink)' }}>
                36 Vận mẫu chuẩn (Đơn • Kép • Mũi -n / -ng • er)
              </h3>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {FINAL_CATEGORY_TABS.map((tab) => {
                const active = tab.id === activeFinalCat;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveFinalCat(tab.id)}
                    className="studio-press rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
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

            {activeFinalCat === 'simple' && (
              <div className="mt-3 max-w-xs">
                <MouthDiagramSvg pose="umlaut" compact label="Khẩu hình đặc biệt của âm ü" />
              </div>
            )}

            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {currentFinals.map((fin) => (
                <div
                  key={fin.symbol}
                  className="rounded-xl border p-3"
                  style={{
                    backgroundColor: 'var(--theme-surface-subtle)',
                    borderColor: 'var(--theme-border)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-lg font-bold" style={{ color: 'var(--theme-accent)' }}>
                        {fin.symbol}
                      </span>
                      {fin.writtenForm && (
                        <span className="ml-1.5 text-[11px]" style={{ color: 'var(--theme-muted-ink)' }}>
                          ({fin.writtenForm})
                        </span>
                      )}
                      <span className="ml-2 text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
                        {fin.ipa}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        speakMandarin(fin.exampleHanzi, {
                          fallbackTones: [{ tone: fin.exampleTone }],
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold"
                      style={{
                        backgroundColor: 'var(--theme-surface)',
                        borderColor: 'var(--theme-border)',
                        color: 'var(--theme-ink)',
                      }}
                    >
                      <Volume2 size={13} />
                      {applyToneMark(fin.exampleSyllable, fin.exampleTone)}
                    </button>
                  </div>
                  <p className="mt-1.5 text-xs font-medium" style={{ color: 'var(--theme-ink)' }}>
                    {fin.vietAnchor}
                  </p>
                  <p className="mt-1 text-[11px] leading-snug" style={{ color: 'var(--theme-muted-ink)' }}>
                    {fin.notesVi}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* 5 Official Spelling Rules */}
          <div className="studio-card rounded-2xl p-4">
            <h3 className="text-base font-bold" style={{ color: 'var(--theme-ink)' }}>
              5 Quy tắc chính tả Pinyin bắt buộc nhớ
            </h3>
            <div className="mt-3 space-y-2.5">
              {PINYIN_SPELLING_RULES.map((rule) => (
                <div
                  key={rule.id}
                  className="rounded-xl border p-3"
                  style={{
                    backgroundColor: 'var(--theme-surface-subtle)',
                    borderColor: 'var(--theme-border)',
                  }}
                >
                  <div className="text-sm font-bold" style={{ color: 'var(--theme-ink)' }}>
                    {rule.order}. {rule.titleVi}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
                    {rule.summaryVi}
                  </p>
                  <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {rule.examples.map((ex) => (
                      <div
                        key={ex.written}
                        className="rounded-lg border px-2.5 py-1.5 text-xs"
                        style={{
                          backgroundColor: 'var(--theme-surface)',
                          borderColor: 'var(--theme-border)',
                        }}
                      >
                        <span className="font-semibold" style={{ color: 'var(--theme-ink)' }}>
                          {ex.raw} → <span style={{ color: 'var(--theme-accent)' }}>{ex.written}</span>
                        </span>
                        <div className="text-[11px]" style={{ color: 'var(--theme-muted-ink)' }}>
                          {ex.noteVi}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'sandhi' && <SandhiLab />}
    </div>
  );
};
