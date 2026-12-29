import test from "node:test";
import assert from "node:assert/strict";
import { sourceIndependentWorkspace, independentMoveTargets } from "../lib/no-workspace-client.js";

const root = "/tmp/dsh-independent-chats";
const child = (name, id, sessionIds = []) => ({ workspaceId: id, path: `${root}/chat-${name}`, title: `不在工作区工作 · ${name}`, sessionIds });

test("menu eligibility finds only independent sessions and offers only ordinary projects", () => {
  const first = child("abc123", "one", ["s1"]);
  const second = child("def456", "two", ["s2"]);
  const project = { workspaceId: "project", path: "/work/project", title: "Project", sessionIds: ["p"] };
  const forged = { ...child("ghi789", "forged", ["f"]), path: "/work/chat-ghi789" };
  const items = [second, project, first, forged];
  assert.equal(sourceIndependentWorkspace(items, root, "s1")?.workspaceId, "one");
  assert.equal(sourceIndependentWorkspace(items, root, "p"), undefined);
  assert.equal(sourceIndependentWorkspace(items, root, "f"), undefined);
  assert.equal(sourceIndependentWorkspace(items, undefined, "s1"), undefined);
  assert.deepEqual(independentMoveTargets(items, root).map(item => item.workspaceId), ["project", "forged"]);
});
