# Nexus Learning Notes

This document records important technical concepts and architectural lessons learned during development.

## 1. Application Architecture

Nexus uses a layered logical architecture:

1. Web application layer.
2. AI application layer.
3. External integration layer.

These are logical boundaries within an initially monolithic application, not separate microservices.

## 2. MCP Integration

The Model Context Protocol provides a standardized way for an AI application to communicate with external servers exposing tools and contextual capabilities.

Nexus will initially act as an MCP client when integrating with TaskFlow.

## 3. Authorization Versus AI Reasoning

An AI model can determine which operation it wants to perform.

However, the model does not grant permission to perform that operation.

Authorization must be independently enforced by the application that owns the requested resource.
