import * as vscode from "vscode";
import {
  applyBooleanTarget,
  deriveMode,
  ExcludeSnapshot,
  ExcludeValue,
  getBooleanEntries,
  isPlainObject
} from "./excludeHelpers";

export type { ExcludeSnapshot, ExcludeValue } from "./excludeHelpers";
export {
  applyBooleanTarget,
  deriveMode,
  getBooleanEntries,
  isPlainObject,
  resolveTargetValue
} from "./excludeHelpers";

export async function setAllBooleanExcludeValues(targetValue: boolean): Promise<ExcludeSnapshot> {
  const config = vscode.workspace.getConfiguration();
  const globalExclude = getGlobalExcludeValue(config);
  const boolEntries = getBooleanEntries(globalExclude);

  if (boolEntries.length === 0) {
    return {
      mode: "empty",
      boolEntries: []
    };
  }

  const nextExclude = applyBooleanTarget(globalExclude, targetValue);
  await config.update("files.exclude", nextExclude, vscode.ConfigurationTarget.Global);

  return readExcludeSnapshot();
}

export async function readExcludeSnapshot(): Promise<ExcludeSnapshot> {
  const config = vscode.workspace.getConfiguration();
  const globalExclude = getGlobalExcludeValue(config);
  const boolEntries = getBooleanEntries(globalExclude);

  return {
    mode: deriveMode(boolEntries),
    boolEntries
  };
}

export function getGlobalExcludeValue(
  config: vscode.WorkspaceConfiguration
): Record<string, ExcludeValue> {
  const inspected = config.inspect<Record<string, ExcludeValue>>("files.exclude");
  const globalExclude = inspected?.globalValue;

  if (!isPlainObject(globalExclude)) {
    return {};
  }

  return { ...globalExclude };
}
