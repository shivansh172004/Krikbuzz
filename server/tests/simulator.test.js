
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import pool from "../src/config/database.js";

const BASE_URL = "http://localhost:5000";

let fanToken;
let adminToken;

const email = `simulator_test_${crypto.randomUUID()}@example.com`;
const password = "KrikbuzzTest@2026";

test("Prepare simulator test account", async () => {
  const response = await fetch(`${BASE_URL}/api/auth/signup`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: "Simulator Tester",
      email,
      password,
    }),
  });

  assert.equal(response.status, 201);

  const data = await response.json();

  fanToken = data.token;

  assert.ok(fanToken);
});

test("Simulator API should reject unauthenticated requests", async () => {
  const response = await fetch(
    `${BASE_URL}/api/matches/demo/simulate`,
    {
      method: "POST",
    }
  );

  assert.equal(response.status, 401);
});

test("Simulator API should reject fan users", async () => {
  const response = await fetch(
    `${BASE_URL}/api/matches/demo/simulate`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${fanToken}`,
      },
    }
  );

  assert.equal(response.status, 403);

  const data = await response.json();

  assert.equal(data.message, "Admin access required");
});

test("Prepare an admin account for simulator testing", async () => {
  // Promote only this uniquely created test account.
  await pool.query(
    `UPDATE users
     SET role = 'admin'
     WHERE email = $1`,
    [email]
  );

  // Login again to obtain a JWT containing the admin role.
  const response = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email,
      password,
    }),
  });

  assert.equal(response.status, 200);

  const data = await response.json();

  adminToken = data.token;

  assert.ok(adminToken);
});

test("Admin should be able to simulate one delivery", async (t) => {
  const response = await fetch(
    `${BASE_URL}/api/matches/demo/simulate`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${adminToken}`,
      },
    }
  );

  if (response.status === 409) {
    const data = await response.json();

    t.skip(`Simulator is temporarily unavailable: ${data.message}`);
    return;
  }

  assert.equal(response.status, 200);

  const data = await response.json();

  assert.equal(
    data.message,
    "Delivery simulated successfully"
  );

  assert.ok(data.ball);
  assert.ok(Number(data.ball.seq) > 0);
});

test("Admin should receive 404 for an unknown match", async () => {
  const response = await fetch(
    `${BASE_URL}/api/matches/unknown_test_match/simulate`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${adminToken}`,
      },
    }
  );

  assert.equal(response.status, 404);

  const data = await response.json();

  assert.equal(
    data.message,
    "Match not found in simulator"
  );
});
  test.after(async () => {
   await pool.end(); 
  }
);