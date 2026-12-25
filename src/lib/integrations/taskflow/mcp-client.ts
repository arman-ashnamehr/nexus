import "server-only";

import { createMCPClient } from "@ai-sdk/mcp";

import { getValidTaskFlowAccessToken } from "./token-service";

/**
 * Represents the MCP client returned by the AI SDK.
 *
 * We derive the type from the SDK instead of maintaining our own
 * interface that could become outdated when the SDK changes.
 */
export type TaskFlowMCPClient = Awaited<ReturnType<typeof createMCPClient>>;

/**
 * Executes an operation using an authenticated TaskFlow MCP client.
 *
 * Usage:
 *   const tools = await withTaskFlowMCPClient(
 *     (client) => client.tools(),
 *   );
 *
 * Why this wrapper exists:
 * - Retrieves a valid OAuth access token before connecting.
 * - Keeps OAuth token management outside the MCP client.
 * - Ensures the MCP connection is closed, even if an operation fails.
 *
 * The callback pattern also prevents callers from accidentally
 * leaving MCP connections open.
 */
export async function withTaskFlowMCPClient<T>(
  operation: (client: TaskFlowMCPClient) => Promise<T>,
): Promise<T> {
  // The token service handles expiry checks and refresh-token rotation.
  const accessToken = await getValidTaskFlowAccessToken();

  const mcpServerUrl = process.env.TASKFLOW_MCP_RESOURCE;

  if (!mcpServerUrl) {
    throw new Error("TaskFlow MCP server URL is not configured");
  }

  const endpoint = new URL(mcpServerUrl);

  // Allow local HTTP during development, but require HTTPS in production.
  if (
    endpoint.protocol !== "https:" &&
    !(process.env.NODE_ENV !== "production" && endpoint.protocol === "http:")
  ) {
    throw new Error("TaskFlow MCP server must use HTTPS in production");
  }

  // Streamable HTTP is the recommended transport for remote MCP servers.
  // Redirects are rejected to prevent credentials being forwarded to
  // an unexpected destination.
  const client = await createMCPClient({
    clientName: "Nexus TaskFlow Integration",
    transport: {
      type: "http",
      url: endpoint.toString(),
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      redirect: "error",
    },
  });

  try {
    return await operation(client);
  } finally {
    // Always release the transport after the operation completes.
    await client.close();
  }
}
