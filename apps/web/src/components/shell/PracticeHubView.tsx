import React from 'react';
import {
  ChevronRight,
  Headphones,
  Languages,
  MessageCircle,
  Mic,
  PenTool,
  Printer,
} from 'lucide-react';

export type PracticeToolId =
  | 'situations'
  | 'writing'
  | 'tones'
  | 'listening'
  | 'pinyin'
  | 'resources';

export interface PracticeHubViewProps {
  situationCount?: number;
  completedSituationCount?: number;
  onSelectTool: (tool: PracticeToolId) => void;
}

const PRACTICE_TOOLS: readonly {
  id: PracticeToolId;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}[] = [
  {
    id: 'situations',
    title: 'Tình huống giao tiếp',
    subtitle: '12 tình huống mua đồ, gọi món, hỏi đường...',
    icon: MessageCircle,
  },
  {
    id: 'writing',
    title: 'Viết chữ chấm điểm %',
    subtitle: 'Xem mẫu, tô theo hoặc tự viết chữ bạn muốn',
    icon: PenTool,
  },
  {
    id: 'tones',
    title: 'Luyện nói & thanh điệu %',
    subtitle: 'Đọc 4 dấu giọng và cặp 2 tiếng có máy chấm %',
    icon: Mic,
  },
  {
    id: 'listening',
    title: 'Nghe phân biệt âm',
    subtitle: 'Luyện tai nghe dấu giọng và âm dễ nhầm',
    icon: Headphones,
  },
  {
    id: 'pinyin',
    title: 'Bảng phát âm & khẩu hình',
    subtitle: 'Tra cách đọc, hình miệng và đổi dấu khi đọc liền',
    icon: Languages,
  },
  {
    id: 'resources',
    title: 'Tài liệu & in giấy viết',
    subtitle: 'Sổ tay tóm tắt dễ hiểu và in giấy ô vuông A4',
    icon: Printer,
  },
];

export const PracticeHubView: React.FC<PracticeHubViewProps> = ({
  situationCount = 20,
  completedSituationCount = 0,
  onSelectTool,
}) => {
  const safeCompletedCount = Math.max(0, Math.min(situationCount, completedSituationCount));
  const tools = PRACTICE_TOOLS.map((tool) =>
    tool.id === 'situations'
      ? {
          ...tool,
          subtitle: `${situationCount} tình huống mua đồ, gọi món, hỏi đường...`,
        }
      : tool
  );

  return (
    <div className="px-4 pt-5 pb-4 space-y-4">
      <header className="space-y-1">
        <h1 className="text-[22px] font-extrabold tracking-tight" style={{ color: 'var(--theme-ink)' }}>
          Luyện thêm
        </h1>
        <p className="text-[14px] leading-snug" style={{ color: 'var(--theme-muted-ink)' }}>
          Chọn một kỹ năng bạn muốn luyện thêm bất cứ lúc nào.
        </p>
      </header>

      <div className="space-y-3" role="list" aria-label="Danh sách công cụ luyện thêm">
        {tools.map((tool) => {
          const Icon = tool.icon;
          return (
            <button
              key={tool.id}
              type="button"
              role="listitem"
              onClick={() => onSelectTool(tool.id)}
              className="studio-card studio-press w-full min-h-[78px] rounded-2xl px-4 py-3.5 flex items-center gap-3.5 text-left cursor-pointer"
            >
              <div
                className="w-12 h-12 shrink-0 rounded-2xl flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--theme-accent-soft)',
                  color: 'var(--theme-accent)',
                }}
                aria-hidden="true"
              >
                <Icon size={23} />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span
                    className="text-[16px] font-bold leading-snug"
                    style={{ color: 'var(--theme-ink)' }}
                  >
                    {tool.title}
                  </span>
                  {tool.id === 'situations' && (
                    <span
                      className="inline-flex items-center shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12px] font-bold"
                      style={{
                        backgroundColor:
                          safeCompletedCount > 0
                            ? 'var(--theme-success-soft)'
                            : 'var(--theme-surface-subtle)',
                        color:
                          safeCompletedCount > 0
                            ? 'var(--theme-success)'
                            : 'var(--theme-muted-ink)',
                      }}
                    >
                      Đã tập {safeCompletedCount}/{situationCount}
                    </span>
                  )}
                </div>
                <p
                  className="text-[13px] leading-snug mt-0.5"
                  style={{ color: 'var(--theme-muted-ink)' }}
                >
                  {tool.subtitle}
                </p>
              </div>

              <ChevronRight
                size={20}
                className="shrink-0"
                style={{ color: 'var(--theme-muted-ink)' }}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>
    </div>
  );
};
