# Skills for coding assistants

`@abap/stryker-cli` ships skills for coding assistants (Claude Code format: a folder with `SKILL.md` and references). They live in this repository under `packages/cli/skills/` and are therefore also in the npm package. They are installed with the skills CLI [`npx skills`](https://github.com/vercel-labs/skills) from the GitHub repository or, without network access to GitHub, with `npx stryker-abap install-skill` from the installed package.

## `abap-survivor-analysis`

Assesses the mutants that survived a run and writes a report with which a developer or a coding assistant can kill them afterwards. The skill **only analyses**; it changes code and tests only when asked to afterwards.

### Install

Recommended, with [`npx skills`](https://github.com/vercel-labs/skills) from the GitHub repository:

```sh
npx skills add tobiashofmann/stryker-abap --skill abap-survivor-analysis              # project: .claude/skills (and other assistants)
npx skills add tobiashofmann/stryker-abap@v0.1.0 --skill abap-survivor-analysis       # as of a release (tag v<version>), matching the CLI version
npx skills add tobiashofmann/stryker-abap --skill abap-survivor-analysis -a claude-code -g   # Claude Code only, for all projects
npx skills check      # is there a newer version?
npx skills update     # update
```

`npx skills` records source and version in `skills-lock.json`; `npx skills install` restores the skills from it, e.g. after cloning. The skill is found via `skills.sh.json` in the root folder of the repository, which points to `packages/cli/skills`. The skills for developing stryker-abap itself (`.claude/skills/`) are marked `metadata.internal` and are not offered.

Without access to GitHub (e.g. in isolated environments), `stryker-abap install-skill` copies the skills from the installed package `@abap/stryker-cli`; their version therefore always matches the installed CLI:

```sh
npx stryker-abap install-skill            # to .claude/skills/abap-survivor-analysis
npx stryker-abap install-skill -d ai/skills
npx stryker-abap install-skill --force    # replace an existing copy, e.g. after an update
```

Without a name, `install-skill` copies all bundled skills; with names, only those. An existing target folder is overwritten only with `--force`. `npx skills update` does not know a copy made this way; renew it with `install-skill --force`.

### Input: `stryker-abap survivors`

```sh
npx stryker-abap survivors                # text
npx stryker-abap survivors --json         # for the skill
npx stryker-abap survivors --status Survived,Timeout -r ci/mutation.json
```

Reads the ABAP JSON report of the last run (`abapJsonReporter.fileName`, default `reports/mutation/mutation.json`; reporter `abap-json`, on by default) and lists the undetected mutants (`Survived`, `NoCoverage`), sorted by file and line. Per mutant: ID, status, mutator (`Group.Operator`), code unit (`ZCL_X=>RUN`), file and location, the lines before and after, and the covering tests with test file and line. Unlike `explain`, `survivors` needs no `prepare` folder, only the report, so a report from CI can be assessed too.

### Process and report

The assistant calls `survivors --json`, reads the method and the covering tests of each mutant, and decides whether there is an input for which original and mutant differ in a way a caller can see. The result goes to `reports/mutation/survivor-analysis.md`, in the user's language:

| Column | Content |
|---|---|
| Mutant | ID and change (`>` → `>=`) |
| Status | `Survived` or `NoCoverage` |
| Mutator | `Group.Operator` |
| Location | file:line and code unit |
| Tests | covering test methods (none for `NoCoverage`) |
| Killable | yes / no, equivalent / unclear |
| Fixed by | test / code / Stryker comment / to clarify |
| Hint | briefly, what to do (e.g. "check boundary case `iv_a = iv_b`") |

Then follows a section per mutant with the reasoning and, where possible, the concrete test case or code change. Equivalent mutants get either a simplification of the code (when they reveal dead or redundant code) or a comment `" Stryker disable next-line <Group.Operator>: <reason>` above the statement ([`custom-rules.md`](custom-rules.md)). Typical causes and remedies per mutator group are in the skill's `references/kill-patterns.md`.

### Tried out

On an example project with 217 mutants and 5 survivors, the analysis found 4 equivalent mutants (boundaries that do not change the result, e.g. `> 0` → `>= 0` when summing positive numbers), handled with a disable comment, and one simplification of the code (a never-read `REPLACE … WITH` replaced by `FIND ALL OCCURRENCES … MATCH COUNT`). With these measures: 0 survivors, 4 ignored, score 100 %.
