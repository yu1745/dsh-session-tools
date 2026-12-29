// src/no-workspace-remote.ts
import { z } from "zod";
import { createTypertRemoteInfo } from "@deepseek-ai/dsh-typert-protocol";
var idCodec = {
  mode: "strict",
  typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
  create: () => z.string().min(1)
};
var noWorkspaceRemoteInfo = createTypertRemoteInfo({
  package: "@yu1745/dsh-extensions/no-workspace",
  methods: {
    "yuNoWorkspace/base": {
      service: "yuNoWorkspace",
      invocation: { kind: "direct" },
      parameters: [],
      result: {
        mode: "strict",
        typeSymbol: "@yu1745/dsh-extensions#NoWorkspaceBase",
        create: () => z.object({ directory: z.string() })
      }
    },
    "yuNoWorkspace/create": {
      service: "yuNoWorkspace",
      invocation: { kind: "direct" },
      parameters: [],
      result: {
        mode: "strict",
        typeSymbol: "@yu1745/dsh-extensions#NoWorkspaceResult",
        create: () => z.object({ workspaceId: z.string() })
      }
    },
    "yuNoWorkspace/moveSession": {
      service: "yuNoWorkspace",
      invocation: { kind: "direct" },
      parameters: [
        { name: "sessionId", description: "\u8981\u8FC1\u79FB\u7684\u4F1A\u8BDD", source: "json", codec: idCodec, strictCodec: idCodec },
        { name: "targetWorkspaceId", description: "\u76EE\u6807\u5DE5\u7A0B", source: "json", codec: idCodec, strictCodec: idCodec }
      ],
      result: {
        mode: "strict",
        typeSymbol: "@yu1745/dsh-extensions#NoWorkspaceMoveResult",
        create: () => z.object({ workspaceId: z.string() })
      }
    }
  }
}, z);

export {
  noWorkspaceRemoteInfo
};
