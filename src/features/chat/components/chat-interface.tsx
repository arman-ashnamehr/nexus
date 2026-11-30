"use client";

import { useState, type SubmitEvent } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";

export function ChatInterface() {
  // useChat manages the conversation and communication with our API.
  const { messages, sendMessage, status, error, stop, regenerate } = useChat({
    transport: new DefaultChatTransport({
      api: "/api/chat",
    }),
  });

  // Input state belongs to our React component, not useChat.
  const [input, setInput] = useState("");

  const isBusy = status === "submitted" || status === "streaming";

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    const text = input.trim();

    if (!text || isBusy) {
      return;
    }

    // Send the message to the API and let useChat manage the response.
    void sendMessage({ text });

    // Clear the input immediately after submission.
    setInput("");
  }

  return (
    <main className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 px-6 py-4">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Nexus</h1>
            <p className="mt-1 text-sm text-slate-400">
              Your AI-powered project management assistant
            </p>
          </div>

          <span className="rounded-full border border-emerald-800 bg-emerald-950/50 px-3 py-1 text-xs text-emerald-400">
            Prototype
          </span>
        </div>
      </header>

      <section className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-8">
        <div
          className="flex flex-1 flex-col gap-6"
          aria-live="polite"
          aria-label="Chat messages"
        >
          {messages.length === 0 ?
            <div className="flex flex-1 flex-col items-center justify-center text-center">
              <div className="mb-5 flex size-14 items-center justify-center rounded-2xl border border-slate-700 bg-slate-900 text-2xl font-semibold">
                N
              </div>

              <h2 className="text-2xl font-semibold">Welcome to Nexus</h2>

              <p className="mt-3 max-w-md text-sm leading-6 text-slate-400">
                Ask questions, explore project ideas, or get help organizing
                your work.
              </p>
            </div>
          : messages.map((message) => {
              const isUser = message.role === "user";

              return (
                <article
                  key={message.id}
                  className={`flex ${isUser ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                      isUser ?
                        "bg-blue-600 text-white"
                      : "border border-slate-800 bg-slate-900 text-slate-100"
                    }`}
                  >
                    <p className="mb-2 text-xs font-medium opacity-70">
                      {isUser ? "You" : "Nexus"}
                    </p>

                    <div className="space-y-2 text-sm leading-7">
                      {message.parts.map((part, index) => {
                        if (part.type !== "text") {
                          return null;
                        }

                        return (
                          <p
                            key={`${message.id}-${index}`}
                            className="whitespace-pre-wrap wrap-break-word"
                          >
                            {part.text}
                          </p>
                        );
                      })}
                    </div>
                  </div>
                </article>
              );
            })
          }
        </div>

        {isBusy && (
          <div className="mt-5 flex items-center justify-between text-sm text-slate-400">
            <span>
              {status === "submitted" ?
                "Nexus is preparing a response..."
              : "Nexus is responding..."}
            </span>

            <button
              type="button"
              onClick={stop}
              className="rounded-lg border border-slate-700 px-3 py-1.5 transition hover:bg-slate-800"
            >
              Stop
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-center justify-between gap-4 rounded-lg border border-red-900 bg-red-950/40 p-3 text-sm text-red-300"
          >
            <p>Something went wrong while generating the response.</p>

            <button
              type="button"
              onClick={() => void regenerate()}
              className="shrink-0 rounded-md border border-red-800 px-3 py-1.5 hover:bg-red-900/40"
            >
              Retry
            </button>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="mt-8 rounded-2xl border border-slate-700 bg-slate-900 p-3 shadow-lg"
        >
          <label htmlFor="chat-input" className="sr-only">
            Message Nexus
          </label>

          <textarea
            id="chat-input"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Message Nexus..."
            rows={3}
            disabled={isBusy}
            className="w-full resize-none bg-transparent px-2 py-2 text-sm text-slate-100 outline-none placeholder:text-slate-500 disabled:opacity-50"
          />

          <div className="flex items-center justify-between border-t border-slate-800 pt-3">
            <p className="px-2 text-xs text-slate-500">
              Nexus can make mistakes. Verify important information.
            </p>

            <button
              type="submit"
              disabled={!input.trim() || isBusy}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Send
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
