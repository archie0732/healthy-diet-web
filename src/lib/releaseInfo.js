/* global __APP_VERSION__, __APP_COMMIT_SHA__, __APP_COMMIT_REF__, __APP_COMMIT_MESSAGE__, __APP_BUILD_TIME__, __APP_GITHUB_REPO__ */

const readDefine = (value, fallback = '') => (typeof value === 'string' && value ? value : fallback);

export const getBuildInfo = () => ({
  version: readDefine(typeof __APP_VERSION__ === 'undefined' ? '' : __APP_VERSION__, '0.0.0'),
  commitSha: readDefine(typeof __APP_COMMIT_SHA__ === 'undefined' ? '' : __APP_COMMIT_SHA__),
  commitRef: readDefine(typeof __APP_COMMIT_REF__ === 'undefined' ? '' : __APP_COMMIT_REF__),
  commitMessage: readDefine(typeof __APP_COMMIT_MESSAGE__ === 'undefined' ? '' : __APP_COMMIT_MESSAGE__),
  buildTime: readDefine(typeof __APP_BUILD_TIME__ === 'undefined' ? '' : __APP_BUILD_TIME__),
  repo: readDefine(
    typeof __APP_GITHUB_REPO__ === 'undefined' ? '' : __APP_GITHUB_REPO__,
    'archie0732/healthy-diet-web',
  ),
});

export const shortSha = (sha = '') => (typeof sha === 'string' ? sha.slice(0, 7) : '');

/** GitHub commit messages are "subject\n\nbody"; the list only shows the subject. */
export const splitCommitMessage = (message = '') => {
  const safe = typeof message === 'string' ? message : '';
  const [subject, ...rest] = safe.split('\n');
  return {
    subject: (subject || '').trim(),
    body: rest.join('\n').trim(),
  };
};

const AVATAR_FALLBACK = 'https://avatars.githubusercontent.com/u/0?v=4';

/**
 * GitHub returns two authors: `commit.author` (what git recorded) and `author`
 * (the matched GitHub account, null when the email matches no account).
 * Name and date come from git, avatar and profile link from the account.
 */
export const normalizeCommit = (raw = {}) => {
  const gitAuthor = raw?.commit?.author || {};
  const account = raw?.author || null;
  const { subject, body } = splitCommitMessage(raw?.commit?.message);
  const sha = typeof raw?.sha === 'string' ? raw.sha : '';

  return {
    sha,
    shortSha: shortSha(sha),
    subject: subject || '(no commit message)',
    body,
    authorName: gitAuthor.name || account?.login || 'Unknown',
    authorLogin: account?.login || '',
    authorAvatar: account?.avatar_url || AVATAR_FALLBACK,
    authorUrl: account?.html_url || '',
    date: gitAuthor.date || raw?.commit?.committer?.date || '',
    url: raw?.html_url || (sha ? `https://github.com/commits/${sha}` : ''),
    verified: Boolean(raw?.commit?.verification?.verified),
  };
};

export const normalizeCommits = (payload) =>
  (Array.isArray(payload) ? payload : []).map(normalizeCommit).filter((commit) => commit.sha);

/** Groups commits by local calendar day so the page can show date headers. */
export const groupCommitsByDay = (commits = []) => {
  const groups = new Map();

  (Array.isArray(commits) ? commits : []).forEach((commit) => {
    const parsed = commit.date ? new Date(commit.date) : null;
    const key =
      parsed && !Number.isNaN(parsed.getTime())
        ? `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`
        : 'unknown';

    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(commit);
  });

  return Array.from(groups.entries()).map(([day, items]) => ({ day, commits: items }));
};

export const summarizeContributors = (commits = []) => {
  const byAuthor = new Map();

  (Array.isArray(commits) ? commits : []).forEach((commit) => {
    const key = commit.authorLogin || commit.authorName;
    if (!key) return;

    const current = byAuthor.get(key);
    if (current) {
      current.count += 1;
      return;
    }

    byAuthor.set(key, {
      key,
      name: commit.authorName,
      login: commit.authorLogin,
      avatar: commit.authorAvatar,
      url: commit.authorUrl,
      count: 1,
    });
  });

  return Array.from(byAuthor.values()).sort((a, b) => b.count - a.count);
};

export const formatCommitDate = (value, { locale = 'zh-TW' } = {}) => {
  if (!value) return '';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';

  return parsed.toLocaleString(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const buildCommitsUrl = (repo, { perPage = 30, branch = '' } = {}) => {
  const params = new URLSearchParams({ per_page: String(perPage) });
  if (branch) params.set('sha', branch);
  return `https://api.github.com/repos/${repo}/commits?${params.toString()}`;
};

export const buildReleaseUrl = (repo) => `https://api.github.com/repos/${repo}/releases/latest`;

/**
 * Unauthenticated GitHub API allows 60 requests/hour per IP, so a failure here
 * is expected rather than exceptional: surface the reset time instead of a raw 403.
 */
export const describeGitHubError = (status, headers, { isEn = false } = {}) => {
  const remaining = headers?.get?.('x-ratelimit-remaining');
  const reset = headers?.get?.('x-ratelimit-reset');

  if ((status === 403 || status === 429) && remaining === '0') {
    const resetAt = reset ? new Date(Number(reset) * 1000) : null;
    const at = resetAt && !Number.isNaN(resetAt.getTime()) ? formatCommitDate(resetAt.toISOString()) : '';
    return isEn
      ? `GitHub API rate limit reached (60 requests/hour without a token).${at ? ` Try again after ${at}.` : ''}`
      : `已達 GitHub API 流量上限（未帶 token 時每小時 60 次）。${at ? `請於 ${at} 之後再試。` : ''}`;
  }

  if (status === 404) {
    return isEn ? 'Repository not found or not public.' : '找不到這個 repository，或它不是公開的。';
  }

  return isEn ? `GitHub API request failed (HTTP ${status}).` : `GitHub API 請求失敗（HTTP ${status}）。`;
};

const CACHE_PREFIX = 'releaseInfo:';
const CACHE_TTL_MS = 5 * 60 * 1000;

const readCache = (key) => {
  try {
    const raw = sessionStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || Date.now() - parsed.at > CACHE_TTL_MS) return null;
    return parsed.data;
  } catch {
    return null;
  }
};

const writeCache = (key, data) => {
  try {
    sessionStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ at: Date.now(), data }));
  } catch {
    /* sessionStorage can be full or blocked; caching is best-effort. */
  }
};

const githubGet = async (url, { isEn = false, cacheKey = '' } = {}) => {
  if (cacheKey) {
    const cached = readCache(cacheKey);
    if (cached) return cached;
  }

  const response = await fetch(url, {
    headers: { Accept: 'application/vnd.github+json' },
  });

  if (!response.ok) {
    const error = new Error(describeGitHubError(response.status, response.headers, { isEn }));
    error.status = response.status;
    throw error;
  }

  const data = await response.json();
  if (cacheKey) writeCache(cacheKey, data);
  return data;
};

export const fetchRepoCommits = async (repo, { perPage = 30, branch = '', isEn = false } = {}) =>
  normalizeCommits(
    await githubGet(buildCommitsUrl(repo, { perPage, branch }), {
      isEn,
      cacheKey: `commits:${repo}:${branch}:${perPage}`,
    }),
  );

export const fetchLatestRelease = async (repo, { isEn = false } = {}) => {
  try {
    const data = await githubGet(buildReleaseUrl(repo), { isEn, cacheKey: `release:${repo}` });
    return {
      tag: data?.tag_name || '',
      name: data?.name || '',
      url: data?.html_url || '',
      publishedAt: data?.published_at || '',
    };
  } catch (error) {
    // A repo with no releases answers 404; that is not a page-level failure.
    if (error?.status === 404) return null;
    throw error;
  }
};
