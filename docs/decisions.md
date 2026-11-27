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
