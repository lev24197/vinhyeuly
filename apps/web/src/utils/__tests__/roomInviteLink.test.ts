import { describe, expect, it } from 'vitest';
import {
  buildCoupleInviteText,
  buildRoomShareUrl,
  extractRoomCodeFromUrl,
  parsePwaShortcutFromUrl,
  parseRoomInviteFromUrl,
  sanitizeRoomCode,
} from '../roomInviteLink';

function hasStrictTofuCodepoint(text: string): boolean {
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (
      (cp >= 0x1f000 && cp <= 0x1f09f) ||
      (cp >= 0x1f0a0 && cp <= 0x1f0ce) ||
      (cp >= 0x1f9c0 && cp <= 0x1f9ff) ||
      cp >= 0x1fa00
    ) {
      return true;
    }
  }
  return false;
}

describe('roomInviteLink — 3-digit room deep-link & share URL hygiene', () => {
  it('sanitizes valid 3-digit room codes with whitespace, # prefix, and separators', () => {
    expect(sanitizeRoomCode('428')).toBe('428');
    expect(sanitizeRoomCode('007')).toBe('007');
    expect(sanitizeRoomCode('#428')).toBe('428');
    expect(sanitizeRoomCode('  # 4 2 8  ')).toBe('428');
    expect(sanitizeRoomCode('Mã: 9-0-5')).toBe('905');
  });

  it('rejects empty, non-numeric, short, and overlong room codes cleanly', () => {
    expect(sanitizeRoomCode('')).toBeNull();
    expect(sanitizeRoomCode('   ')).toBeNull();
    expect(sanitizeRoomCode('###')).toBeNull();
    expect(sanitizeRoomCode('abc')).toBeNull();
    expect(sanitizeRoomCode('12')).toBeNull();
    expect(sanitizeRoomCode('1234')).toBeNull();
    expect(sanitizeRoomCode('#12345')).toBeNull();
    expect(sanitizeRoomCode(null)).toBeNull();
    expect(sanitizeRoomCode(undefined)).toBeNull();
  });

  it('extracts room codes from ?room=, ?code=, #room=, #code=, and #/room/ formats', () => {
    expect(extractRoomCodeFromUrl('?room=123')).toBe('123');
    expect(extractRoomCodeFromUrl('?code=456&mode=p2p')).toBe('456');
    expect(extractRoomCodeFromUrl('?ROOM=%23042')).toBe('042');
    expect(extractRoomCodeFromUrl('', '#room=321')).toBe('321');
    expect(extractRoomCodeFromUrl('', '#code=654&mode=socket')).toBe('654');
    expect(extractRoomCodeFromUrl('', '#/join?room=888')).toBe('888');
    expect(extractRoomCodeFromUrl('', '#/room/007')).toBe('007');
    // Search takes precedence when both are valid
    expect(extractRoomCodeFromUrl('?room=111', '#room=222')).toBe('111');
    // Falls back cleanly to hash if search has no room param
    expect(extractRoomCodeFromUrl('?utm_source=zalo', '#room=777')).toBe('777');
  });

  it('rejects malformed or invalid URL room parameters safely without throwing', () => {
    expect(extractRoomCodeFromUrl('?room=abc')).toBeNull();
    expect(extractRoomCodeFromUrl('?room=12')).toBeNull();
    expect(extractRoomCodeFromUrl('?code=12345')).toBeNull();
    expect(extractRoomCodeFromUrl('', '#room=invalid')).toBeNull();
    expect(extractRoomCodeFromUrl('', '#section-top')).toBeNull();
    expect(extractRoomCodeFromUrl('', '#/room/%E0%A4%A')).toBeNull();

    const invalid = parseRoomInviteFromUrl('?room=ab99', '');
    expect(invalid.roomCode).toBeNull();
    expect(invalid.hasInvalidRoomParam).toBe(true);

    const neutral = parseRoomInviteFromUrl('?utm_source=zalo', '#hero');
    expect(neutral.roomCode).toBeNull();
    expect(neutral.hasInvalidRoomParam).toBe(false);
  });

  it('builds shareable URLs that round-trip through extractRoomCodeFromUrl & parseRoomInviteFromUrl', () => {
    const shareUrl = buildRoomShareUrl(
      'https://lev24197.github.io',
      '/vinhyeuly/',
      ' #428 ',
      'p2p'
    );
    expect(shareUrl).toBe('https://lev24197.github.io/vinhyeuly/?room=428&mode=p2p');

    const parsedUrl = new URL(shareUrl);
    expect(extractRoomCodeFromUrl(parsedUrl.search, parsedUrl.hash)).toBe('428');

    const socketUrl = buildRoomShareUrl(
      'https://lev24197.github.io',
      '/vinhyeuly/',
      '009',
      'socket',
      'https://game.example.com/'
    );
    const socketParsed = parseRoomInviteFromUrl(new URL(socketUrl).search);
    expect(socketParsed.roomCode).toBe('009');
    expect(socketParsed.mode).toBe('socket');
    expect(socketParsed.serverUrl).toBe('https://game.example.com');
    expect(socketParsed.hasInvalidRoomParam).toBe(false);

    // Invalid code omits broken ?room param cleanly
    const brokenFallback = buildRoomShareUrl('https://lev24197.github.io', '/vinhyeuly/', '12');
    expect(brokenFallback).toBe('https://lev24197.github.io/vinhyeuly/');

    // Rejects unsafe javascript: server URLs
    const xssInvite = parseRoomInviteFromUrl('?room=428&mode=socket&server=javascript:alert(1)');
    expect(xssInvite.roomCode).toBe('428');
    expect(xssInvite.serverUrl).toBeNull();
  });

  it('formats Vietnamese couple invite text with zero tofu emojis', () => {
    const shareUrl = buildRoomShareUrl('https://lev24197.github.io', '/vinhyeuly/', '428', 'p2p');
    const text = buildCoupleInviteText('Cờ Tỷ Phú Tình Yêu', '#428', shareUrl);

    expect(text).toContain('Cờ Tỷ Phú Tình Yêu');
    expect(text).toContain('#428');
    expect(text).toContain(shareUrl);
    expect(hasStrictTofuCodepoint(text)).toBe(false);
  });

  it('parses PWA ?shortcut=local and ?shortcut=online safely while giving ?room= priority', () => {
    expect(parsePwaShortcutFromUrl('?shortcut=local')).toBe('local');
    expect(parsePwaShortcutFromUrl('?shortcut=online')).toBe('online');
    expect(parsePwaShortcutFromUrl('?SHORTCUT=%20LOCAL%20&ref=pwa')).toBe('local');
    expect(parsePwaShortcutFromUrl('?shortcut=ONLINE')).toBe('online');
    expect(parsePwaShortcutFromUrl('shortcut=online')).toBe('online');

    // Rejects unknown, empty, or malformed values cleanly without throwing
    expect(parsePwaShortcutFromUrl('')).toBeNull();
    expect(parsePwaShortcutFromUrl('?shortcut=')).toBeNull();
    expect(parsePwaShortcutFromUrl('?shortcut=settings')).toBeNull();
    expect(parsePwaShortcutFromUrl('?room=428')).toBeNull();
    expect(parsePwaShortcutFromUrl('?shortcut=%E0%A4%A')).toBeNull();

    // When both ?room= and ?shortcut= are present, invite parsing still extracts room code first
    const combinedSearch = '?room=428&shortcut=local';
    expect(parseRoomInviteFromUrl(combinedSearch).roomCode).toBe('428');
    expect(parsePwaShortcutFromUrl(combinedSearch)).toBe('local');
  });
});
