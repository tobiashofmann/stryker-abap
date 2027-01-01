# Release

The six packages `@abap/stryker-*` and `stryker-abap`, which only starts the command of `@abap/stryker-cli`, are versioned with [Changesets](https://github.com/changesets/changesets) and published together: they form a fixed group (`fixed` in `.changeset/config.json`) and always share the same version.

## Access

`.changeset/config.json` sets `"access": "public"`: everyone can install the published packages. Without this setting, npm would publish packages with a scope such as `@abap` as restricted, visible only to members of the organisation.

## Process

1. **Describe the change:** whoever changes something that affects users creates a file in `.changeset/` with `npm run changeset` (packages, `patch`/`minor`/`major`, one sentence for the changelog) and commits it with the change. Because of the fixed group, the version of all packages goes up, even if only one is named.
2. **Version pull request:** the job `version` in the workflow `.github/workflows/release.yml` runs on every push to `main`, checks everything (`npm run ci`) and opens or updates the pull request "Version packages". In it, `npm run version-packages` has raised the versions in the `package.json` files and internal dependencies, written `CHANGELOG.md` per package, deleted the changeset files and updated `package-lock.json`. This job cannot publish anything: it has neither `id-token` nor an npm token.
3. **Merge:** the maintainer reviews and merges the version pull request.
4. **Publish, by hand:** Actions → "Release" → "Run workflow" on `main` starts the job `publish` in the GitHub environment `npm-publish`. It stops while changeset files are still open (version pull request not merged), installs without install scripts (`npm ci --ignore-scripts`), builds, tests, and runs `npm run release` (`npm run build`, then `changeset publish`): every package whose version is not on npm yet is published and tagged (`@abap/stryker-cli@<version>` and so on). Then the job creates the tag `v<version>` and a GitHub release with the changelog entries of this version from all packages, without the updated dependencies (`scripts/release-notes.mjs`); with this tag, `npx skills add tobiashofmann/stryker-abap@v<version>` installs the skill as of the release ([`ai-skills.md`](ai-skills.md)).

A push to `main` never publishes anything; only the manually started job `publish` has the rights to. The actions are pinned to commit SHAs (version as a comment).

## Prerequisites

- **npm login, preferably trusted publishing (OIDC):** on npmjs.com, for each package under "Settings → Trusted publishing", add GitHub Actions with the repository `tobiashofmann/stryker-abap`, the workflow `release.yml` and the environment `npm-publish`. The job `publish` has `id-token: write` for this and installs npm 12.2.2 (trusted publishing needs npm 11.5.1 or later); no token is needed then. `repository.url` in the `package.json` files must match the repository exactly (it does). A newly added trusted publisher expires if nothing is published within two days. The setting exists per package; a new package has to exist on npm first, so its first version is published by hand (below).
- **Fallback: secret `NPM_TOKEN`** with a granular npm access token (write access to `@abap/*`). Classic tokens ("Automation") no longer exist since November 2025; as announced, npm wants to end direct publishing with granular tokens that bypass two-factor authentication by 2027-02-28. So prefer trusted publishing.
- **GitHub:** Settings → Actions → General → "Allow GitHub Actions to create and approve pull requests", so the workflow can open the version pull request. Settings → Environments → create `npm-publish` with "Required reviewers" (the maintainer) and only `main` as allowed branch; store the secret `NPM_TOKEN` there instead of in the repository, if used.

## Check locally

```sh
npx changeset status --verbose   # which packages go to which version
npm pack --dry-run -w @abap/stryker-cli   # content of a package (dist, README, LICENSE, NOTICE, CHANGELOG)
```

Every package contains `README.md`, `LICENSE`, `NOTICE` and, after the first `version-packages`, `CHANGELOG.md`; a test checks licence, author and repository fields of all packages. `stryker-abap --version` shows the version of `@abap/stryker-cli`.

## Versions

Under SemVer, a `0.x` version marks an API that is not stable yet: a new function, new mutators (they can lower a project's score) or an incompatible change raise the minor version (`0.2.0`), fixes the patch version (`0.1.1`). `1.0.0` follows when options, mutator names and file formats have been stable for a while. The root `package.json` has no version, because it is never published; the version of the project is the tag `v<version>`.

Without GitHub Actions, a version can also be published from a fresh clone, with an npm account that may write to `@abap`:

```sh
npm login
git clone https://github.com/tobiashofmann/stryker-abap.git stryker-release
cd stryker-release
npm ci
npm run build
npm test
npm run release
```

npm processes new packages for a few minutes before they can be installed; meanwhile it shows a placeholder.
