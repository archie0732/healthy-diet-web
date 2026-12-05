import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  GitBranch,
  GitCommitHorizontal,
  ExternalLink,
  LoaderCircle,
  RefreshCw,
  Tag,
  Users,
} from 'lucide-react';
import { useLanguage } from '@/i18n';
import {
  fetchLatestRelease,
  fetchRepoCommits,
  formatCommitDate,
  getBuildInfo,
  groupCommitsByDay,
  shortSha,
  summarizeContributors,
} from '@/lib/releaseInfo';

const COMMIT_COUNT = 30;

const InfoTile = ({ icon, label, value, hint }) => {
  const Icon = icon;

  return (
    <div className="rounded-[24px] border-2 border-slate-100 bg-slate-50 p-4">
      <div className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.18em] text-slate-400">
        <Icon size={14} />
        {label}
      </div>
      <p className="mt-2 break-all font-mono text-sm font-bold text-slate-800">{value || '—'}</p>
      {hint ? <p className="mt-1 text-xs font-semibold text-slate-400">{hint}</p> : null}
    </div>
  );
};

const CommitRow = ({ commit, locale }) => (
  <li className="flex items-start gap-4 rounded-[24px] border-2 border-slate-100 bg-white p-4 transition hover:border-emerald-200">
    <img
      src={commit.authorAvatar}
      alt={commit.authorName}
      loading="lazy"
      className="h-11 w-11 shrink-0 rounded-2xl border-2 border-slate-100 object-cover"
    />

    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {commit.authorUrl ? (
          <a
            href={commit.authorUrl}
            target="_blank"
            rel="noreferrer"
            className="text-sm font-black text-slate-800 hover:text-emerald-600"
          >
            {commit.authorName}
          </a>
        ) : (
          <span className="text-sm font-black text-slate-800">{commit.authorName}</span>
        )}
        {commit.authorLogin ? (
          <span className="text-xs font-bold text-slate-400">@{commit.authorLogin}</span>
        ) : null}
        <span className="text-xs font-semibold text-slate-400">
          {formatCommitDate(commit.date, { locale })}
        </span>
        {commit.verified ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-black text-emerald-600">
            <CheckCircle2 size={11} /> verified
          </span>
        ) : null}
      </div>

      <p className="mt-1 break-words text-sm font-bold text-slate-700">{commit.subject}</p>

      {commit.body ? (
        <details className="mt-2">
          <summary className="cursor-pointer text-xs font-black text-slate-400 hover:text-emerald-600">
            詳細 / details
          </summary>
          <pre className="mt-2 whitespace-pre-wrap break-words rounded-2xl bg-slate-50 p-3 text-xs font-semibold text-slate-600">
            {commit.body}
          </pre>
        </details>
      ) : null}
    </div>

    <a
      href={commit.url}
      target="_blank"
      rel="noreferrer"
      className="shrink-0 rounded-xl bg-slate-900 px-3 py-1.5 font-mono text-xs font-black text-white transition hover:bg-emerald-600"
    >
      {commit.shortSha}
    </a>
  </li>
);

const VersionView = () => {
  const { t, isEn } = useLanguage();
  const locale = isEn ? 'en-US' : 'zh-TW';
  const build = useMemo(() => getBuildInfo(), []);

  const [commits, setCommits] = useState([]);
  const [release, setRelease] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const [commitList, latestRelease] = await Promise.all([
        fetchRepoCommits(build.repo, { perPage: COMMIT_COUNT, isEn }),
        fetchLatestRelease(build.repo, { isEn }).catch(() => null),
      ]);
      setCommits(commitList);
      setRelease(latestRelease);
    } catch (err) {
      setError(err?.message || (isEn ? 'Failed to load commits.' : '無法載入 commit 記錄。'));
    } finally {
      setLoading(false);
    }
  }, [build.repo, isEn]);

  useEffect(() => {
    load();
  }, [load]);

  const contributors = useMemo(() => summarizeContributors(commits), [commits]);
  const grouped = useMemo(() => groupCommitsByDay(commits), [commits]);

  return (
    <div className="mx-auto max-w-5xl space-y-8 pb-20">
      <section className="overflow-hidden rounded-[40px] border-2 border-slate-100 bg-linear-to-br from-slate-950 via-slate-900 to-emerald-950 p-8 text-white shadow-xl sm:p-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-xs font-black uppercase tracking-[0.24em] text-emerald-200">
              <GitCommitHorizontal size={14} />
              {t('version.badge', 'Version & Changelog')}
            </span>
            <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">
              {t('version.title', isEn ? 'Version & Changes' : '版本與更新記錄')}
            </h1>
            <p className="mt-3 max-w-2xl text-sm text-slate-200">
              {t(
                'version.subtitle',
                isEn
                  ? 'The build currently served, plus the latest commits pulled live from GitHub.'
                  : '顯示目前部署的版本，以及直接從 GitHub 取得的最新 commit 記錄。',
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href={`https://github.com/${build.repo}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/10 px-4 py-2.5 text-sm font-black text-white transition hover:bg-white/20"
            >
              <ExternalLink size={16} />
              {build.repo}
            </a>
            <button
              type="button"
              onClick={load}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/10 px-4 py-2.5 text-sm font-black text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              {t('version.refresh', isEn ? 'Refresh' : '重新整理')}
            </button>
          </div>
        </div>
      </section>

      <section className="rounded-[40px] border-2 border-slate-100 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-2xl font-black text-slate-900">
          {t('version.currentTitle', isEn ? 'Current Build' : '目前版本')}
        </h2>
        <p className="mt-2 text-sm font-semibold text-slate-400">
          {t(
            'version.currentSubtitle',
            isEn
              ? 'Baked in at build time, so it reflects exactly what this page was deployed from.'
              : '這些值在 build 時寫入，代表這個頁面實際部署的來源版本。',
          )}
        </p>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <InfoTile icon={Tag} label={isEn ? 'Version' : '版本'} value={`v${build.version}`} />
          <InfoTile icon={GitBranch} label={isEn ? 'Branch' : '分支'} value={build.commitRef} />
          <InfoTile
            icon={GitCommitHorizontal}
            label="Commit"
            value={shortSha(build.commitSha)}
            hint={build.commitMessage}
          />
          <InfoTile
            icon={RefreshCw}
            label={isEn ? 'Built at' : '建置時間'}
            value={formatCommitDate(build.buildTime, { locale })}
          />
        </div>

        {release ? (
          <a
            href={release.url}
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-flex items-center gap-2 rounded-2xl border-2 border-emerald-100 bg-emerald-50 px-4 py-2.5 text-sm font-black text-emerald-700 transition hover:border-emerald-300"
          >
            <Tag size={14} />
            {isEn ? 'Latest release' : '最新 release'}: {release.tag}
            {release.publishedAt ? (
              <span className="font-semibold text-emerald-500">
                ({formatCommitDate(release.publishedAt, { locale })})
              </span>
            ) : null}
          </a>
        ) : null}
      </section>

      {contributors.length ? (
        <section className="rounded-[40px] border-2 border-slate-100 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="flex items-center gap-2 text-2xl font-black text-slate-900">
            <Users size={22} className="text-emerald-500" />
            {t('version.contributorsTitle', isEn ? 'Who changed what' : '誰做了改動')}
          </h2>
          <p className="mt-2 text-sm font-semibold text-slate-400">
            {isEn
              ? `Based on the latest ${commits.length} commits.`
              : `統計自最近 ${commits.length} 筆 commit。`}
          </p>

          <ul className="mt-6 flex flex-wrap gap-3">
            {contributors.map((person) => (
              <li key={person.key}>
                <a
                  href={person.url || `https://github.com/${build.repo}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-3 rounded-2xl border-2 border-slate-100 bg-slate-50 px-4 py-3 transition hover:border-emerald-200"
                >
                  <img
                    src={person.avatar}
                    alt={person.name}
                    loading="lazy"
                    className="h-10 w-10 rounded-xl border-2 border-white object-cover shadow-sm"
                  />
                  <div>
                    <p className="text-sm font-black text-slate-800">{person.name}</p>
                    <p className="text-xs font-bold text-slate-400">
                      {person.count} {isEn ? 'commits' : '次提交'}
                    </p>
                  </div>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="rounded-[40px] border-2 border-slate-100 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-2xl font-black text-slate-900">
          {t('version.changelogTitle', isEn ? 'Recent commits' : '最近的改動')}
        </h2>

        {loading ? (
          <div className="mt-6 flex flex-col items-center rounded-[28px] border-2 border-dashed border-slate-200 bg-slate-50 px-6 py-14 text-center">
            <LoaderCircle size={28} className="animate-spin text-emerald-500" />
            <p className="mt-4 text-sm font-black text-slate-600">
              {isEn ? 'Loading commits from GitHub...' : '正在從 GitHub 載入 commit...'}
            </p>
          </div>
        ) : null}

        {!loading && error ? (
          <div className="mt-6 rounded-[28px] border-2 border-rose-100 bg-rose-50 px-6 py-10 text-center">
            <p className="text-sm font-black text-rose-700">{error}</p>
            <button
              type="button"
              onClick={load}
              className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-slate-900 px-4 py-2.5 text-sm font-black text-white transition hover:bg-slate-700"
            >
              <RefreshCw size={14} />
              {isEn ? 'Try again' : '再試一次'}
            </button>
          </div>
        ) : null}

        {!loading && !error && !commits.length ? (
          <p className="mt-6 rounded-[28px] border-2 border-dashed border-slate-200 bg-slate-50 px-6 py-10 text-center text-sm font-bold text-slate-500">
            {isEn ? 'No commits returned.' : '沒有取得任何 commit 記錄。'}
          </p>
        ) : null}

        {!loading && !error && commits.length ? (
          <div className="mt-6 space-y-7">
            {grouped.map((group) => (
              <div key={group.day}>
                <p className="mb-3 text-xs font-black uppercase tracking-[0.2em] text-slate-400">
                  {group.day}
                </p>
                <ul className="space-y-3">
                  {group.commits.map((commit) => (
                    <CommitRow key={commit.sha} commit={commit} locale={locale} />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
};

export default VersionView;
