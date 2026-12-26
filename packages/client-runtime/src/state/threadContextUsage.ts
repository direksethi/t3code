import type { ProviderDriverKind } from "@t3tools/contracts/providerInstance";
import { WS_METHODS } from "@t3tools/contracts/rpc";
import type {
  ThreadContextUsage,
  ThreadContextUsageCategory,
} from "@t3tools/contracts/threadContextUsage";
import type * as Atom from "effect/reactivity/Atom";
import { msg } from "gt-i18n";

import type { EnvironmentRegistry } from "../connection/registry.ts";
import { createEnvironmentRpcQueryAtomFamily } from "./runtime.ts";

const REFRESH_INTERVAL_MS = 15_000;

export function createThreadContextUsageAtoms<R, E>(
  runtime: Atom.AtomRuntime<EnvironmentRegistry | R, E>,
) {
  return {
    /** Runs only while a client shows the breakdown. */
    breakdown: createEnvironmentRpcQueryAtomFamily(runtime, {
      label: "environment-data:thread-context-usage",
      tag: WS_METHODS.providerReadContextUsage,
      staleTimeMs: REFRESH_INTERVAL_MS,
      refreshIntervalMs: REFRESH_INTERVAL_MS,
    }),
  };
}

export function reportsContextBreakdown(driver: ProviderDriverKind | undefined): boolean {
  return driver === "claudeAgent";
}

const CATEGORY_LABELS: Readonly<Record<string, string>> = {
  system_prompt: msg("System prompt"),
  system_tools: msg("System tools"),
  mcp_tools: msg("MCP tools"),
  mcp_instructions: msg("MCP instructions"),
  custom_agents: msg("Custom agents"),
  memory_files: msg("Memory files"),
  skills: msg("Skills"),
  messages: msg("Messages"),
  autocompact_buffer: msg("Compaction buffer"),
  compact_buffer: msg("Compaction buffer"),
  free_space: msg("Free space"),
  mcp_tools_deferred: msg("MCP tools"),
  system_tools_deferred: msg("System tools"),
};

export interface ContextBreakdownRow extends ThreadContextUsageCategory {
  /** English source text for the client to resolve. */
  readonly label: string;
  /** Share of the window, from 0 to 100. Null for content outside it. */
  readonly percentage: number | null;
}

/** What fills the window, largest first, then the room left, then what has not been loaded. */
export function contextBreakdownRows(usage: ThreadContextUsage): {
  readonly window: ReadonlyArray<ContextBreakdownRow>;
  readonly deferred: ReadonlyArray<ContextBreakdownRow>;
} {
  const rows = (kind: ThreadContextUsageCategory["kind"]) =>
    usage.categories
      .filter((category) => category.kind === kind)
      .map((category) => ({
        ...category,
        label: CATEGORY_LABELS[category.id] ?? category.name,
        percentage: kind === "deferred" ? null : (category.tokens / usage.maxTokens) * 100,
      }))
      .sort((left, right) => right.tokens - left.tokens);
  return {
    window: [...rows("used"), ...rows("buffer"), ...rows("free")],
    deferred: rows("deferred"),
  };
}
