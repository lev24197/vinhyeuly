import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
const WEB_SRC_DIR = resolve(THIS_DIR, '../..');
const WEB_PUBLIC_DIR = resolve(WEB_SRC_DIR, '../public');
const COMPONENTS_DIR = join(WEB_SRC_DIR, 'components');

function collectFiles(dir: string, exts: RegExp, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(full, exts, out);
    } else if (exts.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function stripCommentLines(src: string): string {
  return src
    .split(/\r?\n/)
    .filter((line) => {
      const trimmed = line.trim();
      return (
        !trimmed.startsWith('//') &&
        !trimmed.startsWith('*') &&
        !trimmed.startsWith('/*') &&
        !trimmed.startsWith('{/*')
      );
    })
    .join('\n');
}

function extractVisibleUiTextPieces(src: string): Array<{ line: number; text: string }> {
  const results: Array<{ line: number; text: string }> = [];
  const lines = src.split(/\r?\n/);

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    if (
      !trimmed ||
      trimmed.startsWith('import ') ||
      trimmed.startsWith('} from') ||
      trimmed.startsWith('//') ||
      trimmed.startsWith('*') ||
      trimmed.startsWith('/*') ||
      trimmed.startsWith('{/*') ||
      trimmed.startsWith('export type ') ||
      trimmed.startsWith('export interface ') ||
      trimmed.startsWith('type ') ||
      trimmed.startsWith('interface ')
    ) {
      return;
    }

    const pieces: string[] = [];

    // 1. Direct JSX text between > and <
    for (const m of rawLine.matchAll(/>([^<{}]+)</g)) {
      const txt = m[1].trim();
      if (txt) pieces.push(txt);
    }

    // 2. Standalone multi-line JSX text nodes (exclude pure code/object-property lines)
    if (
      !/[<>=;{}()[\]]/.test(trimmed) &&
      !trimmed.startsWith('case ') &&
      !trimmed.startsWith('return') &&
      !trimmed.startsWith('default:') &&
      !/^['"`][a-z0-9_-]+['"`],?$/i.test(trimmed) &&
      !/^['"]?[a-zA-Z0-9_-]+['"]?\s*:\s*[A-Za-z0-9_.$]+,?$/.test(trimmed)
    ) {
      pieces.push(trimmed);
    }

    // 3. User-facing attributes and Vietnamese copy props
    for (const m of rawLine.matchAll(
      /(?:placeholder|title|aria-label|label|labelVi|shortVi|titleVi|descVi|subtitle|sub|heading|summary|body|tip|explain|prompt)\s*[:=]\s*(['"`])((?:\\.|(?!\1).)*)\1/g
    )) {
      pieces.push(m[2]);
    }

    // 4. User-facing status/error/sheet title setters
    for (const m of rawLine.matchAll(
      /(?:setSheetTitle|setNotice|setErrorMsg|setFeedback)\s*\(\s*(['"`])((?:\\.|(?!\1).)*)\1/g
    )) {
      pieces.push(m[2]);
    }

    if (pieces.length > 0) {
      results.push({ line: idx + 1, text: pieces.join(' ') });
    }
  });

  return results;
}

describe('Học Tiếng Trung 60fps Safari iOS Performance, Accessibility & Zero-Jargon CI Guards', () => {
  it('keeps -webkit-backdrop-filter: none !important BEFORE backdrop-filter: none !important in smooth mode', () => {
    const css = readFileSync(join(WEB_SRC_DIR, 'index.css'), 'utf8');
    const smoothIdx = css.indexOf('html[data-perf-mode="smooth"] .backdrop-blur');
    expect(smoothIdx).toBeGreaterThan(-1);

    const smoothSection = css.slice(smoothIdx, smoothIdx + 900);
    const webkitIdx = smoothSection.indexOf('-webkit-backdrop-filter: none !important;');
    const stdIdx = smoothSection.indexOf('backdrop-filter: none !important;');

    expect(webkitIdx).toBeGreaterThan(-1);
    expect(stdIdx).toBeGreaterThan(-1);
    expect(webkitIdx).toBeLessThan(stdIdx);
  });

  it('has ZERO active backdrop-filter blur rules in apps/web/src/index.css (pure zero-blur CSS)', () => {
    const css = readFileSync(join(WEB_SRC_DIR, 'index.css'), 'utf8');
    const lines = css.split(/\r?\n/);
    const hits: string[] = [];
    let inBlockComment = false;

    lines.forEach((line, idx) => {
      let cleaned = '';
      let i = 0;
      while (i < line.length) {
        if (inBlockComment) {
          const end = line.indexOf('*/', i);
          if (end === -1) break;
          inBlockComment = false;
          i = end + 2;
        } else {
          const start = line.indexOf('/*', i);
          if (start === -1) {
            cleaned += line.slice(i);
            break;
          }
          cleaned += line.slice(i, start);
          inBlockComment = true;
          i = start + 2;
        }
      }
      if (/backdrop-filter\s*:(?!\s*none\b)/i.test(cleaned)) {
        hits.push(`index.css:${idx + 1}: ${cleaned.trim()}`);
      }
    });

    expect(hits).toEqual([]);
  });

  it('has ZERO ctx.roundRect( calls anywhere in apps/web/src/ (iOS 15 Safari safe)', () => {
    const files = collectFiles(WEB_SRC_DIR, /\.(ts|tsx)$/).filter(
      (f) => !f.replace(/\\/g, '/').includes('/__tests__/')
    );
    expect(files.length).toBeGreaterThanOrEqual(20);

    const hits: string[] = [];
    for (const file of files) {
      const lines = readFileSync(file, 'utf8').split(/\r?\n/);
      lines.forEach((line, idx) => {
        if (/\.roundRect\s*\(/.test(line)) {
          hits.push(`${relative(WEB_SRC_DIR, file).replace(/\\/g, '/')}:${idx + 1}`);
        }
      });
    }
    expect(hits).toEqual([]);
  });

  it('has ZERO non-zero ctx.shadowBlur assignments in apps/web/src/ (60fps Canvas 2D)', () => {
    const files = collectFiles(WEB_SRC_DIR, /\.(ts|tsx)$/).filter(
      (f) => !f.replace(/\\/g, '/').includes('/__tests__/')
    );
    const hits: string[] = [];

    for (const file of files) {
      const lines = readFileSync(file, 'utf8').split(/\r?\n/);
      lines.forEach((line, idx) => {
        if (/shadowBlur\s*=\s*(?!0(?:\s|;|$))/.test(line)) {
          hits.push(`${relative(WEB_SRC_DIR, file).replace(/\\/g, '/')}:${idx + 1}: ${line.trim()}`);
        }
      });
    }
    expect(hits).toEqual([]);
  });

  it('has ZERO backdrop-blur Tailwind classes in apps/web/src/components/ (no GPU blur regressions)', () => {
    const files = collectFiles(COMPONENTS_DIR, /\.(ts|tsx)$/).filter(
      (f) => !f.replace(/\\/g, '/').includes('/__tests__/')
    );
    expect(files.length).toBeGreaterThanOrEqual(15);
    const hits: string[] = [];

    for (const file of files) {
      const lines = readFileSync(file, 'utf8').split(/\r?\n/);
      lines.forEach((line, idx) => {
        const trimmed = line.trim();
        if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('{/*')) {
          return;
        }
        if (/\bbackdrop-blur(?:-[\w[\]-]+)?\b/.test(line)) {
          hits.push(`${relative(WEB_SRC_DIR, file).replace(/\\/g, '/')}:${idx + 1}`);
        }
      });
    }
    expect(hits).toEqual([]);
  });

  it('has ZERO strict-tofu emojis across Web Component TSX files', () => {
    const tsxFiles = collectFiles(WEB_SRC_DIR, /\.tsx$/).filter(
      (f) => !f.replace(/\\/g, '/').includes('/__tests__/')
    );
    expect(tsxFiles.length).toBeGreaterThanOrEqual(15);

    const hits: string[] = [];
    for (const file of tsxFiles) {
      const lines = readFileSync(file, 'utf8').split(/\r?\n/);
      lines.forEach((line, idx) => {
        for (const ch of line) {
          const cp = ch.codePointAt(0) ?? 0;
          if (
            (cp >= 0x1f000 && cp <= 0x1f09f) ||
            (cp >= 0x1f0a0 && cp <= 0x1f0ce) ||
            (cp >= 0x1f9c0 && cp <= 0x1f9ff) ||
            cp >= 0x1fa00
          ) {
            hits.push(
              `${relative(WEB_SRC_DIR, file).replace(/\\/g, '/')}:${idx + 1} U+${cp
                .toString(16)
                .toUpperCase()}`
            );
          }
        }
      });
    }
    expect(hits).toEqual([]);
  });

  it('has ZERO Banned AI/Tech Jargon in visible UI copy across ALL Web TSX files', () => {
    const tsxFiles = collectFiles(WEB_SRC_DIR, /\.tsx$/).filter(
      (f) => !f.replace(/\\/g, '/').includes('/__tests__/')
    );
    expect(tsxFiles.length).toBeGreaterThanOrEqual(15);

    const bannedJargonRe =
      /\b(studio|atelier|telemetry|radar|adaptive|chao|sandhi|ime|minimal\s*pairs?|anki|github|gist|json|token|sync\s*code|hzs1|pwa|hsk|dashboard|overview|shadowing|freehand|markdown|cdn|webaudio|formant)\b|\b(?:0\.65x|1\.0x)\b|bản\s+đồ\s+nhiệt|hiệu\s+chuẩn|cao\s+độ\s+thuần/i;

    const hits: string[] = [];
    for (const file of tsxFiles) {
      const rel = relative(WEB_SRC_DIR, file).replace(/\\/g, '/');
      const pieces = extractVisibleUiTextPieces(readFileSync(file, 'utf8'));
      for (const piece of pieces) {
        const match = piece.text.match(bannedJargonRe);
        if (match) {
          hits.push(`${rel}:${piece.line} [${match[0]}]: ${piece.text.slice(0, 100)}`);
        }
      }
    }
    expect(hits).toEqual([]);
  });

  it('has ZERO production console.log, window.alert, or window.confirm calls across apps/web/src/', () => {
    const srcFiles = collectFiles(WEB_SRC_DIR, /\.(ts|tsx)$/).filter(
      (f) =>
        !f.replace(/\\/g, '/').includes('/__tests__/') &&
        !f.endsWith('.test.ts') &&
        !f.endsWith('.test.tsx')
    );
    expect(srcFiles.length).toBeGreaterThanOrEqual(20);

    const forbiddenRe = /\bconsole\.log\s*\(|\bwindow\.(?:alert|confirm)\s*\(/;
    const hits: string[] = [];

    for (const file of srcFiles) {
      const lines = readFileSync(file, 'utf8').split(/\r?\n/);
      lines.forEach((line, idx) => {
        const trimmed = line.trim();
        if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('{/*')) {
          return;
        }
        if (forbiddenRe.test(line)) {
          hits.push(`${relative(WEB_SRC_DIR, file).replace(/\\/g, '/')}:${idx + 1}: ${trimmed}`);
        }
      });
    }
    expect(hits).toEqual([]);
  });

  it('has ZERO uncleaned requestAnimationFrame, setInterval, or setTimeout leaks across Web TSX files', () => {
    const tsxFiles = collectFiles(WEB_SRC_DIR, /\.tsx$/).filter(
      (f) => !f.replace(/\\/g, '/').includes('/__tests__/')
    );

    const violations: string[] = [];
    for (const file of tsxFiles) {
      const activeCode = stripCommentLines(readFileSync(file, 'utf8'));
      const rel = relative(WEB_SRC_DIR, file).replace(/\\/g, '/');
      if (
        /\brequestAnimationFrame\s*\(/.test(activeCode) &&
        !/\bcancelAnimationFrame\s*\(/.test(activeCode)
      ) {
        violations.push(`${rel}: calls requestAnimationFrame() without cancelAnimationFrame()`);
      }
      if (/\bsetInterval\s*\(/.test(activeCode) && !/\bclearInterval\s*\(/.test(activeCode)) {
        violations.push(`${rel}: calls setInterval() without clearInterval()`);
      }
      if (/\bsetTimeout\s*\(/.test(activeCode) && !/\bclearTimeout\s*\(/.test(activeCode)) {
        violations.push(`${rel}: calls setTimeout() without clearTimeout()`);
      }
    }

    expect(violations).toEqual([]);
  });

  it('enforces MediaStream track .stop() and SpeechSynthesis .cancel() cleanup in all audio/speech files', () => {
    const srcFiles = collectFiles(WEB_SRC_DIR, /\.(ts|tsx)$/).filter(
      (f) => !f.replace(/\\/g, '/').includes('/__tests__/')
    );

    const violations: string[] = [];
    let foundGetUserMedia = false;
    let foundSpeechSpeak = false;

    for (const file of srcFiles) {
      const activeCode = stripCommentLines(readFileSync(file, 'utf8'));
      const rel = relative(WEB_SRC_DIR, file).replace(/\\/g, '/');

      if (/\bgetUserMedia\s*\(/.test(activeCode)) {
        foundGetUserMedia = true;
        if (!/\.stop\s*\(/.test(activeCode)) {
          violations.push(`${rel}: calls getUserMedia() without stopping MediaStream tracks (.stop())`);
        }
      }

      if (/speechSynthesis\.speak\s*\(|\bsynth\.speak\s*\(/.test(activeCode)) {
        foundSpeechSpeak = true;
        if (!/\.cancel\s*\(/.test(activeCode)) {
          violations.push(`${rel}: calls speechSynthesis.speak() without .cancel() cleanup`);
        }
      }
    }

    expect(foundGetUserMedia).toBe(true);
    expect(foundSpeechSpeak).toBe(true);
    expect(violations).toEqual([]);
  });

  it('enforces Escape key dismissal, role="dialog", and aria-modal="true" on any *Modal.tsx files', () => {
    const modalFiles = collectFiles(COMPONENTS_DIR, /Modal\.tsx$/).filter(
      (f) => !f.replace(/\\/g, '/').includes('/__tests__/')
    );

    const violations: string[] = [];
    for (const file of modalFiles) {
      const src = readFileSync(file, 'utf8');
      const missing: string[] = [];
      if (!/\bEscape\b/.test(src)) missing.push('Escape');
      if (!/role=["']dialog["']/.test(src)) missing.push('role="dialog"');
      if (!/aria-modal=(?:"true"|'true'|\{true\})/.test(src)) missing.push('aria-modal="true"');
      if (missing.length > 0) {
        violations.push(
          `${relative(WEB_SRC_DIR, file).replace(/\\/g, '/')}: missing ${missing.join(', ')}`
        );
      }
    }
    expect(violations).toEqual([]);
  });

  it('keeps index.html, manifest.webmanifest, real PNG brand icons & SW v3 cache eviction intact', () => {
    const manifestRaw = readFileSync(join(WEB_PUBLIC_DIR, 'manifest.webmanifest'), 'utf8');
    const manifest = JSON.parse(manifestRaw) as {
      name?: string;
      short_name?: string;
      orientation?: string;
      categories?: string[];
      icons?: Array<{ src: string; sizes: string; type: string }>;
    };
    expect(manifest.short_name).toBe('Học Tiếng Trung');
    expect(manifest.orientation).toBe('any');
    expect(manifest.categories).toContain('education');
    expect(manifestRaw).not.toMatch(/\bstudio\b/i);
    expect(manifest.icons?.some((i) => i.src === './icon-192.png' && i.type === 'image/png')).toBe(true);
    expect(manifest.icons?.some((i) => i.src === './icon-512.png' && i.type === 'image/png')).toBe(true);

    // index.html OG share card, iOS PNG apple-touch-icon & zero-Studio guard
    const indexHtml = readFileSync(resolve(WEB_SRC_DIR, '../index.html'), 'utf8');
    expect(indexHtml).not.toMatch(/\bstudio\b/i);
    expect(indexHtml).toContain('property="og:image"');
    expect(indexHtml).toContain('og-card.png');
    expect(indexHtml).toContain('property="og:url"');
    expect(indexHtml).toContain('name="twitter:card" content="summary_large_image"');
    expect(indexHtml).toContain('rel="apple-touch-icon" sizes="180x180" href="./apple-touch-icon.png"');

    // Verify all 4 PNG brand assets exist with valid PNG headers & exact dimensions
    const expectedPngs: ReadonlyArray<readonly [string, number, number]> = [
      ['og-card.png', 1200, 630],
      ['apple-touch-icon.png', 180, 180],
      ['icon-192.png', 192, 192],
      ['icon-512.png', 512, 512],
    ];
    for (const [file, expW, expH] of expectedPngs) {
      const fullPath = join(WEB_PUBLIC_DIR, file);
      expect(existsSync(fullPath), `Missing PNG asset ${file}`).toBe(true);
      const buf = readFileSync(fullPath);
      expect(buf.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
      expect(buf.readUInt32BE(16), `${file} width`).toBe(expW);
      expect(buf.readUInt32BE(20), `${file} height`).toBe(expH);
    }

    const swSrc = readFileSync(join(WEB_PUBLIC_DIR, 'sw.js'), 'utf8');
    const regSwSrc = readFileSync(join(WEB_SRC_DIR, 'utils', 'registerSw.ts'), 'utf8');
    const backupSrc = readFileSync(join(WEB_SRC_DIR, 'utils', 'studyBackup.ts'), 'utf8');
    const workflowSrc = readFileSync(
      resolve(WEB_SRC_DIR, '../../../.github/workflows/deploy-pages.yml'),
      'utf8'
    );
    expect(swSrc).toContain("CACHE_NAME = 'hoc-tieng-trung-v3-20-0'");
    expect(swSrc).toContain("pathname.includes('/assets/')");
    expect(swSrc).toContain("ignoreSearch: true");
    expect(swSrc).toContain("WARM_CORE_ASSETS");
    expect(regSwSrc).toContain("WARM_CORE_ASSETS");
    expect(regSwSrc).toContain("performance.getEntriesByType('resource')");
    expect(backupSrc).toContain('toLocalDateKey');
    expect(backupSrc).not.toMatch(/toISOString\s*\(\s*\)\s*\.slice\s*\(\s*0\s*,\s*10\s*\)/);
    expect(workflowSrc).toContain('Deploy Học Tiếng Trung to GitHub Pages');
    expect(workflowSrc.indexOf('npm run build:web')).toBeLessThan(workflowSrc.indexOf('npm test'));
    expect(swSrc).toContain("key.startsWith('hoc-tieng-trung-')");
    expect(swSrc).toContain("key.startsWith('hanzi-studio-')");
    expect(swSrc).toContain("key.startsWith('goc-game-hai-dua-')");
    expect(swSrc).toContain("key.startsWith('gg2d-cache-')");
  });

  it('keeps apps/web/src/data/hanziCore.json (+ split chunks A/B) valid with >= 250 chars', () => {
    const corePath = join(WEB_SRC_DIR, 'data', 'hanziCore.json');
    const coreAPath = join(WEB_SRC_DIR, 'data', 'hanziCoreA.json');
    const coreBPath = join(WEB_SRC_DIR, 'data', 'hanziCoreB.json');
    expect(existsSync(corePath)).toBe(true);
    expect(existsSync(coreAPath)).toBe(true);
    expect(existsSync(coreBPath)).toBe(true);

    const data = JSON.parse(readFileSync(corePath, 'utf8')) as Record<
      string,
      { strokes: string[]; medians: number[][][]; radStrokes?: number[] }
    >;
    const dataA = JSON.parse(readFileSync(coreAPath, 'utf8')) as Record<string, unknown>;
    const dataB = JSON.parse(readFileSync(coreBPath, 'utf8')) as Record<string, unknown>;
    const hanziServiceSrc = readFileSync(join(WEB_SRC_DIR, 'services', 'hanziDataService.ts'), 'utf8');

    const chars = Object.keys(data);
    expect(chars.length).toBeGreaterThanOrEqual(415);
    expect(Object.keys(dataA).length + Object.keys(dataB).length).toBe(chars.length);
    // Both lazy stroke chunks stay comfortably under 480 kB raw (0 Vite 500 kB warnings!)
    expect(Buffer.byteLength(readFileSync(coreAPath, 'utf8'), 'utf8')).toBeLessThan(480 * 1024);
    expect(Buffer.byteLength(readFileSync(coreBPath, 'utf8'), 'utf8')).toBeLessThan(480 * 1024);

    for (const anchor of ['永', '一', '十', '国', '好', '你', '我', '是', '学', '习', '汉', '语', '药', '票']) {
      expect(data[anchor], `Missing core char ${anchor}`).toBeDefined();
    }
    // Starter & Days 1-5 write characters MUST live in hanziCoreA so Month 1 writing never fetches hanziCoreB (420 kB)!
    for (const starter of ['一', '十', '人', '永', '三', '国', '小', '木', '水', '好', '家', '你']) {
      expect(dataA[starter], `Starter char ${starter} must stay in hanziCoreA.json`).toBeDefined();
    }
    // Two-tier lazy guard: hanziDataService must NEVER eagerly Promise.all hanziCoreA + hanziCoreB together
    expect(hanziServiceSrc).not.toMatch(/Promise\.all\s*\([\s\S]{0,160}hanziCoreA[\s\S]{0,160}hanziCoreB/);
    expect(hanziServiceSrc).toContain("import('../data/hanziCoreA.json')");
    expect(hanziServiceSrc).toContain("import('../data/hanziCoreB.json')");
    for (const [ch, entry] of Object.entries(data)) {
      expect(entry.strokes.length, `${ch} must have strokes`).toBeGreaterThan(0);
      expect(entry.strokes.length, `${ch} strokes/medians mismatch`).toBe(entry.medians.length);
    }
  });

  it('enforces Cold-Boot Lazy Architecture (zero eager deck card bodies, deck player, practice tools, auth, stroke JSON, DSP/STT, or pinyin-pro in App.tsx)', () => {
    const appSrc = readFileSync(join(WEB_SRC_DIR, 'App.tsx'), 'utf8');
    const deck60StoreSrc = readFileSync(join(WEB_SRC_DIR, 'utils', 'deck60Store.ts'), 'utf8');
    const homeSrc = readFileSync(join(COMPONENTS_DIR, 'deck', 'HomePathView.tsx'), 'utf8');
    const playerSrc = readFileSync(join(COMPONENTS_DIR, 'deck', 'LessonDeckPlayer.tsx'), 'utf8');
    const viteConfigSrc = readFileSync(resolve(WEB_SRC_DIR, '../vite.config.ts'), 'utf8');

    // Cold-boot modules AND LessonDeckPlayer MUST NEVER statically value-import barrel @mandarin-studio/shared/deck60
    const barrelDeckImportRe = /^\s*import\s+(?!type\b)[^;]*?from\s+['"]@mandarin-studio\/shared\/deck60['"]/m;
    expect(appSrc).not.toMatch(barrelDeckImportRe);
    expect(deck60StoreSrc).not.toMatch(barrelDeckImportRe);
    expect(homeSrc).not.toMatch(barrelDeckImportRe);
    expect(playerSrc).not.toMatch(barrelDeckImportRe);
    expect(appSrc).toContain('@mandarin-studio/shared/deck60/summaries');
    expect(deck60StoreSrc).toContain('@mandarin-studio/shared/deck60/summaries');
    expect(deck60StoreSrc).toContain('toLocalDateKey');
    expect(deck60StoreSrc).not.toMatch(/toISOString\s*\(\s*\)\s*\.slice\s*\(\s*0\s*,\s*10\s*\)/);
    // Per-month granular dynamic loaders in App.tsx (-270 kB+ off Day 1 tap!)
    expect(appSrc).toMatch(/import\(\s*['"]@mandarin-studio\/shared\/deck60\/month1['"]\s*\)/);
    expect(appSrc).toMatch(/import\(\s*['"]@mandarin-studio\/shared\/deck60\/month2['"]\s*\)/);
    expect(appSrc).toMatch(/import\(\s*['"]@mandarin-studio\/shared\/deck60\/extra['"]\s*\)/);

    // LessonDeckPlayer MUST NEVER statically value-import heavy write/speak modules (slashes ~960 kB off Day-1 Card-1 tap!)
    const forbiddenPlayerStaticImports = [
      /^\s*import\s+(?!type\b)[^;]*HanziCanvas/m,
      /^\s*import\s+(?!type\b)[^;]*hanziDataService/m,
      /^\s*import\s+(?!type\b)[^;]*PitchCanvas/m,
      /^\s*import\s+(?!type\b)[^;]*audioCaptureService/m,
      /^\s*import\s+(?!type\b)[^;]*speechRecognitionService/m,
      /^\s*import\s+(?!type\b)[^;]*from\s+['"]@mandarin-studio\/shared\/audio['"]/m,
    ];
    for (const re of forbiddenPlayerStaticImports) {
      expect(playerSrc, `LessonDeckPlayer forbidden static import matched ${re}`).not.toMatch(re);
    }

    // App.tsx must NEVER statically import LessonDeckPlayer, SituationsListView, PracticeHubView, ProfileAccountView, practice tools, auth, or heavy datasets
    const forbiddenStaticImports = [
      /^\s*import\s+(?!type\b)[^\n]*LessonDeckPlayer/m,
      /^\s*import\s+(?!type\b)[^\n]*SituationsListView/m,
      /^\s*import\s+(?!type\b)[^\n]*PracticeHubView/m,
      /^\s*import\s+(?!type\b)[^\n]*ProfileAccountView/m,
      /^\s*import\s+(?!type\b)[^\n]*PronunciationHub/m,
      /^\s*import\s+(?!type\b)[^\n]*WritingStudio/m,
      /^\s*import\s+(?!type\b)[^\n]*ListeningLab/m,
      /^\s*import\s+(?!type\b)[^\n]*PinyinStudio/m,
      /^\s*import\s+(?!type\b)[^\n]*ResourcesLibrary/m,
      /^\s*import\s+(?!type\b)[^\n]*authService/m,
      /^\s*import\s+(?!type\b)[^\n]*hanziDataService/m,
      /^\s*import\s+(?!type\b)[^\n]*hanziCore/m,
      /^\s*import\s+(?!type\b)[^\n]*audioCaptureService/m,
      /^\s*import\s+(?!type\b)[^\n]*speechRecognitionService/m,
      /^\s*import\s+(?!type\b)[^\n]*ttsService/m,
      /^\s*import\s+(?!type\b)[^\n]*pinyin-pro/m,
    ];
    for (const re of forbiddenStaticImports) {
      expect(appSrc, `Forbidden static import matched ${re}`).not.toMatch(re);
    }

    // App.tsx MUST lazily import LessonDeckPlayer, SituationsListView, PracticeHubView, ProfileAccountView, and all practice tools
    expect(appSrc).toMatch(/import\(\s*['"]\.\/components\/deck\/LessonDeckPlayer['"]\s*\)/);
    expect(appSrc).toMatch(/import\(\s*['"]\.\/components\/deck\/SituationsListView['"]\s*\)/);
    expect(appSrc).toMatch(/import\(\s*['"]\.\/components\/shell\/PracticeHubView['"]\s*\)/);
    expect(appSrc).toMatch(/import\(\s*['"]\.\/components\/shell\/ProfileAccountView['"]\s*\)/);
    expect(appSrc).toMatch(/import\(\s*['"]\.\/components\/writing\/WritingStudio['"]\s*\)/);
    expect(appSrc).toMatch(/import\(\s*['"]\.\/components\/tones\/PronunciationHub['"]\s*\)/);
    expect(appSrc).toMatch(/import\(\s*['"]\.\/components\/listening\/ListeningLab['"]\s*\)/);
    expect(appSrc).toMatch(/import\(\s*['"]\.\/components\/pinyin\/PinyinStudio['"]\s*\)/);
    expect(appSrc).toMatch(/import\(\s*['"]\.\/components\/resources\/ResourcesLibrary['"]\s*\)/);

    // HomePathView must NEVER pull in heavy stroke/grammar/audio/pinyin/resources datasets directly
    expect(homeSrc).not.toMatch(
      /from\s+['"]@mandarin-studio\/shared\/(?:hanzi|audio|grammar|dialogue|pinyin|roadmap30|resources|analytics)['"]/
    );
    expect(homeSrc).not.toMatch(/hanziCore|pinyin-pro/);

    // vite.config.ts must preserve isolated manualChunks for v3.9+
    const requiredChunks = [
      'vendor-react',
      'vendor-ui',
      'vendor-pinyin-pro',
      'shared-core',
      'study-infra',
      'shared-deck60-summaries',
      'data-deck60-m1',
      'data-deck60-m2',
      'data-deck60-extra',
      'shared-deck60',
      'feature-home-path',
      'feature-deck-player',
      'feature-quick-recap',
      'feature-practice-hub',
      'feature-auth',
      'shared-audio',
      'feature-tts',
      'feature-pinyin',
      'feature-tones-dsp',
      'feature-writing',
      'data-hanzi-core',
      'feature-listening',
      'feature-resources',
    ];
    for (const chunk of requiredChunks) {
      expect(viteConfigSrc).toContain(`return '${chunk}';`);
    }

    // If production dist/index.html is built, enforce ZERO cold-boot preloads of heavy deck card chunks (~443 kB saved!)
    // AND enforce Day-1 first-tap chunk isolation (feature-deck-player & data-deck60-m1 must NEVER statically pull m2, extra, or shared-deck60!)
    const distHtmlPath = resolve(WEB_SRC_DIR, '../dist/index.html');
    if (existsSync(distHtmlPath)) {
      const distHtml = readFileSync(distHtmlPath, 'utf8');
      expect(distHtml).not.toMatch(/data-deck60-m1|data-deck60-m2|data-deck60-extra/);
      expect(distHtml).not.toMatch(/assets\/shared-deck60-(?!summaries-)/);
      expect(distHtml).not.toMatch(
        /data-hanzi-core|vendor-pinyin-pro|feature-deck-player|feature-quick-recap|feature-writing|feature-tones-dsp|feature-tts|shared-audio|feature-auth|feature-listening|feature-pinyin|feature-resources|feature-practice-hub/
      );

      const assetsDir = resolve(WEB_SRC_DIR, '../dist/assets');
      if (existsSync(assetsDir)) {
        const assets = readdirSync(assetsDir);
        const m1File = assets.find((f) => /^data-deck60-m1-.*\.js$/.test(f));
        const m2File = assets.find((f) => /^data-deck60-m2-.*\.js$/.test(f));
        const extraFile = assets.find((f) => /^data-deck60-extra-.*\.js$/.test(f));
        const playerFile = assets.find((f) => /^feature-deck-player-.*\.js$/.test(f));

        expect(m1File).toBeTruthy();
        expect(m2File).toBeTruthy();
        expect(extraFile).toBeTruthy();
        expect(playerFile).toBeTruthy();

        const extractStaticImportHeader = (code: string) => {
          const matches =
            code.match(
              /\bimport(?:\s*\{[^}]*\}|\s*[\w*$]+(?:\s*,\s*\{[^}]*\})?|\s*\*\s*as\s+\w+)?\s*from\s*["']\.\/[^"']+["']|\bimport\s*["']\.\/[^"']+["']/g
            ) ?? [];
          return matches.join('\n');
        };

        const m1Static = extractStaticImportHeader(readFileSync(join(assetsDir, m1File!), 'utf8'));
        expect(m1Static).not.toMatch(/data-deck60-m2|data-deck60-extra|shared-deck60-(?!summaries-)/);

        const m2Static = extractStaticImportHeader(readFileSync(join(assetsDir, m2File!), 'utf8'));
        expect(m2Static).not.toMatch(/data-deck60-m1|data-deck60-extra|shared-deck60-(?!summaries-)/);

        const extraStatic = extractStaticImportHeader(readFileSync(join(assetsDir, extraFile!), 'utf8'));
        expect(extraStatic).not.toMatch(/data-deck60-m1|data-deck60-m2|shared-deck60-(?!summaries-)/);

        const playerStatic = extractStaticImportHeader(readFileSync(join(assetsDir, playerFile!), 'utf8'));
        expect(playerStatic).not.toMatch(
          /data-deck60-m1|data-deck60-m2|data-deck60-extra|shared-deck60-(?!summaries-)|feature-quick-recap|feature-writing|data-hanzi-core|feature-tones-dsp/
        );
      }
    }
  });
});
