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

- MCP server and client integration.
- Multiple LLM providers.
- Agent orchestration.
- Persistent conversation context.
- Semantic retrieval and RAG.
- Reliable background workflows.
- Observability and AI evaluation.
