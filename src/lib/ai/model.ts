import "server-only";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import type { LanguageModel } from "ai";

// Gemini, server-side only. The key never reaches the browser.
const google = createGoogleGenerativeAI({ apiKey: process.env.GEMINI_API_KEY });

/**
 * Models in order of preference. Gemini free-tier models are sometimes
 * "experiencing high demand" or out of quota, so callers go through
 * withModelFallback() which moves to the next model on those errors.
 */
export const MODEL_CHAIN = ["gemini-3.5-flash", "gemini-flash-lite-latest", "gemini-flash-latest"] as const;
export const LITE_CHAIN = ["gemini-flash-lite-latest", "gemini-3.5-flash", "gemini-flash-latest"] as const;

export const model = (id: string): LanguageModel => google(id);

export const aiConfigured = () => Boolean(process.env.GEMINI_API_KEY);

function retryable(e: unknown) {
  const msg = String((e as Error)?.message ?? e).toLowerCase();
  return /high demand|overloaded|unavailable|quota|rate|429|503|500|no longer available|not found/.test(msg);
}

/**
 * Run fn with each model until one succeeds.
 *   const r = await withModelFallback((m) => generateText({ model: m, ... }))
 * For streaming, call it around streamText and make sure the stream starts
 * (streamText errors surface lazily; prefer generateText for short answers).
 */
export async function withModelFallback<T>(fn: (m: LanguageModel, id: string) => Promise<T>, chain: readonly string[] = MODEL_CHAIN): Promise<T> {
  let last: unknown;
  for (const id of chain) {
    try {
      return await fn(model(id), id);
    } catch (e) {
      last = e;
      if (!retryable(e)) throw e;
    }
  }
  throw last;
}

/** Message shown to students when every model failed. Names problem + fix. */
export const AI_DOWN_MESSAGE = "The assistant is busy right now (the AI service is overloaded). Try again in a minute. Your data is unchanged.";
