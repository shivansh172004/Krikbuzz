import test from "node:test";
import assert from "node:assert/strict";

const BASE_URL = "http://localhost:5000";

test("Health API should return status ok", async () => {
  const response = await fetch(`${BASE_URL}/api/health`);

  assert.equal(response.status, 200);

  const data = await response.json();

  assert.equal(data.status, "ok");
});

test("Matches API should return a list of matches", async () => {
  const response = await fetch(`${BASE_URL}/api/matches`);

  assert.equal(response.status, 200);

  const data = await response.json();

  assert.ok(Array.isArray(data.matches));
});

test("Demo match should exist", async () => {
  const response = await fetch(`${BASE_URL}/api/matches`);

  const data = await response.json();

  const demoMatch = data.matches.find(
    (match) => match.id === "demo"
  );

  assert.ok(demoMatch, "Demo match was not found");
});

test("Protected authentication API should reject missing token", async () => {
  const response = await fetch(`${BASE_URL}/api/auth/me`);

  assert.equal(response.status, 401);
});

test("Ask Match API should reject missing token", async () => {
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

test("Prediction API should reject missing token", async () => {
  const response = await fetch(
    `${BASE_URL}/api/matches/demo/predictions/me`
  );

  assert.equal(response.status, 401);
});
