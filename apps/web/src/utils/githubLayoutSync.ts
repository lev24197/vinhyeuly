import { sanitizeLayoutsFile, type UiLayoutsFile } from './uiLayoutStore';

const GITHUB_PAT_STORAGE_KEY = 'gg2d_github_pat_v1';

function getStorage(): Storage | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Ignore storage access errors
  }
  return null;
}

export function loadGithubToken(): string {
  const storage = getStorage();
  if (!storage) return '';
  try {
    return storage.getItem(GITHUB_PAT_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveGithubToken(token: string): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    const trimmed = typeof token === 'string' ? token.trim() : '';
    if (trimmed) {
      storage.setItem(GITHUB_PAT_STORAGE_KEY, trimmed);
    } else {
      storage.removeItem(GITHUB_PAT_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function clearGithubToken(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(GITHUB_PAT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function fetchServerDefaultLayouts(
  baseUrl = '',
): Promise<UiLayoutsFile | null> {
  if (typeof fetch !== 'function') return null;
  try {
    const cleanBase = typeof baseUrl === 'string' ? baseUrl.trim().replace(/\/$/, '') : '';
    const endpoint = `${cleanBase}/api/ui-layouts`;
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { ok?: boolean; data?: unknown };
    if (!json || json.ok !== true) return null;
    return sanitizeLayoutsFile(json.data);
  } catch {
    return null;
  }
}

export async function saveServerDefaultLayouts(
  file: UiLayoutsFile,
  baseUrl = '',
): Promise<{ ok: boolean; data?: UiLayoutsFile; message: string }> {
  const safeFile = sanitizeLayoutsFile(file);
  if (!safeFile) {
    return {
      ok: false,
      message: 'Dữ liệu bố cục giao diện không hợp lệ.',
    };
  }
  if (typeof fetch !== 'function') {
    return {
      ok: false,
      message: 'Trình duyệt không hỗ trợ kết nối API máy chủ.',
    };
  }
  try {
    const cleanBase = typeof baseUrl === 'string' ? baseUrl.trim().replace(/\/$/, '') : '';
    const endpoint = `${cleanBase}/api/ui-layouts`;
    const res = await fetch(endpoint, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(safeFile),
    });

    const json = (await res.json().catch(() => null)) as {
      ok?: boolean;
      data?: unknown;
      error?: string;
    } | null;

    if (!res.ok || !json?.ok) {
      return {
        ok: false,
        message: json?.error ?? `Không thể lưu lên máy chủ (HTTP ${res.status}).`,
      };
    }

    const sanitized = sanitizeLayoutsFile(json.data) ?? safeFile;
    return {
      ok: true,
      data: sanitized,
      message: 'Đã ghi thẳng bố cục mặc định vào defaultLayouts.json trên máy chủ!',
    };
  } catch {
    return {
      ok: false,
      message: 'Không kết nối được API máy chủ (/api/ui-layouts).',
    };
  }
}

function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export interface PushGithubLayoutsOptions {
  token: string;
  owner?: string;
  repo?: string;
  branch?: string;
  path?: string;
  file: UiLayoutsFile;
}

export interface PushGithubLayoutsResult {
  ok: boolean;
  commitUrl?: string;
  message: string;
}

export async function pushDefaultLayoutsToGithub({
  token,
  owner = 'lev24197',
  repo = 'vinhyeuly',
  branch = 'main',
  path = 'apps/web/src/config/defaultLayouts.json',
  file,
}: PushGithubLayoutsOptions): Promise<PushGithubLayoutsResult> {
  const cleanToken = typeof token === 'string' ? token.trim() : '';
  if (!cleanToken) {
    return {
      ok: false,
      message: 'Hãy nhập GitHub Personal Access Token (quyền Contents: Read & Write).',
    };
  }

  const safeFile = sanitizeLayoutsFile(file);
  if (!safeFile) {
    return {
      ok: false,
      message: 'Dữ liệu bố cục giao diện không hợp lệ để đẩy lên GitHub.',
    };
  }

  const cleanOwner = typeof owner === 'string' ? owner.trim() : '';
  const cleanRepo = typeof repo === 'string' ? repo.trim() : '';
  const cleanBranch = typeof branch === 'string' ? branch.trim() : '';
  const cleanPath = typeof path === 'string' ? path.trim().replace(/^\/+/, '') : '';
  if (
    !cleanOwner ||
    !cleanRepo ||
    !cleanBranch ||
    !cleanPath ||
    cleanPath.split('/').some((seg) => !seg || seg === '.' || seg === '..')
  ) {
    return {
      ok: false,
      message: 'Đường dẫn repository hoặc tệp GitHub không hợp lệ.',
    };
  }

  if (typeof fetch !== 'function') {
    return {
      ok: false,
      message: 'Môi trường hiện tại không hỗ trợ gửi yêu cầu tới GitHub API.',
    };
  }

  const encodedPath = cleanPath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(cleanOwner)}/${encodeURIComponent(cleanRepo)}/contents/${encodedPath}`;

  const authHeaders: Record<string, string> = {
    Authorization: `Bearer ${cleanToken}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };

  try {
    // 1. Read existing file SHA on target branch (if present)
    let existingSha: string | undefined;
    const getRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(cleanBranch)}`, {
      method: 'GET',
      headers: authHeaders,
    });

    if (getRes.ok) {
      const meta = (await getRes.json()) as { sha?: string };
      if (typeof meta?.sha === 'string') {
        existingSha = meta.sha;
      }
    } else if (getRes.status === 401 || getRes.status === 403) {
      return {
        ok: false,
        message: 'Token GitHub không hợp lệ hoặc thiếu quyền ghi Contents vào repository.',
      };
    } else if (getRes.status !== 404) {
      return {
        ok: false,
        message: `Không đọc được tệp trên GitHub (HTTP ${getRes.status}).`,
      };
    }

    // 2. Commit updated JSON directly via GitHub Contents API
    const prettyJson = `${JSON.stringify({ ...safeFile, updatedAt: Date.now() }, null, 2)}\n`;
    const bodyPayload: Record<string, unknown> = {
      message: 'chore(ui): update global default mobile layouts from HUD Studio',
      content: utf8ToBase64(prettyJson),
      branch: cleanBranch,
    };
    if (existingSha) {
      bodyPayload.sha = existingSha;
    }

    const putRes = await fetch(apiUrl, {
      method: 'PUT',
      headers: {
        ...authHeaders,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(bodyPayload),
    });

    const putJson = (await putRes.json().catch(() => null)) as {
      message?: string;
      commit?: { html_url?: string; sha?: string };
    } | null;

    if (!putRes.ok) {
      return {
        ok: false,
        message: putJson?.message
          ? `GitHub từ chối commit: ${putJson.message}`
          : `Đẩy lên GitHub thất bại (HTTP ${putRes.status}).`,
      };
    }

    const shortSha = putJson?.commit?.sha ? ` (${putJson.commit.sha.slice(0, 7)})` : '';
    return {
      ok: true,
      commitUrl: putJson?.commit?.html_url,
      message: `Đã đẩy bố cục mặc định lên GitHub${shortSha}! GitHub Actions sẽ tự cập nhật web sau ~1 phút.`,
    };
  } catch {
    return {
      ok: false,
      message: 'Lỗi kết nối mạng khi gửi commit lên GitHub API.',
    };
  }
}
