// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { fileURLToPath } from 'node:url';

/** Folder with the abapGit sources of ZCL_STRYKER_ABAP (absolute path). */
export const ABAP_LIB_DIR: string = fileURLToPath(new URL('../abap/', import.meta.url));

/** Name of the switch point class. */
export const SWITCH_CLASS = 'ZCL_STRYKER_ABAP';

/** Name of the switch point method; always returns `abap_true`. */
export const SWITCH_METHOD = 'ORIGINAL';
