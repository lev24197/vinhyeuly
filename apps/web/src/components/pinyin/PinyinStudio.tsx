import React, { useEffect, useState } from 'react';
import { BookOpen, ChevronDown, Grid3X3, Sparkles, Volume2 } from 'lucide-react';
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
type AccordionSection = 'initials' | 'finals' | 'rules';

const FINAL_CATEGORY_TABS: readonly { id: FinalCategoryId; label: string }[] = [
  { id: 'simple', label: '6 vần đơn' },
  { id: 'compound', label: '13 vần kép' },
  { id: 'nasal-n', label: '8 vần mũi -n' },
  { id: 'nasal-ng', label: '8 vần mũi -ng' },
  { id: 'special', label: 'Vần uốn lưỡi er' },
];

export const PinyinStudio: React.FC<PinyinStudioProps> = ({
  onJumpToWriting,
  onPracticeInToneLab,
}) => {
  const [subTab, setSubTab] = useState<PinyinSubTab>('matrix');
  const [openSection, setOpenSection] = useState<AccordionSection>('initials');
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

  const toggleSection = (sec: AccordionSection) => {
    setOpenSection(sec);
  };

  return (
    <div className="space-y-4">
      {/* Sub-navigation pills (clean mobile grid — zero hidden/clipped tabs!) */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {(
          [
            { id: 'matrix', label: 'Bảng ghép âm', icon: Grid3X3 },
            { id: 'articulation', label: 'Khẩu hình & quy tắc', icon: BookOpen },
            { id: 'sandhi', label: 'Đổi dấu khi đọc liền', icon: Sparkles },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className="studio-press min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold sm:text-sm cursor-pointer"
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
        <div className="space-y-3">
          {/* Accordion 1: 21 Âm đầu theo 6 vị trí miệng */}
          <section className="studio-card rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSection('initials')}
              aria-expanded={openSection === 'initials'}
              className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-2 text-left cursor-pointer"
            >
              <div>
                <h3 className="text-base font-bold" style={{ color: 'var(--theme-ink)' }}>
                  1. 21 âm đầu theo 6 vị trí miệng
                </h3>
                <p className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
                  Xem hình vị trí lưỡi, môi và bấm nghe từng âm mẫu
                </p>
              </div>
              <ChevronDown
                size={20}
                className={`shrink-0 transition-transform ${
                  openSection === 'initials' ? 'rotate-180' : ''
                }`}
                style={{ color: 'var(--theme-muted-ink)' }}
              />
            </button>

            {openSection === 'initials' && (
              <div className="px-4 pb-4 pt-1 border-t space-y-3" style={{ borderColor: 'var(--theme-border)' }}>
                <div className="flex flex-wrap gap-1.5 pt-2">
                  {INITIAL_GROUPS.map((g) => {
                    const active = g.id === activeGroupId;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setActiveGroupId(g.id)}
                        className="studio-press min-h-[44px] rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer"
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

                <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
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
                            <div className="flex items-center gap-2">
                              <span className="text-xl font-bold" style={{ color: 'var(--theme-accent)' }}>
                                {ini.symbol}
                              </span>
                              {ini.aspirated && (
                                <span
                                  className="rounded px-2 py-0.5 text-[11px] font-bold"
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
                              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold cursor-pointer"
                              style={{
                                backgroundColor: 'var(--theme-surface)',
                                borderColor: 'var(--theme-border)',
                                color: 'var(--theme-ink)',
                              }}
                            >
                              <Volume2 size={14} />
                              {applyToneMark(ini.exampleSyllable, ini.exampleTone)}
                            </button>
                          </div>

                          <p className="mt-1.5 text-xs font-semibold" style={{ color: 'var(--theme-ink)' }}>
                            {ini.vietAnchor}
                          </p>
                          <p className="mt-1 text-xs leading-snug" style={{ color: 'var(--theme-muted-ink)' }}>
                            {ini.mouthTip}
                          </p>
                        </div>

                        {ini.confusionTrap && (
                          <div
                            className="mt-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium"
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
              </div>
            )}
          </section>

          {/* Accordion 2: 36 Vần cơ bản */}
          <section className="studio-card rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSection('finals')}
              aria-expanded={openSection === 'finals'}
              className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-2 text-left cursor-pointer"
            >
              <div>
                <h3 className="text-base font-bold" style={{ color: 'var(--theme-ink)' }}>
                  2. 36 vần cơ bản (đơn · kép · vần mũi)
                </h3>
                <p className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
                  Chọn từng nhóm vần và bấm nghe cách đọc chuẩn
                </p>
              </div>
              <ChevronDown
                size={20}
                className={`shrink-0 transition-transform ${
                  openSection === 'finals' ? 'rotate-180' : ''
                }`}
                style={{ color: 'var(--theme-muted-ink)' }}
              />
            </button>

            {openSection === 'finals' && (
              <div className="px-4 pb-4 pt-2 border-t space-y-3" style={{ borderColor: 'var(--theme-border)' }}>
                <div className="flex flex-wrap gap-1.5">
                  {FINAL_CATEGORY_TABS.map((tab) => {
                    const active = tab.id === activeFinalCat;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveFinalCat(tab.id)}
                        className="studio-press min-h-[44px] rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer"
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
                  <div className="max-w-xs">
                    <MouthDiagramSvg pose="umlaut" compact label="Khẩu hình tròn môi của âm ü" />
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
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
                            <span className="ml-1.5 text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
                              ({fin.writtenForm})
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            speakMandarin(fin.exampleHanzi, {
                              fallbackTones: [{ tone: fin.exampleTone }],
                            })
                          }
                          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold cursor-pointer"
                          style={{
                            backgroundColor: 'var(--theme-surface)',
                            borderColor: 'var(--theme-border)',
                            color: 'var(--theme-ink)',
                          }}
                        >
                          <Volume2 size={14} />
                          {applyToneMark(fin.exampleSyllable, fin.exampleTone)}
                        </button>
                      </div>
                      <p className="mt-1.5 text-xs font-semibold" style={{ color: 'var(--theme-ink)' }}>
                        {fin.vietAnchor}
                      </p>
                      <p className="mt-1 text-xs leading-snug" style={{ color: 'var(--theme-muted-ink)' }}>
                        {fin.notesVi}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Accordion 3: 5 Quy tắc viết phiên âm + y/w */}
          <section className="studio-card rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSection('rules')}
              aria-expanded={openSection === 'rules'}
              className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-2 text-left cursor-pointer"
            >
              <div>
                <h3 className="text-base font-bold" style={{ color: 'var(--theme-ink)' }}>
                  3. 5 quy tắc viết phiên âm cần nhớ
                </h3>
                <p className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
                  Cách bỏ dấu chấm ü, viết gọn iu/ui/un và y/w
                </p>
              </div>
              <ChevronDown
                size={20}
                className={`shrink-0 transition-transform ${
                  openSection === 'rules' ? 'rotate-180' : ''
                }`}
                style={{ color: 'var(--theme-muted-ink)' }}
              />
            </button>

            {openSection === 'rules' && (
              <div className="px-4 pb-4 pt-2 border-t space-y-2.5" style={{ borderColor: 'var(--theme-border)' }}>
                <div
                  className="rounded-xl border p-3 text-xs"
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
                </div>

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
            )}
          </section>
        </div>
      )}

      {subTab === 'sandhi' && <SandhiLab />}
    </div>
  );
};
