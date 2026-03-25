export type HiddenMode = "hidden" | "visible" | "mixed" | "empty";

export type ExcludeValue = boolean | { [key: string]: unknown };

export type ExcludeSnapshot = {
  mode: HiddenMode;
  boolEntries: Array<[string, boolean]>;
};

export function resolveTargetValue(
  action: "toggle" | "hide" | "show",
  mode: HiddenMode
): boolean | null {
  if (mode === "empty") {
    return null;
  }

  if (action === "hide") {
    return true;
  }

  if (action === "show") {
    return false;
  }

  return mode === "hidden" ? false : true;
}

export function deriveMode(boolEntries: Array<[string, boolean]>): HiddenMode {
  if (boolEntries.length === 0) {
    return "empty";
  }

  const allTrue = boolEntries.every(([, value]) => value === true);
  const allFalse = boolEntries.every(([, value]) => value === false);

  if (allTrue) {
    return "hidden";
  }

  if (allFalse) {
    return "visible";
  }

  return "mixed";
}

export function getBooleanEntries(
  exclude: Record<string, ExcludeValue>
): Array<[string, boolean]> {
  return Object.entries(exclude).filter(
    (entry): entry is [string, boolean] => typeof entry[1] === "boolean"
  );
}

export function applyBooleanTarget(
  exclude: Record<string, ExcludeValue>,
  targetValue: boolean
): Record<string, ExcludeValue> {
  const nextExclude: Record<string, ExcludeValue> = { ...exclude };

  for (const [key] of getBooleanEntries(exclude)) {
    nextExclude[key] = targetValue;
  }

  return nextExclude;
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
