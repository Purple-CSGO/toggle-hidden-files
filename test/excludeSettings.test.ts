import { describe, expect, test } from "bun:test";
import {
  applyBooleanTarget,
  deriveMode,
  getBooleanEntries,
  isPlainObject,
  resolveTargetValue
} from "../src/excludeHelpers";

describe("deriveMode", () => {
  test("returns empty when there are no boolean entries", () => {
    expect(deriveMode([])).toBe("empty");
  });

  test("returns hidden when every boolean entry is true", () => {
    expect(
      deriveMode([
        [".vscode", true],
        [".idea", true]
      ])
    ).toBe("hidden");
  });

  test("returns visible when every boolean entry is false", () => {
    expect(
      deriveMode([
        [".vscode", false],
        [".idea", false]
      ])
    ).toBe("visible");
  });

  test("returns mixed when true and false both exist", () => {
    expect(
      deriveMode([
        [".vscode", true],
        [".idea", false]
      ])
    ).toBe("mixed");
  });
});

describe("resolveTargetValue", () => {
  test("toggle flips hidden to visible", () => {
    expect(resolveTargetValue("toggle", "hidden")).toBe(false);
  });

  test("toggle flips visible and mixed to hidden", () => {
    expect(resolveTargetValue("toggle", "visible")).toBe(true);
    expect(resolveTargetValue("toggle", "mixed")).toBe(true);
  });

  test("empty mode returns null", () => {
    expect(resolveTargetValue("toggle", "empty")).toBeNull();
    expect(resolveTargetValue("hide", "empty")).toBeNull();
    expect(resolveTargetValue("show", "empty")).toBeNull();
  });
});

describe("exclude helpers", () => {
  test("collects only boolean files.exclude entries", () => {
    expect(
      getBooleanEntries({
        ".vscode": true,
        ".idea": false,
        "**/node_modules": {
          when: "$(basename).js"
        }
      })
    ).toEqual([
      [".vscode", true],
      [".idea", false]
    ]);
  });

  test("applies target value without touching non-boolean entries", () => {
    expect(
      applyBooleanTarget(
        {
          ".vscode": true,
          ".idea": false,
          "**/node_modules": {
            when: "$(basename).js"
          }
        },
        true
      )
    ).toEqual({
      ".vscode": true,
      ".idea": true,
      "**/node_modules": {
        when: "$(basename).js"
      }
    });
  });

  test("recognizes plain objects only", () => {
    expect(isPlainObject({})).toBe(true);
    expect(isPlainObject([])).toBe(false);
    expect(isPlainObject(null)).toBe(false);
  });
});
