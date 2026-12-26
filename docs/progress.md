# Nexus Project Progress

## 1. Current Status

**Current milestone:** Phase 6 — Nexus MCP Client Integration

**Project status:** Initial AI integration, structured project-plan generation, agent execution and approval workflows, TaskFlow MCP server, OAuth delegated authorization, and Nexus MCP connectivity are implemented.

Nexus is an AI-powered project management assistant built with Next.js, React, TypeScript, and the Vercel AI SDK.

The application follows a layered architecture:

1. Web application layer.
2. AI application layer.
3. External integration layer.

TaskFlow remains an independent application with its own database, authentication, business logic, and authorization.

Nexus communicates with TaskFlow through its MCP server and delegated OAuth authorization. Direct database access is not permitted.

The latest successful diagnostics check confirmed that Nexus can connect to TaskFlow's MCP server and discover its three initial read-only tools.

**Important:** Tool discovery has been verified, but remote tool execution through the Nexus AI agent has not yet been completed or verified.

## 2. Completed Milestones

### Phase 1 — Application Foundation

#### Milestone 1.1 — Application Initialization

- Created the Next.js application.
- Configured TypeScript.
- Configured Tailwind CSS.
- Enabled App Router.
- Enabled React Compiler.
- Configured the `src` directory.
- Configured the `@/*` import alias.

#### Milestone 1.2 — Scaffold Validation

- Reviewed the root layout.
- Reviewed the root page.
- Reviewed global CSS.
- Reviewed Next.js configuration.
- Reviewed TypeScript configuration.
- Confirmed the application runs successfully on port 3000.

#### Milestone 1.3 — Architecture and Documentation

- Defined the overall Nexus architecture.
- Established logical application boundaries.
- Defined the TaskFlow integration strategy.
- Decided to use MCP for TaskFlow integration.
- Established architectural principles.
- Created architecture decision records.
- Created the development roadmap.

#### Milestone 1.4 — Application Structure and Configuration

- Established the initial application structure.
- Configured the AI SDK.
- Configured the OpenAI provider.
- Established the initial AI application layer.

#### Milestone 1.5 — Git Repository and Initial Commit

- Created the GitHub repository.
- Connected the local project to GitHub.
- Established the main branch.
- Pushed the initial project to GitHub.

### Phase 2 — First AI Integration

#### Milestone 2.1 — First AI Integration and Streaming Chat

Implemented the first working AI-powered chat experience.

**Backend:**

- Integrated the OpenAI provider through the Vercel AI SDK.
- Created the `/api/chat` endpoint.
- Implemented request parsing and validation.
- Added conversation message validation.
- Added application-level conversation limits.
- Converted UI messages into model messages.
- Implemented streaming text generation.
- Returned UI-compatible streaming responses.

**Frontend:**

- Created the chat interface.
- Integrated the AI SDK's `useChat` hook.
- Configured `DefaultChatTransport`.
- Implemented message rendering.
- Added loading and streaming status handling.
- Added Stop and Retry functionality.

**Verification:**

- Tested the API using Postman.
- Verified successful streaming responses.
- Tested the frontend chat experience.
- Confirmed lint and production build passed.

#### Milestone 2.2 — Structured Project-Plan Generation

Implemented a dedicated endpoint for generating structured project plans.

**Schema and validation:**

- Added Zod schemas for project-plan requests and generated project plans.
- Defined project name and summary constraints.
- Defined task title and description constraints.
- Defined task priorities: low, medium, and high.
- Added task count constraints.
- Added runtime validation for incoming requests.

**AI integration:**

- Used `generateText` for non-streaming generation.
- Used `Output.object()` with the project-plan schema.
- Added instructions for generating practical and actionable project plans.
- Added handling for `NoObjectGeneratedError`.
- Implemented appropriate HTTP error responses.

**Verification:**

- Tested successful project-plan generation using Postman.
- Tested missing and invalid descriptions.
- Tested invalid JSON requests.
- Verified expected HTTP status codes.
- Confirmed lint and production build passed.

## 3. Current Implementation

The main implemented components include:

### Tool Calling

- `src/lib/ai/tools/projects/get-project-details.ts` defines the read-only `getProjectDetails` AI SDK tool with a Zod input schema and in-memory sample/demo project data.
- `src/lib/ai/tools/index.ts` provides a static `projectTools` registry that imports and exposes `getProjectDetails`.
- `src/lib/ai/tools/execution-policy.ts` explicitly enables `getProjectDetails` as read-only and denies tools without an explicit policy.
- The project tool, registry, and execution policy use `import "server-only"` to prevent accidental client-side imports.
- `src/app/api/project-info/route.ts` imports `projectTools`, passes it to `generateText`, evaluates requested calls through AI SDK 7 `toolApproval`, and allows up to three steps with `stopWhen: stepCountIs(3)`.
- Tool definitions, the static registry, and the endpoint remain separate: the tool owns lookup behavior, the registry organizes tools, and the endpoint validates requests and runs generation.
- The execution policy is not authentication, resource authorization, or human approval. Those controls and execution auditing remain unimplemented.
- AI SDK input validation uses the tool's Zod input schema; the tool declares an output schema covering successful, not-found, and safe execution-failure results.
- Unexpected tool exceptions are caught and converted into a generic result. The project-info endpoint distinguishes HTTP 400 request validation errors from generic HTTP 500 generation failures.
- The actual tool input and output schemas were checked directly. Missing, empty, whitespace-only, and overlong project IDs were rejected; a valid ID was accepted. Successful lookup, normal not-found, and a controlled unexpected lookup exception all returned results accepted by the output schema; the exception text was not exposed.
- HTTP checks passed for invalid JSON, missing question, too-short question, successful lookup, and a nonexistent project. Invalid requests returned HTTP 400; the lookup cases returned HTTP 200 with the expected details or not-found response.
- The actual execution policy approved `getProjectDetails` and denied an unregistered tool name.
- AI SDK 7.0.183 denial was verified using public `MockLanguageModelV3` and `generateText`: the approval callback ran and denied the call, `execute` remained uncalled, and the SDK returned `approved: false` plus an `execution-denied` tool result.
- The conversational behavior for a question without a project ID remains unverified because that endpoint request timed out.
- Confirmed `npm run lint` and `npm run build` pass.
- The tool returns structured not-found results and clearly labels its data as sample/demo data. It does not access a real project database.

**Verification:**

- Tested successful sample project lookup.
- Tested a nonexistent project and a request without a project ID.
- Tested invalid input.
- Confirmed `npm run lint` and `npm run build` pass.

### AI Provider

- `src/lib/ai/providers/openai.ts`

### Chat

- `src/app/api/chat/route.ts`
- Chat interface and client-side chat integration.

### Project Plans

- `src/app/api/project-plan/route.ts`
- `src/features/project-plans/schemas/project-plan.schema.ts`

### Documentation

- `docs/architecture.md`
- `docs/decisions.md`
- `docs/roadmap.md`
- `docs/progress.md`
- `docs/learning-notes.md`

## 4. Current Architecture

Nexus currently follows three logical layers:

1. Web application layer.
2. AI application layer.
3. External integration layer.

These are logical boundaries inside a single Next.js application, not separate microservices.

TaskFlow remains an independent application. Future integration will happen through an MCP server rather than direct database access.

## 5. Not Yet Implemented

The following capabilities remain future work:

- Authentication and authorization for tool execution.
- Persistent conversation history.
- User authentication and authorization.
- Agent execution loops.
- Human approval workflows.
- Execution auditing.
- TaskFlow MCP server.
- Nexus MCP client.
- Actual TaskFlow integration.
- Project data retrieval and analysis.
- RAG and vector search.
- Persistent contextual memory.
- AI evaluation and observability.
- Production security and reliability improvements.

## 6. Next Steps

### Phase 3 — Tool Calling

Milestones 3.2 through 3.5 are complete. The next development milestone is:

1. Understand agent execution loops.

The current tool-calling implementation uses a static, server-side execution policy for its read-only demo tool before introducing external integrations.

### Phase 4 — Agent Foundation

#### Milestone 4.1 — Agent Execution Loops

- Introduced the AI SDK `ToolLoopAgent`.
- Established an agent instruction strategy.
- Configured a bounded execution loop using `stepCountIs(3)`.
- Connected the agent to its local tool registry.

#### Milestone 4.2 — Agent Tool Execution

- Integrated the existing local tools with the agent.
- Established a server-side execution policy.
- Preserved default-deny behavior for unregistered tools.

#### Milestone 4.3 — Execution State

- Introduced execution state management.
- Added execution lifecycle statuses.
- Added an in-memory execution repository.
- Established execution-step normalization.

#### Milestone 4.4 — Human Approval

- Implemented pending approval records.
- Added approval and rejection decisions.
- Added execution resumption after approval.
- Preserved execution messages and approval context during the current in-memory workflow.

**Implementation limitation:** The execution repository is process-local and is not durable production storage.

### Phase 5 — TaskFlow MCP Server

#### Milestone 5.1 — MCP Architecture

- Established TaskFlow as the owner of its MCP server.
- Established Nexus as an MCP client.
- Defined the boundary between MCP communication and TaskFlow business authorization.

#### Milestone 5.2 — TaskFlow MCP Server

- Added the MCP SDK to TaskFlow.
- Implemented a Streamable HTTP endpoint at `/api/mcp`.
- Configured stateless request handling.
- Created a fresh server and transport for each authenticated request.

#### Milestone 5.3 — Authorized TaskFlow Tools

Implemented three initial read-only tools:

- `list_workspaces`
- `list_projects`
- `list_project_tasks`

The tools delegate to existing TaskFlow queries and enforce the authenticated user's access to the requested resources.

#### Milestone 5.4 — Delegated Authorization Foundation

- Configured OAuth access-token validation for MCP requests.
- Validated JWT signature, issuer, audience, authorized client, subject, and scopes.
- Connected the MCP tools to the existing TaskFlow business authorization logic.

**Verification boundary:** The server and tool definitions have been implemented. Full end-to-end permission testing remains a separate verification task.

### Phase 6 — Nexus MCP Client

#### Milestone 6.1 — MCP Client

- Added `@ai-sdk/mcp` to Nexus.
- Implemented a reusable TaskFlow MCP connection helper.
- Integrated OAuth access-token acquisition.
- Configured Streamable HTTP transport.
- Added redirect rejection and guaranteed client cleanup.

#### Milestone 6.2 — Server Capability Discovery

- Implemented a development-only MCP diagnostics endpoint.
- Retrieved TaskFlow server metadata.
- Retrieved the available MCP tool definitions.
- Successfully verified discovery of all three TaskFlow tools.

**Successful diagnostic result:**

- Server: `taskflow-mcp`
- Version: `1.0.0`
- Discovered tools: 3
- Connection status: successful

#### Remaining Phase 6 Work

- Integrate discovered MCP tools into the Nexus ToolLoopAgent.
- Preserve the existing execution policy and human approval workflow.
- Reconnect to TaskFlow when resuming an approved execution.
- Verify actual remote tool execution and returned data.
- Verify connection failure and reauthorization behavior.

## 5. Not Yet Implemented or Fully Verified

- End-to-end execution of TaskFlow MCP tools through the Nexus assistant.
- Persistent execution state and approval records.
- Durable conversation history.
- Multi-user integration ownership and isolation.
- End-to-end MCP resource authorization tests.
- TaskFlow mutation tools with explicit approval.
- Execution auditing.
- RAG and vector search.
- Persistent contextual memory.
- AI evaluation and observability.
- Production security and reliability improvements.

## 6. Next Steps

### Phase 6 — Complete Nexus MCP Client Integration

1. Create an agent factory that accepts the discovered TaskFlow MCP tools.
2. Combine local and remote tool registries without name collisions.
3. Extend the execution policy to explicitly permit the three read-only TaskFlow tools.
4. Preserve default-deny behavior for unknown tools.
5. Keep the MCP client alive for the full agent execution.
6. Re-establish the MCP connection when resuming an approved execution.
7. Verify actual tool execution and returned TaskFlow data.

The next milestone is not another MCP connection implementation. It is making the already-discovered remote capabilities usable by the Nexus assistant while preserving the existing execution and approval architecture.
