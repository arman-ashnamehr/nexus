import "server-only";
//OpenAI provider factory
import { openai } from "@ai-sdk/openai";

// Use an efficient model for the initial Nexus chat experience.
export const chatModel = openai("gpt-6-luna");
