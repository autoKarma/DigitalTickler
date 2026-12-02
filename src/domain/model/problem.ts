/**
 * Validation results. Validators return a list of problems instead of a boolean, so the
 * UI can say exactly what is missing. Codes are stable identifiers; wording lives in the UI.
 */
export interface Problem<Code extends string = string> {
  code: Code;
  /** The field the problem is about (for highlighting it in a form). */
  field: string;
}

export function problem<Code extends string>(code: Code, field: string): Problem<Code> {
  return { code, field };
}

const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/** `#rgb` or `#rrggbb`. */
export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOR.test(value);
}

/** True for strings that contain something other than whitespace. */
export function isFilled(text: string): boolean {
  return text.trim().length > 0;
}

export function hasDuplicates(values: readonly unknown[]): boolean {
  return new Set(values).size !== values.length;
}

export function isWholeNumberAtLeast(value: number, min: number): boolean {
  return Number.isInteger(value) && value >= min;
}
