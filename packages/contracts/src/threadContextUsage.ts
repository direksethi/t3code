import * as Schema from "effect/Schema";

import { NonNegativeInt, PositiveInt, ThreadId } from "./baseSchemas.ts";

export const ThreadContextUsageInput = Schema.Struct({ threadId: ThreadId });
export type ThreadContextUsageInput = typeof ThreadContextUsageInput.Type;

export const ThreadContextUsageItem = Schema.Struct({
  name: Schema.String,
  tokens: NonNegativeInt,
  /** Set when the item groups several, such as one MCP server's tools. */
  count: Schema.optional(PositiveInt),
});
export type ThreadContextUsageItem = typeof ThreadContextUsageItem.Type;

export const ThreadContextUsageCategory = Schema.Struct({
  /** Stable where the provider has one. Clients show `name` for an id they do not know. */
  id: Schema.String,
  name: Schema.String,
  tokens: NonNegativeInt,
  /** `deferred` content is outside the window until the agent loads it. */
  kind: Schema.Literals(["used", "buffer", "free", "deferred"]),
  /** Largest first, and capped, so the items can add up to less than `tokens`. */
  items: Schema.Array(ThreadContextUsageItem),
});
export type ThreadContextUsageCategory = typeof ThreadContextUsageCategory.Type;

export const ThreadContextUsage = Schema.Struct({
  totalTokens: NonNegativeInt,
  maxTokens: PositiveInt,
  categories: Schema.Array(ThreadContextUsageCategory),
});
export type ThreadContextUsage = typeof ThreadContextUsage.Type;

export class ThreadContextUsageError extends Schema.TaggedError<ThreadContextUsageError>()(
  "ThreadContextUsageError",
  {
    threadId: ThreadId,
    reason: Schema.Literals(["provider-unsupported", "session-stopped", "request-failed"]),
    cause: Schema.optional(Schema.Defect()),
  },
) {
  override get message(): string {
    switch (this.reason) {
      case "provider-unsupported":
        return "This thread's provider does not report what fills its context.";
      case "session-stopped":
        return "This thread's agent is not running.";
      case "request-failed":
        return "The context breakdown could not be read.";
    }
  }
}
