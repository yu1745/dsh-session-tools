import {
  noWorkspaceRemoteInfo
} from "./chunk-ME3EQORQ.js";
import {
  groupIndependentWorkspaces,
  isIndependentWorkspace
} from "./chunk-W67ZYAQI.js";

// src/no-workspace-client.ts
import React, { useEffect, useState, useSyncExternalStore } from "react";
var moveCopy = {
  zh: {
    menu: "\u79FB\u81F3\u9879\u76EE\u2026",
    busy: "\u4F1A\u8BDD\u6B63\u5728\u8FD0\u884C\uFF0C\u7ED3\u675F\u540E\u624D\u80FD\u8FC1\u79FB",
    title: "\u79FB\u81F3\u9879\u76EE",
    description: "\u53EA\u6539\u53D8\u4F1A\u8BDD\u6302\u9760\u7684\u5DE5\u7A0B\uFF0C\u4E0D\u79FB\u52A8\u6587\u4EF6\uFF0C\u4E5F\u4E0D\u6539\u53D8\u5F53\u524D\u5DE5\u4F5C\u76EE\u5F55\u3002",
    empty: "\u6CA1\u6709\u53EF\u8FC1\u79FB\u5230\u7684\u5DE5\u7A0B",
    cancel: "\u53D6\u6D88",
    moving: "\u6B63\u5728\u8FC1\u79FB\u2026",
    failed: "\u8FC1\u79FB\u5931\u8D25\uFF1A{message}"
  },
  en: {
    menu: "Move to project\u2026",
    busy: "The session is running; move it after it becomes idle",
    title: "Move to project",
    description: "Only changes which project the session belongs to. Files and the working directory stay unchanged.",
    empty: "No projects available",
    cancel: "Cancel",
    moving: "Moving\u2026",
    failed: "Move failed: {message}"
  }
};
function moveCopyForCurrentLanguage() {
  const lang = typeof document === "undefined" ? "zh" : document.documentElement?.lang ?? "";
  return lang.toLowerCase().startsWith("en") ? moveCopy.en : moveCopy.zh;
}
function sourceIndependentWorkspace(items, directory, sessionId) {
  if (directory === void 0) return void 0;
  return items.find((item) => isIndependentWorkspace(item, directory) && item.sessionIds.includes(sessionId));
}
function independentMoveTargets(items, directory) {
  if (directory === void 0) return [];
  return items.filter((item) => !isIndependentWorkspace(item, directory));
}
var moveDialogCss = `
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
function onCleanup(ctx, cleanup) {
  if (ctx.effect) ctx.effect(() => cleanup);
  else ctx.on?.("dispose", cleanup);
}
async function installNoWorkspace(ctx) {
  const mountKey = /* @__PURE__ */ Symbol.for("dsh.session-tools.independent-remote");
  const registry = globalThis;
  let mount = registry[mountKey];
  if (!mount) {
    mount = { users: /* @__PURE__ */ new Set(), owner: ctx, ready: ctx.remote.$mount(noWorkspaceRemoteInfo) };
    registry[mountKey] = mount;
    mount.ready.catch(() => {
      if (registry[mountKey] === mount) delete registry[mountKey];
    });
  }
  mount.users.add(ctx);
  onCleanup(ctx, async () => {
    mount.users.delete(ctx);
    if (mount.owner !== ctx) return;
    try {
      const dispose = await mount.ready;
      await dispose?.();
    } catch {
    }
    const next = mount.users.values().next().value;
    if (!next) {
      if (registry[mountKey] === mount) delete registry[mountKey];
      return;
    }
    mount.owner = next;
    mount.ready = next.remote.$mount(noWorkspaceRemoteInfo);
    try {
      await mount.ready;
    } catch {
      if (registry[mountKey] === mount) delete registry[mountKey];
    }
  });
  await mount.ready;
  ctx.inject(["uiWorkspace", "workspaces", "sessions", "remote.yuNoWorkspace", "slots"], function setup(ready) {
    const navigation = ready.uiWorkspace;
    const installed = /* @__PURE__ */ Symbol.for("dsh.session-tools.independent-workspaces");
    if (globalThis[installed]) {
      const waiting2 = globalThis[installed];
      const takeOver = () => setup(ready);
      waiting2.add(takeOver);
      onCleanup(ready, () => {
        waiting2.delete(takeOver);
      });
      return;
    }
    const waiting = /* @__PURE__ */ new Set();
    globalThis[installed] = waiting;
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
    let directory;
    let disposed = false;
    let rawDepth = 0;
    let lastSource;
    let lastSelectedBlank;
    let lastProjection;
    const raw = () => originalSnapshot.call(list);
    const managed = (id) => directory !== void 0 && raw().items.some(
      (item) => item.workspaceId === id && isIndependentWorkspace(item, directory)
    );
    const snapshot = () => {
      const source = raw();
      if (rawDepth > 0 || directory === void 0) return source;
      const selectedId = navigation.selection?.getSnapshot()?.sessionId;
      const selectedBlank = selectedId !== void 0 && sessions.list.getSnapshot().byId[selectedId]?.blank ? selectedId : void 0;
      if (source !== lastSource || selectedBlank !== lastSelectedBlank) {
        lastSource = source;
        lastSelectedBlank = selectedBlank;
        lastProjection = groupIndependentWorkspaces(source, directory, selectedBlank);
      }
      return lastProjection;
    };
    list.getSnapshot = snapshot;
    function withRaw(action) {
      rawDepth++;
      try {
        return action();
      } finally {
        rawDepth--;
      }
    }
    function waitForWorkspace(id) {
      if (raw().items.some((item) => item.workspaceId === id)) return Promise.resolve();
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          unsubscribe();
          reject(new Error("\u65B0\u5DE5\u4F5C\u533A\u540C\u6B65\u8D85\u65F6"));
        }, 1e4);
        const unsubscribe = list.subscribe(() => {
          if (!raw().items.some((item) => item.workspaceId === id)) return;
          clearTimeout(timeout);
          unsubscribe();
          resolve();
        });
      });
    }
    async function createAndOpen(options, beforeOpen, asOpen = false) {
      try {
        const result = await remoteApi.create();
        if (!result.ok) throw new Error(result.error.message);
        const id = result.value.workspaceId;
        await waitForWorkspace(id);
        if (disposed) return;
        if (asOpen) await withRaw(() => originalOpen.call(navigation, id, beforeOpen, options));
        else withRaw(() => originalStart.call(navigation, id, options));
      } catch (error) {
        if (!disposed) window.alert(`\u65E0\u6CD5\u521B\u5EFA\u72EC\u7ACB\u5BF9\u8BDD\u76EE\u5F55\uFF1A${error instanceof Error ? error.message : String(error)}`);
      }
    }
    navigation.startSession = function(workspaceId, options) {
      if (rawDepth > 0 || workspaceId !== void 0 && !managed(workspaceId)) return originalStart.call(navigation, workspaceId, options);
      void createAndOpen(options);
    };
    navigation.openWorkspace = function(workspaceId, beforeOpen, options) {
      if (rawDepth > 0 || !managed(workspaceId)) return originalOpen.call(navigation, workspaceId, beforeOpen, options);
      return createAndOpen(options, beforeOpen, true);
    };
    workspaces.rename = function(id, title) {
      if (managed(id)) return Promise.reject(new Error("\u72EC\u7ACB\u5BF9\u8BDD\u5206\u7EC4\u4E0D\u80FD\u91CD\u547D\u540D\uFF1B\u5176\u4E0B\u7684\u5404\u4F1A\u8BDD\u76EE\u5F55\u4ECD\u72EC\u7ACB\u4FDD\u7559\u3002"));
      return originalRename.call(workspaces, id, title);
    };
    workspaces.delete = function(id) {
      if (managed(id)) return Promise.reject(new Error("\u72EC\u7ACB\u5BF9\u8BDD\u5206\u7EC4\u4E0D\u80FD\u6574\u4F53\u5220\u9664\uFF1B\u8BF7\u9010\u4E2A\u5F52\u6863\u4F1A\u8BDD\u3002"));
      return originalDelete.call(workspaces, id);
    };
    workspaces.insertSessionBefore = function(id, sessionId, beforeId) {
      if (managed(id)) return Promise.reject(new Error("\u8DE8\u72EC\u7ACB\u5BF9\u8BDD\u76EE\u5F55\u7684\u62D6\u52A8\u6392\u5E8F\u6682\u4E0D\u652F\u6301\u3002"));
      return originalReorder.call(workspaces, id, sessionId, beforeId);
    };
    void remoteApi.base().then((result) => {
      if (disposed) return;
      if (!result.ok) throw new Error(result.error.message);
      directory = result.value.directory;
      list.invalidate();
    }).catch((error) => console.error("[session-tools] workspace group:", error));
    let moveTarget = null;
    const moveListeners = /* @__PURE__ */ new Set();
    const setMoveTarget = (value) => {
      moveTarget = value;
      for (const listener of moveListeners) listener();
    };
    const subscribeMoveTarget = (listener) => {
      moveListeners.add(listener);
      return () => moveListeners.delete(listener);
    };
    const ownerOf = (sessionId) => {
      return sourceIndependentWorkspace(raw().items, directory, sessionId);
    };
    const candidateProjects = () => {
      return independentMoveTargets(raw().items, directory);
    };
    function MoveMenuItem(props) {
      const [, setMenuOpen] = props.useMenuOpenState();
      useSyncExternalStore((callback) => workspaces.list.subscribe(callback), () => workspaces.list.getSnapshot());
      useSyncExternalStore((callback) => sessions.list.subscribe(callback), () => sessions.list.getSnapshot());
      const session = sessions.list.getSnapshot().byId[props.sessionId];
      if (!ownerOf(props.sessionId) || session?.blank === true) return null;
      const running = session?.running === true;
      const text = moveCopyForCurrentLanguage();
      return React.createElement("button", {
        type: "button",
        role: "menuitem",
        disabled: running,
        title: running ? text.busy : void 0,
        onClick: () => {
          if (running) return;
          setMenuOpen(false);
          setMoveTarget({ sessionId: props.sessionId });
        }
      }, text.menu);
    }
    function MoveDialog() {
      const current = useSyncExternalStore(subscribeMoveTarget, () => moveTarget);
      useSyncExternalStore((callback) => workspaces.list.subscribe(callback), () => workspaces.list.getSnapshot());
      const [busy, setBusy] = useState(false);
      const [error, setError] = useState("");
      useEffect(() => {
        setBusy(false);
        setError("");
      }, [current?.sessionId]);
      useEffect(() => {
        if (!current) return;
        const onKeyDown = (event) => {
          if (event.key === "Escape" && !busy) setMoveTarget(null);
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
      }, [current, busy]);
      if (!current) return null;
      const text = moveCopyForCurrentLanguage();
      const targets = candidateProjects();
      const close = () => {
        if (!busy) setMoveTarget(null);
      };
      const choose = async (workspaceId) => {
        if (busy) return;
        setBusy(true);
        setError("");
        try {
          const result = await remoteApi.moveSession(current.sessionId, workspaceId);
          if (!result?.ok) throw new Error(result?.error?.message ?? "Move failed");
          setMoveTarget(null);
        } catch (failure) {
          setError(text.failed.replace("{message}", String(failure?.message ?? failure)));
        } finally {
          setBusy(false);
        }
      };
      return React.createElement("div", {
        className: "yu-move-overlay",
        onClick: (event) => {
          if (event.target === event.currentTarget) close();
        }
      }, React.createElement(
        "div",
        {
          className: "yu-move-panel",
          role: "dialog",
          "aria-modal": true,
          "aria-labelledby": "yu-move-title"
        },
        React.createElement("style", null, moveDialogCss),
        React.createElement("div", { className: "yu-move-title", id: "yu-move-title" }, text.title),
        React.createElement("div", { className: "yu-move-desc" }, text.description),
        targets.length === 0 ? React.createElement("div", { className: "yu-move-empty" }, text.empty) : React.createElement("div", { className: "yu-move-list" }, targets.map((target) => React.createElement(
          "button",
          {
            key: target.workspaceId,
            type: "button",
            className: "yu-move-item",
            disabled: busy,
            onClick: () => {
              void choose(target.workspaceId);
            }
          },
          React.createElement("span", { className: "yu-move-item-title" }, target.title || target.path),
          React.createElement("span", { className: "yu-move-item-path" }, target.path)
        ))),
        error ? React.createElement("div", { className: "yu-move-error", role: "alert" }, error) : null,
        React.createElement(
          "div",
          { className: "yu-move-actions" },
          React.createElement("button", { type: "button", className: "yu-move-button", disabled: busy, onClick: close }, busy ? text.moving : text.cancel)
        )
      ));
    }
    if (ready.slots) {
      ready.slots.inject("sidebar.workspaces.session.menu.item", () => ready.slots.register({
        name: "sidebar.workspaces.session.menu.item",
        id: "yu-move-session",
        order: 270
      }, MoveMenuItem));
      ready.slots.inject("shell.overlay", () => ready.slots.register({
        name: "shell.overlay",
        id: "yu-move-session-dialog",
        order: 500
      }, MoveDialog));
    }
    onCleanup(ready, () => {
      disposed = true;
      moveListeners.clear();
      delete globalThis[installed];
      if (navigation.startSession !== originalStart) navigation.startSession = originalStart;
      if (navigation.openWorkspace !== originalOpen) navigation.openWorkspace = originalOpen;
      if (list.getSnapshot === snapshot) list.getSnapshot = originalSnapshot;
      if (workspaces.rename !== originalRename) workspaces.rename = originalRename;
      if (workspaces.delete !== originalDelete) workspaces.delete = originalDelete;
      if (workspaces.insertSessionBefore !== originalReorder) workspaces.insertSessionBefore = originalReorder;
      list.invalidate();
      queueMicrotask(() => {
        for (const takeOver of waiting) takeOver();
      });
    });
  });
}
export {
  independentMoveTargets,
  installNoWorkspace,
  sourceIndependentWorkspace
};
