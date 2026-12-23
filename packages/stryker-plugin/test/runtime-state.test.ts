// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-return -- the runtime is used untyped, as the transpiled code does */

import { SQLiteDatabaseClient } from '@abaplint/database-sqlite';
import runtime from '@abaplint/runtime';
import { beforeEach, describe, expect, it } from 'vitest';
import { RuntimeState, type AbapRuntime } from '../src/test-runner/runtime-state.js';

/** The real runtime and database client, so an upgrade that changes their internals shows here. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- as above
let abap: any;
let warnings: string[];
const capture = () => RuntimeState.capture(abap as AbapRuntime, (message) => warnings.push(message));

beforeEach(() => {
  warnings = [];
  abap = new runtime.ABAP();
  (globalThis as { abap?: unknown }).abap = abap;
});

describe('RuntimeState: ABAP data', () => {
  it('puts static attributes back into the same objects, through references and tables', async () => {
    class zcl_x {
      mv_count = new abap.types.Integer().set(1);
      static gv = new abap.types.Integer().set(1);
      static gt = new abap.types.Table(new abap.types.Integer());
      static go = new abap.types.ABAPObject();
    }
    abap.Classes['ZCL_X'] = zcl_x;
    const instance = new zcl_x();
    zcl_x.go.set(instance);
    abap.statements.append({ source: new abap.types.Integer().set(7), target: zcl_x.gt });
    const { gv, gt } = zcl_x;
    const state = await capture();

    gv.set(5);
    instance.mv_count.set(6);
    zcl_x.go.clear();
    abap.statements.append({ source: new abap.types.Integer().set(8), target: gt });
    gt.array()[0].set(9);
    zcl_x.gv = new abap.types.Integer().set(3);
    await state.restore();

    expect(zcl_x.gv).toBe(gv);
    expect(gv.get()).toBe(1);
    expect(zcl_x.go.get()).toBe(instance);
    expect(instance.mv_count.get()).toBe(1);
    expect(gt.array().map((row: { get(): number }) => row.get())).toEqual([7]);
  });

  it('puts long hex fields back, whose bytes change in place', async () => {
    const hex = new abap.types.HexUInt8({ length: 2 });
    hex.set('0102');
    abap.strykerGlobals = [hex];
    const state = await capture();
    hex.setOffset(0, 255);
    expect(hex.get()).toBe('FF02');
    await state.restore();
    expect(hex.get()).toBe('0102');
  });

  it('puts the internal index of unique secondary keys back with the rows', async () => {
    const row = (k: number) => new abap.types.Structure({ k: new abap.types.Integer().set(k) });
    const table = new abap.types.Table(row(0), {
      withHeader: false,
      keyType: 'DEFAULT',
      primaryKey: { name: 'primary_key', type: 'STANDARD', isUnique: false, keyFields: [] },
      secondary: [{ name: 'sk', type: 'HASHED', isUnique: true, keyFields: ['K'] }],
    });
    abap.strykerGlobals = [table];
    abap.statements.insertInternal({ data: row(1), table });
    abap.statements.insertInternal({ data: row(2), table });
    const state = await capture();
    abap.statements.insertInternal({ data: row(3), table });
    await state.restore();
    expect(table.array()).toHaveLength(2);
    abap.statements.insertInternal({ data: row(3), table });
    expect(abap.builtin.sy.get().subrc.get()).toBe(0);
    expect(table.array()).toHaveLength(3);
  });

  it('puts sy, memory, the instance counter and the test double prefix back', async () => {
    const state = await capture();
    abap.builtin.sy.get().subrc.set(4);
    abap.context.userParameters.set('ZID', 'x');
    abap.dbo.schemaPrefix = 'double';
    abap.internalIdCounter = 99;
    await state.restore();
    expect(abap.builtin.sy.get().subrc.get()).toBe(0);
    expect(abap.context.userParameters.size).toBe(0);
    expect(abap.dbo.schemaPrefix).toBe('');
    expect(abap.internalIdCounter).toBe(1);
  });
});

describe('RuntimeState: database', () => {
  const rows = (client: SQLiteDatabaseClient) =>
    (client as unknown as { sqlite: { exec(sql: string): { values: unknown[][] }[] } }).sqlite
      .exec("SELECT k FROM main.'ztab'")[0]
      ?.values.flat();

  async function connected(): Promise<SQLiteDatabaseClient> {
    const client = new SQLiteDatabaseClient();
    abap.context.databaseConnections['DEFAULT'] = client;
    await client.connect();
    await client.execute([
      "CREATE TABLE 'ztab' ('k' NCHAR(1), PRIMARY KEY('k'))",
      "INSERT INTO 'ztab' VALUES ('Z'), ('B')",
    ]);
    return client;
  }
  const insert = (client: SQLiteDatabaseClient, table: string, k: string) =>
    client.insert({ table, columns: ['k'], values: [`'${k}'`] });

  it('puts the rows back, committed or not, on every restore', async () => {
    const client = await connected();
    const state = await capture();
    await insert(client, "'ztab'", 'X');
    await client.commit();
    await state.restore();
    expect(rows(client)).toEqual(['Z', 'B']);
    await insert(client, "'ztab'", 'X');
    await state.restore();
    expect(rows(client)).toEqual(['Z', 'B']);
    expect(warnings).toEqual([]);
  });

  it('detaches a test double database left behind, also with an open cursor', async () => {
    const client = await connected();
    const state = await capture();
    for (let round = 0; round < 2; round++) {
      await client.execute("ATTACH DATABASE ':memory:' AS double");
      await client.execute("CREATE TABLE double.'ztab' ('k' NCHAR(1))");
      await insert(client, "double.'ztab'", 'D');
      await insert(client, "double.'ztab'", 'E');
      const cursor = await client.openCursor({ select: 'SELECT * FROM double.ztab' });
      await cursor.fetchNextCursor(1);
      abap.context.cursors[1] = cursor;
      await state.restore();
    }
    expect(abap.context.cursors).toEqual({});
    expect(warnings).toEqual([]);
  });

  it('warns about a database it cannot reset', async () => {
    abap.context.databaseConnections['DEFAULT'] = { name: 'postgres' };
    await capture();
    expect(warnings).toEqual([expect.stringMatching(/connection DEFAULT cannot be reset .*only SQLite/)]);
  });
});
