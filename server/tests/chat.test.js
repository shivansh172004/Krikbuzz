
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import WebSocket from "ws";

const BASE_URL = "http://localhost:5000";
const WS_URL = "ws://localhost:5000/ws";

let token;

const email = `chat_test_${crypto.randomUUID()}@example.com`;

function waitForOpen(ws) {
  return new Promise((resolve, reject) => {
    ws.once("open", resolve);
    ws.once("error", reject);
  });
}

function waitForChatMessage(ws, timeout = 10000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error("Timed out waiting for chat message"));
    }, timeout);

    function cleanup() {
      clearTimeout(timer);
      ws.off("message", onMessage);
      ws.off("error", onError);
    }

    function onMessage(raw) {
      const message = JSON.parse(raw.toString());

      if (message.type === "chat") {
        cleanup();
        resolve(message);
      }
    }

    function onError(error) {
      cleanup();
      reject(error);
    }

    ws.on("message", onMessage);
    ws.on("error", onError);
  });
}

test("Prepare a chat test account", async () => {
  const response = await fetch(`${BASE_URL}/api/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Chat Tester",
      email,
      password: "KrikbuzzTest@2026",
    }),
  });

  assert.equal(response.status, 201);

  const data = await response.json();

  token = data.token;

  assert.ok(token);
});

test("Chat API should reject an empty message", async () => {
  const response = await fetch(
    `${BASE_URL}/api/matches/demo/chat`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        text: "",
      }),
    }
  );

  assert.ok(
    [400, 422].includes(response.status),
    `Unexpected status: ${response.status}`
  );
});

test("Chat API should reject a message without authentication", async () => {
  const response = await fetch(
    `${BASE_URL}/api/matches/demo/chat`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text: "Hello everyone!",
      }),
    }
  );

  assert.equal(response.status, 401);
});


test("Chat message should be broadcast to multiple WebSocket clients", async (t) => {
  const uniqueText = `Krikbuzz test ${crypto.randomUUID()}`;

  const client1 = new WebSocket(
    `${WS_URL}?matchId=demo&since=0`
  );

  const client2 = new WebSocket(
    `${WS_URL}?matchId=demo&since=0`
  );

  let client1MessagePromise;
  let client2MessagePromise;

  try {
    await Promise.all([
      waitForOpen(client1),
      waitForOpen(client2),
    ]);

    // Register listeners before sending the message.
    // Attach rejection handlers immediately to avoid unhandled rejections.
    client1MessagePromise = waitForChatMessage(client1);
    client2MessagePromise = waitForChatMessage(client2);

    client1MessagePromise.catch(() => {});
    client2MessagePromise.catch(() => {});

    const response = await fetch(
      `${BASE_URL}/api/matches/demo/chat`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          text: uniqueText,
        }),
      }
    );

    const data = await response.json();

    // Gemini moderation may be temporarily unavailable.
    if (response.status === 503) {
      t.skip(
        `Chat moderation service unavailable: ${data.message}`
      );
      return;
    }

    assert.equal(response.status, 201);
    assert.ok(data.message);

    // Both clients should receive the broadcast.
    const [message1, message2] = await Promise.all([
      client1MessagePromise,
      client2MessagePromise,
    ]);

    assert.equal(message1.type, "chat");
    assert.equal(message2.type, "chat");

    assert.equal(
      message1.message.id,
      message2.message.id,
      "Both clients should receive the same chat message"
    );

    assert.equal(message1.message.message, uniqueText);
    assert.equal(message2.message.message, uniqueText);

  } finally {
    client1.close();
    client2.close();
  }
});
