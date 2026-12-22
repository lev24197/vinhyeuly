import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Compass,
  Grid3X3,
  Headphones,
  Keyboard,
  Layers,
  Library,
} from 'lucide-react';
import {
  CHEAT_SHEETS,
  STUDY_GUIDES,
  WORKSHEET_PRESETS,
  type StudyGuideDoc,
} from '@mandarin-studio/shared/resources';
import { CheatSheetViewer } from './CheatSheetViewer';
import { PrintableWorksheetBuilder } from './PrintableWorksheetBuilder';

export interface ResourcesLibraryProps {
  initialResourceId?: string;
  initialPrintableChars?: string[];
  initialPrintableTitle?: string;
  weakChars?: string[];
  ankiChars?: string[];
  onJumpToWriting?: (char: string) => void;
  onJumpToTab?: (tab: string) => void;
}

type ResourcesTab = 'cheatsheets' | 'worksheets' | 'guides';

function resolveTabForResourceId(resourceId?: string): ResourcesTab {
  if (!resourceId) return 'cheatsheets';
  if (resourceId.startsWith('ws-')) return 'worksheets';
  if (resourceId.startsWith('guide-')) return 'guides';
  return 'cheatsheets';
}

const GUIDE_ICONS: Record<
  StudyGuideDoc['category'],
  React.ComponentType<{ size?: number; className?: string; style?: React.CSSProperties }>
> = {
  'anki-workflow': Layers,
  immersion: Headphones,
  'ime-setup': Keyboard,
};

export const ResourcesLibrary: React.FC<ResourcesLibraryProps> = ({
  initialResourceId,
  initialPrintableChars,
  initialPrintableTitle,
  weakChars = [],
  ankiChars = [],
  onJumpToWriting,
  onJumpToTab,
}) => {
  const [activeTab, setActiveTab] = useState<ResourcesTab>(() =>
    initialPrintableChars && initialPrintableChars.length > 0
      ? 'worksheets'
      : resolveTabForResourceId(initialResourceId)
  );
  const [selectedGuideId, setSelectedGuideId] = useState<string>(() => {
    if (initialResourceId && initialResourceId.startsWith('guide-')) {
      return initialResourceId;
    }
    return STUDY_GUIDES[0].id;
  });

  useEffect(() => {
    if (initialPrintableChars && initialPrintableChars.length > 0) {
      setActiveTab('worksheets');
      return;
    }
    if (!initialResourceId) return;
    const targetTab = resolveTabForResourceId(initialResourceId);
    setActiveTab(targetTab);
    if (initialResourceId.startsWith('guide-')) {
      setSelectedGuideId(initialResourceId);
    }
  }, [initialResourceId, initialPrintableChars]);

  const activeGuide = useMemo(
    () => STUDY_GUIDES.find((g) => g.id === selectedGuideId) ?? STUDY_GUIDES[0],
    [selectedGuideId]
  );

  const initialSheetId = initialResourceId?.startsWith('cs-') ? initialResourceId : undefined;
  const initialPresetId = initialResourceId?.startsWith('ws-') ? initialResourceId : undefined;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      {/* Editorial Library Masthead (hidden in print) */}
      <section
        aria-label="Thư viện tài nguyên học tập"
        className="print:hidden studio-card rounded-2xl p-4 sm:p-5"
        style={{ boxShadow: 'var(--theme-shadow-sm)' }}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
              style={{
                backgroundColor: 'var(--theme-accent-soft)',
                color: 'var(--theme-accent)',
              }}
            >
              <Library size={20} />
            </div>
            <div className="min-w-0">
              <h1
                className="text-lg sm:text-xl font-bold tracking-tight"
                style={{ color: 'var(--theme-ink)' }}
              >
                Sổ Tay Tóm Tắt &amp; In Giấy Ô Vuông
              </h1>
              <p className="mt-0.5 text-xs sm:text-sm" style={{ color: 'var(--theme-muted-ink)' }}>
                Sổ tay tóm tắt dễ tra cứu, in giấy ô vuông khổ A4 để tập viết tay &amp; mẹo tự học mỗi ngày.
              </p>
            </div>
          </div>

          <div
            className="inline-flex items-center rounded-full px-3 py-1 text-[11px] font-semibold tabular-nums"
            style={{
              backgroundColor: 'var(--theme-surface-subtle)',
              color: 'var(--theme-muted-ink)',
            }}
          >
            {CHEAT_SHEETS.length} sổ tay · {WORKSHEET_PRESETS.length} mẫu giấy in · {STUDY_GUIDES.length} cẩm nang
          </div>
        </div>

        {/* 3 Clean Primary Resource Tabs */}
        <div
          className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3"
          role="tablist"
          aria-label="Phân mục thư viện tài nguyên"
        >
          {(
            [
              {
                id: 'cheatsheets',
                label: `Sổ tay tóm tắt (${CHEAT_SHEETS.length})`,
                sub: 'Phát âm, đổi dấu khi đọc liền, bộ thủ, mẫu câu',
                icon: BookOpen,
              },
              {
                id: 'worksheets',
                label: 'In giấy ô vuông luyện viết',
                sub: 'Tạo tờ A4 ô chữ mễ / ô 4 góc tự chọn chữ',
                icon: Grid3X3,
              },
              {
                id: 'guides',
                label: 'Mẹo tự học & cài bàn phím',
                sub: 'Lịch học gọn nhẹ · Nguồn nghe · Tập gõ chữ',
                icon: Compass,
              },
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
                className="studio-press flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--theme-accent)' : 'var(--theme-surface-subtle)',
                  borderColor: active ? 'var(--theme-accent)' : 'var(--theme-border)',
                  color: active ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
                }}
              >
                <Icon
                  size={17}
                  className="mt-0.5 shrink-0"
                  style={{ color: active ? 'var(--theme-accent-ink)' : 'var(--theme-accent)' }}
                />
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold leading-snug">{tab.label}</div>
                  <div
                    className="mt-0.5 text-[11px] leading-snug"
                    style={{
                      color: active ? 'var(--theme-accent-ink)' : 'var(--theme-muted-ink)',
                    }}
                  >
                    {tab.sub}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Tab 1: Reference Cheat Sheets */}
      {activeTab === 'cheatsheets' && (
        <CheatSheetViewer
          sheets={CHEAT_SHEETS}
          initialSheetId={initialSheetId}
          onJumpToWriting={onJumpToWriting}
          onJumpToTab={onJumpToTab}
        />
      )}

      {/* Tab 2: Printable Mi-zi-ge Worksheet Builder */}
      {activeTab === 'worksheets' && (
        <PrintableWorksheetBuilder
          ankiChars={ankiChars}
          weakChars={weakChars}
          initialChars={initialPrintableChars}
          initialTitle={initialPrintableTitle}
          initialPresetId={initialPresetId}
          onJumpToWriting={onJumpToWriting}
        />
      )}

      {/* Tab 3: Anki Pairing Workflow, Free Immersion & IME Setup Guides */}
      {activeTab === 'guides' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3" role="tablist" aria-label="Chọn cẩm nang học tập">
            {STUDY_GUIDES.map((guide) => {
              const Icon = GUIDE_ICONS[guide.category];
              const isSelected = guide.id === activeGuide.id;
              return (
                <button
                  key={guide.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedGuideId(guide.id)}
                  className="studio-press flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors cursor-pointer"
                  style={{
                    backgroundColor: isSelected ? 'var(--theme-accent)' : 'var(--theme-surface)',
                    borderColor: isSelected ? 'var(--theme-accent)' : 'var(--theme-border)',
                    color: isSelected ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
                    boxShadow: isSelected ? 'none' : 'var(--theme-shadow-sm)',
                  }}
                >
                  <Icon
                    size={16}
                    className="mt-0.5 shrink-0"
                    style={{
                      color: isSelected ? 'var(--theme-accent-ink)' : 'var(--theme-accent)',
                    }}
                  />
                  <div className="min-w-0">
                    <div
                      className="text-[11px] font-semibold uppercase tracking-wide"
                      style={{
                        color: isSelected ? 'var(--theme-accent-ink)' : 'var(--theme-muted-ink)',
                      }}
                    >
                      {guide.badge}
                    </div>
                    <div className="mt-0.5 text-xs sm:text-sm font-semibold leading-snug">
                      {guide.title}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <article
            className="studio-card rounded-2xl p-4 sm:p-6 space-y-5"
            style={{ boxShadow: 'var(--theme-shadow-sm)' }}
          >
            <header className="border-b pb-4" style={{ borderColor: 'var(--theme-border)' }}>
              <span
                className="inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold"
                style={{
                  backgroundColor: 'var(--theme-accent-soft)',
                  color: 'var(--theme-accent)',
                }}
              >
                {activeGuide.badge}
              </span>
              <h2
                className="mt-2 text-lg sm:text-xl font-bold leading-snug"
                style={{ color: 'var(--theme-ink)' }}
              >
                {activeGuide.title}
              </h2>
              <p className="mt-1 text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
                {activeGuide.subtitle}
              </p>
              <p
                className="mt-3 rounded-xl border p-3.5 text-xs sm:text-sm leading-relaxed"
                style={{
                  backgroundColor: 'var(--theme-surface-subtle)',
                  borderColor: 'var(--theme-border)',
                  color: 'var(--theme-ink)',
                }}
              >
                {activeGuide.introVi}
              </p>
            </header>

            {/* Step-by-Step Workflow Timeline */}
            {activeGuide.steps && activeGuide.steps.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-sm font-bold uppercase tracking-wide" style={{ color: 'var(--theme-muted-ink)' }}>
                  Quy trình từng chặng
                </h3>
                <div className="space-y-3">
                  {activeGuide.steps.map((step) => (
                    <div
                      key={step.stepNumber}
                      className="flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-start sm:justify-between"
                      style={{
                        backgroundColor: 'var(--theme-surface)',
                        borderColor: 'var(--theme-border)',
                      }}
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <div
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold tabular-nums"
                          style={{
                            backgroundColor: 'var(--theme-accent)',
                            color: 'var(--theme-accent-ink)',
                          }}
                        >
                          {step.stepNumber}
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold tabular-nums"
                              style={{
                                backgroundColor: 'var(--theme-accent-soft)',
                                color: 'var(--theme-accent)',
                              }}
                            >
                              <Clock size={11} />
                              {step.durationLabel}
                            </span>
                            <span
                              className="text-[11px] font-semibold"
                              style={{ color: 'var(--theme-muted-ink)' }}
                            >
                              {step.toolLabel}
                            </span>
                          </div>
                          <h4 className="text-sm font-bold" style={{ color: 'var(--theme-ink)' }}>
                            {step.title}
                          </h4>
                          <p
                            className="text-xs sm:text-sm leading-relaxed"
                            style={{ color: 'var(--theme-muted-ink)' }}
                          >
                            {step.description}
                          </p>
                          {step.tipVi && (
                            <p
                              className="mt-1.5 text-xs font-medium"
                              style={{ color: 'var(--theme-success)' }}
                            >
                              Mẹo thực chiến: {step.tipVi}
                            </p>
                          )}
                        </div>
                      </div>

                      {step.actionTab && onJumpToTab && (
                        <button
                          type="button"
                          onClick={() => onJumpToTab(step.actionTab!)}
                          className="studio-press inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold cursor-pointer self-end sm:self-center"
                          style={{
                            backgroundColor: 'var(--theme-surface-subtle)',
                            borderColor: 'var(--theme-border-strong)',
                            color: 'var(--theme-accent)',
                          }}
                        >
                          Mở ngay
                          <ArrowRight size={13} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Curated Free Immersion Sources */}
            {activeGuide.links && activeGuide.links.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-sm font-bold uppercase tracking-wide" style={{ color: 'var(--theme-muted-ink)' }}>
                  Nguồn nghe & công cụ miễn phí được chọn lọc
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {activeGuide.links.map((item) => (
                    <div
                      key={item.title}
                      className="rounded-xl border p-4 space-y-2"
                      style={{
                        backgroundColor: 'var(--theme-surface-subtle)',
                        borderColor: 'var(--theme-border)',
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className="rounded-md px-2 py-0.5 text-[11px] font-semibold"
                          style={{
                            backgroundColor: 'var(--theme-surface)',
                            color: 'var(--theme-accent)',
                            border: '1px solid var(--theme-border)',
                          }}
                        >
                          {item.platform}
                        </span>
                        <span
                          className="text-[11px] font-semibold"
                          style={{ color: 'var(--theme-muted-ink)' }}
                        >
                          {item.level}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold" style={{ color: 'var(--theme-ink)' }}>
                        {item.title}
                      </h4>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
                        {item.description}
                      </p>
                      <p
                        className="border-t pt-2 text-xs leading-relaxed"
                        style={{
                          borderColor: 'var(--theme-border)',
                          color: 'var(--theme-ink)',
                        }}
                      >
                        <span className="font-semibold" style={{ color: 'var(--theme-success)' }}>
                          Cách dùng:{' '}
                        </span>
                        {item.usageTip}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Key Principles Checklist */}
            {activeGuide.checklist && activeGuide.checklist.length > 0 && (
              <div className="space-y-2.5">
                <h3 className="text-sm font-bold uppercase tracking-wide" style={{ color: 'var(--theme-muted-ink)' }}>
                  Nguyên tắc giữ nhịp bền bỉ
                </h3>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {activeGuide.checklist.map((item) => (
                    <div
                      key={item.title}
                      className="rounded-xl border p-3.5 space-y-1.5"
                      style={{
                        backgroundColor: 'var(--theme-surface)',
                        borderColor: 'var(--theme-border)',
                      }}
                    >
                      <div className="flex items-center gap-1.5">
                        <CheckCircle2
                          size={15}
                          className="shrink-0"
                          style={{ color: 'var(--theme-success)' }}
                        />
                        <span
                          className="text-[11px] font-semibold uppercase tracking-wide"
                          style={{ color: 'var(--theme-success)' }}
                        >
                          {item.tag ?? 'Lưu ý'}
                        </span>
                      </div>
                      <div className="text-xs sm:text-sm font-bold" style={{ color: 'var(--theme-ink)' }}>
                        {item.title}
                      </div>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
                        {item.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </article>
        </div>
      )}
    </div>
  );
};
