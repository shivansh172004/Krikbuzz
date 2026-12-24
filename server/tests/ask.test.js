
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

const BASE_URL = "http://localhost:5000";

let token;

const email = `ask_test_${crypto.randomUUID()}@example.com`;

test("Prepare an Ask Match test account", async () => {
  const response = await fetch(`${BASE_URL}/api/auth/signup`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: "Ask Match Tester",
      email,
      password: "KrikbuzzTest@2026",
    }),
  });

  assert.equal(response.status, 201);

  const data = await response.json();

  token = data.token;

  assert.ok(token, "Signup did not return a JWT token");
});

test("Ask Match API should reject requests without authentication", async () => {
  const response = await fetch(
    `${BASE_URL}/api/matches/demo/ask`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        question: "What is the current score?",
      }),
    }
  );

  assert.equal(response.status, 401);
});

test("Ask Match API should reject an empty question", async () => {
  const response = await fetch(
    `${BASE_URL}/api/matches/demo/ask`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        question: "",
      }),
    }
  );

  assert.equal(response.status, 400);

  const data = await response.json();

  assert.equal(
    data.message,
    "Question must contain 1-500 characters"
  );
});

test("Ask Match API should reject a question containing only spaces", async () => {
  const response = await fetch(
    `${BASE_URL}/api/matches/demo/ask`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        question: "     ",
      }),
    }
  );

  assert.equal(response.status, 400);
});

test("Ask Match API should reject a question longer than 500 characters", async () => {
  const response = await fetch(
    `${BASE_URL}/api/matches/demo/ask`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        question: "A".repeat(501),
      }),
    }
  );

  assert.equal(response.status, 400);

  const data = await response.json();

  assert.equal(
    data.message,
    "Question must contain 1-500 characters"
  );
});

test("Ask Match API should reject a non-string question", async () => {
  const response = await fetch(
    `${BASE_URL}/api/matches/demo/ask`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        question: 12345,
      }),
    }
  );

  assert.equal(response.status, 400);
});

test("Ask Match API should return 404 for an unknown match", async () => {
  const response = await fetch(
    `${BASE_URL}/api/matches/unknown_test_match/ask`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        question: "What is the current score?",
      }),
    }
  );

  // The controller checks GEMINI_API_KEY before checking the match.
  if (response.status === 503) {
    const data = await response.json();

    assert.match(
      data.message,
      /AI service is currently unavailable/
    );

    return;
  }

  assert.equal(response.status, 404);

  const data = await response.json();

  assert.equal(data.message, "Match not found");
});

test("Ask Match AI should return an answer based on the demo match", async (t) => {
  const response = await fetch(
    `${BASE_URL}/api/matches/demo/ask`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        question: "What is the current score, overs and run rate?",
      }),
    }
  );

  if (response.status === 503) {
    const data = await response.json();

    t.skip(
      `Gemini service unavailable: ${data.message}`
    );

    return;
  }

  assert.equal(response.status, 200);

  const data = await response.json();

  assert.equal(typeof data.answer, "string");
  assert.ok(data.answer.trim().length > 0);

  assert.ok(data.matchContext);

  assert.equal(data.matchContext.matchId, "demo");

  assert.ok(
    Number.isInteger(Number(data.matchContext.cycle))
  );

  assert.ok(
    Number.isInteger(Number(data.matchContext.innings))
  );
});
