// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

export { DEFAULT_OUT_DIR, isMutated, prepare, type PrepareOptions, type PrepareResult } from './prepare.js';
export { CACHE_FILE, type StageTiming } from './prepare-cache.js';
export { DEFAULT_INCREMENTAL_FILE, pruneIncrementalReport } from './incremental.js';
export { MARKER_PREFIX, postprocess, switchId, type PostprocessResult, type SwitchPoint } from './postprocess.js';
export {
  objectLabel,
  transpile,
  transpileIssues,
  transpilerCli,
  type SkippedObject,
  type TranspileOptions,
  type TranspileSetup,
} from './transpile.js';
export type { SkippedTest } from './transpile-config.js';
export { OWNER_FILE, claimWorkDir, type WorkDirCheck } from './work-dir.js';
export { collectTests } from './test-list.js';
export { downport, type DownportOptions } from './downport.js';
export { OPEN_ABAP_COMMIT, OPEN_ABAP_URL, ensureOpenAbap, type OpenAbapOptions } from './open-abap.js';
export {
  DEFAULT_LCOV_FILE,
  checkHtmlDir,
  lineCoverage,
  toLcov,
  type FileLineCoverage,
  type LineCoverageOptions,
  type LineCoverageResult,
} from './coverage.js';
export { changesSince, parseDiff } from './git-changes.js';
export { decodeMappings, decodeVlq, type Mapping } from './source-map.js';
