import type { SDKControlGetContextUsageResponse } from "@anthropic-ai/claude-agent-sdk";
import { assert, it } from "@effect/vitest";

import { claudeContextUsage } from "./ClaudeContextUsage.ts";

const category = (
  id: SDKControlGetContextUsageResponse["categories"][number]["id"],
  tokens: number,
  kind: SDKControlGetContextUsageResponse["categories"][number]["kind"] = "used",
) => ({
  ...(id === undefined ? {} : { id }),
  name: id ?? "Older CLI row",
  tokens,
  color: "",
  kind,
});

it("keeps unloaded MCP tools out of the window and groups them by server", () => {
  const usage = claudeContextUsage({
    categories: [
      category("mcp_tools", 300),
      category("mcp_tools_deferred", 900, "deferred"),
      category(undefined, 40),
      category("skills", 0),
    ],
    totalTokens: 340,
    maxTokens: 967_000,
    rawMaxTokens: 1_000_000,
    percentage: 0,
    gridRows: [],
    model: "claude-test",
    memoryFiles: [],
    mcpTools: [
      { name: "a", serverName: "linear", tokens: 300, isLoaded: true },
      { name: "b", serverName: "linear", tokens: 200, isLoaded: false },
      { name: "c", serverName: "slack", tokens: 300, isLoaded: false },
      { name: "d", serverName: "slack", tokens: 400, isLoaded: false },
    ],
    agents: [],
    isAutoCompactEnabled: true,
    apiUsage: null,
  });

  assert.deepEqual(usage, {
    totalTokens: 340,
    maxTokens: 1_000_000,
    categories: [
      {
        id: "mcp_tools",
        name: "mcp_tools",
        tokens: 300,
        kind: "used",
        items: [{ name: "linear", tokens: 300, count: 1 }],
      },
      {
        id: "mcp_tools_deferred",
        name: "mcp_tools_deferred",
        tokens: 900,
        kind: "deferred",
        items: [
          { name: "slack", tokens: 700, count: 2 },
          { name: "linear", tokens: 200, count: 1 },
        ],
      },
      { id: "Older CLI row", name: "Older CLI row", tokens: 40, kind: "used", items: [] },
    ],
  });
});
