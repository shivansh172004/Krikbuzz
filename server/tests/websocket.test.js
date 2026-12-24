
import test from "node:test";
import assert from "node:assert/strict";
import WebSocket from "ws";

const BASE_URL = "http://localhost:5000";
const WS_URL = "ws://localhost:5000/ws";

// Wait until WebSocket connection is established.
function waitForOpen(ws) {
  return new Promise((resolve, reject) => {
    ws.once("open", resolve);
    ws.once("error", reject);
  });
}

// Wait until WebSocket connection closes.
function waitForClose(ws, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("WebSocket close timeout"));
    }, timeout);

    ws.once("close", (code, reason) => {
      clearTimeout(timer);

      resolve({
        code,
        reason: reason.toString(),
      });
    });

    ws.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

// Collect multiple ball messages using one listener.
function waitForBallMessages(ws, count, timeout = 10000) {
  return new Promise((resolve, reject) => {
    const received = [];

    const timer = setTimeout(() => {
      cleanup();

      reject(
        new Error(
          `Expected ${count} ball messages, received ${received.length}`
        )
      );
    }, timeout);

    function cleanup() {
      clearTimeout(timer);
      ws.off("message", onMessage);
      ws.off("error", onError);
    }

    function onMessage(raw) {
      let message;

      try {
        message = JSON.parse(raw.toString());
      } catch (error) {
        cleanup();
        reject(error);
        return;
      }

      if (message.type !== "ball") return;

      received.push(message);

      if (received.length === count) {
        cleanup();
        resolve(received);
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

// Fetch deliveries from the backend API.
async function getBalls(since = 0) {
  const response = await fetch(
    `${BASE_URL}/api/matches/demo/balls?since=${since}`
  );

  assert.equal(response.status, 200);

  const data = await response.json();

  const balls = Array.isArray(data)
    ? data
    : data.balls;

  assert.ok(
    Array.isArray(balls),
    "Balls API did not return an array"
  );

  return balls;
}

// Test 1: Historical delivery replay.
test("WebSocket should replay missed deliveries in sequence order", async () => {
  const balls = await getBalls(0);

  assert.ok(
    balls.length >= 2,
    "Not enough deliveries in the database"
  );

  const latestSeq = Math.max(
    ...balls.map((ball) => Number(ball.seq))
  );

  const since = Math.max(0, latestSeq - 2);

  const expectedBalls = await getBalls(since);

  const expectedSequences = expectedBalls.map(
    (ball) => Number(ball.seq)
  );

  assert.ok(expectedSequences.length >= 2);

  const ws = new WebSocket(
    `${WS_URL}?matchId=demo&since=${since}`
  );

  try {
    // Attach listener before opening the connection.
    const messagesPromise = waitForBallMessages(
      ws,
      expectedSequences.length
    );

    await waitForOpen(ws);

    const messages = await messagesPromise;

    const receivedSequences = messages.map(
      (message) => Number(message.seq)
    );

    assert.deepEqual(
      receivedSequences,
      expectedSequences
    );

    // Verify sequence numbers increase.
    for (let i = 1; i < receivedSequences.length; i++) {
      assert.ok(
        receivedSequences[i] > receivedSequences[i - 1],
        "Delivery sequence numbers should increase"
      );
    }
  } finally {
    ws.close();
  }
});

// Test 2: New live delivery.
test("WebSocket should receive a new live delivery", async () => {
  const balls = await getBalls(0);

  assert.ok(
    balls.length > 0,
    "No existing deliveries found"
  );

  const latestSeq = Math.max(
    ...balls.map((ball) => Number(ball.seq))
  );

  const ws = new WebSocket(
    `${WS_URL}?matchId=demo&since=${latestSeq}`
  );

  try {
    // Listen for the next delivery.
    const messagePromise = waitForBallMessages(
      ws,
      1,
      10000
    );

    await waitForOpen(ws);

    const messages = await messagePromise;
    const message = messages[0];

    assert.equal(message.type, "ball");

    assert.ok(
      Number(message.seq) > latestSeq,
      "New delivery sequence should be greater than previous sequence"
    );

    assert.ok(message.ball);

    assert.equal(
      Number(message.ball.seq),
      Number(message.seq)
    );
  } finally {
    ws.close();
  }
});

// Test 3: Unknown match should be rejected.
test("WebSocket should reject an unknown match", async () => {
  const ws = new WebSocket(
    `${WS_URL}?matchId=unknown_test_match&since=0`
  );

  const closed = await waitForClose(ws);

  assert.equal(closed.code, 1008);

  assert.match(
    closed.reason,
    /Match not found/i
  );
});

// Test 4: Invalid sequence should be rejected.
test("WebSocket should reject an invalid sequence number", async () => {
  const ws = new WebSocket(
    `${WS_URL}?matchId=demo&since=-1`
  );

  const closed = await waitForClose(ws);

  assert.equal(closed.code, 1008);

  assert.match(
    closed.reason,
    /Invalid matchId or sequence/i
  );
});


test("Multiple WebSocket clients should receive the same live delivery", async () => {
  const balls = await getBalls(0);

  assert.ok(balls.length > 0, "No existing deliveries found");

  const latestSeq = Math.max(
    ...balls.map((ball) => Number(ball.seq))
  );

  // Connect two independent clients.
  const client1 = new WebSocket(
    `${WS_URL}?matchId=demo&since=${latestSeq}`
  );

  const client2 = new WebSocket(
    `${WS_URL}?matchId=demo&since=${latestSeq}`
  );

  try {
    // Register listeners before waiting for connections.
    const client1MessagePromise = waitForBallMessages(
      client1,
      1,
      10000
    );

    const client2MessagePromise = waitForBallMessages(
      client2,
      1,
      10000
    );

    await Promise.all([
      waitForOpen(client1),
      waitForOpen(client2),
    ]);

    // Wait for the next simulator delivery on both clients.
    const [client1Messages, client2Messages] = await Promise.all([
      client1MessagePromise,
      client2MessagePromise,
    ]);

    const message1 = client1Messages[0];
    const message2 = client2Messages[0];

    assert.equal(message1.type, "ball");
    assert.equal(message2.type, "ball");

    // Both clients must receive the same delivery.
    assert.equal(
      Number(message1.seq),
      Number(message2.seq),
      "Both clients should receive the same sequence number"
    );

    assert.ok(
      Number(message1.seq) > latestSeq,
      "Received delivery should be newer than the previous sequence"
    );

    assert.deepEqual(message1.ball, message2.ball);

  } finally {
    client1.close();
    client2.close();
  }
});


test("WebSocket should recover missed deliveries after reconnecting", async () => {
  // Get the latest delivery sequence.
  const initialBalls = await getBalls(0);

  assert.ok(initialBalls.length > 0, "No deliveries found");

  const initialSeq = Math.max(
    ...initialBalls.map((ball) => Number(ball.seq))
  );

  // First connection.
  const client = new WebSocket(
    `${WS_URL}?matchId=demo&since=${initialSeq}`
  );

  let lastReceivedSeq;

  try {
    await waitForOpen(client);

    // Receive one new live delivery.
    const firstMessagePromise = waitForBallMessages(client, 1, 10000);

    const firstMessages = await firstMessagePromise;

    lastReceivedSeq = Number(firstMessages[0].seq);

    assert.ok(lastReceivedSeq > initialSeq);

  } finally {
    // Simulate internet disconnection.
    client.close();
  }

  // Wait until the simulator creates at least one missed delivery.
  let missedBalls = [];
  const deadline = Date.now() + 12000;

  while (Date.now() < deadline) {
    missedBalls = await getBalls(lastReceivedSeq);

    if (missedBalls.length > 0) {
      break;
    }

    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  assert.ok(
    missedBalls.length > 0,
    "Simulator did not generate a delivery during disconnection"
  );

  const expectedSequences = missedBalls.map(
    (ball) => Number(ball.seq)
  );

  // Reconnect using the last successfully received sequence.
  const reconnectClient = new WebSocket(
    `${WS_URL}?matchId=demo&since=${lastReceivedSeq}`
  );

  try {
    const replayPromise = waitForBallMessages(
      reconnectClient,
      expectedSequences.length,
      10000
    );

    await waitForOpen(reconnectClient);

    const replayedMessages = await replayPromise;

    const receivedSequences = replayedMessages.map(
      (message) => Number(message.seq)
    );

    // Verify that every missed delivery was recovered in order.
    assert.deepEqual(
      receivedSequences,
      expectedSequences,
      "Reconnected client should receive all missed deliveries in sequence order"
    );

    // Verify no old delivery was repeated.
    for (const seq of receivedSequences) {
      assert.ok(
        seq > lastReceivedSeq,
        "Replayed delivery should be newer than the last received sequence"
      );
    }

  } finally {
    reconnectClient.close();
  }
});
