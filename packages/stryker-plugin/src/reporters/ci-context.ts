// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

/** Project and version for the Stryker dashboard, as far as the CI server tells them. */
export interface CiContext {
  /** CI server, for the log, e.g. `GitHub Actions` */
  readonly provider: string;
  /** e.g. `github.com/org/repo`, `gitlab.com/group/sub/repo` */
  readonly project?: string;
  /** Branch or tag; for pull requests `PR-<n>` (GitHub Actions), `<n>` (CircleCI), `MR-<iid>` (GitLab) */
  readonly version?: string;
}

type Env = Readonly<Record<string, string | undefined>>;

/**
 * Detects project and version on GitHub Actions, CircleCI and Travis CI as Stryker's `dashboard` reporter does
 * (`@stryker-mutator/core` 10.1.1, `reporters/ci`), and also on GitLab CI. `undefined` outside these CI servers.
 */
export function detectCiContext(env: Env = process.env): CiContext | undefined {
  if (filled(env['HAS_JOSH_K_SEAL_OF_APPROVAL'])) {
    return travis(env);
  }
  if (filled(env['CIRCLECI'])) {
    return circle(env);
  }
  if (filled(env['GITHUB_ACTION'])) {
    return githubActions(env);
  }
  if (filled(env['GITLAB_CI'])) {
    return gitlab(env);
  }
  return undefined;
}

function githubActions(env: Env): CiContext {
  const repository = filled(env['GITHUB_REPOSITORY']);
  // "refs/heads/feat/x", "refs/tags/v1", "refs/pull/42/merge"
  const [, type, ...name] = (filled(env['GITHUB_REF']) ?? '').split('/');
  const version = type === 'pull' ? `PR-${name[0]}` : filled(name.join('/'));
  return context('GitHub Actions', repository && `github.com/${repository}`, version);
}

function circle(env: Env): CiContext {
  const url = filled(env['CIRCLE_REPOSITORY_URL']);
  const user = filled(env['CIRCLE_PROJECT_USERNAME']);
  const repo = filled(env['CIRCLE_PROJECT_REPONAME']);
  // "git@github.com:org/repo.git" or "https://github.com/org/repo"
  const host = url?.startsWith('git@') ? url.slice(4).split(':')[0] : url?.split('//')[1]?.split('/')[0];
  const project = host && user && repo ? `${host}/${user}/${repo}` : undefined;
  // As Stryker: the PR number as it is, without "PR-"
  const version = filled(env['CIRCLE_PR_NUMBER']) ?? filled(env['CIRCLE_BRANCH']) ?? filled(env['CIRCLE_TAG']);
  return context('CircleCI', project, version);
}

function travis(env: Env): CiContext {
  const slug = filled(env['TRAVIS_REPO_SLUG']);
  const version = filled(env['TRAVIS_PULL_REQUEST_BRANCH']) ?? filled(env['TRAVIS_BRANCH']);
  return context('Travis CI', slug && `github.com/${slug}`, version);
}

/** https://docs.gitlab.com/ci/variables/predefined_variables/ */
function gitlab(env: Env): CiContext {
  const host = filled(env['CI_SERVER_HOST']);
  const path = filled(env['CI_PROJECT_PATH']);
  const mergeRequest = filled(env['CI_MERGE_REQUEST_IID']);
  const version =
    (mergeRequest && `MR-${mergeRequest}`) ??
    filled(env['CI_COMMIT_BRANCH']) ??
    filled(env['CI_COMMIT_TAG']) ??
    filled(env['CI_COMMIT_REF_NAME']);
  return context('GitLab CI', host && path ? `${host}/${path}` : undefined, version);
}

function context(provider: string, project: string | undefined, version: string | undefined): CiContext {
  return {
    provider,
    ...(project === undefined ? {} : { project }),
    ...(version === undefined ? {} : { version }),
  };
}

function filled(value: string | undefined): string | undefined {
  return value === undefined || value === '' ? undefined : value;
}
