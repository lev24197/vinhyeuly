import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  CHEAT_SHEETS,
  STUDY_GUIDES,
  WORKSHEET_PRESETS,
  cheatSheetToMarkdown,
  getCheatSheetById,
  getStudyGuideById,
  getWorksheetPresetById,
} from '../index.js';

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
const HANZI_CORE_PATH = resolve(THIS_DIR, '../../../../../apps/web/src/data/hanziCore.json');
const HANZI_CORE = JSON.parse(readFileSync(HANZI_CORE_PATH, 'utf8')) as Record<string, unknown>;

function hasStrictTofuEmoji(text: string): boolean {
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

describe('Resources Library — Cheat Sheets, Guides & Printable Worksheets', () => {
  it('provides all 6 required reference cheat sheets with rich sections and Markdown export', () => {
    const expectedIds = [
      'cs-pinyin',
      'cs-sandhi',
      'cs-strokes',
      'cs-radicals',
      'cs-grammar',
      'cs-ime',
    ];
    expect(CHEAT_SHEETS.map((s) => s.id)).toEqual(expectedIds);

    for (const sheet of CHEAT_SHEETS) {
      expect(getCheatSheetById(sheet.id)?.id).toBe(sheet.id);
      expect(sheet.title.trim().length).toBeGreaterThan(0);
      expect(sheet.subtitle.trim().length).toBeGreaterThan(0);
      expect(sheet.sections.length).toBeGreaterThanOrEqual(2);
      expect(hasStrictTofuEmoji(sheet.title)).toBe(false);
      expect(hasStrictTofuEmoji(sheet.subtitle)).toBe(false);

      const md = cheatSheetToMarkdown(sheet);
      expect(md).toContain(`# ${sheet.title}`);
      expect(md).toContain(`## ${sheet.sections[0].heading}`);
      expect(hasStrictTofuEmoji(md)).toBe(false);
    }
  });

  it('includes all 45 radicals in cs-radicals and all 26 grammar formulas (g01..g26) in cs-grammar', () => {
    const radicalsSheet = getCheatSheetById('cs-radicals');
    expect(radicalsSheet).toBeDefined();
    const radicalRows =
      radicalsSheet?.sections.reduce((acc, s) => acc + (s.table?.rows.length ?? 0), 0) ?? 0;
    expect(radicalRows).toBe(45);

    const grammarSheet = getCheatSheetById('cs-grammar');
    expect(grammarSheet).toBeDefined();
    const grammarIds = (grammarSheet?.sections ?? []).flatMap(
      (s) => s.table?.rows.map((r) => r[0]) ?? []
    );
    expect(grammarIds).toHaveLength(26);
    for (let i = 1; i <= 26; i++) {
      expect(grammarIds).toContain(`g${String(i).padStart(2, '0')}`);
    }
  });

  it('provides Anki workflow, immersion, and IME setup study guides with zero strict-tofu emojis', () => {
    expect(STUDY_GUIDES.map((g) => g.id)).toEqual([
      'guide-anki-30min',
      'guide-immersion',
      'guide-ime-setup',
    ]);

    const ankiGuide = getStudyGuideById('guide-anki-30min');
    expect(ankiGuide?.steps?.length).toBeGreaterThanOrEqual(4);

    const immersionGuide = getStudyGuideById('guide-immersion');
    expect(immersionGuide?.links?.length).toBeGreaterThanOrEqual(3);

    for (const guide of STUDY_GUIDES) {
      expect(hasStrictTofuEmoji(guide.title)).toBe(false);
      expect(hasStrictTofuEmoji(guide.introVi)).toBe(false);
    }

    // Enforce zero legacy v1/v2 jargon, audio jargon, and dry academic grammar terms across all visible resource copy
    const bannedRe =
      /(\b(studio|atelier|telemetry|radar|anki|srs|hsk|ime|shadowing|chao|sandhi|qwerty|pleco|mdbg|comprehensible\s+input|podcast|plan30)\b|bản\s*đồ\s*nhiệt|hiệu\s*chuẩn|cao\s*độ\s*thuần|tân\s*ngữ|vị\s*ngữ|định\s*ngữ|trạng\s*ngữ|bổ\s*ngữ|khẳng\s*định|phủ\s*định|hư\s*từ|phó\s*từ)/iu;
    const allTexts: string[] = [
      ...STUDY_GUIDES.flatMap((g) => [
        g.title,
        g.subtitle,
        g.badge,
        g.introVi,
        ...(g.steps ?? []).flatMap((s) => [s.title, s.toolLabel, s.description, s.tipVi ?? '']),
        ...(g.links ?? []).flatMap((l) => [l.title, l.platform, l.level, l.description, l.usageTip]),
        ...(g.checklist ?? []).flatMap((c) => [c.title, c.detail, c.tag ?? '']),
      ]),
      ...CHEAT_SHEETS.flatMap((s) => [
        s.title,
        s.shortTitle,
        s.subtitle,
        s.badge,
        ...s.sections.flatMap((sec) => [
          sec.heading,
          sec.summary ?? '',
          sec.trapNote ?? '',
          ...(sec.bullets ?? []),
          ...(sec.table?.headers ?? []),
          ...(sec.table?.rows.flat() ?? []),
          sec.practiceTarget?.label ?? '',
        ]),
      ]),
      ...WORKSHEET_PRESETS.flatMap((w) => [w.title, w.subtitle]),
    ];
    for (const text of allTexts) {
      expect(text, `Found banned jargon in resource text: "${text}"`).not.toMatch(bannedRe);
    }
  });

  it('provides all 6 printable worksheet presets with valid offline characters in hanziCore.json', () => {
    const expectedPresetIds = [
      'ws-strokes8',
      'ws-stage1',
      'ws-stage2',
      'ws-radicals-top20',
      'ws-hsk1-core',
      'ws-anki-custom',
    ];
    expect(WORKSHEET_PRESETS.map((w) => w.id)).toEqual(expectedPresetIds);

    for (const preset of WORKSHEET_PRESETS) {
      expect(getWorksheetPresetById(preset.id)?.id).toBe(preset.id);
      expect(preset.chars.length).toBeGreaterThanOrEqual(8);
      for (const entry of preset.chars) {
        expect(
          HANZI_CORE[entry.char],
          `Worksheet preset ${preset.id} char "${entry.char}" missing from hanziCore.json`
        ).toBeDefined();
        expect(entry.pinyin.trim().length).toBeGreaterThan(0);
      }
    }
  });
});
