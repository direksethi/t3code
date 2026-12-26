import { createThreadContextUsageAtoms } from "@t3tools/client-runtime/state/thread-context-usage";

import { connectionAtomRuntime } from "../connection/runtime";

export const threadContextUsageEnvironment = createThreadContextUsageAtoms(connectionAtomRuntime);
