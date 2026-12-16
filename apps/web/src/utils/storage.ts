import {
  PLAYER_AVATARS,
  type PlayerProfile,
  type TransportMode,
} from '@couple-games/shared';

const PROFILE_KEY = 'gg2d_player_profile_v1';
const TOKEN_KEY = 'gg2d_session_token_v1';
const SOUND_KEY = 'gg2d_sound_enabled_v1';
const SERVER_URL_KEY = 'gg2d_custom_server_url_v1';

const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const VALID_MODES = new Set<TransportMode>(['p2p', 'socket', 'local']);

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function getLocalStorageSafe(): Storage | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Ignore Safari Private Mode / sandboxed iframe storage errors
  }
  return null;
}

function getSessionStorageSafe(): Storage | null {
  try {
    if (typeof globalThis !== 'undefined' && 'sessionStorage' in globalThis && globalThis.sessionStorage) {
      return globalThis.sessionStorage;
    }
  } catch {
    // Ignore Safari Private Mode / sandboxed iframe storage errors
  }
  return null;
}

function sanitizeStrictThreeDigitCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const digits = raw.replace(/\D/g, '');
  return digits.length === 3 ? digits : null;
}

function sanitizeHttpUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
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

export function getOrCreatePlayerToken(): string {
  const fallback = `tok_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  const storage = getSessionStorageSafe();
  if (!storage) return fallback;
  try {
    const existing = storage.getItem(TOKEN_KEY);
    if (existing && existing.trim()) return existing;
    storage.setItem(TOKEN_KEY, fallback);
    return fallback;
  } catch {
    return fallback;
  }
}

export function loadProfile(): PlayerProfile {
  const storage = getLocalStorageSafe();
  if (storage) {
    try {
      const raw = storage.getItem(PROFILE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (isPlainObject(parsed)) {
          const avatar =
            PLAYER_AVATARS.find((a) => a.id === parsed.avatarId) ?? PLAYER_AVATARS[0];
          const cleanName =
            typeof parsed.name === 'string'
              ? parsed.name.replace(CONTROL_CHARS_RE, '').trim().slice(0, 24)
              : '';
          const cleanColor =
            typeof parsed.color === 'string' && HEX_COLOR_RE.test(parsed.color.trim())
              ? parsed.color.trim()
              : avatar.color;
          return {
            name: cleanName || 'Bé Gấu',
            avatarId: avatar.id,
            color: cleanColor,
          };
        }
      }
    } catch {
      // Ignore corrupt JSON or storage errors
    }
  }
  return {
    name: 'Bé Gấu',
    avatarId: PLAYER_AVATARS[0].id,
    color: PLAYER_AVATARS[0].color,
  };
}

export function saveProfile(profile: PlayerProfile): void {
  if (!isPlainObject(profile)) return;
  const storage = getLocalStorageSafe();
  if (!storage) return;
  try {
    const avatar = PLAYER_AVATARS.find((a) => a.id === profile.avatarId) ?? PLAYER_AVATARS[0];
    const sanitized: PlayerProfile = {
      name:
        typeof profile.name === 'string'
          ? profile.name.replace(CONTROL_CHARS_RE, '').trim().slice(0, 24) || 'Bé Gấu'
          : 'Bé Gấu',
      avatarId: avatar.id,
      color:
        typeof profile.color === 'string' && HEX_COLOR_RE.test(profile.color.trim())
          ? profile.color.trim()
          : avatar.color,
    };
    storage.setItem(PROFILE_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function loadSoundEnabled(): boolean {
  const storage = getLocalStorageSafe();
  if (!storage) return true;
  try {
    const raw = storage.getItem(SOUND_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function saveSoundEnabled(enabled: boolean): void {
  const storage = getLocalStorageSafe();
  if (!storage) return;
  try {
    storage.setItem(SOUND_KEY, String(Boolean(enabled)));
  } catch {
    // Ignore storage errors
  }
}

export function loadCustomServerUrl(): string {
  const storage = getLocalStorageSafe();
  if (!storage) return '';
  try {
    return storage.getItem(SERVER_URL_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveCustomServerUrl(url: string): void {
  const storage = getLocalStorageSafe();
  if (!storage) return;
  try {
    const clean = typeof url === 'string' ? url.trim() : '';
    storage.setItem(SERVER_URL_KEY, clean);
  } catch {
    // Ignore storage errors
  }
}

export function buildInviteUrl(
  roomCode: string,
  mode: TransportMode,
  customServerUrl?: string
): string {
  const baseHref =
    typeof window !== 'undefined' && window.location?.href
      ? window.location.href
      : 'https://localhost/';
  let url: URL;
  try {
    url = new URL(baseHref);
  } catch {
    url = new URL('https://localhost/');
  }
  url.search = '';
  url.hash = '';

  const cleanCode = sanitizeStrictThreeDigitCode(roomCode);
  if (cleanCode) {
    url.searchParams.set('room', cleanCode);
    if (VALID_MODES.has(mode)) {
      url.searchParams.set('mode', mode);
    }
    const cleanServer = mode === 'socket' ? sanitizeHttpUrl(customServerUrl) : null;
    if (cleanServer) {
      url.searchParams.set('server', cleanServer);
    }
  }
  return url.toString();
}

export function parseInviteFromUrl(): {
  roomCode: string | null;
  mode: TransportMode | null;
  serverUrl: string | null;
} {
  if (typeof window === 'undefined' || !window.location) {
    return { roomCode: null, mode: null, serverUrl: null };
  }
  try {
    const params = new URLSearchParams(window.location.search);
    const rawRoom = params.get('room');
    const rawMode = params.get('mode');
    const rawServer = params.get('server');

    const roomCode = sanitizeStrictThreeDigitCode(rawRoom);
    const mode: TransportMode | null =
      rawMode === 'p2p' || rawMode === 'socket' || rawMode === 'local' ? rawMode : null;
    const serverUrl = sanitizeHttpUrl(rawServer);

    return { roomCode, mode, serverUrl };
  } catch {
    return { roomCode: null, mode: null, serverUrl: null };
  }
}

export function clearInviteQueryFromUrl(): void {
  if (typeof window === 'undefined' || !window.location) return;
  try {
    const url = new URL(window.location.href);
    url.search = '';
    window.history.replaceState({}, '', url.toString());
  } catch {
    // Ignore history errors in sandboxed iframes
  }
}
