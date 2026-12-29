import React, { useEffect, useState, useSyncExternalStore } from "react";
import { noWorkspaceRemoteInfo } from "./no-workspace-remote.js";
import { groupIndependentWorkspaces, isIndependentWorkspace } from "./no-workspace-group.js";

const moveCopy = {
  zh: {
    menu: "移至项目…",
    busy: "会话正在运行，结束后才能迁移",
    title: "移至项目",
    description: "只改变会话挂靠的工程，不移动文件，也不改变当前工作目录。",
    empty: "没有可迁移到的工程",
    cancel: "取消",
    moving: "正在迁移…",
    failed: "迁移失败：{message}",
  },
  en: {
    menu: "Move to project…",
    busy: "The session is running; move it after it becomes idle",
    title: "Move to project",
    description: "Only changes which project the session belongs to. Files and the working directory stay unchanged.",
    empty: "No projects available",
    cancel: "Cancel",
    moving: "Moving…",
    failed: "Move failed: {message}",
  },
};

function moveCopyForCurrentLanguage() {
  const lang = typeof document === "undefined" ? "zh" : document.documentElement?.lang ?? "";
  return lang.toLowerCase().startsWith("en") ? moveCopy.en : moveCopy.zh;
}

/** The independent workspace that accounts one session, if any. */
export function sourceIndependentWorkspace(items: readonly any[], directory: string | undefined, sessionId: string) {
  if (directory === undefined) return undefined;
  return items.find((item: any) => isIndependentWorkspace(item, directory) && item.sessionIds.includes(sessionId));
}

/** Ordinary projects a session may be moved to; the independent group is not a target. */
export function independentMoveTargets(items: readonly any[], directory: string | undefined) {
  if (directory === undefined) return [];
  return items.filter((item: any) => !isIndependentWorkspace(item, directory));
}

const moveDialogCss = `
  .yu-move-overlay{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(0,0,0,.32)}
  .yu-move-panel{width:min(440px,100%);max-height:min(70vh,560px);display:flex;flex-direction:column;box-sizing:border-box;padding:20px;border-radius:14px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);box-shadow:0 12px 40px rgba(0,0,0,.24);font-family:inherit}
  .yu-move-title{font-size:16px;font-weight:500;line-height:24px}
  .yu-move-desc{margin-top:4px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
  .yu-move-list{margin-top:14px;display:flex;flex-direction:column;gap:4px;overflow:auto;min-height:0}
  .yu-move-item{display:flex;flex-direction:column;align-items:flex-start;gap:2px;width:100%;padding:9px 10px;border:0;border-radius:8px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}
  .yu-move-item:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2)}
  .yu-move-item:focus-visible,.yu-move-button:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
  .yu-move-item:disabled,.yu-move-button:disabled{cursor:default;opacity:.5}
  .yu-move-item-title{font-size:14px;line-height:20px}
  .yu-move-item-path{max-width:100%;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
  .yu-move-empty{margin-top:14px;font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary)}
  .yu-move-error{margin-top:10px;font-size:12px;line-height:18px;color:var(--dsw-alias-state-error-primary);overflow-wrap:anywhere}
  .yu-move-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:16px}
  .yu-move-button{border:0;border-radius:8px;padding:7px 12px;background:transparent;color:inherit;font:inherit;font-size:13px;line-height:20px;cursor:pointer}
  .yu-move-button:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2)}
`;

/** Register teardown for both modern `ctx.effect` and legacy `dispose` events. */
function onCleanup(ctx: any, cleanup: () => void | Promise<void>) {
  if (ctx.effect) ctx.effect(() => cleanup);
  else ctx.on?.("dispose", cleanup);
}

/** Fold only this extension's directories in the browser; Host workspaces remain independent. */
export async function installNoWorkspace(ctx: any) {
  // Cordis gives each plugin a different traced service wrapper. Store ownership
  // on the page, not on ctx.remote/uiWorkspace, so legacy and unified bundles share it.
  const mountKey = Symbol.for("dsh.session-tools.independent-remote");
  const registry = globalThis as any;
  let mount = registry[mountKey];
  if (!mount) {
    mount = { users: new Set<any>(), owner: ctx, ready: ctx.remote.$mount(noWorkspaceRemoteInfo) };
    registry[mountKey] = mount;
    mount.ready.catch(() => { if (registry[mountKey] === mount) delete registry[mountKey]; });
  }
  mount.users.add(ctx);
  onCleanup(ctx, async () => {
    mount.users.delete(ctx);
    if (mount.owner !== ctx) return;
    try {
      const dispose = await mount.ready;
      await dispose?.();
    } catch { /* Failed mounts already rolled back their context-owned effects. */ }
    const next = mount.users.values().next().value;
    if (!next) { if (registry[mountKey] === mount) delete registry[mountKey]; return; }
    mount.owner = next;
    mount.ready = next.remote.$mount(noWorkspaceRemoteInfo);
    try { await mount.ready; }
    catch { if (registry[mountKey] === mount) delete registry[mountKey]; }
  });
  await mount.ready;
  ctx.inject(["uiWorkspace", "workspaces", "sessions", "remote.yuNoWorkspace", "slots"], function setup(ready: any) {
    const navigation = ready.uiWorkspace;
    const installed = Symbol.for("dsh.session-tools.independent-workspaces");
    if ((globalThis as any)[installed]) {
      const waiting = (globalThis as any)[installed] as Set<() => void>;
      const takeOver = () => setup(ready);
      waiting.add(takeOver);
      onCleanup(ready, () => { waiting.delete(takeOver); });
      return;
    }
    const waiting = new Set<() => void>();
    (globalThis as any)[installed] = waiting;
    const sessions = ready.sessions;
    const remoteApi = ready.remote.yuNoWorkspace;
    const workspaces = ready.workspaces;
    const list = workspaces.list;
    const originalStart = navigation.startSession;
    const originalOpen = navigation.openWorkspace;
    const originalSnapshot = list.getSnapshot;
    const originalRename = workspaces.rename;
    const originalDelete = workspaces.delete;
    const originalReorder = workspaces.insertSessionBefore;
    let directory: string | undefined;
    let disposed = false;
    let rawDepth = 0;
    let lastSource: any;
    let lastSelectedBlank: string | undefined;
    let lastProjection: any;

    const raw = () => originalSnapshot.call(list);
    const managed = (id: string | undefined) => directory !== undefined && raw().items.some(
      (item: any) => item.workspaceId === id && isIndependentWorkspace(item, directory!),
    );
    const snapshot = () => {
      const source = raw();
      if (rawDepth > 0 || directory === undefined) return source;
      const selectedId = navigation.selection?.getSnapshot()?.sessionId;
      const selectedBlank = selectedId !== undefined && sessions.list.getSnapshot().byId[selectedId]?.blank ? selectedId : undefined;
      if (source !== lastSource || selectedBlank !== lastSelectedBlank) {
        lastSource = source;
        lastSelectedBlank = selectedBlank;
        lastProjection = groupIndependentWorkspaces(source, directory, selectedBlank);
      }
      return lastProjection;
    };
    list.getSnapshot = snapshot;
    // Only the synchronous native lookup needs the unmodified snapshot. Afterward the
    // Host operates on the real id, and the browser sees the folded group again.
    function withRaw<T>(action: () => T): T {
      rawDepth++;
      try { return action(); } finally { rawDepth--; }
    }
    function waitForWorkspace(id: string): Promise<void> {
      if (raw().items.some((item: any) => item.workspaceId === id)) return Promise.resolve();
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => { unsubscribe(); reject(new Error("新工作区同步超时")); }, 10000);
        const unsubscribe = list.subscribe(() => {
          if (!raw().items.some((item: any) => item.workspaceId === id)) return;
          clearTimeout(timeout);
          unsubscribe();
          resolve();
        });
      });
    }
    async function createAndOpen(options: any, beforeOpen?: (sessionId: string) => void, asOpen = false) {
      try {
        const result = await remoteApi.create();
        if (!result.ok) throw new Error(result.error.message);
        const id = result.value.workspaceId;
        await waitForWorkspace(id);
        if (disposed) return;
        if (asOpen) await withRaw(() => originalOpen.call(navigation, id, beforeOpen, options));
        else withRaw(() => originalStart.call(navigation, id, options));
      } catch (error) {
        if (!disposed) window.alert(`无法创建独立对话目录：${error instanceof Error ? error.message : String(error)}`);
      }
    }
    navigation.startSession = function (workspaceId?: string, options?: any) {
      if (rawDepth > 0 || workspaceId !== undefined && !managed(workspaceId)) return originalStart.call(navigation, workspaceId, options);
      void createAndOpen(options);
    };
    navigation.openWorkspace = function (workspaceId: string, beforeOpen?: (id: string) => void, options?: any) {
      if (rawDepth > 0 || !managed(workspaceId)) return originalOpen.call(navigation, workspaceId, beforeOpen, options);
      return createAndOpen(options, beforeOpen, true);
    };
    workspaces.rename = function (id: string, title: string) {
      if (managed(id)) return Promise.reject(new Error("独立对话分组不能重命名；其下的各会话目录仍独立保留。"));
      return originalRename.call(workspaces, id, title);
    };
    workspaces.delete = function (id: string) {
      if (managed(id)) return Promise.reject(new Error("独立对话分组不能整体删除；请逐个归档会话。"));
      return originalDelete.call(workspaces, id);
    };
    workspaces.insertSessionBefore = function (id: string, sessionId: string, beforeId?: string) {
      if (managed(id)) return Promise.reject(new Error("跨独立对话目录的拖动排序暂不支持。"));
      return originalReorder.call(workspaces, id, sessionId, beforeId);
    };
    void remoteApi.base().then((result: any) => {
      if (disposed) return;
      if (!result.ok) throw new Error(result.error.message);
      directory = result.value.directory;
      list.invalidate();
    }).catch((error: unknown) => console.error("[session-tools] workspace group:", error));
    let moveTarget: any = null;
    const moveListeners = new Set<() => void>();
    const setMoveTarget = (value: any) => { moveTarget = value; for (const listener of moveListeners) listener(); };
    const subscribeMoveTarget = (listener: () => void) => { moveListeners.add(listener); return () => moveListeners.delete(listener); };
    const ownerOf = (sessionId: string) => {
      return sourceIndependentWorkspace(raw().items, directory, sessionId);
    };
    const candidateProjects = () => {
      return independentMoveTargets(raw().items, directory);
    };
    function MoveMenuItem(props: any) {
      const [, setMenuOpen] = props.useMenuOpenState();
      useSyncExternalStore(callback => workspaces.list.subscribe(callback), () => workspaces.list.getSnapshot());
      useSyncExternalStore(callback => sessions.list.subscribe(callback), () => sessions.list.getSnapshot());
      const session = sessions.list.getSnapshot().byId[props.sessionId];
      if (!ownerOf(props.sessionId) || session?.blank === true) return null;
      const running = session?.running === true;
      const text = moveCopyForCurrentLanguage();
      return React.createElement("button", {
        type: "button", role: "menuitem", disabled: running,
        title: running ? text.busy : undefined,
        onClick: () => {
          if (running) return;
          setMenuOpen(false);
          setMoveTarget({ sessionId: props.sessionId });
        },
      }, text.menu);
    }
    function MoveDialog() {
      const current = useSyncExternalStore(subscribeMoveTarget, () => moveTarget) as any;
      useSyncExternalStore(callback => workspaces.list.subscribe(callback), () => workspaces.list.getSnapshot());
      const [busy, setBusy] = useState(false);
      const [error, setError] = useState("");
      useEffect(() => { setBusy(false); setError(""); }, [current?.sessionId]);
      useEffect(() => {
        if (!current) return;
        const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape" && !busy) setMoveTarget(null); };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
      }, [current, busy]);
      if (!current) return null;
      const text = moveCopyForCurrentLanguage();
      const targets = candidateProjects();
      const close = () => { if (!busy) setMoveTarget(null); };
      const choose = async (workspaceId: string) => {
        if (busy) return;
        setBusy(true); setError("");
        try {
          const result = await remoteApi.moveSession(current.sessionId, workspaceId);
          if (!result?.ok) throw new Error(result?.error?.message ?? "Move failed");
          setMoveTarget(null);
        } catch (failure) {
          setError(text.failed.replace("{message}", String((failure as any)?.message ?? failure)));
        } finally { setBusy(false); }
      };
      return React.createElement("div", {
        className: "yu-move-overlay",
        onClick: (event: any) => { if (event.target === event.currentTarget) close(); },
      }, React.createElement("div", {
        className: "yu-move-panel", role: "dialog", "aria-modal": true, "aria-labelledby": "yu-move-title",
      },
        React.createElement("style", null, moveDialogCss),
        React.createElement("div", { className: "yu-move-title", id: "yu-move-title" }, text.title),
        React.createElement("div", { className: "yu-move-desc" }, text.description),
        targets.length === 0
          ? React.createElement("div", { className: "yu-move-empty" }, text.empty)
          : React.createElement("div", { className: "yu-move-list" }, targets.map((target: any) => React.createElement("button", {
              key: target.workspaceId, type: "button", className: "yu-move-item", disabled: busy,
              onClick: () => { void choose(target.workspaceId); },
            },
            React.createElement("span", { className: "yu-move-item-title" }, target.title || target.path),
            React.createElement("span", { className: "yu-move-item-path" }, target.path)))),
        error ? React.createElement("div", { className: "yu-move-error", role: "alert" }, error) : null,
        React.createElement("div", { className: "yu-move-actions" },
          React.createElement("button", { type: "button", className: "yu-move-button", disabled: busy, onClick: close }, busy ? text.moving : text.cancel))));
    }
    if (ready.slots) {
      ready.slots.inject("sidebar.workspaces.session.menu.item", () => ready.slots.register({
        name: "sidebar.workspaces.session.menu.item", id: "yu-move-session", order: 270,
      }, MoveMenuItem));
      ready.slots.inject("shell.overlay", () => ready.slots.register({
        name: "shell.overlay", id: "yu-move-session-dialog", order: 500,
      }, MoveDialog));
    }
    onCleanup(ready, () => {
      disposed = true;
      moveListeners.clear();
      delete (globalThis as any)[installed];
      if (navigation.startSession !== originalStart) navigation.startSession = originalStart;
      if (navigation.openWorkspace !== originalOpen) navigation.openWorkspace = originalOpen;
      if (list.getSnapshot === snapshot) list.getSnapshot = originalSnapshot;
      if (workspaces.rename !== originalRename) workspaces.rename = originalRename;
      if (workspaces.delete !== originalDelete) workspaces.delete = originalDelete;
      if (workspaces.insertSessionBefore !== originalReorder) workspaces.insertSessionBefore = originalReorder;
      list.invalidate();
      queueMicrotask(() => { for (const takeOver of waiting) takeOver(); });
    });
  });
}
