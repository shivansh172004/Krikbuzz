
import test from "node:test";
import assert from "node:assert/strict";

import {
  generateAIText,
  setAIProviderOverridesForTesting,
  __testing,
} from "../src/services/aiProvider.js";

test.beforeEach(() => {
  __testing.resetCooldowns();
  setAIProviderOverridesForTesting(null);
});

test.afterEach(() => {
  setAIProviderOverridesForTesting(null);
  __testing.resetCooldowns();
});

test("Gemini success should not call Groq", async () => {
  let groqCalled = false;

  setAIProviderOverridesForTesting({
    generateWithGemini: async () => "Gemini answer",
    generateWithGroq: async () => {
      groqCalled = true;
      return "Groq answer";
    },
  });

  const result = await generateAIText("Test question");

  assert.equal(result.text, "Gemini answer");
  assert.equal(result.provider, "gemini");
  assert.equal(groqCalled, false);
});

test("Gemini failure should trigger Groq fallback", async () => {
  setAIProviderOverridesForTesting({
    generateWithGemini: async () => {
      throw new Error("Gemini unavailable");
    },
    generateWithGroq: async () => "Groq answer",
  });

  const result = await generateAIText("Test question");

  assert.equal(result.text, "Groq answer");
  assert.equal(result.provider, "groq");
});

test("Both provider failures should return controlled error", async () => {
  setAIProviderOverridesForTesting({
    generateWithGemini: async () => {
      throw new Error("Gemini unavailable");
    },
    generateWithGroq: async () => {
      throw new Error("Groq unavailable");
    },
  });

  await assert.rejects(
    generateAIText("Test question"),
    {
      message: "All AI providers are currently unavailable",
    }
  );
});

test("Invalid prompt should be rejected without provider calls", async () => {
  let providerCalled = false;

  setAIProviderOverridesForTesting({
    generateWithGemini: async () => {
      providerCalled = true;
      return "answer";
    },
  });

  await assert.rejects(
    generateAIText("   "),
    {
      message: "A valid AI prompt is required",
    }
  );

  assert.equal(providerCalled, false);
});

test("Groq fallback should remain available after a failed request", async () => {
  let attempts = 0;

  setAIProviderOverridesForTesting({
    generateWithGemini: async () => {
      throw new Error("Gemini unavailable");
    },
    generateWithGroq: async () => {
      attempts += 1;

      if (attempts === 1) {
        throw new Error("Temporary Groq failure");
      }

      return "Groq recovered";
    },
  });

  await assert.rejects(generateAIText("First request"));

  const result = await generateAIText("Second request");

  assert.equal(result.text, "Groq recovered");
  assert.equal(result.provider, "groq");
  assert.equal(attempts, 2);
});


test("Gemini cooldown should skip Gemini and use Groq", async () => {
  let geminiCalled = false;
  let groqCalled = false;

  setAIProviderOverridesForTesting({
    generateWithGemini: async () => {
      geminiCalled = true;
      return "Gemini answer";
    },

    generateWithGroq: async () => {
      groqCalled = true;
      return "Groq answer";
    },
  });

  __testing.setCooldowns({
    gemini: Date.now() + 60000,
  });

  const result = await generateAIText("Test question");

  assert.equal(geminiCalled, false);
  assert.equal(groqCalled, true);
  assert.equal(result.provider, "groq");
  assert.equal(result.text, "Groq answer");
});

test("Both providers in cooldown should skip API calls", async () => {
  let geminiCalled = false;
  let groqCalled = false;

  setAIProviderOverridesForTesting({
    generateWithGemini: async () => {
      geminiCalled = true;
      return "Gemini answer";
    },

    generateWithGroq: async () => {
      groqCalled = true;
      return "Groq answer";
    },
  });

  __testing.setCooldowns({
    gemini: Date.now() + 60000,
    groq: Date.now() + 60000,
  });

  await assert.rejects(
    generateAIText("Test question"),
    {
      message: "All AI providers are currently unavailable",
    }
  );

  assert.equal(geminiCalled, false);
  assert.equal(groqCalled, false);
});
