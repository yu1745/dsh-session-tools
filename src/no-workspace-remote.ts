import { z } from "zod";
import { createTypertRemoteInfo } from "@deepseek-ai/dsh-typert-protocol";

const idCodec = {
  mode: "strict" as const,
  typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
  create: () => z.string().min(1),
};

export const noWorkspaceRemoteInfo = createTypertRemoteInfo({
  package: "@yu1745/dsh-extensions/no-workspace",
  methods: {
    "yuNoWorkspace/base": {
      service: "yuNoWorkspace",
      invocation: { kind: "direct" },
      parameters: [],
      result: {
        mode: "strict",
        typeSymbol: "@yu1745/dsh-extensions#NoWorkspaceBase",
        create: () => z.object({ directory: z.string() }),
      },
    },
    "yuNoWorkspace/create": {
      service: "yuNoWorkspace",
      invocation: { kind: "direct" },
      parameters: [],
      result: {
        mode: "strict",
        typeSymbol: "@yu1745/dsh-extensions#NoWorkspaceResult",
        create: () => z.object({ workspaceId: z.string() }),
      },
    },
    "yuNoWorkspace/moveSession": {
      service: "yuNoWorkspace",
      invocation: { kind: "direct" },
      parameters: [
        { name: "sessionId", description: "要迁移的会话", source: "json", codec: idCodec, strictCodec: idCodec },
        { name: "targetWorkspaceId", description: "目标工程", source: "json", codec: idCodec, strictCodec: idCodec },
      ],
      result: {
        mode: "strict",
        typeSymbol: "@yu1745/dsh-extensions#NoWorkspaceMoveResult",
        create: () => z.object({ workspaceId: z.string() }),
      },
    },
  },
}, z);
