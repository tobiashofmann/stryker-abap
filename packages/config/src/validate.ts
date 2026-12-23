// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { editDistance } from '@abap/stryker-engine';
import { strykerValidationSchema } from '@abap/stryker-plugin';
import { Ajv, type ErrorObject } from 'ajv';

let validate: ReturnType<Ajv['compile']> | undefined;

/**
 * Checks the `abap` options against the schema Stryker validates them with, before `stryker-abap prepare` uses them.
 * Messages in Stryker's style: `Config option "abap.workDir" has the wrong type. It should be a string, but was a
 * number.` Unknown options get a suggestion (`mutator` → `mutators`).
 */
export function validateAbapOptions(abap: unknown): string[] {
  validate ??= new Ajv({ allErrors: true, verbose: true, strict: false }).compile(abapSchema());
  if (validate(abap)) {
    return [];
  }
  const errors = validate.errors ?? [];
  // oneOf (e.g. `downport: boolean | object`): one message for the option instead of one per alternative
  const oneOf = new Set(errors.filter((e) => e.keyword === 'oneOf').map((e) => e.instancePath));
  const messages = errors
    .filter((e) => e.keyword === 'oneOf' || !oneOf.has(e.instancePath))
    .map((e) => describe(e, errors));
  return [...new Set(messages)];
}

function abapSchema(): object {
  const schema = strykerValidationSchema as { properties: { abap: object } };
  return schema.properties.abap;
}

function describe(error: ErrorObject, all: readonly ErrorObject[]): string {
  const option = `abap${error.instancePath.replace(/\/(\d+)/g, '[$1]').replace(/\//g, '.')}`;
  const prefix = `Config option "${option}"`;
  const params = error.params as Record<string, unknown>;
  switch (error.keyword) {
    case 'type':
      return `${prefix} has the wrong type. It should be a ${String(params.type).split(',').join(' or ')}, but was a ${typeOf(error.data)}.`;
    case 'oneOf': {
      const alternatives = all
        .filter((e) => e.instancePath === error.instancePath && e !== error)
        .map((e) =>
          e.keyword === 'const'
            ? JSON.stringify((e.params as { allowedValue: unknown }).allowedValue)
            : String((e.params as { type?: unknown }).type),
        )
        .filter((t) => t !== 'undefined');
      return `${prefix} has the wrong type. It should be a ${[...new Set(alternatives)].join(' or ')}, but was a ${typeOf(error.data)}.`;
    }
    case 'additionalProperties': {
      const name = String(params.additionalProperty);
      const known = Object.keys((error.parentSchema as { properties?: object } | undefined)?.properties ?? {});
      const suggestion = known.find((k) => similar(k, name));
      return `${prefix} has an unknown property "${name}".${suggestion === undefined ? '' : ` Did you mean "${suggestion}"?`}`;
    }
    case 'enum':
      return `${prefix} must be one of ${(params.allowedValues as unknown[]).map((v) => JSON.stringify(v)).join(', ')}, but was ${JSON.stringify(error.data)}.`;
    case 'required':
      return `${prefix} needs the property "${String(params.missingProperty)}".`;
    default:
      return `${prefix} ${error.message ?? 'is invalid'}.`;
  }
}

function typeOf(value: unknown): string {
  return value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
}

/** Same name apart from case, a plural `s` or one changed, added or removed character. */
function similar(a: string, b: string): boolean {
  const [x, y] = [a.toLowerCase(), b.toLowerCase()];
  return x === `${y}s` || y === `${x}s` || editDistance(x, y) <= 1;
}
