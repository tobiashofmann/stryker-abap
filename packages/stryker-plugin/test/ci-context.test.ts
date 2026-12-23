// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { detectCiContext } from '@abap/stryker-plugin';

describe('detectCiContext', () => {
  it('finds nothing outside a CI server', () => {
    expect(detectCiContext({})).toBeUndefined();
    expect(detectCiContext({ GITHUB_ACTION: '', GITLAB_CI: '' })).toBeUndefined();
  });

  describe('GitHub Actions (as Stryker)', () => {
    const github = { GITHUB_ACTION: 'run', GITHUB_REPOSITORY: 'org/repo' };

    it('takes the repository and the branch', () => {
      expect(detectCiContext({ ...github, GITHUB_REF: 'refs/heads/feat/x' })).toEqual({
        provider: 'GitHub Actions',
        project: 'github.com/org/repo',
        version: 'feat/x',
      });
    });

    it('names a pull request PR-<number> and keeps a tag', () => {
      expect(detectCiContext({ ...github, GITHUB_REF: 'refs/pull/42/merge' })?.version).toBe('PR-42');
      expect(detectCiContext({ ...github, GITHUB_REF: 'refs/tags/v1.0' })?.version).toBe('v1.0');
    });

    it('leaves out what is missing', () => {
      expect(detectCiContext({ GITHUB_ACTION: 'run' })).toEqual({ provider: 'GitHub Actions' });
    });
  });

  describe('CircleCI (as Stryker)', () => {
    const circle = { CIRCLECI: 'true', CIRCLE_PROJECT_USERNAME: 'org', CIRCLE_PROJECT_REPONAME: 'repo' };

    it('takes the host from an SSH or HTTPS URL', () => {
      expect(
        detectCiContext({ ...circle, CIRCLE_REPOSITORY_URL: 'git@github.com:org/repo.git', CIRCLE_BRANCH: 'main' }),
      ).toEqual({ provider: 'CircleCI', project: 'github.com/org/repo', version: 'main' });
      expect(detectCiContext({ ...circle, CIRCLE_REPOSITORY_URL: 'https://bitbucket.org/org/repo' })?.project).toBe(
        'bitbucket.org/org/repo',
      );
    });

    it('prefers the PR number, then branch, then tag', () => {
      const url = { ...circle, CIRCLE_REPOSITORY_URL: 'https://github.com/org/repo' };
      expect(detectCiContext({ ...url, CIRCLE_PR_NUMBER: '7', CIRCLE_BRANCH: 'x' })?.version).toBe('7');
      expect(detectCiContext({ ...url, CIRCLE_PR_NUMBER: '', CIRCLE_BRANCH: 'x' })?.version).toBe('x');
      expect(detectCiContext({ ...url, CIRCLE_TAG: 'v2' })?.version).toBe('v2');
    });

    it('has no project without the repository URL', () => {
      expect(detectCiContext(circle)).toEqual({ provider: 'CircleCI' });
    });
  });

  describe('Travis CI (as Stryker)', () => {
    it('takes the slug and the PR branch before the branch', () => {
      const travis = { HAS_JOSH_K_SEAL_OF_APPROVAL: 'true', TRAVIS_REPO_SLUG: 'org/repo', TRAVIS_BRANCH: 'main' };
      expect(detectCiContext(travis)).toEqual({
        provider: 'Travis CI',
        project: 'github.com/org/repo',
        version: 'main',
      });
      expect(detectCiContext({ ...travis, TRAVIS_PULL_REQUEST_BRANCH: 'feat' })?.version).toBe('feat');
    });
  });

  describe('GitLab CI', () => {
    const gitlab = { GITLAB_CI: 'true', CI_SERVER_HOST: 'gitlab.com', CI_PROJECT_PATH: 'group/sub/repo' };

    it('takes host and project path, and the branch', () => {
      expect(detectCiContext({ ...gitlab, CI_COMMIT_BRANCH: 'main', CI_COMMIT_REF_NAME: 'main' })).toEqual({
        provider: 'GitLab CI',
        project: 'gitlab.com/group/sub/repo',
        version: 'main',
      });
    });

    it('names a merge request MR-<iid>, a tag by its name, else the ref name', () => {
      expect(detectCiContext({ ...gitlab, CI_MERGE_REQUEST_IID: '12', CI_COMMIT_REF_NAME: 'feat' })?.version).toBe(
        'MR-12',
      );
      expect(detectCiContext({ ...gitlab, CI_COMMIT_TAG: 'v3', CI_COMMIT_REF_NAME: 'v3' })?.version).toBe('v3');
      expect(detectCiContext({ ...gitlab, CI_COMMIT_REF_NAME: 'detached' })?.version).toBe('detached');
    });

    it('works on a self-hosted GitLab', () => {
      expect(detectCiContext({ ...gitlab, CI_SERVER_HOST: 'git.example.com' })?.project).toBe(
        'git.example.com/group/sub/repo',
      );
    });
  });

  it('checks the servers in Stryker order: Travis, CircleCI, GitHub Actions, then GitLab', () => {
    expect(detectCiContext({ GITHUB_ACTION: 'x', GITLAB_CI: 'true' })?.provider).toBe('GitHub Actions');
    expect(detectCiContext({ CIRCLECI: 'true', GITHUB_ACTION: 'x' })?.provider).toBe('CircleCI');
    expect(detectCiContext({ HAS_JOSH_K_SEAL_OF_APPROVAL: 'true', CIRCLECI: 'true' })?.provider).toBe('Travis CI');
  });
});
