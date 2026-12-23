// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { AbapReporter, DEFAULT_JSON_FILE, type AbapReport } from './abap-reporter.js';

/** `abap-json`: the ABAP report as JSON (mutation-testing-report-schema), file `abapJsonReporter.fileName`. */
export class AbapJsonReporter extends AbapReporter {
  protected override outputFile(): string {
    return path.resolve(this.options.abapJsonReporter?.fileName ?? DEFAULT_JSON_FILE);
  }

  protected async report({ report }: AbapReport): Promise<void> {
    const file = this.outputFile();
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, JSON.stringify(report, null, 2) + '\n');
    this.log.info(`ABAP report (JSON): ${pathToFileURL(file).href}`);
  }
}
