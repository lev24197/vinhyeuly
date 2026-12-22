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
const APP_TSX_PATH = resolve(THIS_DIR, '../../../../../apps/web/src/App.tsx');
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
  it('provides all 7 required reference cheat sheets (incl. 25 Travel Lifesaver Phrases) with rich sections and Markdown export', () => {
    const expectedIds = [
      'cs-pinyin',
      'cs-sandhi',
      'cs-strokes',
      'cs-radicals',
      'cs-grammar',
      'cs-ime',
      'cs-travel-phrases',
    ];
    expect(CHEAT_SHEETS.length).toBeGreaterThanOrEqual(7);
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

    // Verify Sổ tay #7 (cs-travel-phrases) has 4 sections and 25 valid Hanzi + tone-marked Pinyin + Vietnamese rows
    const travelSheet = getCheatSheetById('cs-travel-phrases');
    expect(travelSheet).toBeDefined();
    expect(travelSheet!.sections).toHaveLength(4);
    const travelRows = travelSheet!.sections.flatMap((s) => s.table?.rows ?? []);
    expect(travelRows).toHaveLength(25);
    const TONE_MARK_RE = /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/u;
    for (const row of travelRows) {
      expect(row.length).toBeGreaterThanOrEqual(4);
      const [hanzi, pinyin, meaning, tip] = row;
      expect(hanzi, `Travel row missing CJK Hanzi: "${hanzi}"`).toMatch(/[\u4e00-\u9fff]/u);
      expect(pinyin, `Travel row missing tone-marked Pinyin: "${pinyin}"`).toMatch(TONE_MARK_RE);
      expect(meaning.trim().length, `Travel row empty Vietnamese meaning for "${hanzi}"`).toBeGreaterThan(3);
      expect(tip.trim().length, `Travel row empty practical tip for "${hanzi}"`).toBeGreaterThan(5);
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

    // Enforce zero legacy v1/v2 jargon, audio jargon, dry academic grammar, raw speed multipliers, and thanh/vận mẫu across all visible resource copy
    const bannedRe =
      /(\b(studio|atelier|telemetry|radar|anki|srs|hsk|ime|shadowing|chao|sandhi|qwerty|pleco|mdbg|comprehensible\s+input|podcast|plan30)\b|\b0\.65x\b|\b1\.0x\b|thanh\s*mẫu|vận\s*mẫu|bản\s*đồ\s*nhiệt|hiệu\s*chuẩn|cao\s*độ\s*thuần|tân\s*ngữ|vị\s*ngữ|định\s*ngữ|trạng\s*ngữ|bổ\s*ngữ|khẳng\s*định|phủ\s*định|hư\s*từ|phó\s*từ)/iu;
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
      ...WORKSHEET_PRESETS.flatMap((w) => [
        w.title,
        w.subtitle,
        ...w.chars.map((ch) => ch.meaning ?? ''),
      ]),
    ];
    for (const text of allTexts) {
      expect(text, `Found banned jargon in resource text: "${text}"`).not.toMatch(bannedRe);
    }
  });

  it('enforces print-grade punctuation and clean spacing across all guides, cheat sheets, and worksheet presets', () => {
    const DOUBLE_PUNCT_RE = /[？。！?!]\s*\./u;
    const DOUBLE_SPACE_RE = / {2,}/;
    const TWO_DOTS_RE = /(?<!\.)\.\.(?!\.)/;

    const assertPrintGrade = (location: string, text: string): void => {
      if (!text) return;
      expect(text, `${location} has leading/trailing whitespace: ${JSON.stringify(text)}`).toBe(text.trim());
      expect(text, `${location} has stray double punctuation: "${text}"`).not.toMatch(DOUBLE_PUNCT_RE);
      expect(text, `${location} has double spaces: "${text}"`).not.toMatch(DOUBLE_SPACE_RE);
      expect(text, `${location} has stray space before period: "${text}"`).not.toMatch(/ \./);
      expect(text, `${location} has stray double-dot typo: "${text}"`).not.toMatch(TWO_DOTS_RE);
    };

    for (const g of STUDY_GUIDES) {
      assertPrintGrade(`Guide ${g.id} title`, g.title);
      assertPrintGrade(`Guide ${g.id} subtitle`, g.subtitle);
      assertPrintGrade(`Guide ${g.id} badge`, g.badge);
      assertPrintGrade(`Guide ${g.id} introVi`, g.introVi);
      (g.steps ?? []).forEach((s, i) => {
        assertPrintGrade(`Guide ${g.id} step ${i} title`, s.title);
        assertPrintGrade(`Guide ${g.id} step ${i} toolLabel`, s.toolLabel);
        assertPrintGrade(`Guide ${g.id} step ${i} description`, s.description);
        if (s.tipVi) assertPrintGrade(`Guide ${g.id} step ${i} tipVi`, s.tipVi);
      });
      (g.links ?? []).forEach((l, i) => {
        assertPrintGrade(`Guide ${g.id} link ${i} title`, l.title);
        assertPrintGrade(`Guide ${g.id} link ${i} description`, l.description);
        assertPrintGrade(`Guide ${g.id} link ${i} usageTip`, l.usageTip);
      });
      (g.checklist ?? []).forEach((c, i) => {
        assertPrintGrade(`Guide ${g.id} check ${i} title`, c.title);
        assertPrintGrade(`Guide ${g.id} check ${i} detail`, c.detail);
      });
    }

    for (const s of CHEAT_SHEETS) {
      assertPrintGrade(`Sheet ${s.id} title`, s.title);
      assertPrintGrade(`Sheet ${s.id} shortTitle`, s.shortTitle);
      assertPrintGrade(`Sheet ${s.id} subtitle`, s.subtitle);
      assertPrintGrade(`Sheet ${s.id} badge`, s.badge);
      s.sections.forEach((sec, i) => {
        assertPrintGrade(`Sheet ${s.id} sec ${i} heading`, sec.heading);
        if (sec.summary) assertPrintGrade(`Sheet ${s.id} sec ${i} summary`, sec.summary);
        if (sec.trapNote) assertPrintGrade(`Sheet ${s.id} sec ${i} trapNote`, sec.trapNote);
        (sec.bullets ?? []).forEach((b, j) => assertPrintGrade(`Sheet ${s.id} sec ${i} bullet ${j}`, b));
        (sec.table?.headers ?? []).forEach((h, j) => assertPrintGrade(`Sheet ${s.id} sec ${i} th ${j}`, h));
        (sec.table?.rows.flat() ?? []).forEach((cell, j) =>
          assertPrintGrade(`Sheet ${s.id} sec ${i} td ${j}`, cell)
        );
        if (sec.practiceTarget) {
          assertPrintGrade(`Sheet ${s.id} sec ${i} target`, sec.practiceTarget.label);
        }
      });
    }

    for (const w of WORKSHEET_PRESETS) {
      assertPrintGrade(`Worksheet ${w.id} title`, w.title);
      assertPrintGrade(`Worksheet ${w.id} subtitle`, w.subtitle);
      w.chars.forEach((ch, i) => {
        assertPrintGrade(`Worksheet ${w.id} char ${i} pinyin`, ch.pinyin);
        if (ch.meaning) assertPrintGrade(`Worksheet ${w.id} char ${i} meaning`, ch.meaning);
      });
    }
  });

  it('provides all 7 printable worksheet presets (incl. 20 travel/life chars) with valid offline characters in hanziCore.json', () => {
    const expectedPresetIds = [
      'ws-strokes8',
      'ws-stage1',
      'ws-stage2',
      'ws-radicals-top20',
      'ws-hsk1-core',
      'ws-travel-life',
      'ws-anki-custom',
    ];
    expect(WORKSHEET_PRESETS.map((w) => w.id)).toEqual(expectedPresetIds);

    const travelPreset = getWorksheetPresetById('ws-travel-life');
    expect(travelPreset?.chars).toHaveLength(20);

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

  it('guarantees every CheatSheet practiceTarget.tab and StudyGuide actionTab is explicitly routed by App.tsx handleResourcesJumpToTab', () => {
    const appSrc = readFileSync(APP_TSX_PATH, 'utf8');
    const handlerMatch = appSrc.match(
      /const handleResourcesJumpToTab\s*=\s*useCallback\([\s\S]*?\n\s*\);/
    );
    expect(handlerMatch, 'Could not find handleResourcesJumpToTab in apps/web/src/App.tsx').toBeTruthy();
    const handlerBlock = handlerMatch![0];

    expect(handlerBlock).toContain("normalized === 'situations'");
    expect(handlerBlock).toContain("normalized === 'practice'");

    const handledTabs = new Set<string>(['home']);
    for (const m of handlerBlock.matchAll(/normalized\s*===\s*'([a-z-]+)'/g)) {
      handledTabs.add(m[1]);
    }

    const travelSheet = getCheatSheetById('cs-travel-phrases');
    const trListenHelp = travelSheet?.sections.find((sec) => sec.id === 'tr-listen-help');
    expect(trListenHelp?.practiceTarget?.tab).toBe('situations');

    for (const sheet of CHEAT_SHEETS) {
      for (const sec of sheet.sections) {
        if (!sec.practiceTarget) continue;
        const tab = sec.practiceTarget.tab.trim().toLowerCase();
        expect(
          handledTabs.has(tab),
          `CheatSheet "${sheet.id}" section "${sec.id}" practiceTarget.tab "${tab}" is NOT handled by App.tsx handleResourcesJumpToTab`
        ).toBe(true);
      }
    }

    for (const guide of STUDY_GUIDES) {
      for (const step of guide.steps ?? []) {
        if (!step.actionTab) continue;
        const tab = step.actionTab.trim().toLowerCase();
        expect(
          handledTabs.has(tab),
          `StudyGuide "${guide.id}" step "${step.title}" actionTab "${tab}" is NOT handled by App.tsx handleResourcesJumpToTab`
        ).toBe(true);
      }
    }
  });
});
