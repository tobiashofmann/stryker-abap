// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

// Test setup for the transpiled fixture: Open SQL runs on SQLite (database schema and DDIC stub data from the transpiler).
import { SQLiteDatabaseClient } from '@abaplint/database-sqlite';

export async function setup(abap, schemas, insert) {
  abap.context.databaseConnections['DEFAULT'] = new SQLiteDatabaseClient();
  await abap.context.databaseConnections['DEFAULT'].connect();
  await abap.context.databaseConnections['DEFAULT'].execute(schemas.sqlite);
  await abap.context.databaseConnections['DEFAULT'].execute(insert);
}
