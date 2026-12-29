import { TypertRemoteService } from "@deepseek-ai/dsh-typert-protocol";
import { mkdir, mkdtemp } from "node:fs/promises";
import { basename, join, resolve, isAbsolute } from "node:path";
import z from "@deepseek-ai/schemastery";
import { homedir } from "node:os";
export const independentWorkspaceDirectory = join(
  process.env.DSH_HOME || join(homedir(), ".dsh"),
  "extensions", "session-tools", "workspaces",
);
import { noWorkspaceRemoteInfo } from "./no-workspace-remote.js";
import { AUTO_ARCHIVE_DAYS, installIndependentAutoArchive } from "./no-workspace-archive.js";
import { isIndependentWorkspace } from "./no-workspace-group.js";
export { archiveIndependentSessions, installIndependentAutoArchive } from "./no-workspace-archive.js";

export const name = "yu-no-workspace";
export const inject = ["typert", "workspaceRegistry", "sessionController", "sessionQuery", "std:timer"];
export const Config = z.object({
  directory: z.string().default(independentWorkspaceDirectory),
  autoArchiveDays: z.union(AUTO_ARCHIVE_DAYS.map((days) => z.const(days))).default(0).volatile(),
});

export async function createIndependentWorkspace(
  directory: string,
  registry: { create(path: string, title: string): Promise<{ id: string }> },
): Promise<{ workspaceId: string }> {
  // The OS creates the child atomically, so simultaneous tabs never share a directory.
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const child = await mkdtemp(join(directory, "chat-"));
  const title = `不在工作区工作 · ${basename(child).slice(-6)}`;
  const workspace = await registry.create(child, title);
  return { workspaceId: workspace.id };
}

class NoWorkspace extends TypertRemoteService {
  constructor(ctx: any, private readonly directory: string) {
    super(ctx, "yuNoWorkspace");
    if (!isAbsolute(directory)) throw new Error("No-workspace directory must be absolute");
    ctx.effect(() => ctx.typert.register({
      package: noWorkspaceRemoteInfo.package,
      face: "host",
      schemas: [],
      invocations: noWorkspaceRemoteInfo.descriptors,
      model: { services: [], events: [], objects: [] },
    }));
  }

  base(): { directory: string } {
    return { directory: this.directory };
  }

  async create(): Promise<{ workspaceId: string }> {
    return createIndependentWorkspace(this.directory, (this.ctx as any).workspaceRegistry);
  }

  async moveSession(sessionId: string, targetWorkspaceId: string): Promise<{ workspaceId: string }> {
    return moveIndependentSession(this.ctx, this.directory, sessionId, targetWorkspaceId);
  }
}

/** Move one account entry from its independent workspace to an ordinary project. */
export async function moveIndependentSession(
  ctx: any, directory: string, sessionId: string, targetWorkspaceId: string,
): Promise<{ workspaceId: string }> {
  const registry = ctx.workspaceRegistry;
  const view = (workspace: any) => ({
    workspaceId: workspace.id,
    path: registry.environments.mainDirectory(workspace.defaultEnvironmentId),
    title: workspace.title,
    sessionIds: workspace.sessionIds,
  });
  const source = registry.resolveBySession(sessionId);
  if (!source || !isIndependentWorkspace(view(source), directory)) {
    throw new Error("只能迁移「不在工作区工作」下的会话");
  }
  const target = registry.get(targetWorkspaceId);
  if (!target) throw new Error("目标工程不存在");
  if (isIndependentWorkspace(view(target), directory)) throw new Error("不能迁移到「不在工作区工作」分组");
  if (target.id === source.id) throw new Error("目标工程与当前工程相同");
  const agent = ctx.get?.("agents")?.get?.(sessionId);
  if (agent?.status === "running") throw new Error("会话正在运行，请等待其结束后再迁移");
  await source.detachSession(sessionId);
  try {
    await target.attachSession(sessionId);
  } catch (error) {
    try { await source.attachSession(sessionId); }
    catch (rollbackError) { ctx.logger?.warn("恢复独立工程归属失败 %s: %s", sessionId, rollbackError); }
    throw error;
  }
  // Every independent workspace is a one-session shell; remove it once empty
  // so the sidebar does not keep an empty "outside workspace" group. The
  // folder and session log stay on disk, and the session keeps its own cwd.
  if (source.sessionIds.length === 0) {
    try { await registry.delete(source.id); }
    catch (error) { ctx.logger?.warn("清理空的独立工程失败 %s: %s", source.id, error); }
  }
  return { workspaceId: target.id };
}

export function apply(ctx: any, config: { directory: string; autoArchiveDays?: number | { get(): number } }) {
  const directory = resolve(config.directory);
  new NoWorkspace(ctx, directory);
  installIndependentAutoArchive(ctx, directory, () => {
    const days = config.autoArchiveDays;
    return typeof days === "object" && days !== null ? days.get() : days ?? 0;
  });
}
