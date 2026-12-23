// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { TEST_LIST_FILE, readTestList, testIdOf, type TestClass } from '@abap/stryker-engine';
import { INSTRUMENTER_CONSTANTS, type InstrumenterContext, type StrykerOptions } from '@stryker-mutator/api/core';
import type { Logger } from '@stryker-mutator/api/logging';
import { commonTokens, tokens } from '@stryker-mutator/api/plugin';
import {
  DryRunStatus,
  TestStatus,
  determineHitLimitReached,
  toMutantRunResult,
  type DryRunOptions,
  type DryRunResult,
  type MutantRunOptions,
  type MutantRunResult,
  type TestResult,
  type TestRunner,
  type TestRunnerCapabilities,
} from '@stryker-mutator/api/test-runner';
import { failureMessage } from './failure-message.js';
import { RuntimeState, type AbapRuntime } from './runtime-state.js';

/** Options of the TestRunner in the Stryker config (`abapUnit: { … }`). */
export interface AbapUnitRunnerOptions {
  /** Output folder of `stryker-abap prepare`, relative to the project; default `.stryker-abap` */
  readonly outDir?: string;
  /**
   * Check authorizations (KI-5): `AUTHORITY-CHECK` fails unless the test grants the authorization, as on an SAP
   * system without authorizations. Default `false`: open-abap lets every `AUTHORITY-CHECK` pass
   */
  readonly authorityCheck?: boolean;
}

export interface AbapUnitStrykerOptions extends StrykerOptions {
  readonly abapUnit?: AbapUnitRunnerOptions;
}

/** A local test class, loaded: the transpiled class and its hooks. */
type LocalClass = (new () => { constructor_(): Promise<TestInstance> }) & {
  class_setup?: () => Promise<void>;
  class_teardown?: () => Promise<void>;
};

interface TestInstance {
  setup?: () => Promise<void>;
  teardown?: () => Promise<void>;
  FRIENDS_ACCESS_INSTANCE: Record<string, unknown> & { SUPER?: Record<string, unknown> };
}

interface RunSettings {
  /** Stop after the first failed test (Stryker's default, unless `disableBail`) */
  readonly bail: boolean;
  /** Only these test ids; all when undefined */
  readonly filter?: ReadonlySet<string>;
  /** Set `currentTestId` for per-test coverage */
  readonly trackTests: boolean;
}

/**
 * TestRunner `abap-unit`: runs the transpiled ABAP Unit tests of the mutated objects one by one, in this
 * process. Order per local test class, as in ABAP Unit and the transpiler's own runner:
 * `class_setup` → (`setup` → method → `teardown`)* → `class_teardown`.
 *
 * Mutants are switched with `activeMutant` of the instrumenter. The transpiled code is loaded with `import` once and
 * cannot be unloaded, so the runner cannot reload its environment: for static mutants (hit while loading, e.g. in a
 * class constructor) Stryker starts a new worker, and the runner loads the code with the mutant already active.
 * What a run changes in static attributes, global data and the database is put back before the next one
 * ({@link RuntimeState}), so mutants do not influence each other.
 */
export class AbapUnitTestRunner implements TestRunner {
  static readonly inject = tokens(commonTokens.options, commonTokens.logger);

  private readonly outDir: string;
  private classes: readonly TestClass[] = [];
  private loaded: Promise<RuntimeState> | undefined;
  /** Whether tests ran since loading or the last restore */
  private used = false;
  private readonly warned = new Set<string>();

  constructor(
    private readonly options: AbapUnitStrykerOptions,
    private readonly logger: Logger,
  ) {
    this.outDir = path.resolve(options.abapUnit?.outDir ?? '.stryker-abap');
  }

  capabilities(): TestRunnerCapabilities {
    return { reloadEnvironment: false };
  }

  async init(): Promise<void> {
    const list = await readTestList(path.join(this.outDir, TEST_LIST_FILE));
    this.classes = list.classes;
    const count = this.classes.reduce((n, c) => n + c.methods.length, 0);
    this.logger.debug(`abap-unit: ${count} test methods in ${this.classes.length} local test classes`);
  }

  async dryRun(options: DryRunOptions): Promise<DryRunResult> {
    const ns = this.namespace();
    ns.mutantCoverage = { static: {}, perTest: {} };
    try {
      await this.load();
      const tests = await this.run({ bail: false, trackTests: options.coverageAnalysis === 'perTest' });
      return {
        status: DryRunStatus.Complete,
        tests,
        ...(options.coverageAnalysis === 'off' || ns.mutantCoverage === undefined
          ? {}
          : { mutantCoverage: ns.mutantCoverage }),
      };
    } catch (error) {
      return { status: DryRunStatus.Error, errorMessage: describeError(error) };
    }
  }

  async mutantRun(options: MutantRunOptions): Promise<MutantRunResult> {
    const ns = this.namespace();
    resetMutantState(ns);
    if (options.hitLimit !== undefined) {
      ns.hitLimit = options.hitLimit;
      ns.hitCount = 0;
    }
    try {
      if (options.mutantActivation === 'static') {
        ns.activeMutant = options.activeMutant.id;
        await this.load();
      } else {
        await this.load();
        ns.activeMutant = options.activeMutant.id;
      }
      const tests = await this.run({
        bail: !options.disableBail,
        trackTests: false,
        ...(options.testFilter === undefined ? {} : { filter: new Set(options.testFilter) }),
      });
      const timeout = determineHitLimitReached(ns.hitCount, ns.hitLimit);
      return toMutantRunResult(timeout ?? { status: DryRunStatus.Complete, tests }, options.disableBail);
    } catch (error) {
      return toMutantRunResult({ status: DryRunStatus.Error, errorMessage: describeError(error) });
    } finally {
      resetMutantState(ns);
    }
  }

  /**
   * Loads runtime and transpiled code once: `init.mjs` sets up `abap`, imports all modules and runs the setup.
   * Later calls restore the state after loading.
   */
  private async load(): Promise<void> {
    this.loaded ??= (async () => {
      await import(pathToFileURL(path.join(this.outDir, 'output', 'init.mjs')).href);
      // init.mjs does not import the test classes; their static attributes (counters of test doubles) are state too
      for (const testClass of this.classes) {
        await import(this.moduleUrl(testClass));
      }
      if (this.options.abapUnit?.authorityCheck === true) {
        await restrictAuthorizations();
      }
      return RuntimeState.capture((globalThis as { abap?: AbapRuntime }).abap ?? {}, (message) =>
        this.warnOnce(message),
      );
    })();
    const state = await this.loaded;
    if (this.used) {
      await state.restore();
    }
    this.used = true;
  }

  private async run(settings: RunSettings): Promise<TestResult[]> {
    const ns = this.namespace();
    const results: TestResult[] = [];
    for (const testClass of this.classes) {
      const methods = testClass.methods.filter((m) => settings.filter?.has(testIdOf(testClass, m)) ?? true);
      if (methods.length === 0) {
        continue;
      }
      const module = (await import(this.moduleUrl(testClass))) as Record<string, LocalClass | undefined>;
      const localClass = module[testClass.localClass];
      if (localClass === undefined) {
        throw new Error(`${testClass.file} has no export ${testClass.localClass}`);
      }
      const staticBefore = { ...ns.mutantCoverage?.static };
      const failedSetup = await attempt(() => localClass.class_setup?.());
      // Hits in class_setup belong to the tests of this class, not to all tests (static): otherwise Stryker would run
      // every test for such a mutant, in a new worker each time, because the runner cannot reload
      const setupHits = settings.trackTests ? takeNewHits(ns, staticBefore) : {};
      for (const method of methods) {
        const id = testIdOf(testClass, method);
        const start = performance.now();
        if (settings.trackTests) {
          ns.currentTestId = id;
        }
        const failure =
          failedSetup === undefined ? await runTest(localClass, method) : `class_setup failed: ${failedSetup}`;
        delete ns.currentTestId;
        const timeSpentMs = performance.now() - start;
        if (settings.trackTests) {
          addHits(ns, id, setupHits);
        }
        const base = { id, name: id, timeSpentMs, fileName: path.join(this.outDir, testClass.file) };
        results.push(
          failure === undefined
            ? { ...base, status: TestStatus.Success }
            : { ...base, status: TestStatus.Failed, failureMessage: failure },
        );
        if (failure !== undefined && settings.bail) {
          break;
        }
      }
      const failedTeardown = await attempt(() => localClass.class_teardown?.());
      if (failedTeardown !== undefined) {
        this.logger.warn(
          `abap-unit: class_teardown of ${testClass.objectName} ${testClass.localClass} failed: ${failedTeardown}`,
        );
      }
      if (settings.bail && results.some((r) => r.status === TestStatus.Failed)) {
        break;
      }
    }
    return results;
  }

  private moduleUrl(testClass: TestClass): string {
    return pathToFileURL(path.join(this.outDir, testClass.file)).href;
  }

  private warnOnce(message: string): void {
    if (!this.warned.has(message)) {
      this.warned.add(message);
      this.logger.warn(`abap-unit: ${message}`);
    }
  }

  private namespace(): InstrumenterContext {
    const global = globalThis as unknown as Record<string, InstrumenterContext | undefined>;
    return (global[INSTRUMENTER_CONSTANTS.NAMESPACE] ??= {});
  }
}

/** Removes the hits added to the static coverage since `before` and returns them. */
function takeNewHits(ns: InstrumenterContext, before: Readonly<Record<string, number>>): Record<string, number> {
  const current = ns.mutantCoverage?.static ?? {};
  const added: Record<string, number> = {};
  for (const [mutant, hits] of Object.entries(current)) {
    const extra = hits - (before[mutant] ?? 0);
    if (extra > 0) {
      added[mutant] = extra;
      if (before[mutant] === undefined) {
        delete current[mutant];
      } else {
        current[mutant] = before[mutant];
      }
    }
  }
  return added;
}

function addHits(ns: InstrumenterContext, testId: string, hits: Readonly<Record<string, number>>): void {
  if (Object.keys(hits).length === 0) {
    return;
  }
  ns.mutantCoverage ??= { static: {}, perTest: {} };
  const own = (ns.mutantCoverage.perTest[testId] ??= {});
  for (const [mutant, count] of Object.entries(hits)) {
    own[mutant] = (own[mutant] ?? 0) + count;
  }
}

function resetMutantState(ns: InstrumenterContext): void {
  delete ns.activeMutant;
  delete ns.hitLimit;
  delete ns.hitCount;
}

/** Runs one test method with `setup` and `teardown`; returns the failure message, `undefined` if it passed. */
async function runTest(localClass: LocalClass, method: string): Promise<string | undefined> {
  let test: TestInstance | undefined;
  let failure: string | undefined;
  try {
    test = await new localClass().constructor_();
    await callHook(test, 'setup');
    const run = test.FRIENDS_ACCESS_INSTANCE[method];
    if (typeof run !== 'function') {
      throw new Error(`test method ${method} not found`);
    }
    await (run as () => Promise<void>).call(test.FRIENDS_ACCESS_INSTANCE);
  } catch (error) {
    failure = await failureMessage(error);
  }
  if (test !== undefined) {
    const failedTeardown = await attempt(() => callHook(test, 'teardown'));
    failure ??= failedTeardown === undefined ? undefined : `teardown failed: ${failedTeardown}`;
  }
  return failure;
}

/** `setup`/`teardown` as the transpiler's runner calls them: own, via friends access, and of the super class. */
async function callHook(test: TestInstance, name: 'setup' | 'teardown'): Promise<void> {
  const friends = test.FRIENDS_ACCESS_INSTANCE;
  const owners: (Record<string, unknown> | undefined)[] = [
    test as unknown as Record<string, unknown>,
    friends,
    friends.SUPER,
  ];
  for (const owner of owners) {
    const hook = owner?.[name];
    if (typeof hook === 'function') {
      await (hook as () => Promise<void>).call(owner);
    }
  }
}

/** Runs `action`; returns its failure message, `undefined` if it succeeded. */
async function attempt(action: () => Promise<void> | undefined): Promise<string | undefined> {
  try {
    await action();
    return undefined;
  } catch (error) {
    return failureMessage(error);
  }
}

/**
 * Restricts the authority test double of open-abap to an empty set of authorizations (KI-5), through
 * the public API `cl_aunit_authority_check=>get_controller( )->restrict_authorizations_to( … )`.
 */
async function restrictAuthorizations(): Promise<void> {
  const abap = (globalThis as { abap?: { Classes: Record<string, AuthorityCheckClass | undefined> } }).abap;
  const auth = abap?.Classes.CL_AUNIT_AUTHORITY_CHECK;
  if (auth === undefined) {
    throw new Error('abapUnit.authorityCheck needs CL_AUNIT_AUTHORITY_CHECK of open-abap');
  }
  const controller = await auth.get_controller({});
  const objectSet = await auth.create_auth_object_set({});
  await controller.get().if_aunit_auth_check_controller$restrict_authorizations_to({ auth_objset: objectSet });
}

interface AuthorityCheckClass {
  get_controller(input: object): Promise<{
    get(): {
      if_aunit_auth_check_controller$restrict_authorizations_to(input: { auth_objset: unknown }): Promise<void>;
    };
  }>;
  create_auth_object_set(input: object): Promise<unknown>;
}

function describeError(error: unknown): string {
  return error instanceof Error ? (error.stack ?? `${error.name}: ${error.message}`) : String(error);
}
