
import "dotenv/config";

const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
const apiToken = process.env.CLOUDFLARE_API_TOKEN;
const model =
  process.env.CLOUDFLARE_MODEL ||
  "@cf/google/gemma-4-26b-a4b-it";

async function testCloudflare() {
  if (!accountId || !apiToken) {
    console.error("FAIL: Cloudflare credentials are missing.");
    process.exitCode = 1;
    return;
  }

  const url =
    `https://api.cloudflare.com/client/v4/accounts/` +
    `${accountId}/ai/v1/chat/completions`;

  console.log("Testing Cloudflare Workers AI...");
  console.log("Model:", model);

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
      content:
        "Write exactly one short cricket commentary sentence for a batsman scoring a four. Return only the sentence.",
    },
  ],
  max_tokens: 200,
  temperature: 0.7,
  chat_template_kwargs: {
    enable_thinking: false,
  },
}),
      signal: AbortSignal.timeout(30000),
    });

    const payload = await response.json();

    if (!response.ok || payload.success === false) {
      console.error("Cloudflare API request failed.");
      console.error("HTTP status:", response.status);
      console.error(
        "Error:",
        payload.errors?.map((e) => e.message).join("; ") ||
          payload.error?.message ||
          payload.message ||
          "Unknown API error"
      );
      process.exitCode = 1;
      return;
    }

    const result = payload.result || payload;

console.log("\n--- CLOUDFLARE RESPONSE DEBUG ---");
console.log("Top-level keys:", Object.keys(payload));
console.log("Result keys:", Object.keys(result || {}));

console.log(
  "Choices:",
  JSON.stringify(result?.choices, null, 2)
);

console.log("Legacy response:", result?.response);

console.log("--- END DEBUG ---\n");

const messageContent =
  result?.choices?.[0]?.message?.content;

const answer =
  typeof messageContent === "string"
    ? messageContent.trim()
    : Array.isArray(messageContent)
      ? messageContent
          .filter((part) => part.type === "text")
          .map((part) => part.text)
          .join(" ")
          .trim()
      : typeof result?.response === "string"
        ? result.response.trim()
        : "";

    if (!answer) {
      console.error("API responded, but no text was generated.");
      process.exitCode = 1;
      return;
    }

    console.log("\nSUCCESS: Cloudflare AI is working!");
    console.log("Generated commentary:", answer);
    console.log("Model:", result.model || model);
  } catch (error) {
    console.error("Cloudflare connection failed:", error.message);
    process.exitCode = 1;
  }
}

testCloudflare();
