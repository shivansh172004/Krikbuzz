
import { GoogleGenAI } from "@google/genai";
import Groq from "groq-sdk";

const GEMINI_MODEL =
  process.env.GEMINI_MODEL || "gemini-3.8-flash";

const GROQ_MODEL =
  process.env.GROQ_MODEL || "openai/gpt-oss-120b";

  const CLOUDFLARE_MODEL =
  process.env.CLOUDFLARE_MODEL ||
  "@cf/google/gemma-4-26b-a4b-it";

const GROQ_MIN_INTERVAL_MS = 7000;

const GEMINI_DEFAULT_COOLDOWN_MS = 15 * 60 * 1000;
const GROQ_DEFAULT_COOLDOWN_MS = 15 * 60 * 1000;
const CLOUDFLARE_DEFAULT_COOLDOWN_MS =
  15 * 60 * 1000;


let geminiClient;
let groqClient;
let providerOverrides = null;


export function setAIProviderOverridesForTesting(overrides = null) {
  providerOverrides = overrides;
}

let geminiCooldownUntil = 0;
let groqCooldownUntil = 0;
let cloudflareCooldownUntil = 0;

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

async function generateWithCloudflare(prompt, options = {}) {
  if (Date.now() < cloudflareCooldownUntil) {
    throw new Error("Cloudflare is in cooldown");
  }

  if (providerOverrides?.generateWithCloudflare) {
    return providerOverrides.generateWithCloudflare(
      prompt,
      options
    );
  }

  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;

  if (!accountId || !apiToken) {
    throw new Error("Cloudflare credentials are missing");
  }

  const model = options.cloudflareModel || CLOUDFLARE_MODEL;

  const url =
    `https://api.cloudflare.com/client/v4/accounts/` +
    `${accountId}/ai/v1/chat/completions`;

  try {
    const response = await fetch(url, {
      method: "POST",

      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
  model,

  messages: [
    {
      role: "user",
      content: prompt,
    },
  ],

  max_tokens: options.maxOutputTokens || 200,
  temperature: 0.7,

  chat_template_kwargs: {
    enable_thinking: false,
  },
}),

      signal: AbortSignal.timeout(20000),
    });

    const payload = await response.json().catch(() => ({}));

    const result = payload.result || payload;

    if (!response.ok || payload.success === false) {
      const apiMessage =
        payload.errors?.map((item) => item.message).join("; ") ||
        payload.error?.message ||
        payload.message ||
        `HTTP ${response.status}`;

      const error = new Error(apiMessage);

      error.status = response.status;
      error.retryAfter = response.headers.get("retry-after");

      if (response.status === 429) {
        const dailyQuotaError =
          /daily|neurons|quota|limit exceeded/i.test(apiMessage);

        if (dailyQuotaError) {
          // Workers AI daily allocation resets at 00:00 UTC.
          const now = new Date();

          cloudflareCooldownUntil =
            Date.UTC(
              now.getUTCFullYear(),
              now.getUTCMonth(),
              now.getUTCDate() + 1
            ) + 1000;
        } else {
          const retryAfterSeconds = Number(error.retryAfter);

          const retryDelay =
            Number.isFinite(retryAfterSeconds) &&
            retryAfterSeconds > 0
              ? retryAfterSeconds * 1000
              : CLOUDFLARE_DEFAULT_COOLDOWN_MS;

          cloudflareCooldownUntil = Date.now() + retryDelay;
        }
      }

      throw error;
    }

const messageContent = result.choices?.[0]?.message?.content;

    const commentary =
      typeof messageContent === "string"
        ? messageContent.trim()
        : Array.isArray(messageContent)
          ? messageContent
              .filter((part) => part.type === "text")
              .map((part) => part.text)
              .join(" ")
              .trim()
          : typeof result.response === "string"
            ? result.response.trim()
            : "";

    if (!commentary) {
      throw new Error("Cloudflare returned an empty response");
    }

    return commentary;
  } catch (error) {
    console.error(
      "[AI] Cloudflare request failed:",
      error.message
    );

    throw error;
  }
}

export async function generateAIText(prompt, options = {}) {
  if (typeof prompt !== "string" || !prompt.trim()) {
    throw new Error("A valid AI prompt is required");
  }

  // Provider 1: Gemini
  try {
    const result = await generateWithGemini(prompt, options);

    console.log("[AI] Response generated using Gemini");

    return {
      text: result,
      provider: "gemini",
    };
  } catch (error) {
    console.warn("[AI] Gemini unavailable:", error.message);
  }

  // Provider 2: Groq
  try {
    const result = await queueGroqRequest(prompt, options);

    console.log("[AI] Response generated using Groq");

    return {
      text: result,
      provider: "groq",
    };
  } catch (error) {
    console.warn("[AI] Groq unavailable:", error.message);
  }

  // Provider 3: Cloudflare
  try {
    const result = await generateWithCloudflare(prompt, options);

    console.log("[AI] Response generated using Cloudflare");

    return {
      text: result,
      provider: "cloudflare",
    };
  } catch (error) {
    console.error("[AI] Cloudflare unavailable:", error.message);
  }

  throw new Error("All AI providers are currently unavailable");
}

export function getAIProviderCooldownRemainingMs() {
  const now = Date.now();

  return Math.max(
    0,
    geminiCooldownUntil - now,
    groqCooldownUntil - now
  );
}

export function getAIProvidersNextAvailableInMs() {
  const now = Date.now();

  const configuredProviders = [];

  if (process.env.GEMINI_API_KEY) {
    configuredProviders.push(geminiCooldownUntil);
  }

  if (process.env.GROQ_API_KEY) {
    configuredProviders.push(groqCooldownUntil);
  }

  if (
    process.env.CLOUDFLARE_ACCOUNT_ID &&
    process.env.CLOUDFLARE_API_TOKEN
  ) {
    configuredProviders.push(cloudflareCooldownUntil);
  }

  if (configuredProviders.length === 0) {
    return 0;
  }

  const availableProviders = configuredProviders.filter(
    (until) => until <= now
  );

  // At least one configured provider can be tried.
  if (availableProviders.length > 0) {
    return 0;
  }

  // Wait until the first provider becomes available.
  return Math.min(...configuredProviders) - now;
}



export const __testing = {
  resetCooldowns() {
    geminiCooldownUntil = 0;
    groqCooldownUntil = 0;
    cloudflareCooldownUntil = 0;

    lastGroqRequestAt = 0;
    groqQueue = Promise.resolve();
  },

  setCooldowns({
    gemini = 0,
    groq = 0,
    cloudflare = 0,
  } = {}) {
    geminiCooldownUntil = gemini;
    groqCooldownUntil = groq;
    cloudflareCooldownUntil = cloudflare;
  },

  getCooldowns() {
    return {
      gemini: geminiCooldownUntil,
      groq: groqCooldownUntil,
      cloudflare: cloudflareCooldownUntil,
    };
  },
};
