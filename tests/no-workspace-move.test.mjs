import test from "node:test";
import assert from "node:assert/strict";
import { moveIndependentSession } from "../lib/no-workspace.js";

const root = "/tmp/dsh-independent-chats";
const chat = (id, sessionIds) => ({ id, title: "不在工作区工作 · abc123", defaultEnvironmentId: `env-${id}`, sessionIds: [...sessionIds] });

function setup({ running = false, attachFails = false, source } = {}) {
  const workspaces = new Map();
  const envPaths = new Map();
  const deleted = [];
  const add = (workspace) => {
    const record = {
      ...workspace,
      async detachSession(sessionId) { record.sessionIds = record.sessionIds.filter(id => id !== sessionId); },
      async attachSession(sessionId) {
        if (attachFails && record.id === "project") throw new Error("target refused");
        for (const other of workspaces.values()) if (other.id !== record.id && other.sessionIds.includes(sessionId)) {
          throw new Error(`owned by ${other.id}`);
        }
        record.sessionIds = [sessionId, ...record.sessionIds.filter(id => id !== sessionId)];
      },
    };
    envPaths.set(workspace.defaultEnvironmentId, workspace.path);
    workspaces.set(record.id, record);
    return record;
  };
  const independent = add(source ?? { ...chat("independent", ["s1"]), path: `${root}/chat-abc123` });
  const project = add({ id: "project", title: "My Project", defaultEnvironmentId: "env-project", path: "/work/project", sessionIds: [] });
  const registry = {
    environments: { mainDirectory: id => envPaths.get(id) },
    resolveBySession: id => [...workspaces.values()].find(workspace => workspace.sessionIds.includes(id)),
    get: id => workspaces.get(id),
    delete: async id => { if (!workspaces.has(id)) return false; workspaces.delete(id); deleted.push(id); return true; },
  };
  const ctx = {
    workspaceRegistry: registry,
    get: name => name === "agents" ? { get: () => ({ status: running ? "running" : "idle" }) } : undefined,
    logger: { warn() {} },
  };
  return { ctx, independent, project, workspaces, deleted };
}

test("moves an independent session into a project without touching its folder or env", async () => {
  const { ctx, project, workspaces, deleted } = setup();
  assert.deepEqual(await moveIndependentSession(ctx, root, "s1", "project"), { workspaceId: "project" });
  assert.deepEqual(project.sessionIds, ["s1"]);
  assert.equal(workspaces.has("independent"), false);
  assert.deepEqual(deleted, ["independent"]);
});

test("rejects a running session and leaves membership alone", async () => {
  const { ctx, project, workspaces } = setup({ running: true });
  await assert.rejects(moveIndependentSession(ctx, root, "s1", "project"), /正在运行/);
  assert.deepEqual(project.sessionIds, []);
  assert.deepEqual(workspaces.get("independent").sessionIds, ["s1"]);
});

test("rolls back to the independent workspace when target attach fails", async () => {
  const { ctx, project, workspaces, deleted } = setup({ attachFails: true });
  await assert.rejects(moveIndependentSession(ctx, root, "s1", "project"), /target refused/);
  assert.deepEqual(project.sessionIds, []);
  assert.deepEqual(workspaces.get("independent").sessionIds, ["s1"]);
  assert.deepEqual(deleted, []);
});

test("rejects non-independent sources and independent targets", async () => {
  const projectSource = { id: "project-source", title: "Project", defaultEnvironmentId: "env-ps", path: "/work/ps", sessionIds: ["s1"] };
  {
    const { ctx } = setup({ source: projectSource });
    await assert.rejects(moveIndependentSession(ctx, root, "s1", "project"), /只能迁移/);
  }
  {
    const { ctx } = setup();
    await assert.rejects(moveIndependentSession(ctx, root, "s1", "missing"), /目标工程不存在/);
  }
});
