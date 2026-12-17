import { useEffect, useMemo, useRef } from 'react';
import { COUPLE_GAMES, getGameMeta, type GameId } from '@couple-games/shared';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  Monitor,
  Smartphone,
  Target,
  Users,
  X,
} from 'lucide-react';
import { getGameRules } from '../data/gameRulesData';
import { GameCoverArt } from './shared/GameCoverArt';
import { GameRulesVisualDiagram } from './shared/GameRulesVisuals';

export interface GameRulesGuideModalProps {
  gameId: GameId | null;
  onClose: () => void;
  onSwitchGameGuide?: (nextId: GameId) => void;
  isDark?: boolean;
}

const CATEGORY_LABELS: Record<string, string> = {
  card: '🃏 Game Bài',
  board: '♟️ Cờ & Chiến Thuật',
  folk: '🎲 Dân Gian 3D',
  arcade: '🕹️ Arcade 60fps',
  couple: '💕 Cặp Đôi & Từ Vựng',
};

function detectDarkThemeFallback(): boolean {
  if (typeof document === 'undefined') return false;
  const active = document.documentElement.getAttribute('data-theme');
  return active === 'midnight' || active === 'aurora';
}

export function GameRulesGuideModal({
  gameId,
  onClose,
  onSwitchGameGuide,
  isDark,
}: GameRulesGuideModalProps) {
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!gameId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameId, onClose]);

  useEffect(() => {
    if (gameId && scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [gameId]);

  const currentIdx = useMemo(
    () => (gameId ? COUPLE_GAMES.findIndex((g) => g.id === gameId) : -1),
    [gameId],
  );

  if (!gameId) return null;

  const meta = getGameMeta(gameId);
  const entry = getGameRules(gameId);
  const resolvedDark = typeof isDark === 'boolean' ? isDark : detectDarkThemeFallback();
  const categoryLabel = CATEGORY_LABELS[meta.category] ?? '🎮 Trò Chơi';
  const playersText =
    meta.minPlayers === meta.maxPlayers
      ? `${meta.minPlayers} người`
      : `${meta.minPlayers}–${meta.maxPlayers} người`;

  const handleStepGame = (delta: -1 | 1) => {
    if (!onSwitchGameGuide || currentIdx < 0 || COUPLE_GAMES.length === 0) return;
    const nextIdx = (currentIdx + delta + COUPLE_GAMES.length) % COUPLE_GAMES.length;
    const nextGame = COUPLE_GAMES[nextIdx];
    if (nextGame) {
      onSwitchGameGuide(nextGame.id);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[75] bg-slate-950/75 flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Luật chơi ${meta.name}`}
        data-game-rules-modal="true"
        data-rules-game-id={gameId}
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-4xl max-h-[92dvh] flex flex-col rounded-2xl sm:rounded-3xl border-2 shadow-2xl overflow-hidden animate-pop-in ${
          resolvedDark
            ? 'bg-[#1A1330] border-violet-400/50 text-[#F8F4FF]'
            : 'bg-[#FFFDF9] border-rose-200 text-[#2D1B2E]'
        }`}
      >
        {/* Top Accent Header */}
        <div
          style={{
            backgroundImage: `linear-gradient(135deg, ${meta.accentFrom}, ${meta.accentTo})`,
          }}
          className="relative shrink-0 px-3.5 py-2.5 sm:px-5 sm:py-3.5 [@media(max-height:500px)]:py-2 text-white"
        >
          {/* Legibility scrim so white typography stays AAA contrast on all game gradients */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-slate-950/30"
          />

          <div className="relative z-10 flex items-center justify-between gap-2 min-w-0">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-950/55 border border-white/25 text-[10px] font-black text-amber-200 whitespace-nowrap">
                  <BookOpen aria-hidden="true" className="w-3 h-3 shrink-0" />
                  <span>{categoryLabel}</span>
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-950/55 border border-white/25 text-[10px] font-black text-white whitespace-nowrap">
                  <Users aria-hidden="true" className="w-3 h-3 shrink-0" />
                  <span>{playersText}</span>
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black whitespace-nowrap">
                  <span aria-hidden="true">🏆</span>
                  <span>{entry.winConditionBadge}</span>
                </span>
              </div>

              <h2 className="text-base sm:text-xl [@media(max-height:500px)]:text-base font-black leading-tight flex items-center gap-1.5 truncate drop-shadow-xs">
                <span aria-hidden="true" className="shrink-0">
                  {meta.emoji}
                </span>
                <span className="truncate">📖 Luật Chơi: {meta.name}</span>
              </h2>
            </div>

            {/* Optional Prev/Next & Quick Jump Switcher + Close Button */}
            <div className="flex items-center gap-1.5 shrink-0">
              {onSwitchGameGuide && (
                <div
                  role="group"
                  aria-label="Chuyển xem luật chơi trò khác"
                  className="hidden sm:flex items-center gap-1"
                >
                  <button
                    type="button"
                    onClick={() => handleStepGame(-1)}
                    aria-label="Xem luật trò chơi trước"
                    title="Trò chơi trước"
                    className="p-1.5 rounded-xl bg-slate-950/45 hover:bg-slate-950/65 border border-white/25 text-white transition cursor-pointer"
                  >
                    <ChevronLeft aria-hidden="true" className="w-4 h-4" />
                  </button>
                  <select
                    value={gameId}
                    onChange={(e) => onSwitchGameGuide(e.target.value as GameId)}
                    aria-label="Chọn nhanh trò chơi để xem hướng dẫn luật chơi"
                    className="max-w-[165px] px-2 py-1 rounded-xl bg-slate-950/65 border border-white/30 text-white text-[11px] font-extrabold focus:outline-none focus:border-amber-300 cursor-pointer"
                  >
                    {COUPLE_GAMES.map((g, idx) => (
                      <option
                        key={g.id}
                        value={g.id}
                        className="bg-slate-900 text-white font-bold"
                      >
                        #{idx + 1} {g.emoji} {g.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleStepGame(1)}
                    aria-label="Xem luật trò chơi tiếp theo"
                    title="Trò chơi tiếp theo"
                    className="p-1.5 rounded-xl bg-slate-950/45 hover:bg-slate-950/65 border border-white/25 text-white transition cursor-pointer"
                  >
                    <ChevronRight aria-hidden="true" className="w-4 h-4" />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng bảng hướng dẫn luật chơi"
                title="Đóng (Esc)"
                className="p-1.5 sm:p-2 rounded-xl bg-slate-950/50 hover:bg-slate-950/75 border border-white/30 text-white transition cursor-pointer active:scale-95"
              >
                <X aria-hidden="true" className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable 2-Column Landscape Studio Guide Body */}
        <div
          ref={scrollBodyRef}
          className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 [@media(max-height:500px)]:p-2.5"
        >
          <div className="grid grid-cols-1 min-[640px]:grid-cols-[minmax(0,0.98fr)_minmax(0,1.15fr)] gap-3 sm:gap-4 items-start">
            {/* LEFT COLUMN: Bespoke Game Cover Artwork + Annotated Visual Diagram */}
            <div data-rules-visual-column="true" className="space-y-2.5 min-w-0">
              <div
                className={`text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 ${
                  resolvedDark ? 'text-amber-300' : 'text-rose-700'
                }`}
              >
                <span aria-hidden="true">🖼️</span>
                <span>Hình Ảnh Minh Họa Trò Chơi</span>
              </div>

              {/* Real Illustrated Game Artwork Banner */}
              <div
                className={`relative rounded-2xl overflow-hidden border shadow-xs ${
                  resolvedDark ? 'border-violet-400/40' : 'border-rose-200/90'
                }`}
              >
                <GameCoverArt
                  gameId={gameId}
                  accentFrom={meta.accentFrom}
                  accentTo={meta.accentTo}
                  className="w-full h-24 sm:h-28 [@media(max-height:500px)]:h-20"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent"
                />
                <div className="absolute inset-x-3 bottom-2 flex items-center gap-2 text-white min-w-0">
                  <span
                    aria-hidden="true"
                    className="w-7 h-7 rounded-lg bg-slate-950/65 border border-white/30 flex items-center justify-center text-base shrink-0"
                  >
                    {meta.emoji}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-black leading-tight truncate">{meta.name}</div>
                    <div className="text-[10.5px] font-bold text-white/90 truncate">
                      {meta.subtitle}
                    </div>
                  </div>
                </div>
              </div>

              {/* Bespoke Annotated Gameplay Schematic + 3 Game-Specific Callouts */}
              <GameRulesVisualDiagram
                entry={entry}
                accentFrom={meta.accentFrom}
                accentTo={meta.accentTo}
                emoji={meta.emoji}
                gameName={meta.name}
                isDark={resolvedDark}
              />
            </div>

            {/* RIGHT COLUMN: Step-by-Step Text Rules, Goal, Controls & Pro Tips */}
            <div data-rules-text-column="true" className="space-y-2.5 min-w-0">
              <div
                className={`text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 ${
                  resolvedDark ? 'text-amber-300' : 'text-rose-700'
                }`}
              >
                <span aria-hidden="true">📝</span>
                <span>Hướng Dẫn Chi Tiết Bằng Chữ</span>
              </div>

              {/* 1. Goal Card */}
              <section
                aria-label="Mục tiêu chiến thắng"
                className={`rounded-2xl border p-2.5 sm:p-3 space-y-1 ${
                  resolvedDark
                    ? 'bg-[#241B40] border-amber-300/40'
                    : 'bg-amber-50/90 border-amber-300/80'
                }`}
              >
                <h3
                  className={`text-xs font-black flex items-center gap-1.5 ${
                    resolvedDark ? 'text-amber-200' : 'text-amber-900'
                  }`}
                >
                  <Target aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
                  <span>🎯 Mục Tiêu Chiến Thắng</span>
                </h3>
                <p
                  className={`text-xs font-semibold leading-relaxed ${
                    resolvedDark ? 'text-[#F8F4FF]' : 'text-[#2D1B2E]'
                  }`}
                >
                  {entry.goal}
                </p>
              </section>

              {/* 2. Step-by-Step Cards */}
              <section aria-label="Cách chơi từng bước" className="space-y-1.5">
                <h3
                  className={`text-xs font-black flex items-center gap-1.5 ${
                    resolvedDark ? 'text-violet-200' : 'text-slate-800'
                  }`}
                >
                  <span aria-hidden="true">📋</span>
                  <span>Cách Chơi Từng Bước</span>
                </h3>
                <ol className="space-y-1.5">
                  {entry.steps.map((step, idx) => (
                    <li
                      key={`${step.title}-${idx}`}
                      className={`rounded-2xl border px-2.5 py-2 flex items-start gap-2.5 ${
                        resolvedDark
                          ? 'bg-[#231B3D] border-violet-400/35'
                          : 'bg-white border-rose-200/80 shadow-2xs'
                      }`}
                    >
                      <span
                        style={{
                          backgroundImage: `linear-gradient(135deg, ${meta.accentFrom}, ${meta.accentTo})`,
                        }}
                        className="w-6 h-6 rounded-full text-[11px] font-black text-white inline-flex items-center justify-center shrink-0 mt-0.5 shadow-xs"
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-xs font-black leading-snug flex items-center gap-1 ${
                            resolvedDark ? 'text-[#F8F4FF]' : 'text-[#2D1B2E]'
                          }`}
                        >
                          <span aria-hidden="true">{step.icon}</span>
                          <span>{step.title}</span>
                        </div>
                        <p
                          className={`text-[11.5px] font-semibold leading-snug mt-0.5 ${
                            resolvedDark ? 'text-violet-100/90' : 'text-slate-700'
                          }`}
                        >
                          {step.detail}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>

              {/* 3. Controls (Mobile iPhone Landscape + Desktop) */}
              <section
                aria-label="Cách điều khiển"
                className="grid grid-cols-1 sm:grid-cols-2 gap-1.5"
              >
                <div
                  className={`rounded-xl border px-2.5 py-2 space-y-0.5 ${
                    resolvedDark
                      ? 'bg-[#1F2937] border-sky-400/35'
                      : 'bg-sky-50 border-sky-200'
                  }`}
                >
                  <div
                    className={`text-[10.5px] font-black flex items-center gap-1 ${
                      resolvedDark ? 'text-sky-200' : 'text-sky-900'
                    }`}
                  >
                    <Smartphone aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
                    <span>📱 iPhone ngang</span>
                  </div>
                  <p
                    className={`text-[11px] font-semibold leading-snug ${
                      resolvedDark ? 'text-slate-100' : 'text-slate-700'
                    }`}
                  >
                    {entry.mobileControl}
                  </p>
                </div>

                <div
                  className={`rounded-xl border px-2.5 py-2 space-y-0.5 ${
                    resolvedDark
                      ? 'bg-[#1F2937] border-emerald-400/35'
                      : 'bg-emerald-50 border-emerald-200'
                  }`}
                >
                  <div
                    className={`text-[10.5px] font-black flex items-center gap-1 ${
                      resolvedDark ? 'text-emerald-200' : 'text-emerald-900'
                    }`}
                  >
                    <Monitor aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
                    <span>🖥️ Máy tính</span>
                  </div>
                  <p
                    className={`text-[11px] font-semibold leading-snug ${
                      resolvedDark ? 'text-slate-100' : 'text-slate-700'
                    }`}
                  >
                    {entry.desktopControl}
                  </p>
                </div>
              </section>

              {/* 4. Pro Tips */}
              <section
                aria-label="Mẹo cao thủ"
                className={`rounded-2xl border p-2.5 sm:p-3 space-y-1.5 ${
                  resolvedDark
                    ? 'bg-[#261B3A] border-fuchsia-400/35'
                    : 'bg-rose-50/90 border-rose-200'
                }`}
              >
                <h3
                  className={`text-xs font-black flex items-center gap-1.5 ${
                    resolvedDark ? 'text-fuchsia-200' : 'text-rose-800'
                  }`}
                >
                  <Lightbulb aria-hidden="true" className="w-3.5 h-3.5 shrink-0 text-amber-500" />
                  <span>💡 Mẹo Cao Thủ</span>
                </h3>
                <ul className="space-y-1">
                  {entry.tips.map((tip, idx) => (
                    <li
                      key={`tip-${idx}`}
                      className={`text-[11.5px] font-semibold leading-snug flex items-start gap-1.5 ${
                        resolvedDark ? 'text-violet-100' : 'text-slate-700'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0 mt-1.5"
                      />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </div>
        </div>

        {/* Bottom Action Footer */}
        <div
          className={`shrink-0 px-3.5 py-2.5 sm:px-5 sm:py-3 [@media(max-height:500px)]:py-2 border-t flex flex-wrap items-center justify-between gap-2 ${
            resolvedDark
              ? 'bg-[#150F27] border-violet-400/30'
              : 'bg-[#FFF8F3] border-rose-200/80'
          }`}
        >
          <span
            className={`text-[11px] font-bold hidden sm:inline ${
              resolvedDark ? 'text-violet-200/90' : 'text-slate-600'
            }`}
          >
            Nhấn <kbd className="px-1.5 py-0.5 rounded bg-black/10 font-black">Esc</kbd> hoặc chạm nền tối để đóng
          </span>
          <button
            type="button"
            onClick={onClose}
            data-rules-confirm-close="true"
            aria-label="Đã hiểu luật chơi, vào chơi ngay"
            style={{
              backgroundImage: `linear-gradient(135deg, ${meta.accentFrom}, ${meta.accentTo})`,
            }}
            className="ml-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-white font-black text-xs sm:text-sm shadow-md hover:brightness-105 active:scale-[0.98] transition cursor-pointer"
          >
            <Check aria-hidden="true" className="w-4 h-4 shrink-0" />
            <span>Đã hiểu, vào chơi ngay!</span>
          </button>
        </div>
      </div>
    </div>
  );
}
