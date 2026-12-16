import type { TransportMode } from '@couple-games/shared';

const ROOM_PARAM_KEYS = ['room', 'code', 'roomCode'] as const;
const VALID_MODES = new Set<TransportMode>(['p2p', 'socket', 'local']);

export type PwaShortcutTarget = 'local' | 'online';

export interface ParsedRoomInvite {
  roomCode: string | null;
  rawRoomParam: string | null;
  hasInvalidRoomParam: boolean;
  mode: TransportMode | null;
  serverUrl: string | null;
}

/**
 * Sanitizes a raw 3-digit room code string by stripping whitespace, `#`,
 * and non-digit characters. Returns the 3-digit code only if exact length === 3.
 */
export function sanitizeRoomCode(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const digits = raw.replace(/\D/g, '');
  return digits.length === 3 ? digits : null;
}

function getParamCaseInsensitive(
  params: URLSearchParams,
  keys: readonly string[]
): string | null {
  for (const key of keys) {
    const direct = params.get(key);
    if (direct !== null) return direct;
  }
  const lowerKeys = new Set(keys.map((k) => k.toLowerCase()));
  for (const [k, v] of params.entries()) {
    if (lowerKeys.has(k.toLowerCase())) return v;
  }
  return null;
}

function safeSearchParams(raw: string): URLSearchParams | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const normalized = trimmed.startsWith('?') ? trimmed.slice(1) : trimmed;
  if (!normalized) return null;
  try {
    return new URLSearchParams(normalized);
  } catch {
    return null;
  }
}

function parseHashInvite(hash: string): {
  params: URLSearchParams | null;
  pathRoom: string | null;
} {
  const cleaned = hash.trim().replace(/^#+/, '');
  if (!cleaned) return { params: null, pathRoom: null };

  const qIndex = cleaned.indexOf('?');
  const pathPart = qIndex >= 0 ? cleaned.slice(0, qIndex) : cleaned;
  const queryPart = qIndex >= 0 ? cleaned.slice(qIndex + 1) : '';

  const pathMatch = /^\/?room\/([^/?#&]+)/i.exec(pathPart);
  let pathRoom: string | null = null;
  if (pathMatch?.[1]) {
    try {
      pathRoom = decodeURIComponent(pathMatch[1]);
    } catch {
      pathRoom = pathMatch[1];
    }
  }

  if (queryPart) {
    return { params: safeSearchParams(queryPart), pathRoom };
  }
  if (cleaned.includes('=')) {
    return { params: safeSearchParams(cleaned), pathRoom };
  }
  return { params: null, pathRoom };
}

function sanitizeServerUrl(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString().replace(/\/$/, '');
  } catch {
    return null;
  }
}

function parseMode(raw: string | null): TransportMode | null {
  if (!raw) return null;
  const normalized = raw.trim().toLowerCase() as TransportMode;
  return VALID_MODES.has(normalized) ? normalized : null;
}

/**
 * Extracts a validated 3-digit room code from URL `search` (`?room=123`, `?code=123`)
 * or `hash` (`#room=123`, `#code=123`, `#/join?room=123`, `#/room/123`).
 */
export function extractRoomCodeFromUrl(search: string, hash = ''): string | null {
  const searchParams = safeSearchParams(search);
  if (searchParams) {
    const fromSearch = getParamCaseInsensitive(searchParams, ROOM_PARAM_KEYS);
    const clean = sanitizeRoomCode(fromSearch);
    if (clean) return clean;
  }

  const { params: hashParams, pathRoom } = parseHashInvite(hash);
  if (hashParams) {
    const fromHash = getParamCaseInsensitive(hashParams, ROOM_PARAM_KEYS);
    const clean = sanitizeRoomCode(fromHash);
    if (clean) return clean;
  }

  if (pathRoom) {
    const clean = sanitizeRoomCode(pathRoom);
    if (clean) return clean;
  }

  return null;
}

/**
 * Parses room code, transport mode, custom server URL, and invalid-code presence
 * from URL search + hash strings cleanly without ever throwing.
 */
export function parseRoomInviteFromUrl(search: string, hash = ''): ParsedRoomInvite {
  const searchParams = safeSearchParams(search);
  const { params: hashParams, pathRoom } = parseHashInvite(hash);

  const rawFromSearch = searchParams
    ? getParamCaseInsensitive(searchParams, ROOM_PARAM_KEYS)
    : null;
  const rawFromHash = hashParams
    ? getParamCaseInsensitive(hashParams, ROOM_PARAM_KEYS)
    : null;
  const rawRoomParam = rawFromSearch ?? rawFromHash ?? pathRoom;

  const roomCode = extractRoomCodeFromUrl(search, hash);
  const hasInvalidRoomParam = Boolean(
    rawRoomParam !== null && rawRoomParam.trim().length > 0 && !roomCode
  );

  const rawMode =
    (searchParams ? getParamCaseInsensitive(searchParams, ['mode']) : null) ??
    (hashParams ? getParamCaseInsensitive(hashParams, ['mode']) : null);
  const rawServer =
    (searchParams ? getParamCaseInsensitive(searchParams, ['server']) : null) ??
    (hashParams ? getParamCaseInsensitive(hashParams, ['server']) : null);

  return {
    roomCode,
    rawRoomParam,
    hasInvalidRoomParam,
    mode: parseMode(rawMode),
    serverUrl: sanitizeServerUrl(rawServer),
  };
}

/**
 * Builds a clean shareable room invite URL (`?room=123` + optional `&mode=...`).
 * If `code` is invalid, omits `?room` rather than generating a broken invite link.
 */
export function buildRoomShareUrl(
  origin: string,
  pathname: string,
  code: string,
  mode?: TransportMode,
  serverUrl?: string
): string {
  const safeOrigin = origin.trim() || 'https://localhost';
  const safePathname = pathname
    ? pathname.startsWith('/')
      ? pathname
      : `/${pathname}`
    : '/';

  let url: URL;
  try {
    url = new URL(safePathname, safeOrigin);
  } catch {
    url = new URL('/', 'https://localhost');
  }
  url.search = '';
  url.hash = '';

  const cleanCode = sanitizeRoomCode(code);
  if (cleanCode) {
    url.searchParams.set('room', cleanCode);
    if (mode && VALID_MODES.has(mode)) {
      url.searchParams.set('mode', mode);
    }
    const cleanServer = mode === 'socket' ? sanitizeServerUrl(serverUrl ?? null) : null;
    if (cleanServer) {
      url.searchParams.set('server', cleanServer);
    }
  }

  return url.toString();
}

/**
 * Formats a sweet Vietnamese Zalo/Messenger invite message with strict zero-tofu emojis.
 */
export function buildCoupleInviteText(gameName: string, code: string, url: string): string {
  const safeGame = gameName.trim() || 'Góc Game Hai Đứa';
  const cleanCode = sanitizeRoomCode(code);
  const safeUrl = url.trim();

  if (cleanCode) {
    return [
      `💕 Góc Game Hai Đứa — Mời bạn vào chơi ${safeGame}!`,
      `🚪 Mã phòng: #${cleanCode}`,
      `🔗 Vào nhanh 1 chạm: ${safeUrl}`,
    ].join('\n');
  }

  return [
    `💕 Góc Game Hai Đứa — Mời bạn vào chơi ${safeGame}!`,
    `🔗 Vào nhanh 1 chạm: ${safeUrl}`,
  ].join('\n');
}

/**
 * Parses PWA manifest shortcut query (`?shortcut=local` or `?shortcut=online`),
 * case-insensitively and safely without throwing on malformed input.
 */
export function parsePwaShortcutFromUrl(urlSearch: string): PwaShortcutTarget | null {
  const params = safeSearchParams(urlSearch);
  if (!params) return null;
  const raw = getParamCaseInsensitive(params, ['shortcut']);
  if (!raw) return null;
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'local' || normalized === 'online') {
    return normalized;
  }
  return null;
}

/**
 * Strips `?shortcut=` from the active browser URL cleanly via `history.replaceState`.
 */
export function clearPwaShortcutFromUrl(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    let changed = false;
    for (const key of Array.from(url.searchParams.keys())) {
      if (key.toLowerCase() === 'shortcut') {
        url.searchParams.delete(key);
        changed = true;
      }
    }
    if (changed) {
      window.history.replaceState({}, '', url.toString());
    }
  } catch {
    // ignore history errors in sandboxed iframes
  }
}

/**
 * Clears invite query/hash parameters from the active browser URL cleanly.
 */
export function clearRoomInviteFromUrl(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    let changed = false;

    for (const key of Array.from(url.searchParams.keys())) {
      const lower = key.toLowerCase();
      if (
        lower === 'room' ||
        lower === 'code' ||
        lower === 'roomcode' ||
        lower === 'mode' ||
        lower === 'server'
      ) {
        url.searchParams.delete(key);
        changed = true;
      }
    }

    if (url.hash) {
      const { params, pathRoom } = parseHashInvite(url.hash);
      const hasHashInvite =
        Boolean(pathRoom) ||
        Boolean(params && getParamCaseInsensitive(params, ROOM_PARAM_KEYS) !== null);
      if (hasHashInvite) {
        url.hash = '';
        changed = true;
      }
    }

    if (changed) {
      window.history.replaceState({}, '', url.toString());
    }
  } catch {
    // ignore history errors in sandboxed iframes
  }
}
