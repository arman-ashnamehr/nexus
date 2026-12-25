import { NextResponse } from "next/server";

import { TaskFlowReauthorizationRequiredError } from "@/lib/integrations/taskflow/token-service";

import { withTaskFlowMCPClient } from "@/lib/integrations/taskflow/mcp-client";

// This endpoint is intended only for local integration testing.
// Do not expose diagnostic information through an unauthenticated
// endpoint in a production deployment.
export async function GET() {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    const diagnostics = await withTaskFlowMCPClient(async (client) => {
      // serverInfo is populated during the MCP connection handshake.
      const serverInfo = client.serverInfo;

      // listTools retrieves the server's actual tool definitions.
      // We return only safe metadata, not the complete schemas.
      const result = await client.listTools();

      return {
        server: {
          name: serverInfo.name,
          version: serverInfo.version,
          title: serverInfo.title,
        },
        tools: result.tools.map((tool) => ({
          name: tool.name,
          description: tool.description ?? null,
        })),
        toolCount: result.tools.length,
      };
    });

    return NextResponse.json(
      {
        success: true,
        message: "TaskFlow MCP connection successful",
        ...diagnostics,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (error) {
    // Log diagnostic details on the server only.
    // Never return raw exception details to the HTTP caller.
    if (error instanceof Error) {
      console.error("TaskFlow MCP diagnostic failed:", {
        name: error.name,
        message: error.message,
        cause: error.cause,
        stack: error.stack,
      });
    } else {
      console.error("TaskFlow MCP diagnostic failed:", error);
    }

    if (error instanceof TaskFlowReauthorizationRequiredError) {
      return NextResponse.json(
        {
          success: false,
          error: "TaskFlow authorization is required again",
        },
        { status: 401 },
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: "Unable to connect to TaskFlow MCP server",
      },
      { status: 502 },
    );
  }
}
