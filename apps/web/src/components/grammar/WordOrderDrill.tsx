import { useEffect, useState } from 'react';
import { CheckCircle2, HelpCircle, RotateCcw, Volume2, XCircle } from 'lucide-react';
import {
  evaluateWordOrder,
  type DrillEvaluationResult,
  type WordOrderDrillItem,
} from '@mandarin-studio/shared/grammar';
import { soundManager } from '../../utils/sound';

export interface WordOrderDrillProps {
  item: WordOrderDrillItem;
  index: number;
  total: number;
  onAnswered?: (itemId: string, correct: boolean) => void;
  onSpeak?: (text: string, slow?: boolean) => void;
}

export function WordOrderDrill({
  item,
  index,
  total,
  onAnswered,
  onSpeak,
}: WordOrderDrillProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showHint, setShowHint] = useState(false);
  const [result, setResult] = useState<DrillEvaluationResult | null>(null);

  useEffect(() => {
    setSelectedIds([]);
    setShowHint(false);
    setResult(null);
  }, [item.id]);

  const selectedTiles = selectedIds
    .map((id) => item.tiles.find((t) => t.id === id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  const remainingTiles = item.tiles.filter((t) => !selectedIds.includes(t.id));

  const handleAddTile = (id: string) => {
    if (result?.correct) return;
    setResult(null);
    setSelectedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const handleRemoveTile = (id: string) => {
    if (result?.correct) return;
    setResult(null);
    setSelectedIds((prev) => prev.filter((x) => x !== id));
  };

  const handleReset = () => {
    setSelectedIds([]);
    setResult(null);
  };

  const handleCheck = () => {
    const evalRes = evaluateWordOrder(item, selectedIds);
    setResult(evalRes);
    if (evalRes.correct) {
      soundManager.playCorrect();
    } else {
      soundManager.playWrong();
    }
    onAnswered?.(item.id, evalRes.correct);
  };

  const correctSentenceHanzi = item.acceptedOrders[0]
    .map((id) => item.tiles.find((t) => t.id === id)?.hanzi ?? '')
    .join('');

  return (
    <div className="studio-card rounded-2xl p-4 [@media(max-height:500px)]:p-3 space-y-3.5 [@media(max-height:500px)]:space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span
            className="inline-block text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full mb-1"
            style={{
              backgroundColor: 'var(--theme-accent-soft)',
              color: 'var(--theme-accent)',
            }}
          >
            Xếp khối câu {index + 1}/{total}
          </span>
          <p className="text-sm font-semibold leading-snug" style={{ color: 'var(--theme-ink)' }}>
            {item.promptVi}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowHint((prev) => !prev)}
          className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg shrink-0 cursor-pointer hover:opacity-80"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            color: 'var(--theme-muted-ink)',
          }}
        >
          <HelpCircle className="w-3.5 h-3.5" />
          Gợi ý
        </button>
      </div>

      {showHint && (
        <div
          className="text-xs rounded-xl px-3 py-2 border"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            borderColor: 'var(--theme-border)',
            color: 'var(--theme-muted-ink)',
          }}
        >
          Mẹo khung câu: {item.hint}
        </div>
      )}

      {/* Answer Drop Slot */}
      <div
        className="min-h-[76px] [@media(max-height:500px)]:min-h-[52px] rounded-xl p-2.5 [@media(max-height:500px)]:p-2 border-2 border-dashed flex flex-wrap items-center gap-2"
        style={{
          borderColor: result
            ? result.correct
              ? 'var(--tone-3)'
              : 'var(--tone-1)'
            : 'var(--theme-border)',
          backgroundColor: 'var(--theme-surface-subtle)',
        }}
      >
        {selectedTiles.length === 0 ? (
          <span className="text-xs px-1" style={{ color: 'var(--theme-muted-ink)' }}>
            Chạm các thẻ bên dưới theo đúng trật tự câu tiếng Trung...
          </span>
        ) : (
          selectedTiles.map((tile) => (
            <button
              key={tile.id}
              type="button"
              onClick={() => handleRemoveTile(tile.id)}
              disabled={Boolean(result?.correct)}
              className="studio-card rounded-xl px-3 py-1.5 text-left transition active:scale-95 cursor-pointer disabled:cursor-default"
            >
              <div className="font-hanzi text-base font-bold leading-tight">{tile.hanzi}</div>
              <div className="text-[11px] font-medium" style={{ color: 'var(--theme-accent)' }}>
                {tile.pinyin}
              </div>
              <div className="text-[10px]" style={{ color: 'var(--theme-muted-ink)' }}>
                {tile.gloss}
              </div>
            </button>
          ))
        )}
      </div>

      {/* Remaining Tile Bank */}
      <div className="flex flex-wrap gap-2">
        {remainingTiles.map((tile) => (
          <button
            key={tile.id}
            type="button"
            onClick={() => handleAddTile(tile.id)}
            className="studio-card studio-press rounded-xl px-3 py-1.5 text-left cursor-pointer"
          >
            <div className="font-hanzi text-base font-bold leading-tight">{tile.hanzi}</div>
            <div className="text-[11px] font-medium" style={{ color: 'var(--theme-accent)' }}>
              {tile.pinyin}
            </div>
            <div className="text-[10px]" style={{ color: 'var(--theme-muted-ink)' }}>
              {tile.gloss}
            </div>
          </button>
        ))}
      </div>

      {/* Action Bar */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={handleCheck}
          disabled={selectedIds.length !== item.tiles.length}
          style={{
            backgroundColor:
              selectedIds.length === item.tiles.length
                ? 'var(--theme-accent)'
                : 'var(--theme-surface-subtle)',
            color:
              selectedIds.length === item.tiles.length
                ? 'var(--theme-accent-ink)'
                : 'var(--theme-muted-ink)',
          }}
          className="studio-press px-4 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:cursor-not-allowed"
        >
          Kiểm tra câu
        </button>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer hover:opacity-80"
          style={{
            borderColor: 'var(--theme-border)',
            color: 'var(--theme-muted-ink)',
          }}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Xếp lại
        </button>

        {result?.correct && onSpeak && (
          <button
            type="button"
            onClick={() => onSpeak(correctSentenceHanzi, false)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer hover:opacity-90"
            style={{
              backgroundColor: 'var(--theme-surface-subtle)',
              color: 'var(--theme-ink)',
            }}
          >
            <Volume2 className="w-3.5 h-3.5" />
            Nghe câu chuẩn
          </button>
        )}
      </div>

      {/* Feedback Banner */}
      {result && (
        <div
          className="rounded-xl px-3.5 py-2.5 text-xs flex items-start gap-2 border"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            borderColor: result.correct ? 'var(--tone-3)' : 'var(--tone-1)',
            color: 'var(--theme-ink)',
          }}
        >
          {result.correct ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--tone-3)' }} />
          ) : (
            <XCircle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--tone-1)' }} />
          )}
          <span className="leading-relaxed">{result.feedbackVi}</span>
        </div>
      )}
    </div>
  );
}
