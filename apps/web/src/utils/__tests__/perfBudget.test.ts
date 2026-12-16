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
});
