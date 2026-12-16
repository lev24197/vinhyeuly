import { useMemo } from 'react';
import { buildQrSvgPath, generateQrMatrix } from '../../utils/qrCodeSvg';

export interface QrInviteCardProps {
  url: string;
  roomCode: string;
  compact?: boolean;
  className?: string;
}

const QUIET_ZONE_MODULES = 4;

export function QrInviteCard({
  url,
  roomCode,
  compact = false,
  className = '',
}: QrInviteCardProps) {
  const qrData = useMemo(() => {
    const trimmed = url.trim();
    if (!trimmed) return null;
    try {
      const matrix = generateQrMatrix(trimmed);
      const size = matrix.length;
      return {
        viewBoxSize: size + QUIET_ZONE_MODULES * 2,
        path: buildQrSvgPath(matrix, QUIET_ZONE_MODULES),
        moduleCount: size,
      };
    } catch {
      return null;
    }
  }, [url]);

  if (!qrData) return null;

  return (
    <div
      role="region"
      aria-label={`Thẻ mã QR mời vào phòng #${roomCode}`}
      data-qr-invite-card="true"
      data-qr-room-code={roomCode}
      className={`inline-flex flex-col items-center rounded-2xl border-2 border-rose-200 bg-gradient-to-b from-white to-rose-50/90 text-[#2D1B2E] shadow-md ${
        compact ? 'p-2 gap-1.5 max-w-[168px]' : 'p-3 gap-2 max-w-[224px]'
      } ${className}`}
    >
      <div className="rounded-xl bg-white p-1.5 border border-rose-200/80 shadow-inner">
        <svg
          viewBox={`0 0 ${qrData.viewBoxSize} ${qrData.viewBoxSize}`}
          shapeRendering="crispEdges"
          role="img"
          aria-label={`Mã QR mời vào phòng #${roomCode}`}
          data-qr-modules={qrData.moduleCount}
          className={`block ${compact ? 'w-28 h-28' : 'w-40 h-40 sm:w-44 sm:h-44'}`}
        >
          <title>{`Mã QR mời vào phòng #${roomCode}`}</title>
          <rect
            width={qrData.viewBoxSize}
            height={qrData.viewBoxSize}
            fill="#FFFFFF"
          />
          <path d={qrData.path} fill="#0F172A" />
        </svg>
      </div>

      <p
        className={`text-center font-extrabold leading-snug text-[#2D1B2E] ${
          compact ? 'text-[10px]' : 'text-[11px]'
        }`}
      >
        <span aria-hidden="true">📱</span> Quét Camera iPhone để vào phòng{' '}
        <span className="text-rose-600 font-black">#{roomCode}</span>
      </p>
    </div>
  );
}
