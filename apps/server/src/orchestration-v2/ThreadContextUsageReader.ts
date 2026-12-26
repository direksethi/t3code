import type { ThreadId } from "@t3tools/contracts/baseSchemas";
import {
  ThreadContextUsageError,
  type ThreadContextUsage,
  type ThreadContextUsageInput,
} from "@t3tools/contracts/threadContextUsage";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";

import * as ProviderSessionManager from "./ProviderSessionManager.ts";
import * as ThreadManagementService from "./ThreadManagementService.ts";

/** Asks a live session only; looking at context must not start an agent or keep one awake. */
export class ThreadContextUsageReader extends Context.Service<
  ThreadContextUsageReader,
  {
    readonly read: (
      input: ThreadContextUsageInput,
    ) => Effect.Effect<ThreadContextUsage, ThreadContextUsageError>;
  }
>()("t3/orchestration-v2/ThreadContextUsageReader") {}

const make = Effect.gen(function* () {
  const threadManagement = yield* ThreadManagementService.ThreadManagementService;
  const providerSessions = yield* ProviderSessionManager.ProviderSessionManagerV2;

  const fail = (threadId: ThreadId, reason: ThreadContextUsageError["reason"], cause?: unknown) =>
    new ThreadContextUsageError({ threadId, reason, ...(cause === undefined ? {} : { cause }) });

  const read = Effect.fn("ThreadContextUsageReader.read")(function* ({
    threadId,
  }: ThreadContextUsageInput) {
    const { thread, providerThreads } = yield* threadManagement
      .getThreadRecords(threadId, ["providerThreads"])
      .pipe(Effect.mapError((cause) => fail(threadId, "request-failed", cause)));
    const providerThread = providerThreads.find(({ id }) => id === thread.activeProviderThreadId);
    if (providerThread?.providerSessionId == null) return yield* fail(threadId, "session-stopped");
    const session = yield* providerSessions
      .get(providerThread.providerSessionId, { touchActivity: false })
      .pipe(Effect.mapError((cause) => fail(threadId, "request-failed", cause)));
    if (Option.isNone(session)) return yield* fail(threadId, "session-stopped");
    const { readContextUsage } = session.value;
    if (readContextUsage === undefined) return yield* fail(threadId, "provider-unsupported");
    return yield* readContextUsage(providerThread).pipe(
      Effect.timeout("10 seconds"),
      Effect.mapError((cause) =>
        fail(
          threadId,
          cause._tag === "ProviderAdapterSessionStoppedError"
            ? "session-stopped"
            : "request-failed",
          cause,
        ),
      ),
    );
  });

  return ThreadContextUsageReader.of({ read });
});

export const layer = Layer.effect(ThreadContextUsageReader, make);
