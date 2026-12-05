import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildCommitsUrl,
  describeGitHubError,
  formatCommitDate,
  getBuildInfo,
  groupCommitsByDay,
  normalizeCommit,
  normalizeCommits,
  shortSha,
  splitCommitMessage,
  summarizeContributors,
} from './releaseInfo.js';

const sampleCommit = {
  sha: 'abc1234567890defabc1234567890defabcdef12',
  html_url: 'https://github.com/archie0732/healthy-diet-web/commit/abc1234',
  commit: {
    message: '[fix] repair knowledge graph\n\nisEn was never defined.',
    author: { name: 'Arch1e', date: '2026-11-30T10:20:00Z' },
    verification: { verified: true },
  },
  author: {
    login: 'archie0732',
    avatar_url: 'https://avatars.githubusercontent.com/u/1?v=4',
    html_url: 'https://github.com/archie0732',
  },
};

test('splitCommitMessage separates subject from body', () => {
  const { subject, body } = splitCommitMessage('subject line\n\nbody line 1\nbody line 2');
  assert.equal(subject, 'subject line');
  assert.equal(body, 'body line 1\nbody line 2');

  assert.deepEqual(splitCommitMessage(''), { subject: '', body: '' });
  assert.deepEqual(splitCommitMessage(undefined), { subject: '', body: '' });
});

test('shortSha truncates to seven characters', () => {
  assert.equal(shortSha('abc1234567890'), 'abc1234');
  assert.equal(shortSha(''), '');
  assert.equal(shortSha(null), '');
});

test('normalizeCommit reads git author and GitHub account separately', () => {
  const commit = normalizeCommit(sampleCommit);

  assert.equal(commit.shortSha, 'abc1234');
  assert.equal(commit.subject, '[fix] repair knowledge graph');
  assert.equal(commit.body, 'isEn was never defined.');
  assert.equal(commit.authorName, 'Arch1e');
  assert.equal(commit.authorLogin, 'archie0732');
  assert.equal(commit.authorAvatar, 'https://avatars.githubusercontent.com/u/1?v=4');
  assert.equal(commit.verified, true);
});

test('normalizeCommit falls back when no GitHub account matches the commit email', () => {
  const commit = normalizeCommit({
    sha: 'deadbeef',
    commit: { message: 'orphan commit', author: { name: 'Local Dev', date: '2026-01-01T00:00:00Z' } },
    author: null,
  });

  assert.equal(commit.authorName, 'Local Dev');
  assert.equal(commit.authorLogin, '');
  assert.ok(commit.authorAvatar.startsWith('https://avatars.githubusercontent.com/'));
  assert.equal(commit.verified, false);
});

test('normalizeCommits drops entries without a sha and tolerates bad payloads', () => {
  assert.deepEqual(normalizeCommits(null), []);
  assert.deepEqual(normalizeCommits({}), []);
  assert.equal(normalizeCommits([sampleCommit, { commit: {} }]).length, 1);
});

test('groupCommitsByDay buckets commits by local calendar day', () => {
  const groups = groupCommitsByDay([
    { sha: 'a', date: '2026-11-30T10:00:00Z' },
    { sha: 'b', date: '2026-11-30T23:00:00Z' },
    { sha: 'c', date: '' },
  ]);

  const unknown = groups.find((group) => group.day === 'unknown');
  assert.ok(unknown, 'commits without a date land in an "unknown" bucket');
  assert.equal(unknown.commits.length, 1);
  assert.equal(groups.reduce((total, group) => total + group.commits.length, 0), 3);
});

test('summarizeContributors counts commits per author, most active first', () => {
  const people = summarizeContributors([
    { authorLogin: 'archie0732', authorName: 'Arch1e' },
    { authorLogin: 'archie0732', authorName: 'Arch1e' },
    { authorLogin: 'claude', authorName: 'Claude' },
    { authorLogin: '', authorName: '' },
  ]);

  assert.equal(people.length, 2);
  assert.equal(people[0].login, 'archie0732');
  assert.equal(people[0].count, 2);
  assert.equal(people[1].count, 1);
});

test('describeGitHubError explains an exhausted rate limit', () => {
  const headers = new Map([
    ['x-ratelimit-remaining', '0'],
    ['x-ratelimit-reset', '1800000000'],
  ]);
  headers.get = Map.prototype.get.bind(headers);

  const message = describeGitHubError(403, headers, { isEn: true });
  assert.match(message, /rate limit/i);

  assert.match(describeGitHubError(404, headers, { isEn: true }), /not found/i);
  assert.match(describeGitHubError(500, headers, { isEn: true }), /HTTP 500/);
});

test('buildCommitsUrl encodes paging and branch', () => {
  assert.equal(
    buildCommitsUrl('archie0732/healthy-diet-web', { perPage: 10 }),
    'https://api.github.com/repos/archie0732/healthy-diet-web/commits?per_page=10',
  );
  assert.match(buildCommitsUrl('a/b', { perPage: 5, branch: 'main' }), /sha=main/);
});

test('formatCommitDate ignores unparsable input', () => {
  assert.equal(formatCommitDate(''), '');
  assert.equal(formatCommitDate('not-a-date'), '');
  assert.ok(formatCommitDate('2026-11-30T10:20:00Z').length > 0);
});

test('getBuildInfo returns safe defaults when the build defines are absent', () => {
  const info = getBuildInfo();
  assert.equal(typeof info.version, 'string');
  assert.equal(typeof info.repo, 'string');
  assert.ok(info.repo.includes('/'));
});
