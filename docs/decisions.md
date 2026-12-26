# Architecture Decision Records

## ADR-001: Nexus and TaskFlow Are Independent Applications

**Status:** Accepted

**Decision:**

Nexus and TaskFlow will have separate repositories, application lifecycles, and databases.

**Reasoning:**

Nexus must not depend on TaskFlow's internal database schema or implementation details.

Integration will happen through an MCP server that delegates operations to TaskFlow's existing business logic.

---

## ADR-002: MCP for TaskFlow Integration

**Status:** Accepted

**Decision:**

Use the Model Context Protocol for communication between Nexus and TaskFlow.

**Reasoning:**

MCP provides a standardized interface for exposing tools and other contextual capabilities to AI applications.

---

## ADR-003: Start With a Single AI Assistant

**Status:** Accepted

**Decision:**

Start with one assistant and introduce agent orchestration progressively.

**Reasoning:**

A multi-agent architecture would introduce unnecessary complexity before the actual requirements are understood.

---

## ADR-004: Human Approval for Sensitive Mutations

**Status:** Accepted

**Decision:**

Sensitive operations initiated by AI must pass through an explicit approval mechanism.

**Reasoning:**

AI-generated intentions must not automatically become authorized application operations.

Authorization and approval are separate concerns.

## ADR-005: OAuth Delegated Authorization for TaskFlow MCP

**Status:** Accepted

**Decision:**

Nexus accesses TaskFlow through OAuth delegated authorization using the authorization code flow with PKCE.

TaskFlow issues access and refresh tokens. Nexus stores them securely, refreshes access tokens when necessary, and uses bearer-token authentication when connecting to the TaskFlow MCP server.

The initial integration uses the following read scopes:

- `workspaces:read`
- `projects:read`
- `tasks:read`

**Reasoning:**

Nexus must not reuse browser session cookies or ask users to provide TaskFlow credentials directly to the AI application.

Delegated OAuth authorization provides a standardized mechanism for granting Nexus access on behalf of an authenticated TaskFlow user.

TaskFlow remains responsible for validating access tokens and enforcing resource-level authorization.

OAuth scopes establish the permitted categories of operations; they do not replace resource-level authorization.

**Consequences:**

- Nexus must securely manage access and refresh tokens.
- Token refresh must account for concurrency and refresh-token rotation.
- TaskFlow must independently validate every MCP request.
- Multi-user deployments must associate each integration with its owning Nexus user.
