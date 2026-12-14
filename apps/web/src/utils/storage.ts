import {
  PLAYER_AVATARS,
  normalizeRoomCode,
  type PlayerProfile,
  type TransportMode,
} from '@couple-games/shared';

const PROFILE_KEY = 'gg2d_player_profile_v1';
const TOKEN_KEY = 'gg2d_session_token_v1';
const SOUND_KEY = 'gg2d_sound_enabled_v1';
const SERVER_URL_KEY = 'gg2d_custom_server_url_v1';

export function getOrCreatePlayerToken(): string {
  try {
    const existing = sessionStorage.getItem(TOKEN_KEY);
    if (existing) return existing;
    const token = `tok_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem(TOKEN_KEY, token);
    return token;
  } catch {
    return `tok_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
      const avatar = PLAYER_AVATARS.find((a) => a.id === parsed.avatarId) ?? PLAYER_AVATARS[0];
      return {
        name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name : 'Bé Gấu',
        avatarId: avatar.id,
        color: parsed.color || avatar.color,
      };
    }
  } catch {
    // ignore
  }
  return {
    name: 'Bé Gấu',
    avatarId: PLAYER_AVATARS[0].id,
    color: PLAYER_AVATARS[0].color,
  };
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}

export function loadSoundEnabled(): boolean {
  try {
    const raw = localStorage.getItem(SOUND_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function saveSoundEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SOUND_KEY, String(enabled));
  } catch {
    // ignore
  }
}

export function loadCustomServerUrl(): string {
  try {
    return localStorage.getItem(SERVER_URL_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveCustomServerUrl(url: string): void {
  try {
    localStorage.setItem(SERVER_URL_KEY, url.trim());
  } catch {
    // ignore
  }
}

export function buildInviteUrl(roomCode: string, mode: TransportMode, customServerUrl?: string): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('room', normalizeRoomCode(roomCode));
  url.searchParams.set('mode', mode);
  if (mode === 'socket' && customServerUrl?.trim()) {
    url.searchParams.set('server', customServerUrl.trim());
  }
  return url.toString();
}

export function parseInviteFromUrl(): {
  roomCode: string | null;
  mode: TransportMode | null;
  serverUrl: string | null;
} {
  const params = new URLSearchParams(window.location.search);
  const rawRoom = params.get('room');
  const rawMode = params.get('mode');
  const serverUrl = params.get('server');

  const roomCode = rawRoom ? normalizeRoomCode(rawRoom) : null;
  const mode: TransportMode | null =
    rawMode === 'p2p' || rawMode === 'socket' || rawMode === 'local' ? rawMode : null;

  return { roomCode: roomCode || null, mode, serverUrl };
}

export function clearInviteQueryFromUrl(): void {
  try {
    const url = new URL(window.location.href);
    url.search = '';
    window.history.replaceState({}, '', url.toString());
  } catch {
    // ignore
  }
}
