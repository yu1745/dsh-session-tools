import {
  noWorkspaceRemoteInfo
} from "./chunk-ME3EQORQ.js";
import {
  isIndependentWorkspace
} from "./chunk-W67ZYAQI.js";

// src/no-workspace.ts
import { TypertRemoteService } from "@deepseek-ai/dsh-typert-protocol";
import { mkdir, mkdtemp } from "node:fs/promises";
import { basename, join, resolve, isAbsolute } from "node:path";
import z from "@deepseek-ai/schemastery";
import { homedir } from "node:os";

// src/no-workspace-archive.ts
var AUTO_ARCHIVE_DAYS = [0, 1, 2, 3, 7, 14, 30, 90, 180];
var AUTO_ARCHIVE_INTERVAL = 6e4;
async function archiveIndependentSessions(ctx, directory, days, signal, now = Date.now()) {
  if (days === 0 || !AUTO_ARCHIVE_DAYS.includes(days) || signal.aborted) return;
  const registry = ctx.workspaceRegistry;
  const owned = new Set(registry.list().filter(
    (workspace) => isIndependentWorkspace({ ...workspace, workspaceId: workspace.id }, directory)
  ).flatMap((workspace) => [...workspace.sessionIds]));
  if (owned.size === 0) return;
  const { items } = await ctx.sessionController.list({}, signal);
  for (const session of items) {
    if (signal.aborted) return;
    if (!owned.has(session.sessionId) || session.running || session.blank || session.parentSessionId || session.origin === "subagent" || !Number.isFinite(session.updatedAt) || session.updatedAt > now - days * 864e5 || registry.pinnedSessionIds.includes(session.sessionId) || registry.archivedSessionIds.includes(session.sessionId)) continue;
    try {
      const lastActivity = await ctx.sessionQuery.inspectSession(session.sessionId, (log) => Math.max(log.header.createdAt, log.seq > 0 ? log.eventAt(log.seq - 1)?.time ?? Infinity : log.header.createdAt), signal);
      if (signal.aborted || !Number.isFinite(lastActivity) || lastActivity > now - days * 864e5 || registry.pinnedSessionIds.includes(session.sessionId) || registry.archivedSessionIds.includes(session.sessionId)) continue;
      await registry.archiveSession(session.sessionId);
    } catch (error) {
      if (!signal.aborted && error?.code !== "workspace/session-active")
        ctx.logger.warn("Independent session auto-archive skipped %s: %s", session.sessionId, error);
    }
  }
}
function installIndependentAutoArchive(ctx, directory, days) {
  if (days === 0) return;
  const currentDays = typeof days === "function" ? days : () => days;
  const controller = new AbortController();
  let scanning = false;
  ctx.on("dispose", () => controller.abort());
  const scan = async () => {
    if (scanning || controller.signal.aborted) return;
    scanning = true;
    try {
      await archiveIndependentSessions(ctx, directory, currentDays(), controller.signal);
    } catch (error) {
      if (!controller.signal.aborted) ctx.logger.warn("Independent session auto-archive failed: %s", error);
    } finally {
      scanning = false;
    }
  };
  ctx.interval(() => {
    void scan();
  }, AUTO_ARCHIVE_INTERVAL);
  void scan();
}

// src/no-workspace.ts
var independentWorkspaceDirectory = join(
  process.env.DSH_HOME || join(homedir(), ".dsh"),
  "extensions",
  "session-tools",
  "workspaces"
);
var name = "yu-no-workspace";
var inject = ["typert", "workspaceRegistry", "sessionController", "sessionQuery", "std:timer"];
var Config = z.object({
  directory: z.string().default(independentWorkspaceDirectory),
  autoArchiveDays: z.union(AUTO_ARCHIVE_DAYS.map((days) => z.const(days))).default(0).volatile()
});
async function createIndependentWorkspace(directory, registry) {
  await mkdir(directory, { recursive: true, mode: 448 });
  const child = await mkdtemp(join(directory, "chat-"));
  const title = `\u4E0D\u5728\u5DE5\u4F5C\u533A\u5DE5\u4F5C \xB7 ${basename(child).slice(-6)}`;
  const workspace = await registry.create(child, title);
  return { workspaceId: workspace.id };
}
var NoWorkspace = class extends TypertRemoteService {
  constructor(ctx, directory) {
    super(ctx, "yuNoWorkspace");
    this.directory = directory;
    if (!isAbsolute(directory)) throw new Error("No-workspace directory must be absolute");
    ctx.effect(() => ctx.typert.register({
      package: noWorkspaceRemoteInfo.package,
      face: "host",
      schemas: [],
      invocations: noWorkspaceRemoteInfo.descriptors,
      model: { services: [], events: [], objects: [] }
    }));
  }
  directory;
  base() {
    return { directory: this.directory };
  }
  async create() {
    return createIndependentWorkspace(this.directory, this.ctx.workspaceRegistry);
  }
  async moveSession(sessionId, targetWorkspaceId) {
    return moveIndependentSession(this.ctx, this.directory, sessionId, targetWorkspaceId);
  }
};
async function moveIndependentSession(ctx, directory, sessionId, targetWorkspaceId) {
  const registry = ctx.workspaceRegistry;
  const view = (workspace) => ({
    workspaceId: workspace.id,
    path: registry.environments.mainDirectory(workspace.defaultEnvironmentId),
    title: workspace.title,
    sessionIds: workspace.sessionIds
  });
  const source = registry.resolveBySession(sessionId);
  if (!source || !isIndependentWorkspace(view(source), directory)) {
    throw new Error("\u53EA\u80FD\u8FC1\u79FB\u300C\u4E0D\u5728\u5DE5\u4F5C\u533A\u5DE5\u4F5C\u300D\u4E0B\u7684\u4F1A\u8BDD");
  }
  const target = registry.get(targetWorkspaceId);
  if (!target) throw new Error("\u76EE\u6807\u5DE5\u7A0B\u4E0D\u5B58\u5728");
  if (isIndependentWorkspace(view(target), directory)) throw new Error("\u4E0D\u80FD\u8FC1\u79FB\u5230\u300C\u4E0D\u5728\u5DE5\u4F5C\u533A\u5DE5\u4F5C\u300D\u5206\u7EC4");
  if (target.id === source.id) throw new Error("\u76EE\u6807\u5DE5\u7A0B\u4E0E\u5F53\u524D\u5DE5\u7A0B\u76F8\u540C");
  const agent = ctx.get?.("agents")?.get?.(sessionId);
  if (agent?.status === "running") throw new Error("\u4F1A\u8BDD\u6B63\u5728\u8FD0\u884C\uFF0C\u8BF7\u7B49\u5F85\u5176\u7ED3\u675F\u540E\u518D\u8FC1\u79FB");
  await source.detachSession(sessionId);
  try {
    await target.attachSession(sessionId);
  } catch (error) {
    try {
      await source.attachSession(sessionId);
    } catch (rollbackError) {
      ctx.logger?.warn("\u6062\u590D\u72EC\u7ACB\u5DE5\u7A0B\u5F52\u5C5E\u5931\u8D25 %s: %s", sessionId, rollbackError);
    }
    throw error;
  }
  if (source.sessionIds.length === 0) {
    try {
      await registry.delete(source.id);
    } catch (error) {
      ctx.logger?.warn("\u6E05\u7406\u7A7A\u7684\u72EC\u7ACB\u5DE5\u7A0B\u5931\u8D25 %s: %s", source.id, error);
    }
  }
  return { workspaceId: target.id };
}
function apply(ctx, config) {
  const directory = resolve(config.directory);
  new NoWorkspace(ctx, directory);
  installIndependentAutoArchive(ctx, directory, () => {
    const days = config.autoArchiveDays;
    return typeof days === "object" && days !== null ? days.get() : days ?? 0;
  });
}

export {
  AUTO_ARCHIVE_DAYS,
  archiveIndependentSessions,
  installIndependentAutoArchive,
  independentWorkspaceDirectory,
  name,
  inject,
  Config,
  createIndependentWorkspace,
  moveIndependentSession,
  apply
};
