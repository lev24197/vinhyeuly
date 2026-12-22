import React from 'react';
import type { MouthPoseId } from '@mandarin-studio/shared/pinyin';

interface MouthDiagramSvgProps {
  pose: MouthPoseId;
  aspirated?: boolean;
  compact?: boolean;
  label?: string;
}

interface PoseConfig {
  titleVi: string;
  contactLabelVi: string;
  tonguePath: string;
  contactX: number;
  contactY: number;
  lipsRounded: boolean;
  airflowPath: string;
}

const POSE_CONFIGS: Record<MouthPoseId, PoseConfig> = {
  labial: {
    titleVi: 'Âm môi (b p m f)',
    contactLabelVi: 'Hai môi khép mở / Răng trên chạm môi dưới',
    tonguePath: 'M 150 116 C 122 108, 92 108, 66 112 C 62 118, 86 128, 150 130 Z',
    contactX: 38,
    contactY: 94,
    lipsRounded: false,
    airflowPath: 'M 42 94 L 18 94',
  },
  alveolar: {
    titleVi: 'Đầu lưỡi giữa (d t n l)',
    contactLabelVi: 'Đầu lưỡi áp sát gờ lợi sau răng trên',
    tonguePath: 'M 150 116 C 126 100, 96 96, 62 72 C 56 75, 76 116, 150 130 Z',
    contactX: 62,
    contactY: 70,
    lipsRounded: false,
    airflowPath: 'M 72 74 Q 50 86 24 94',
  },
  velar: {
    titleVi: 'Gốc lưỡi (g k h)',
    contactLabelVi: 'Cuống lưỡi nâng chạm vòm ngạc mềm',
    tonguePath: 'M 150 116 C 142 84, 128 60, 114 58 C 98 62, 82 104, 62 114 C 76 126, 118 130, 150 130 Z',
    contactX: 120,
    contactY: 56,
    lipsRounded: false,
    airflowPath: 'M 128 64 Q 82 82 26 94',
  },
  palatal: {
    titleVi: 'Mặt lưỡi (j q x)',
    contactLabelVi: 'Mặt lưỡi dẹt ép ngạc cứng, đầu lưỡi tì răng dưới',
    tonguePath: 'M 150 116 C 130 88, 104 60, 82 62 C 68 68, 56 96, 52 108 C 66 122, 112 130, 150 130 Z',
    contactX: 88,
    contactY: 60,
    lipsRounded: false,
    airflowPath: 'M 102 68 Q 68 78 24 92',
  },
  dental: {
    titleVi: 'Đầu lưỡi trước (z c s)',
    contactLabelVi: 'Đầu lưỡi duỗi thẳng chạm sát răng cửa',
    tonguePath: 'M 150 116 C 120 104, 88 94, 52 84 C 48 90, 74 118, 150 130 Z',
    contactX: 52,
    contactY: 82,
    lipsRounded: false,
    airflowPath: 'M 64 84 L 22 92',
  },
  retroflex: {
    titleVi: 'Uốn lưỡi (zh ch sh r)',
    contactLabelVi: 'Đầu lưỡi uốn cong lên sau gờ lợi cứng',
    tonguePath: 'M 150 116 C 126 102, 102 96, 86 64 C 80 58, 72 64, 78 82 C 88 106, 116 126, 150 130 Z',
    contactX: 82,
    contactY: 60,
    lipsRounded: false,
    airflowPath: 'M 98 68 Q 62 78 24 92',
  },
  umlaut: {
    titleVi: 'Nguyên âm ü (tròn môi + lưỡi i)',
    contactLabelVi: 'Lưỡi đẩy cao phía trước (chữ i) + môi chu tròn chặt',
    tonguePath: 'M 150 116 C 128 84, 100 66, 74 72 C 60 80, 56 104, 62 114 C 82 124, 120 130, 150 130 Z',
    contactX: 34,
    contactY: 94,
    lipsRounded: true,
    airflowPath: 'M 88 74 Q 56 84 20 94',
  },
};

export const MouthDiagramSvg: React.FC<MouthDiagramSvgProps> = ({
  pose,
  aspirated = false,
  compact = false,
  label,
}) => {
  const cfg = POSE_CONFIGS[pose];

  return (
    <div
      className="flex flex-col items-center rounded-xl border p-2.5"
      style={{
        backgroundColor: 'var(--theme-surface-subtle)',
        borderColor: 'var(--theme-border)',
      }}
    >
      <svg
        viewBox="0 0 180 145"
        className={compact ? 'h-24 w-32' : 'h-32 w-44'}
        role="img"
        aria-label={label ?? cfg.titleVi}
      >
        {/* Cranial & oral cavity backdrop */}
        <path
          d="M 46 28 C 80 22, 134 26, 158 58 L 158 134 L 46 134"
          fill="none"
          stroke="var(--theme-border)"
          strokeWidth="2"
        />

        {/* Upper lip & nose silhouette */}
        <path
          d={
            cfg.lipsRounded
              ? 'M 38 22 L 26 56 L 38 62 C 30 70, 26 78, 30 84 L 46 84'
              : 'M 42 22 L 32 56 L 42 62 C 36 72, 34 78, 38 84 L 48 84'
          }
          fill="none"
          stroke="var(--theme-ink)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Hard palate -> alveolar ridge -> velum (soft palate) */}
        <path
          d="M 54 78 C 58 64, 72 52, 98 48 C 122 46, 138 56, 146 76"
          fill="none"
          stroke="var(--theme-ink)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {/* Upper front tooth */}
        <path
          d="M 48 74 L 54 74 L 53 86 L 48 86 Z"
          fill="var(--theme-surface)"
          stroke="var(--theme-ink)"
          strokeWidth="1.6"
        />

        {/* Lower front tooth */}
        <path
          d="M 48 103 L 54 103 L 53 114 L 48 114 Z"
          fill="var(--theme-surface)"
          stroke="var(--theme-ink)"
          strokeWidth="1.6"
        />

        {/* Lower lip & chin */}
        <path
          d={
            cfg.lipsRounded
              ? 'M 46 105 L 30 104 C 26 112, 32 122, 44 128 L 70 134'
              : 'M 48 105 L 38 105 C 34 114, 38 124, 48 128 L 72 134'
          }
          fill="none"
          stroke="var(--theme-ink)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Rounded lips ring cue for ü */}
        {cfg.lipsRounded && (
          <ellipse
            cx="28"
            cy="94"
            rx="6"
            ry="10"
            fill="none"
            stroke="var(--theme-accent)"
            strokeWidth="2"
            strokeDasharray="3 2"
          />
        )}

        {/* Tongue silhouette */}
        <path
          d={cfg.tonguePath}
          fill="var(--theme-accent-soft)"
          stroke="var(--theme-accent)"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />

        {/* Airflow path */}
        <path
          d={cfg.airflowPath}
          fill="none"
          stroke="var(--tone-4)"
          strokeWidth={aspirated ? '2.6' : '1.6'}
          strokeDasharray={aspirated ? '4 2' : '3 3'}
          strokeLinecap="round"
        />

        {/* Aspiration puff rays for p/t/k/q/c/ch */}
        {aspirated && (
          <g stroke="var(--tone-4)" strokeWidth="2" strokeLinecap="round">
            <line x1="20" y1="88" x2="8" y2="82" />
            <line x1="18" y1="94" x2="5" y2="94" />
            <line x1="20" y1="100" x2="8" y2="106" />
          </g>
        )}

        {/* Active articulation contact point marker */}
        <circle
          cx={cfg.contactX}
          cy={cfg.contactY}
          r="5"
          fill="var(--theme-accent)"
          opacity="0.25"
        />
        <circle cx={cfg.contactX} cy={cfg.contactY} r="2.8" fill="var(--theme-accent)" />
      </svg>

      <div className="mt-1 text-center">
        <div className="text-xs font-semibold" style={{ color: 'var(--theme-ink)' }}>
          {label ?? cfg.titleVi}
        </div>
        {!compact && (
          <div
            className="mt-0.5 text-[11px] leading-snug"
            style={{ color: 'var(--theme-muted-ink)' }}
          >
            {cfg.contactLabelVi}
            {aspirated ? ' • Bật luồng hơi mạnh' : ''}
          </div>
        )}
      </div>
    </div>
  );
};
