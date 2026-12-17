import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
const WEB_SRC_DIR = resolve(THIS_DIR, '../..');
const COMPONENTS_DIR = join(WEB_SRC_DIR, 'components');
const THREE_DIR = join(WEB_SRC_DIR, 'three');

function collectFiles(dir: string, exts: RegExp, out: string[] = []): string[] {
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

describe('Web 60fps Safari iOS Performance Budget CI Guards', () => {
  it('keeps -webkit-backdrop-filter: none !important BEFORE backdrop-filter: none !important in smooth mode', () => {
    const css = readFileSync(join(WEB_SRC_DIR, 'index.css'), 'utf8');
    const smoothIdx = css.indexOf('html[data-perf-mode="smooth"] .backdrop-blur');
    expect(smoothIdx).toBeGreaterThan(-1);

    const smoothSection = css.slice(smoothIdx, smoothIdx + 900);
    const webkitIdx = smoothSection.indexOf('-webkit-backdrop-filter: none !important;');
    const stdIdx = smoothSection.indexOf('backdrop-filter: none !important;');

    expect(webkitIdx).toBeGreaterThan(-1);
    expect(stdIdx).toBeGreaterThan(-1);
    // LightningCSS / Safari iOS regression guard: vendor-prefixed rule must precede standard rule
    expect(webkitIdx).toBeLessThan(stdIdx);
  });

  it('has ZERO ctx.roundRect( calls anywhere in apps/web/src/components/ (iOS 15 Safari safe)', () => {
    const files = collectFiles(COMPONENTS_DIR, /\.(ts|tsx)$/);
    expect(files.length).toBeGreaterThan(100);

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

  it('has ZERO non-zero ctx.shadowBlur assignments in apps/web/src/components/ (60fps Canvas 2D)', () => {
    const files = collectFiles(COMPONENTS_DIR, /\.(ts|tsx)$/);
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
    const files = collectFiles(COMPONENTS_DIR, /\.(ts|tsx)$/);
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

  it('keeps apps/web/src/config/defaultLayouts.json valid with { version: 1, layouts: {} } structure', () => {
    const raw = readFileSync(join(WEB_SRC_DIR, 'config', 'defaultLayouts.json'), 'utf8');
    const parsed = JSON.parse(raw) as {
      version?: unknown;
      updatedAt?: unknown;
      layouts?: unknown;
    };
    expect(parsed.version).toBe(1);
    expect(typeof parsed.updatedAt).toBe('number');
    expect(parsed.layouts).toBeTypeOf('object');
    expect(parsed.layouts).not.toBeNull();
    expect(Array.isArray(parsed.layouts)).toBe(false);
  });

  it('ensures every Three.js stage component disposes its WebGL stage and ThreeStageManager frees GPU resources', () => {
    const managerSrc = readFileSync(join(THREE_DIR, 'ThreeStageManager.ts'), 'utf8');
    expect(managerSrc).toContain('disposeSceneGraph(this.scene)');
    expect(managerSrc).toContain('this.renderer.renderLists?.dispose()');
    expect(managerSrc).toContain('this.renderer.dispose()');
    expect(managerSrc).toContain('Math.min(dpr, profile.maxDpr)');

    const threeComponents = collectFiles(THREE_DIR, /\.tsx$/);
    expect(threeComponents.length).toBeGreaterThanOrEqual(5);
    for (const file of threeComponents) {
      const src = readFileSync(file, 'utf8');
      if (src.includes('createThreeStage(')) {
        expect(src, `${relative(WEB_SRC_DIR, file)} must call stage.dispose()`).toContain(
          'stage.dispose()'
        );
      }
    }
  });

  it('enforces Escape key dismissal, role="dialog", and aria-modal="true" on 100% of Hub modals (17/17)', () => {
    const modalFiles = readdirSync(COMPONENTS_DIR)
      .filter((name) => name.endsWith('Modal.tsx'))
      .sort();
    expect(modalFiles.length).toBeGreaterThanOrEqual(17);

    const violations: string[] = [];
    for (const name of modalFiles) {
      const src = readFileSync(join(COMPONENTS_DIR, name), 'utf8');
      const missing: string[] = [];
      if (!/\bEscape\b/.test(src)) missing.push('Escape');
      if (!/role=["']dialog["']/.test(src)) missing.push('role="dialog"');
      if (!/aria-modal=(?:"true"|'true'|\{true\})/.test(src)) missing.push('aria-modal="true"');
      if (missing.length > 0) {
        violations.push(`${name}: missing ${missing.join(', ')}`);
      }
    }
    expect(violations).toEqual([]);
  });

  it('has ZERO active backdrop-filter blur rules in apps/web/src/index.css (pure zero-blur studio CSS)', () => {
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

  it('has ZERO strict-tofu emojis across ALL 150+ Web Component TSX files', () => {
    const tsxFiles = collectFiles(COMPONENTS_DIR, /\.tsx$/).filter(
      (f) => !f.replace(/\\/g, '/').includes('/__tests__/')
    );
    expect(tsxFiles.length).toBeGreaterThanOrEqual(150);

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

  it('has ZERO legacy glass panel classes across apps/web/src/components/ and apps/web/src/index.css', () => {
    const legacyGlassRe = new RegExp(`\\bglass-${'panel'}-(?:v3|dark)\\b`);
    const targetFiles = [
      join(WEB_SRC_DIR, 'index.css'),
      ...collectFiles(COMPONENTS_DIR, /\.(ts|tsx)$/).filter(
        (f) => !f.replace(/\\/g, '/').includes('/__tests__/')
      ),
    ];

    const hits: string[] = [];
    for (const file of targetFiles) {
      const lines = readFileSync(file, 'utf8').split(/\r?\n/);
      lines.forEach((line, idx) => {
        const trimmed = line.trim();
        if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('{/*')) {
          return;
        }
        if (legacyGlassRe.test(line)) {
          hits.push(`${relative(WEB_SRC_DIR, file).replace(/\\/g, '/')}:${idx + 1}`);
        }
      });
    }

    expect(hits).toEqual([]);
  });

  it('has ZERO production console.log, window.alert, or window.confirm calls across apps/web/src/', () => {
    const srcFiles = collectFiles(WEB_SRC_DIR, /\.(ts|tsx)$/).filter(
      (f) => !f.replace(/\\/g, '/').includes('/__tests__/') && !f.endsWith('.test.ts') && !f.endsWith('.test.tsx')
    );
    expect(srcFiles.length).toBeGreaterThan(150);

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

  it('has ZERO uncleaned requestAnimationFrame, setInterval, or setTimeout leaks across ALL 150+ Web Component TSX files', () => {
    const tsxFiles = collectFiles(COMPONENTS_DIR, /\.tsx$/).filter(
      (f) => !f.replace(/\\/g, '/').includes('/__tests__/')
    );
    expect(tsxFiles.length).toBeGreaterThanOrEqual(150);

    const violations: string[] = [];
    for (const file of tsxFiles) {
      const activeCode = readFileSync(file, 'utf8')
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

      const rel = relative(WEB_SRC_DIR, file).replace(/\\/g, '/');
      if (/\brequestAnimationFrame\s*\(/.test(activeCode) && !/\bcancelAnimationFrame\s*\(/.test(activeCode)) {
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

  it('enforces Cold-Boot Lazy Architecture (zero eager Three.js, Realtime, or HUD-Editor in entry graph)', () => {
    const appSrc = readFileSync(join(WEB_SRC_DIR, 'App.tsx'), 'utf8');
    const hubSrc = readFileSync(join(COMPONENTS_DIR, 'HubPage.tsx'), 'utf8');
    const perfPillSrc = readFileSync(join(COMPONENTS_DIR, 'shared', 'PerfMonitorPill.tsx'), 'utf8');
    const frameSrc = readFileSync(
      join(COMPONENTS_DIR, 'editor', 'LandscapeStudioFrame.tsx'),
      'utf8'
    );
    const editorIndexSrc = readFileSync(join(COMPONENTS_DIR, 'editor', 'index.ts'), 'utf8');
    const viteConfigSrc = readFileSync(resolve(WEB_SRC_DIR, '../vite.config.ts'), 'utf8');

    // 1. App.tsx must NEVER eagerly import PeerJSTransport, SocketIOTransport, HubHero3D, or GameRulesGuideModal
    expect(appSrc).not.toMatch(/import\s+(?!type\b)[\s\S]*?\bPeerJSTransport\b[\s\S]*?from\s+['"]\.\/transport\/peerTransport['"]/);
    expect(appSrc).not.toMatch(/import\s+(?!type\b)[\s\S]*?\bSocketIOTransport\b[\s\S]*?from\s+['"]\.\/transport\/socketTransport['"]/);
    expect(appSrc).not.toMatch(/import\s+(?!type\b)[\s\S]*?\bHubHero3D\b/);
    expect(appSrc).not.toMatch(/import\s+(?!type\b)[\s\S]*?\bGameRulesGuideModal\b[\s\S]*?from\s+['"][^'"]*GameRulesGuideModal['"]/);
    expect(appSrc).not.toMatch(/from\s+['"][^'"]*gameRulesData['"]/);
    expect(appSrc).toMatch(/import\(\s*['"]\.\/components\/GameRulesGuideModal['"]\s*\)/);
    expect(appSrc).toMatch(/import\(\s*['"]\.\/transport\/peerTransport['"]\s*\)/);
    expect(appSrc).toMatch(/import\(\s*['"]\.\/transport\/socketTransport['"]\s*\)/);

    // 2. HubPage.tsx must NEVER eagerly import HubHero3D, RandomGameModal, GameRulesGuideModal, or gameRulesData
    expect(hubSrc).not.toMatch(/import\s+(?!type\b)[\s\S]*?\bHubHero3D\b[\s\S]*?from\s+['"][^'"]*HubHero3D['"]/);
    expect(hubSrc).not.toMatch(/import\s+(?!type\b)[\s\S]*?\bRandomGameModal\b[\s\S]*?from\s+['"][^'"]*RandomGameModal['"]/);
    expect(hubSrc).not.toMatch(/from\s+['"][^'"]*(?:GameRulesGuideModal|gameRulesData|GameRulesVisuals)['"]/);
    expect(hubSrc).toMatch(/import\(\s*['"]\.\.\/three\/HubHero3D['"]\s*\)/);
    expect(hubSrc).toMatch(/import\(\s*['"]\.\/RandomGameModal['"]\s*\)/);

    // 3. PerfMonitorPill.tsx must NEVER statically import ThreeStageManager (reads window.__GG2D_PERF__)
    expect(perfPillSrc).not.toMatch(/from\s+['"][^'"]*ThreeStageManager['"]/);
    expect(perfPillSrc).toContain('__GG2D_PERF__');

    // 4. LandscapeStudioFrame.tsx & editor/index.ts must lazy-load UiLayoutEditorOverlay (zero eager runtime import)
    expect(frameSrc).not.toMatch(/import\s+(?!type\b)[^;\n]*from\s+['"]\.\/UiLayoutEditorOverlay['"]/);
    expect(frameSrc).toMatch(/import\(\s*['"]\.\/UiLayoutEditorOverlay['"]\s*\)/);
    expect(editorIndexSrc).not.toMatch(/export\s+(?!type\b)[^;\n]*from\s+['"]\.\/UiLayoutEditorOverlay['"]/);

    // 5. vite.config.ts must preserve isolated manualChunks so Rollup never hoists Three.js, HUD-Editor, or GameRulesGuide into index.js
    expect(viteConfigSrc).toContain("return 'three-quality';");
    expect(viteConfigSrc).toContain("return 'three-stage';");
    expect(viteConfigSrc).toContain("return 'hud-layout-store';");
    expect(viteConfigSrc).toContain("return 'hud-editor';");
    expect(viteConfigSrc).toContain("return 'game-rules-guide';");
  });
});
