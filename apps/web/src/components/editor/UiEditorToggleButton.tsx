import { useEffect } from 'react';
import { Check, SlidersHorizontal } from 'lucide-react';
import { useUiEditMode } from '../../utils/uiLayoutStore';

export interface UiEditorToggleButtonProps {
  compact?: boolean;
  className?: string;
}

export function UiEditorToggleButton({
  compact = false,
  className = '',
}: UiEditorToggleButtonProps) {
  const [isEditing, setIsEditing] = useUiEditMode();

  const label = compact ? (isEditing ? 'Xong' : 'Sửa UI') : isEditing ? 'Đang Sửa UI' : 'Sửa Bố Cục UI';
  const titleText = isEditing
    ? 'Đang bật chế độ chỉnh sửa giao diện HUD (nhấn để tắt • Ctrl+E)'
    : 'Bật chế độ kéo thả & chỉnh kích thước giao diện điện thoại ngang (Ctrl+E)';

  return (
    <button
      type="button"
      onClick={() => setIsEditing(!isEditing)}
      title={titleText}
      aria-label={titleText}
      aria-pressed={isEditing}
      data-ui-edit-toggle={isEditing ? 'on' : 'off'}
      className={`inline-flex items-center gap-1 rounded-full border font-extrabold transition-all active:scale-95 cursor-pointer select-none whitespace-nowrap ${
        compact ? 'px-2 py-0.5 text-[10px] leading-tight' : 'px-2.5 py-1 text-[11px] leading-tight'
      } ${
        isEditing
          ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white border-emerald-200/80 shadow-sm shadow-emerald-500/30 ring-2 ring-emerald-300/60'
          : 'bg-gradient-to-r from-indigo-600/95 to-sky-600/95 text-white border-sky-300/60 shadow-sm shadow-indigo-500/20 hover:brightness-105'
      } ${className}`}
    >
      {isEditing ? (
        <Check className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />
      ) : (
        <SlidersHorizontal className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />
      )}
      <span>{label}</span>
    </button>
  );
}

export interface UiEditorFloatingTriggerProps {
  className?: string;
}

export function UiEditorFloatingTrigger({ className = '' }: UiEditorFloatingTriggerProps) {
  const [isEditing, setIsEditing] = useUiEditMode();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'e') {
        const target = e.target as HTMLElement | null;
        if (target && target.isContentEditable) return;
        e.preventDefault();
        setIsEditing(!isEditing);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isEditing, setIsEditing]);

  if (isEditing) return null;

  return (
    <button
      type="button"
      data-ui-editor-chrome="true"
      data-ui-floating-trigger="true"
      onClick={() => setIsEditing(true)}
      title="Tùy chỉnh bố cục HUD điện thoại ngang (Ctrl+E)"
      aria-label="Mở trình sửa giao diện HUD điện thoại ngang (Ctrl+E)"
      aria-pressed={isEditing}
      className={`fixed left-0 top-1/2 -translate-y-1/2 z-[45] w-5 h-9 hover:w-7 rounded-r-full border border-l-0 border-white/25 bg-slate-900/80 hover:bg-slate-900/95 text-white/90 shadow-md flex items-center justify-center transition-all active:scale-95 cursor-pointer ${className}`}
    >
      <SlidersHorizontal className="w-3 h-3 shrink-0" />
    </button>
  );
}
