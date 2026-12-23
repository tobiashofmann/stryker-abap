// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';

/**
 * Line coverage: `stryker-abap coverage` runs the unit tests of the unmutated sources under
 * V8 coverage and maps the executed code back to ABAP lines (LCOV). Needs the build (npm run build).
 */

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const BIN = path.join(ROOT, 'packages/cli/dist/bin.js');

function cli(cwd: string, args: string[]): Promise<{ code: number | null; output: string }> {
  return new Promise((resolve, reject) => {
    let output = '';
    const child = spawn(process.execPath, [BIN, ...args], { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, output }));
  });
}

/** The LCOV records: file → line → hits. */
function parseLcov(text: string): Map<string, Map<number, number>> {
  const files = new Map<string, Map<number, number>>();
  let current: Map<number, number> | undefined;
  for (const line of text.split('\n')) {
    if (line.startsWith('SF:')) {
      current = new Map();
      files.set(line.slice(3), current);
    } else if (line.startsWith('DA:')) {
      const [number, count] = line.slice(3).split(',').map(Number);
      current!.set(number!, count!);
    }
  }
  return files;
}

async function coverageOf(fixture: string): Promise<{ output: string; lcov: Map<string, Map<number, number>> }> {
  const dir = path.join(ROOT, 'fixtures', fixture);
  const run = await cli(dir, ['coverage', '-o', 'reports/coverage/e2e-lcov.info']);
  expect(run.code, run.output).toBe(0);
  return {
    output: run.output,
    lcov: parseLcov(await readFile(path.join(dir, 'reports/coverage/e2e-lcov.info'), 'utf8')),
  };
}

beforeAll(() => {
  if (!existsSync(BIN)) {
    throw new Error('packages/cli/dist is missing: run npm run build');
  }
});

describe('line coverage (end to end)', () => {
  it('counts each executed line of fixtures/custom-rules, with both branches of discount', async () => {
    const { output, lcov } = await coverageOf('custom-rules');
    expect([...lcov.keys()]).toEqual(['src/zcl_logger.clas.abap', 'src/zcl_price_calculator.clas.abap']);
    const calculator = lcov.get('src/zcl_price_calculator.clas.abap')!;
    // IF iv_amount > 100 runs twice, each branch once; METHOD/ENDMETHOD/ENDIF are not executable lines
    expect(calculator.get(33)).toBe(2);
    expect(calculator.get(34)).toBe(1);
    expect(calculator.get(36)).toBe(1);
    expect(calculator.has(31)).toBe(false);
    expect(calculator.has(37)).toBe(false);
    // Comments are not executable either
    expect(calculator.has(32)).toBe(false);
    expect(output).toMatch(/All files +15\/15 lines +100\.0 %/);
  });

  it('finds exactly the lines of the NoCoverage mutants of fixtures/mutation-targets, with its authorityCheck', async () => {
    const { output, lcov } = await coverageOf('mutation-targets');
    expect(output).not.toContain('warning');
    const targets = lcov.get('src/zcl_mutation_targets.clas.abap')!;
    const notRun = [...targets].filter(([, count]) => count === 0).map(([line]) => line);
    // auth_check without authorization (1321), and the two methods no test calls (4 NoCoverage mutants)
    expect(notRun).toEqual([1321, 1339, 1343]);
    expect(targets.size).toBeGreaterThan(300);
    // HTML report next to the LCOV file: the ABAP source, exactly these three statements red
    const html = await readFile(
      path.join(ROOT, 'fixtures/mutation-targets/reports/coverage/html/zcl_mutation_targets.clas.abap.html'),
      'utf8',
    );
    expect(html.match(/title="statement not covered" >([^<]*)/g)?.map((m) => m.split('>')[1]!.trim())).toEqual([
      'rv_result = abap_true.',
      'COMMIT WORK.',
      'ROLLBACK WORK.',
    ]);
    expect(output).toContain('stryker-abap: HTML report: reports/coverage/html/index.html');
  });
});
