import type { SDKControlGetContextUsageResponse } from "@anthropic-ai/claude-agent-sdk";
import type {
  ThreadContextUsage,
  ThreadContextUsageItem,
} from "@t3tools/contracts/threadContextUsage";

const MAX_ITEMS = 50;

const largestFirst = (items: ReadonlyArray<ThreadContextUsageItem>) =>
  items
    .filter((item) => item.tokens > 0)
    .toSorted((left, right) => right.tokens - left.tokens)
    .slice(0, MAX_ITEMS);

function mcpToolsByServer(usage: SDKControlGetContextUsageResponse, loaded: boolean) {
  const servers = new Map<string, { tokens: number; count: number }>();
  for (const tool of usage.mcpTools) {
    if ((tool.isLoaded ?? true) !== loaded) continue;
    const server = servers.get(tool.serverName) ?? { tokens: 0, count: 0 };
    servers.set(tool.serverName, { tokens: server.tokens + tool.tokens, count: server.count + 1 });
  }
  return [...servers].map(([name, server]) => ({ name, ...server }));
}

function categoryItems(
  usage: SDKControlGetContextUsageResponse,
  id: SDKControlGetContextUsageResponse["categories"][number]["id"],
): ReadonlyArray<ThreadContextUsageItem> {
  switch (id) {
    case "mcp_tools":
      return mcpToolsByServer(usage, true);
    case "mcp_tools_deferred":
      return mcpToolsByServer(usage, false);
    case "mcp_instructions":
      return (usage.mcpInstructions ?? []).map(({ serverName, tokens }) => ({
        name: serverName,
        tokens,
      }));
    case "memory_files":
      return usage.memoryFiles.map(({ path, tokens }) => ({ name: path, tokens }));
    case "skills":
      return (usage.skills?.skillFrontmatter ?? []).map(({ name, tokens }) => ({ name, tokens }));
    case "custom_agents":
      return usage.agents.map(({ agentType, tokens }) => ({ name: agentType, tokens }));
    default:
      return [];
  }
}

export function claudeContextUsage(usage: SDKControlGetContextUsageResponse): ThreadContextUsage {
  return {
    totalTokens: usage.totalTokens,
    maxTokens: usage.rawMaxTokens,
    categories: usage.categories
      .filter((category) => category.tokens > 0)
      .map(({ id, name, tokens, kind }) => ({
        id: id ?? name,
        name,
        tokens,
        kind,
        items: largestFirst(categoryItems(usage, id)),
      })),
  };
}
