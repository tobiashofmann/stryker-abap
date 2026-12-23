// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

/** An ABAP value of the runtime (`abap.types.String`, `Character`, …): its content via `get()`. */
interface AbapValue {
  get(): unknown;
}

function isAbapValue(value: unknown): value is AbapValue {
  return typeof value === 'object' && value !== null && typeof (value as { get?: unknown }).get === 'function';
}

/** The text of an ABAP value, trailing blanks removed; `undefined` if it is not one or is empty. */
function textOf(value: unknown): string | undefined {
  if (!isAbapValue(value)) {
    return undefined;
  }
  const content = value.get();
  const text = typeof content === 'string' ? content.trimEnd() : String(content);
  return text === '' ? undefined : text;
}

/**
 * The failure message Stryker shows for a failed test:
 * - `cl_abap_unit_assert` raises `KERNEL_CX_ASSERT` with `msg`, `expected` and `actual` (open-abap); its JS
 *   `message` is empty.
 * - Other ABAP exceptions (`CX_SY_ZERODIVIDE`, own classes) give their class name and `get_text( )`.
 * - JS errors (a broken switch point, the hit limit of Stryker) give name and message.
 */
export async function failureMessage(error: unknown): Promise<string> {
  if (typeof error !== 'object' || error === null) {
    return String(error);
  }
  const fields = error as Record<string, unknown>;
  const message = textOf(fields.msg);
  if (message !== undefined) {
    const expected = textOf(fields.expected);
    const actual = textOf(fields.actual);
    const details = [
      ...(expected === undefined ? [] : [`expected: ${expected}`]),
      ...(actual === undefined ? [] : [`actual: ${actual}`]),
    ];
    return details.length === 0 ? message : `${message} (${details.join(', ')})`;
  }
  const className = (error as { constructor?: { name?: string } }).constructor?.name ?? 'Error';
  if (typeof fields.get_text === 'function') {
    try {
      const text = textOf(await (fields.get_text as () => Promise<unknown>).call(error));
      if (text !== undefined) {
        return `${className.toUpperCase()}: ${text}`;
      }
    } catch {
      // fall through to the class name
    }
    return className.toUpperCase();
  }
  if (error instanceof Error) {
    return `${error.name}: ${error.message}`;
  }
  return className;
}
