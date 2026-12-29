import {
  AUTO_ARCHIVE_DAYS,
  apply,
  independentWorkspaceDirectory
} from "./chunk-2B5M6A62.js";
import "./chunk-ME3EQORQ.js";
import "./chunk-67AHE76G.js";

// session-tools.ts
import z from "@deepseek-ai/schemastery";
var workspaceConfig = {
  directory: z.string().default(independentWorkspaceDirectory),
  autoArchiveDays: z.union(AUTO_ARCHIVE_DAYS.map((days) => z.const(days))).default(0).volatile()
};
function installIndependent(ctx, config) {
  apply(ctx, config);
}
export {
  installIndependent,
  workspaceConfig
};
