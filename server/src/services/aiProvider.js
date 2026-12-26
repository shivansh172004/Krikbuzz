
import { GoogleGenAI } from "@google/genai";
import Groq from "groq-sdk";

const GEMINI_MODEL =
  process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

const GROQ_MODEL =
  process.env.GROQ_MODEL || "openai/gpt-oss-20b";

const GROQ_MIN_INTERVAL_MS = 7000;

const GEMINI_DEFAULT_COOLDOWN_MS = 15 * 60 * 1000;
const GROQ_DEFAULT_COOLDOWN_MS = 15 * 60 * 1000;

let geminiClient;
let groqClient;
let providerOverrides = null;

export function setAIProviderOverridesForTesting(overrides = null) {
  providerOverrides = overrides;
}

let geminiCooldownUntil = 0;
let groqCooldownUntil = 0;

let groqQueue = Promise.resolve();
let lastGroqRequestAt = 0;

function getGeminiClient() {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is missing");
  }

  if (!geminiClient) {
    geminiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
    });
  }

  return geminiClient;
}

function getGroqClient() {
  if (!process.env.GROQ_API_KEY) {
    throw new Error("GROQ_API_KEY is missing");
  }

  if (!groqClient) {
    groqClient = new Groq({
      apiKey: process.env.GROQ_API_KEY,
      maxRetries: 0,
      timeout: 20000,
    });
  }

  return groqClient;
}

function getErrorStatus(error) {
  return error.status || error.statusCode;
}

function getRetryDelayMs(error, fallback) {
  const retryAfter = error.headers?.["retry-after"];

  if (retryAfter) {
    const seconds = Number(retryAfter);

    if (Number.isFinite(seconds)) {
      return seconds * 1000;
    }

    const date = Date.parse(retryAfter);

    if (Number.isFinite(date)) {
      return Math.max(0, date - Date.now());
    }
  }

  const message = error.message || "";

  const secondsMatch = message.match(
    /try again in (\d+)s/i
  );

  if (secondsMatch) {
    return Number(secondsMatch[1]) * 1000;
  }

  return fallback;
}

function isQuotaError(error) {
  return getErrorStatus(error) === 429;
}

async function generateWithGemini(prompt, options = {}) {
  if (Date.now() < geminiCooldownUntil) {
    throw new Error("Gemini is in cooldown");
  }
  if (providerOverrides?.generateWithGemini) {
  return providerOverrides.generateWithGemini(prompt, options);
}

  try {
    const response = await getGeminiClient().models.generateContent({
      model: options.geminiModel || GEMINI_MODEL,
      contents: prompt,
    });

    const text = response.text?.trim();

    if (!text) {
      throw new Error("Gemini returned an empty response");
    }

    return text;
  } catch (error) {
    if (isQuotaError(error)) {
      const delay = getRetryDelayMs(
        error,
        GEMINI_DEFAULT_COOLDOWN_MS
      );

      geminiCooldownUntil = Date.now() + delay;

      console.warn(
        `[AI] Gemini quota cooldown activated for ${Math.ceil(
          delay / 60000
        )} minutes`
      );
    }

    throw error;
  }
}

async function generateWithGroq(prompt, options = {}) {
  if (Date.now() < groqCooldownUntil) {
    throw new Error("Groq is in cooldown");
  }
  if (providerOverrides?.generateWithGroq) {
  return providerOverrides.generateWithGroq(prompt, options);
}

  try {
    const completion = await getGroqClient().chat.completions.create({
      model: options.groqModel || GROQ_MODEL,
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
      max_completion_tokens: options.maxOutputTokens || 1024,
      reasoning_effort: "low",
      include_reasoning: false,
      stream: false,
    });

    const text = completion.choices?.[0]?.message?.content?.trim();

    if (!text) {
      throw new Error("Groq returned an empty response");
    }

    return text;
  } catch (error) {
    if (isQuotaError(error)) {
      const delay = getRetryDelayMs(
        error,
        GROQ_DEFAULT_COOLDOWN_MS
      );

      groqCooldownUntil = Date.now() + delay;

      console.warn(
        `[AI] Groq quota cooldown activated for ${Math.ceil(
          delay / 60000
        )} minutes`
      );
    }

    throw error;
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runGroqRequest(prompt, options) {
  const elapsed = Date.now() - lastGroqRequestAt;

  if (elapsed < GROQ_MIN_INTERVAL_MS) {
    await sleep(GROQ_MIN_INTERVAL_MS - elapsed);
  }

  if (Date.now() < groqCooldownUntil) {
    throw new Error("Groq is in cooldown");
  }

  lastGroqRequestAt = Date.now();

  return generateWithGroq(prompt, options);
}

function queueGroqRequest(prompt, options) {
  const request = groqQueue.then(() =>
    runGroqRequest(prompt, options)
  );

  groqQueue = request.catch(() => {});

  return request;
}

export async function generateAIText(prompt, options = {}) {
  if (typeof prompt !== "string" || !prompt.trim()) {
    throw new Error("A valid AI prompt is required");
  }

  try {
    const result = await generateWithGemini(prompt, options);

    console.log("[AI] Response generated using Gemini");

    return {
      text: result,
      provider: "gemini",
    };
  } catch (geminiError) {
    console.warn(
      "[AI] Gemini unavailable:",
      geminiError.message
    );
  }

  try {
    const result = await queueGroqRequest(prompt, options);

    console.log("[AI] Response generated using Groq");

    return {
      text: result,
      provider: "groq",
    };
  } catch (groqError) {
    console.error(
      "[AI] Both providers unavailable:",
      groqError.message
    );

    throw new Error("All AI providers are currently unavailable");
  }
}

export function getAIProviderCooldownRemainingMs() {
  const now = Date.now();

  return Math.max(
    0,
    geminiCooldownUntil - now,
    groqCooldownUntil - now
  );
}

export const __testing = {
  resetCooldowns() {
    geminiCooldownUntil = 0;
    groqCooldownUntil = 0;
    lastGroqRequestAt = 0;
    groqQueue = Promise.resolve();
  },

  setCooldowns({ gemini = 0, groq = 0 } = {}) {
    geminiCooldownUntil = gemini;
    groqCooldownUntil = groq;
  },

  getCooldowns() {
    return {
      gemini: geminiCooldownUntil,
      groq: groqCooldownUntil,
    };
  },
};