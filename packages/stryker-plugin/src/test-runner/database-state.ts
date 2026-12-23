// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

/** What is used of `SQLiteDatabaseClient` (`@abaplint/database-sqlite`, on sql.js). */
export interface DatabaseClient {
  readonly name: 'sqlite';
  readonly sqlite: { exec(sql: string): { readonly values: unknown[][] }[] };
  inTransaction?: boolean;
  commit(): Promise<void>;
  rollback(): Promise<void>;
}

export function isDatabaseClient(value: unknown): value is DatabaseClient {
  const client = value as Partial<DatabaseClient> | null | undefined;
  return (
    typeof client === 'object' &&
    client !== null &&
    client.name === 'sqlite' &&
    typeof client.sqlite?.exec === 'function' &&
    typeof client.commit === 'function' &&
    typeof client.rollback === 'function'
  );
}

/** Attached database with a copy of each table. */
const COPY = 'stryker_abap_copy';

/**
 * The contents of a SQLite database after loading, kept as copies of the tables in a second in-memory database of the
 * same connection. Connection, settings and attached databases of the setup module stay as they are. Tables that code
 * creates, changes or drops with DDL are not covered.
 */
export class DatabaseState {
  private changes = 0;

  private constructor(
    private readonly client: DatabaseClient,
    private readonly tables: readonly string[],
    private readonly attached: ReadonlySet<string>,
  ) {}

  static async capture(client: DatabaseClient): Promise<DatabaseState> {
    await client.commit();
    const query = (sql: string) => client.sqlite.exec(sql)[0]?.values ?? [];
    const tables = query(
      "SELECT name FROM main.sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite~_%' ESCAPE '~'",
    );
    client.sqlite.exec(`ATTACH DATABASE ':memory:' AS ${COPY}`);
    const names = tables.map(([name]) => String(name));
    for (const name of names) {
      client.sqlite.exec(`CREATE TABLE ${COPY}.${quoted(name)} AS SELECT * FROM main.${quoted(name)}`);
    }
    const state = new DatabaseState(client, names, new Set(attachedDatabases(client)));
    state.changes = state.totalChanges();
    return state;
  }

  /** Puts the contents back if anything was written; `cursors` are the open cursors of the runtime, by number. */
  async restore(cursors: object | undefined): Promise<void> {
    const { client } = this;
    // An open cursor locks its database
    for (const cursor of Object.values((cursors ?? {}) as Record<string, { closeCursor?: () => Promise<void> }>)) {
      try {
        await cursor.closeCursor?.();
      } catch {
        // Already closed
      }
    }
    if (client.inTransaction === true) {
      try {
        await client.rollback();
      } catch {
        // SQLite ended the transaction itself after an error
        client.inTransaction = false;
      }
    }
    // A test double environment (cl_osql_test_environment) that a mutant kept from being destroyed
    for (const name of attachedDatabases(client).filter((n) => !this.attached.has(n))) {
      client.sqlite.exec(`DETACH DATABASE ${quoted(name)}`);
    }
    if (this.totalChanges() === this.changes) {
      return;
    }
    client.sqlite.exec('BEGIN');
    try {
      for (const name of this.tables) {
        client.sqlite.exec(
          `DELETE FROM main.${quoted(name)}; INSERT INTO main.${quoted(name)} SELECT * FROM ${COPY}.${quoted(name)}`,
        );
      }
      client.sqlite.exec('COMMIT');
    } catch (error) {
      client.sqlite.exec('ROLLBACK');
      throw error;
    }
    this.changes = this.totalChanges();
  }

  private totalChanges(): number {
    return Number(this.client.sqlite.exec('SELECT total_changes()')[0]?.values[0]?.[0]);
  }
}

function attachedDatabases(client: DatabaseClient): string[] {
  return (client.sqlite.exec('PRAGMA database_list')[0]?.values ?? []).map((row) => String(row[1]));
}

function quoted(name: string): string {
  return `"${name.replaceAll('"', '""')}"`;
}
