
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

// 1. Gemini success should not call Groq or Cloudflare.
test("Gemini success should not call Groq or Cloudflare", async () => {
  let groqCalled = false;
  let cloudflareCalled = false;

  setAIProviderOverridesForTesting({
    generateWithGemini: async () => "Gemini answer",

    generateWithGroq: async () => {
      groqCalled = true;
      return "Groq answer";
    },

    generateWithCloudflare: async () => {
      cloudflareCalled = true;
      return "Cloudflare answer";
    },
  });

  const result = await generateAIText("Test question");

  assert.equal(result.text, "Gemini answer");
  assert.equal(result.provider, "gemini");
  assert.equal(groqCalled, false);
  assert.equal(cloudflareCalled, false);
});

// 2. Gemini failure should trigger Groq fallback.
test("Gemini failure should trigger Groq fallback", async () => {
  let cloudflareCalled = false;

  setAIProviderOverridesForTesting({
    generateWithGemini: async () => {
      throw new Error("Gemini unavailable");
    },

    generateWithGroq: async () => "Groq answer",

    generateWithCloudflare: async () => {
      cloudflareCalled = true;
      return "Cloudflare answer";
    },
  });

  const result = await generateAIText("Test question");

  assert.equal(result.text, "Groq answer");
  assert.equal(result.provider, "groq");
  assert.equal(cloudflareCalled, false);
});

// 3. All three provider failures should return a controlled error.
test("All provider failures should return controlled error", async () => {
  setAIProviderOverridesForTesting({
    generateWithGemini: async () => {
      throw new Error("Gemini unavailable");
    },

    generateWithGroq: async () => {
      throw new Error("Groq unavailable");
    },

    generateWithCloudflare: async () => {
      throw new Error("Cloudflare unavailable");
    },
  });

  await assert.rejects(
    generateAIText("Test question"),
    {
      message: "All AI providers are currently unavailable",
    }
  );
});

// 4. Invalid prompt should be rejected without provider calls.
test("Invalid prompt should be rejected without provider calls", async () => {
  let providerCalled = false;

  setAIProviderOverridesForTesting({
    generateWithGemini: async () => {
      providerCalled = true;
      return "Gemini answer";
    },

    generateWithGroq: async () => {
      providerCalled = true;
      return "Groq answer";
    },

    generateWithCloudflare: async () => {
      providerCalled = true;
      return "Cloudflare answer";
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

// 5. Groq should remain available after a failed request.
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

    generateWithCloudflare: async () => {
      throw new Error("Cloudflare unavailable");
    },
  });

  await assert.rejects(generateAIText("First request"));

  const result = await generateAIText("Second request");

  assert.equal(result.text, "Groq recovered");
  assert.equal(result.provider, "groq");
  assert.equal(attempts, 2);
});

// 6. Gemini cooldown should skip Gemini and use Groq.
test("Gemini cooldown should skip Gemini and use Groq", async () => {
  let geminiCalled = false;
  let groqCalled = false;
  let cloudflareCalled = false;

  setAIProviderOverridesForTesting({
    generateWithGemini: async () => {
      geminiCalled = true;
      return "Gemini answer";
    },

    generateWithGroq: async () => {
      groqCalled = true;
      return "Groq answer";
    },

    generateWithCloudflare: async () => {
      cloudflareCalled = true;
      return "Cloudflare answer";
    },
  });

  __testing.setCooldowns({
    gemini: Date.now() + 60000,
  });

  const result = await generateAIText("Test question");

  assert.equal(geminiCalled, false);
  assert.equal(groqCalled, true);
  assert.equal(cloudflareCalled, false);
  assert.equal(result.provider, "groq");
  assert.equal(result.text, "Groq answer");
});

// 7. All providers in cooldown should skip API calls.
test("All providers in cooldown should skip API calls", async () => {
  let geminiCalled = false;
  let groqCalled = false;
  let cloudflareCalled = false;

  setAIProviderOverridesForTesting({
    generateWithGemini: async () => {
      geminiCalled = true;
      return "Gemini answer";
    },

    generateWithGroq: async () => {
      groqCalled = true;
      return "Groq answer";
    },

    generateWithCloudflare: async () => {
      cloudflareCalled = true;
      return "Cloudflare answer";
    },
  });

  __testing.setCooldowns({
    gemini: Date.now() + 60000,
    groq: Date.now() + 60000,
    cloudflare: Date.now() + 60000,
  });

  await assert.rejects(
    generateAIText("Test question"),
    {
      message: "All AI providers are currently unavailable",
    }
  );

  assert.equal(geminiCalled, false);
  assert.equal(groqCalled, false);
  assert.equal(cloudflareCalled, false);
});

// 8. Cloudflare should be used when Gemini and Groq fail.
test("Cloudflare should be used when Gemini and Groq fail", async () => {
  setAIProviderOverridesForTesting({
    generateWithGemini: async () => {
      throw new Error("Gemini unavailable");
    },

    generateWithGroq: async () => {
      throw new Error("Groq unavailable");
    },

    generateWithCloudflare: async () => {
      return "Cloudflare commentary";
    },
  });

  const result = await generateAIText("Test delivery");

  assert.equal(result.text, "Cloudflare commentary");
  assert.equal(result.provider, "cloudflare");
});
