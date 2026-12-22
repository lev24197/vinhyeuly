import React, { useState } from 'react';
import { ClipboardPaste, Layers, Plus, Trash2, X } from 'lucide-react';
import { extractHanziChars, prefetchHanziChars } from '../../services/hanziDataService';

export interface AnkiCompanionBarProps {
  activeChar: string;
  ankiQueue: string[];
  masteredScores?: Record<string, number>;
  onSelectChar: (char: string) => void;
  onUpdateAnkiQueue?: (chars: string[]) => void;
}

export const AnkiCompanionBar: React.FC<AnkiCompanionBarProps> = ({
  activeChar,
  ankiQueue,
  masteredScores,
  onSelectChar,
  onUpdateAnkiQueue,
}) => {
  const [inputText, setInputText] = useState<string>('');
  const [sessionStrip, setSessionStrip] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const handleLoadInput = (saveToQueue: boolean) => {
    const extracted = extractHanziChars(inputText, false);
    if (extracted.length === 0) {
      setNotice('Hãy nhập hoặc dán ít nhất 1 chữ Hán (ví dụ: 谢谢你, 图书馆).');
      return;
    }

    const unique = Array.from(new Set(extracted));
    setSessionStrip(extracted);
    setNotice(null);
    prefetchHanziChars(unique);
    onSelectChar(extracted[0]);

    if (saveToQueue && onUpdateAnkiQueue) {
      const merged = Array.from(new Set([...unique, ...ankiQueue])).slice(0, 48);
      onUpdateAnkiQueue(merged);
    }
  };

  const handleRemoveFromQueue = (ch: string) => {
    if (!onUpdateAnkiQueue) return;
    onUpdateAnkiQueue(ankiQueue.filter((item) => item !== ch));
  };

  const handleClearQueue = () => {
    if (!onUpdateAnkiQueue) return;
    onUpdateAnkiQueue([]);
  };

  return (
    <div className="studio-card rounded-2xl p-3.5 sm:p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Layers className="w-4 h-4 shrink-0" style={{ color: 'var(--theme-accent)' }} />
          <div className="min-w-0">
            <h3 className="text-xs sm:text-sm font-bold" style={{ color: 'var(--theme-ink)' }}>
              Kèm Anki — Luyện Viết Chữ Hán Bất Kỳ (9.574 chữ)
            </h3>
            <p className="text-[11px]" style={{ color: 'var(--theme-muted-ink)' }}>
              Dán từ hoặc câu vừa học trên Anki để xem bút thuận & chấm % ngay (tự lưu offline sau lần tải đầu).
            </p>
          </div>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleLoadInput(true);
        }}
        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
      >
        <div className="relative flex-1 min-w-0">
          <ClipboardPaste
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--theme-muted-ink)' }}
          />
          <input
            type="text"
            value={inputText}
            onChange={(e) => {
              setInputText(e.target.value);
              if (notice) setNotice(null);
            }}
            placeholder="Dán chữ Hán từ Anki (VD: 图书馆, 谢谢你, 咖啡)..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border text-sm outline-none"
            style={{
              backgroundColor: 'var(--theme-surface-subtle)',
              borderColor: 'var(--theme-border)',
              color: 'var(--theme-ink)',
            }}
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="submit"
            className="studio-press flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl font-bold text-xs cursor-pointer"
            style={{
              backgroundColor: 'var(--theme-accent)',
              color: 'var(--theme-accent-ink)',
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Luyện ngay</span>
          </button>
          {inputText && (
            <button
              type="button"
              onClick={() => {
                setInputText('');
                setNotice(null);
              }}
              className="p-2 rounded-xl border cursor-pointer"
              style={{
                backgroundColor: 'var(--theme-surface)',
                borderColor: 'var(--theme-border)',
                color: 'var(--theme-muted-ink)',
              }}
              aria-label="Xóa ô nhập"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </form>

      {notice && (
        <p className="text-xs font-medium" style={{ color: 'var(--theme-accent)' }}>
          {notice}
        </p>
      )}

      {/* Active pasted word strip */}
      {sessionStrip.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold mr-1" style={{ color: 'var(--theme-muted-ink)' }}>
            Chuỗi vừa dán:
          </span>
          {sessionStrip.map((ch, idx) => {
            const isCurrent = ch === activeChar;
            return (
              <button
                key={`${ch}-${idx}`}
                type="button"
                onClick={() => onSelectChar(ch)}
                className="font-hanzi text-lg font-bold px-2.5 py-1 rounded-lg border transition-colors cursor-pointer"
                style={{
                  backgroundColor: isCurrent ? 'var(--theme-accent)' : 'var(--theme-surface-subtle)',
                  borderColor: isCurrent ? 'var(--theme-accent)' : 'var(--theme-border)',
                  color: isCurrent ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
                }}
              >
                {ch}
              </button>
            );
          })}
        </div>
      )}

      {/* Saved Anki Practice Queue */}
      {ankiQueue.length > 0 && (
        <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--theme-border)' }}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold" style={{ color: 'var(--theme-muted-ink)' }}>
              Hàng đợi luyện viết Anki ({ankiQueue.length} chữ):
            </span>
            {onUpdateAnkiQueue && (
              <button
                type="button"
                onClick={handleClearQueue}
                className="inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
                style={{ color: 'var(--theme-muted-ink)' }}
              >
                <Trash2 className="w-3 h-3" />
                <span>Xóa hết</span>
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {ankiQueue.map((ch) => {
              const isCurrent = ch === activeChar;
              const best = masteredScores?.[ch];
              return (
                <div
                  key={ch}
                  className="inline-flex items-center rounded-xl border overflow-hidden"
                  style={{
                    backgroundColor: isCurrent
                      ? 'var(--theme-accent-soft)'
                      : 'var(--theme-surface-subtle)',
                    borderColor: isCurrent ? 'var(--theme-accent)' : 'var(--theme-border)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => onSelectChar(ch)}
                    className="px-2.5 py-1 flex items-center gap-1.5 cursor-pointer"
                  >
                    <span
                      className="font-hanzi text-base font-bold"
                      style={{ color: isCurrent ? 'var(--theme-accent)' : 'var(--theme-ink)' }}
                    >
                      {ch}
                    </span>
                    {typeof best === 'number' && (
                      <span
                        className="tabular-nums text-[11px] font-bold"
                        style={{ color: best >= 80 ? 'var(--theme-success)' : 'var(--theme-muted-ink)' }}
                      >
                        {best}%
                      </span>
                    )}
                  </button>
                  {onUpdateAnkiQueue && (
                    <button
                      type="button"
                      onClick={() => handleRemoveFromQueue(ch)}
                      className="px-1.5 py-1 border-l cursor-pointer"
                      style={{
                        borderColor: 'var(--theme-border)',
                        color: 'var(--theme-muted-ink)',
                      }}
                      aria-label={`Bỏ chữ ${ch} khỏi hàng đợi`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
