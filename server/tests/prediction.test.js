
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

const BASE_URL = "http://localhost:5000";

let token;
let predictionOver;

const email = `prediction_test_${crypto.randomUUID()}@example.com`;

test("Prepare a prediction test account", async () => {
  const response = await fetch(`${BASE_URL}/api/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Prediction Tester",
      email,
      password: "KrikbuzzTest@2026",
    }),
  });

  assert.equal(response.status, 201);

  const data = await response.json();
  token = data.token;

  assert.ok(token);
});

test("Invalid prediction bucket should be rejected", async () => {
  const response = await fetch(
    `${BASE_URL}/api/matches/demo/predictions`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        innings: 1,
        over: 1,
        bucket: "20+",
      }),
    }
  );

  assert.equal(response.status, 400);

  const data = await response.json();
  assert.equal(data.message, "Invalid prediction details");
});

test("Invalid innings should be rejected", async () => {
  const response = await fetch(
    `${BASE_URL}/api/matches/demo/predictions`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        innings: 99,
        over: 1,
        bucket: "0-5",
      }),
    }
  );

  assert.equal(response.status, 400);
});

test("Submit a valid prediction and reject a duplicate", async (t) => {
  // Get the current demo match state.
  const matchResponse = await fetch(`${BASE_URL}/api/matches`);
  assert.equal(matchResponse.status, 200);

  const matchData = await matchResponse.json();
  const match = matchData.matches.find((item) => item.id === "demo");

  assert.ok(match, "Demo match not found");

  predictionOver = Number(match.prediction_over);

  const payload = {
    innings: Number(match.current_innings),
    over: predictionOver,
    bucket: "6-10",
  };

  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };

  // Submit the first prediction.
  const firstResponse = await fetch(
    `${BASE_URL}/api/matches/demo/predictions`,
    {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    }
  );

  const firstData = await firstResponse.json();

  // The simulator may advance while the test is running.
  if (
    firstResponse.status === 409 &&
    firstData.message?.startsWith("Predictions are currently open")
  ) {
    t.skip("Simulator advanced before the prediction could be submitted");
    return;
  }

  assert.equal(firstResponse.status, 201);
  assert.equal(firstData.prediction.bucket, "6-10");
  assert.equal(
    Number(firstData.prediction.over_number),
    predictionOver
  );

  // Submit exactly the same prediction again.
  const duplicateResponse = await fetch(
    `${BASE_URL}/api/matches/demo/predictions`,
    {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    }
  );

  // IMPORTANT: Read the response body only once.
  const duplicateData = await duplicateResponse.json();

  if (
    duplicateResponse.status === 409 &&
    duplicateData.message?.startsWith("Predictions are currently open")
  ) {
    t.skip("Simulator advanced before duplicate validation");
    return;
  }

  assert.equal(duplicateResponse.status, 409);

  assert.match(
    duplicateData.message,
    /already submitted/i
  );
});

test("Leaderboard should return a valid array", async () => {
  const response = await fetch(
    `${BASE_URL}/api/matches/demo/leaderboard`
  );

  assert.equal(response.status, 200);

  const data = await response.json();

  assert.ok(Array.isArray(data.leaderboard));
});
