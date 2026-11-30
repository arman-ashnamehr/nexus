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

## 4. AI SDK and LLM Integration

### 4.1 AI SDK Architecture

Nexus uses the Vercel AI SDK to communicate with language models.

The AI integration has two main responsibilities:

- The frontend manages the chat experience.
- The backend communicates with the language model and streams its response.

The AI SDK provides separate APIs for model interaction and user-interface interaction.

### 4.2 Model Provider Configuration

The OpenAI provider is configured in:

`src/lib/ai/providers/openai.ts`

The provider module is marked as server-only because API credentials and model execution must remain on the server.

The chat route imports the configured model instead of creating the provider directly inside the route.

This keeps provider configuration separate from application-level chat logic.

### 4.3 Streaming With `streamText`

The `streamText` function generates a response incrementally instead of waiting for the complete response.

This allows the frontend to display the assistant's response as it is generated.

The current route uses the standalone UI stream helpers:

- `toUIMessageStream()` converts the model stream into a UI-compatible message stream.
- `createUIMessageStreamResponse()` creates the HTTP response containing that stream.

We use this approach because the route currently needs to return a single model response. A custom stream writer is unnecessary unless we later need to combine multiple streams or send additional custom data.

## 5. Chat API and Message Validation

### 5.1 UI Messages Versus Model Messages

The frontend and backend use different message representations.

`UIMessage` is designed for the user interface. It includes properties such as:

- `id`
- `role`
- `parts`

`ModelMessage` is the representation used when communicating with the language model.

The `convertToModelMessages()` function converts validated UI messages into model messages.

This separation allows the frontend to maintain UI-specific information without coupling it directly to the model's input format.

### 5.2 Runtime Validation

TypeScript types do not validate incoming HTTP request bodies at runtime.

The chat route therefore:

1. Parses the incoming JSON.
2. Checks that a messages array exists.
3. Validates messages using `safeValidateUIMessages()`.
4. Enforces application-level conversation limits.
5. Converts validated messages into model messages.

The route also limits the number of messages and total text characters to prevent unnecessarily large requests.

These limits are application-level safeguards, not default AI SDK requirements.

### 5.3 Request Lifecycle

The initial chat request follows this sequence:

1. The frontend sends a POST request to `/api/chat`.
2. The route validates the request.
3. UI messages are converted into model messages.
4. `streamText()` sends the conversation to the configured model.
5. The model generates a response.
6. The response is converted into the AI SDK UI message stream format.
7. The HTTP response streams the assistant's message back to the frontend.

## 6. AI SDK UI and `useChat`

### 6.1 Responsibilities of `useChat`

The `useChat` hook manages the conversation lifecycle on the frontend.

It provides:

- `messages`: The current conversation messages.
- `sendMessage()`: Sends a new message.
- `status`: Represents the current request lifecycle.
- `error`: Exposes request or streaming errors.
- `stop()`: Stops the current response.
- `regenerate()`: Requests another assistant response.

The current implementation uses `DefaultChatTransport` to communicate with `/api/chat`.

### 6.2 Input State Versus Conversation State

The current AI SDK API does not manage the input field's state automatically.

We therefore separate two responsibilities:

- React `useState` manages the text currently being typed.
- AI SDK `useChat` manages conversation messages and communication with the backend.

This separation avoids duplicating conversation state inside the component.

### 6.3 Chat Status Lifecycle

The `status` property provides four states:

- `ready`: No active request.
- `submitted`: A message has been submitted.
- `streaming`: The assistant response is being received.
- `error`: An error occurred.

The interface uses these states to control loading indicators, input availability, and the Stop button.

### 6.4 Message Parts

A UI message contains a `parts` array rather than relying only on a single text property.

This is important because future assistant messages may contain:

- Text.
- Tool calls and tool results.
- Structured data.
- Other interactive content.

The initial chat interface renders text parts only. Additional renderers can be introduced when Nexus starts using tools and structured outputs.

## 7. Next.js Server and Client Components

The chat interface is a Client Component because it uses React hooks and interactive browser behavior.

The root page remains a Server Component and renders the chat interface.

This demonstrates an important Next.js composition pattern:

A Server Component can import and render a Client Component without making the entire page a Client Component.

## 8. API Testing Strategy

The first chat endpoint was tested manually using Postman.

Postman allows us to inspect:

- HTTP methods and request URLs.
- Headers and request bodies.
- HTTP status codes.
- Response headers and bodies.

The initial successful request returned HTTP 200 and the expected streamed assistant response.

Postman is useful for manual API testing, but it does not replace automated testing.

Nexus will use complementary testing tools:

- Postman for manual API exploration.
- Vitest for automated unit and integration tests.
- Playwright for browser-level end-to-end tests.

