
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

const BASE_URL = "http://localhost:5000";

let user1Token;
let user2Token;

async function createTestUser(name) {
  const email = `rate_test_${crypto.randomUUID()}@example.com`;

  const response = await fetch(`${BASE_URL}/api/auth/signup`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name,
      email,
      password: "KrikbuzzTest@2026",
    }),
  });

  assert.equal(response.status, 201);

  const data = await response.json();

  assert.ok(data.token);

  return data.token;
}

async function sendEmptyChatMessage(token) {
  return fetch(`${BASE_URL}/api/matches/demo/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      text: "",
    }),
  });
}

test("Prepare two independent chat rate-limit users", async () => {
  user1Token = await createTestUser("Rate Limit User One");
  user2Token = await createTestUser("Rate Limit User Two");

  assert.ok(user1Token);
  assert.ok(user2Token);
});

test("Chat rate limiter should allow the first five requests", async () => {
  for (let i = 1; i <= 5; i++) {
    const response = await sendEmptyChatMessage(user1Token);

    assert.notEqual(
      response.status,
      429,
      `Request ${i} was unexpectedly rate limited`
    );

    // Empty messages should be rejected by the controller.
    assert.equal(response.status, 400);
  }
});

test("Chat rate limiter should reject the sixth request", async () => {
  const response = await sendEmptyChatMessage(user1Token);

  assert.equal(response.status, 429);

  const data = await response.json();

  assert.equal(
    data.message,
    "Too many messages. Please wait before sending again."
  );
});

test("Chat rate limiter should maintain independent limits for different users", async () => {
  // User two has not used their rate limit.
  for (let i = 1; i <= 5; i++) {
    const response = await sendEmptyChatMessage(user2Token);

    assert.equal(
      response.status,
      400,
      `User two request ${i} should reach the controller`
    );
  }

  const sixthResponse = await sendEmptyChatMessage(user2Token);

  assert.equal(sixthResponse.status, 429);
});
