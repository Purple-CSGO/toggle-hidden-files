import * as vscode from "vscode";
import {
  ExcludeSnapshot,
  readExcludeSnapshot,
  resolveTargetValue,
  setAllBooleanExcludeValues
} from "./excludeSettings";

const CONTEXT_HIDDEN = "toggleHiddenFiles.isHidden";
const CONTEXT_MODE = "toggleHiddenFiles.mode";
const STATUS_BAR_PRIORITY = 100;
const OUTPUT_CHANNEL_NAME = "Toggle Hidden Files";
const SHOW_STATUS_BAR_LABEL_SETTING = "toggleHiddenFiles.showStatusBarLabel";

let writeQueue: Promise<void> = Promise.resolve();

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  const outputChannel = vscode.window.createOutputChannel(OUTPUT_CHANNEL_NAME);
  const statusBarItem = vscode.window.createStatusBarItem(
    vscode.StatusBarAlignment.Left,
    STATUS_BAR_PRIORITY
  );
  statusBarItem.name = "Toggle Hidden Files";
  statusBarItem.text = "$(sync~spin) Hidden Files";
  statusBarItem.tooltip = "Loading user-level files.exclude state";
  outputChannel.appendLine(
    `[${new Date().toISOString()}] Using VS Code configuration API for user-level files.exclude`
  );
  statusBarItem.show();
  context.subscriptions.push(statusBarItem, outputChannel);

  const refreshState = async (): Promise<ExcludeSnapshot> => {
    const snapshot = await readExcludeSnapshot();
    await updateUi(snapshot, statusBarItem);
    return snapshot;
  };

  const runAction = async (action: "toggle" | "hide" | "show"): Promise<void> => {
    await enqueueWrite(async () => {
      const before = await refreshState();
      const targetValue = resolveTargetValue(action, before.mode);

      if (targetValue === null) {
        void vscode.window.showInformationMessage(
          "No boolean entries were found in the user-level files.exclude setting."
        );
        return;
      }

      const result = await setAllBooleanExcludeValues(targetValue);
      await updateUi(result, statusBarItem);

      if (result.mode === "mixed") {
        void vscode.window.showWarningMessage(
          "Some files.exclude values are still mixed after updating. Another editor instance may have changed settings at the same time."
        );
      }
    });
  };

  context.subscriptions.push(
    vscode.commands.registerCommand("toggleHiddenFiles.toggle", async () => {
      await runSafely(
        () => runAction("toggle"),
        statusBarItem,
        outputChannel,
        "toggle hidden files"
      );
    }),
    vscode.commands.registerCommand("toggleHiddenFiles.hideAll", async () => {
      await runSafely(
        () => runAction("hide"),
        statusBarItem,
        outputChannel,
        "hide excluded files"
      );
    }),
    vscode.commands.registerCommand("toggleHiddenFiles.showAll", async () => {
      await runSafely(
        () => runAction("show"),
        statusBarItem,
        outputChannel,
        "show excluded files"
      );
    }),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (
        event.affectsConfiguration("files.exclude") ||
        event.affectsConfiguration(SHOW_STATUS_BAR_LABEL_SETTING)
      ) {
        void runSafely(
          () => refreshState(),
          statusBarItem,
          outputChannel,
          "refresh hidden file state"
        );
      }
    }),
    vscode.window.onDidChangeWindowState((windowState) => {
      if (windowState.focused) {
        void runSafely(
          () => refreshState(),
          statusBarItem,
          outputChannel,
          "refresh hidden file state"
        );
      }
    })
  );

  await runSafely(
    () => refreshState(),
    statusBarItem,
    outputChannel,
    "initialize hidden file state"
  );
}

export function deactivate(): void {}

async function enqueueWrite(task: () => Promise<void>): Promise<void> {
  writeQueue = writeQueue.then(task, task);
  await writeQueue;
}

async function updateUi(
  snapshot: ExcludeSnapshot,
  statusBarItem: vscode.StatusBarItem
): Promise<void> {
  const isHidden = snapshot.mode === "hidden";
  const showStatusBarLabel = vscode.workspace
    .getConfiguration()
    .get<boolean>(SHOW_STATUS_BAR_LABEL_SETTING, false);
  await vscode.commands.executeCommand("setContext", CONTEXT_HIDDEN, isHidden);
  await vscode.commands.executeCommand("setContext", CONTEXT_MODE, snapshot.mode);

  const boolCount = snapshot.boolEntries.length;
  const icon = isHidden ? "$(eye)" : "$(eye-closed)";
  const command = isHidden ? "toggleHiddenFiles.showAll" : "toggleHiddenFiles.hideAll";

  statusBarItem.command = command;

  if (snapshot.mode === "empty") {
    statusBarItem.text = showStatusBarLabel ? "$(warning) Hidden Files" : "$(warning)";
    statusBarItem.tooltip =
      "No boolean entries were found in the user-level files.exclude setting.";
    statusBarItem.backgroundColor = new vscode.ThemeColor(
      "statusBarItem.warningBackground"
    );
    return;
  }

  statusBarItem.backgroundColor = undefined;

  if (snapshot.mode === "mixed") {
    statusBarItem.text = showStatusBarLabel ? `${icon} Hidden Files` : icon;
    statusBarItem.tooltip =
      `files.exclude is mixed across ${boolCount} boolean entr${boolCount === 1 ? "y" : "ies"}. Click to hide them all.`;
    return;
  }

  const stateLabel = isHidden ? "Hidden" : "Shown";
  const actionLabel = isHidden ? "show" : "hide";
  statusBarItem.text = showStatusBarLabel ? `${icon} ${stateLabel}` : icon;
  statusBarItem.tooltip =
    `${boolCount} boolean entr${boolCount === 1 ? "y is" : "ies are"} currently ${stateLabel.toLowerCase()}. Click to ${actionLabel} excluded files.`;
}

async function runSafely<T>(
  operation: () => Promise<T>,
  statusBarItem: vscode.StatusBarItem,
  outputChannel: vscode.OutputChannel,
  actionLabel: string
): Promise<T | undefined> {
  try {
    return await operation();
  } catch (error) {
    outputChannel.appendLine(
      `[${new Date().toISOString()}] Failed to ${actionLabel}: ${toErrorMessage(error)}`
    );
    if (error instanceof Error && error.stack) {
      outputChannel.appendLine(error.stack);
    }
    showErrorState(statusBarItem, error);
    const message = toErrorMessage(error);
    void vscode.window.showErrorMessage(
      `Toggle Hidden Files could not ${actionLabel}: ${message}`
    );
    return undefined;
  }
}

function showErrorState(
  statusBarItem: vscode.StatusBarItem,
  error: unknown
): void {
  statusBarItem.command = undefined;
  statusBarItem.text = "$(error) Hidden Files";
  statusBarItem.tooltip = `Toggle Hidden Files error: ${toErrorMessage(error)}`;
  statusBarItem.backgroundColor = new vscode.ThemeColor(
    "statusBarItem.errorBackground"
  );
}

function toErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }

  return String(error);
}
