// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { cpSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** The skills for AI coding assistants that come with `@abap/stryker-cli` (folder `skills` of the package). */
export const SKILLS_DIR = fileURLToPath(new URL('../skills/', import.meta.url));

/** Default target, relative to the project: where Claude Code finds project skills. */
export const DEFAULT_SKILL_TARGET = '.claude/skills';

export function bundledSkills(dir = SKILLS_DIR): string[] {
  return existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true })
        .filter((e) => e.isDirectory() && existsSync(path.join(dir, e.name, 'SKILL.md')))
        .map((e) => e.name)
        .sort()
    : [];
}

export interface InstallSkillInput {
  readonly projectDir: string;
  /** Skill names; default all bundled skills */
  readonly names?: readonly string[];
  /** Target folder, relative to the project; default {@link DEFAULT_SKILL_TARGET} */
  readonly target?: string;
  /** Overwrite a skill folder that exists */
  readonly force?: boolean;
  readonly skillsDir?: string;
}

/** `stryker-abap install-skill`: copies bundled skills into the project. Returns the folders written. */
export function installSkills(input: InstallSkillInput): string[] {
  const skillsDir = input.skillsDir ?? SKILLS_DIR;
  const available = bundledSkills(skillsDir);
  const names = input.names === undefined || input.names.length === 0 ? available : input.names;
  const unknown = names.filter((n) => !available.includes(n));
  if (unknown.length > 0) {
    throw new Error(`Unknown skill(s): ${unknown.join(', ')}; available: ${available.join(', ')}`);
  }
  const targets = names.map((n) => path.resolve(input.projectDir, input.target ?? DEFAULT_SKILL_TARGET, n));
  const existing = targets.filter((t) => existsSync(t));
  if (existing.length > 0 && input.force !== true) {
    throw new Error(
      `${existing.map((t) => path.relative(input.projectDir, t)).join(', ')} exists already; --force overwrites it`,
    );
  }
  names.forEach((n, i) => cpSync(path.join(skillsDir, n), targets[i]!, { recursive: true, force: true }));
  return targets.map((t) => path.relative(input.projectDir, t));
}
