
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

const BASE_URL = "http://localhost:5000";

const uniqueEmail = `krikbuzz_test_${crypto.randomUUID()}@example.com`;

let authToken = "";

test("Signup should register a new fan", async () => {
  const response = await fetch(`${BASE_URL}/api/auth/signup`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: "Krikbuzz Automated Tester",
      email: uniqueEmail,
      password: "KrikbuzzTest@2026",
    }),
  });

  assert.equal(response.status, 201);

  const data = await response.json();

  assert.ok(data.token);
  assert.equal(data.user.email, uniqueEmail);
  assert.equal(data.user.role, "fan");

  authToken = data.token;
});

test("Login should authenticate the registered user", async () => {
  const response = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: uniqueEmail,
      password: "KrikbuzzTest@2026",
    }),
  });

  assert.equal(response.status, 200);

  const data = await response.json();

  assert.ok(data.token);
  assert.equal(data.user.email, uniqueEmail);
});

test("Login should reject an incorrect password", async () => {
  const response = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: uniqueEmail,
      password: "WrongPassword@123",
    }),
  });

  assert.equal(response.status, 401);
});

test("Signup should reject an already registered email", async () => {
  const response = await fetch(`${BASE_URL}/api/auth/signup`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: "Duplicate Tester",
      email: uniqueEmail,
      password: "KrikbuzzTest@2026",
    }),
  });

  assert.equal(response.status, 409);
});

test("Protected prediction API should accept a valid JWT", async () => {
  assert.ok(authToken, "Signup did not provide an authentication token");

  const response = await fetch(
    `${BASE_URL}/api/matches/demo/predictions/me`,
    {
      headers: {
        Authorization: `Bearer ${authToken}`,
      },
    }
  );

  assert.equal(response.status, 200);
});
