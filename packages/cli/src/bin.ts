#!/usr/bin/env node
// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { createProgram } from './cli.js';
import { errorText } from './error-text.js';

try {
  await createProgram().parseAsync(process.argv);
} catch (error) {
  process.stderr.write(errorText(error));
  process.exit(1);
}
