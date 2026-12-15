import type { ReactNode } from 'react';
import { GameTable3DBackdrop, type TableBackdropPreset } from '../../three/GameTable3DBackdrop';
import { GraphicsQualityToggle } from './GraphicsQualityToggle';

export interface GameChromeV3Props {
  header?: ReactNode;
  leftSlot?: ReactNode;
  centerSlot?: ReactNode;
  rightSlot?: ReactNode;
  preset?: TableBackdropPreset;
  celebrate?: boolean;
  showQualityToggle?: boolean;
  children: ReactNode;
  className?: string;
}

/**
 * Unified 36px Glassmorphism 3.0 top HUD bar + 3D Table Backdrop layout shell.
 * Enforces razor-sharp 100dvh zero-scroll ergonomics across 844x390 phones and desktops.
 */
export function GameChromeV3({
  header,
  leftSlot,
  centerSlot,
  rightSlot,
  preset = 'casino_emerald',
  celebrate = false,
  showQualityToggle = true,
  children,
  className = '',
}: GameChromeV3Props) {
  return (
    <div
      className={`relative h-[100dvh] w-full overflow-hidden flex flex-col select-none text-white ${className}`}
    >
      {/* Ambient 3D WebGL Table Stage (or 2D gradient fallback) */}
      <GameTable3DBackdrop preset={preset} celebrate={celebrate} />

      {/* Unified 36px Glassmorphism 3.0 HUD Bar */}
      <header
        data-ui-slot="header"
        data-ui-label="Thanh Tiêu Đề"
        className="relative z-20 h-9 shrink-0 safe-px flex items-center justify-between gap-2 bg-slate-950/55 backdrop-blur-md border-b border-white/15 shadow-sm"
      >
        {header ? (
          <div className="flex w-full items-center justify-between gap-2 min-w-0">
            <div className="flex-1 min-w-0">{header}</div>
            {showQualityToggle && <GraphicsQualityToggle compact />}
          </div>
        ) : (
          <>
            <div className="flex items-center gap-1.5 min-w-0 shrink-0">{leftSlot}</div>
            <div className="flex-1 min-w-0 flex items-center justify-center px-1 truncate">
              {centerSlot}
            </div>
            <div className="flex items-center gap-1.5 min-w-0 shrink-0">
              {showQualityToggle && <GraphicsQualityToggle compact />}
              {rightSlot}
            </div>
          </>
        )}
      </header>

      {/* Main zero-scroll game viewport */}
      <main className="relative z-10 flex-1 min-h-0 overflow-hidden flex flex-col">
        {children}
      </main>
    </div>
  );
}
