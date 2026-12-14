# Nexus Architecture

## 1. Product Overview

Nexus is an AI-powered project management assistant.

Its purpose is to help users understand, analyze, and eventually manage project-related information through natural language interaction.

The initial implementation will be a single Next.js application with an integrated AI assistant.

## 2. Architectural Principles

- Separation of concerns.
- Feature-oriented application structure.
- Server-side execution of sensitive operations.
- Explicit authorization for external operations.
- Human approval for potentially destructive actions.
- Provider-independent AI application design where practical.
- Incremental implementation without premature abstraction.

## 3. High-Level Architecture

### 3.1 Nexus Web Application

Responsibilities:

- User interface and navigation.
- Chat experience.
- Conversation history.
- Integration management.
- Approval workflows.

Technology: Next.js App Router, React, TypeScript, Tailwind CSS.

### 3.2 AI Application Layer

Responsibilities:

- LLM provider integration.
- Prompt management.
- Agent orchestration.
- Tool registration and execution.
- MCP client management.
- Execution policies and approval handling.

The current project-info flow uses a small static server-side execution policy. `getProjectDetails` is explicitly enabled and classified as read-only. AI SDK `toolApproval` evaluates each requested call; tools without an explicit policy are denied. This policy is an application execution gate, not authentication, authorization, or human approval.

Tool arguments are validated by the AI SDK against each tool's input schema before execution. The project lookup also declares an output schema covering success, not-found, and safe execution-failure results. Unexpected lookup exceptions are caught in the tool and returned as a generic result; the endpoint separately maps invalid requests to HTTP 400 and generation failures to a safe HTTP 500 response.

Milestone 3.5 verification used AI SDK 7.0.183's public `ai/test` `MockLanguageModelV3` with `generateText` to supply a controlled tool call. When `toolApproval` returned `denied`, the SDK emitted a `tool-approval-response` with `approved: false` and a tool result whose output type was `execution-denied`; the tool's `execute` function was not invoked. This confirms the SDK denial path without an LLM-generated call.

### 3.3 External Integrations

Responsibilities:

- Communication with external services.
- MCP server connections.
- Secure delegated authorization.
- Integration-specific error handling.

## 4. TaskFlow Integration

Nexus will integrate with TaskFlow through an MCP server.

Nexus must not access TaskFlow's PostgreSQL database directly.

The TaskFlow MCP server will expose authorized operations through TaskFlow's existing business logic and authorization mechanisms.

TaskFlow remains an independently deployable application.

## 5. Security Principles

- Never expose secrets to LLM providers.
- Keep credentials outside conversation messages.
- Execute sensitive operations on the server.
- Validate tool inputs and outputs.
- Allow tool execution only when an explicit application execution policy permits it.
- Enforce authorization independently of AI instructions.
- Require human approval for sensitive mutations.
- Record important tool executions for auditing.

## 6. Initial Architecture Constraints

- Start with one AI assistant.
- Start with one application deployment.
- Avoid premature microservices.
- Avoid multi-agent architecture until justified.
- Introduce persistent memory and vector search only when required.
- Keep TaskFlow independent.

## 7. Future Architectural Capabilities

- Authentication and resource-level authorization for tool execution.
- Human approval workflows and execution auditing.

- MCP server and client integration.
- Multiple LLM providers.
- Agent orchestration.
- Persistent conversation context.
- Semantic retrieval and RAG.
- Reliable background workflows.
- Observability and AI evaluation.
