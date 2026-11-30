import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  safeValidateUIMessages,
  streamText,
  toUIMessageStream,
} from "ai";

import { chatModel } from "@/lib/ai/providers/openai";

// Application-level limits for incoming conversations.
const MAX_MESSAGES = 20;
const MAX_TOTAL_TEXT_CHARACTERS = 12_000;

// Allow the route to run for up to 30 seconds on supported deployments.
export const maxDuration = 30;

export async function POST(request: Request) {
  // 1. Parse the incoming request body safely.
  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return Response.json(
      { error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  // 2. Check the basic shape of the request.
  // TypeScript types do not validate data received over HTTP.
  if (
    typeof payload !== "object" ||
    payload === null ||
    !("messages" in payload) ||
    !Array.isArray(payload.messages)
  ) {
    return Response.json(
      { error: "A messages array is required." },
      { status: 400 },
    );
  }

  // 3. Validate the UI messages using the AI SDK.
  const validationResult = await safeValidateUIMessages({
    messages: payload.messages,
  });

  if (!validationResult.success) {
    return Response.json({ error: "Invalid chat messages." }, { status: 400 });
  }

  const messages = validationResult.data;

  // 4. Enforce conversation-level limits.
  if (
    messages.length === 0 ||
    messages.length > MAX_MESSAGES ||
    messages[messages.length - 1].role !== "user"
  ) {
    return Response.json(
      { error: "Invalid conversation length or last message." },
      { status: 400 },
    );
  }

  // 5. Limit the total amount of text sent to the model.
  const totalTextCharacters = messages.reduce(
    (total, message) =>
      total +
      message.parts.reduce(
        (messageTotal, part) =>
          messageTotal + (part.type === "text" ? part.text.length : 0),
        0,
      ),
    0,
  );

  if (totalTextCharacters > MAX_TOTAL_TEXT_CHARACTERS) {
    return Response.json(
      { error: "The conversation is too long." },
      { status: 400 },
    );
  }

  // 6. Convert UI messages into the format expected by the model.
  const modelMessages = await convertToModelMessages(messages);

  // 7. Generate the assistant response.
  const result = streamText({
    model: chatModel,
    instructions:
      "You are Nexus, an AI-powered project management assistant. " +
      "Be helpful, clear, and concise. " +
      "Do not claim to have accessed project data or performed actions " +
      "unless those capabilities are explicitly available.",
    messages: modelMessages,
  });

  // 8. Convert the model stream into a UI message stream
  // and return it as an HTTP streaming response.
  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
    }),
  });
}
