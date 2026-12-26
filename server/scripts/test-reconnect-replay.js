
import WebSocket from "ws";

const API_URL =
  process.env.API_BASE_URL ||
  "https://krikbuzz-live-api-cffv.onrender.com";

const MATCH_ID = "demo";
const WAIT_FOR_INITIAL_BALLS = 2;
const DISCONNECT_DURATION_MS = 10000;
const CONNECTION_TIMEOUT_MS = 15000;

const sleep = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

async function getBallsSince(seq) {
  const response = await fetch(
    `${API_URL}/api/matches/${MATCH_ID}/balls?since=${seq}`
  );

  if (!response.ok) {
    throw new Error(
      `Balls API returned HTTP ${response.status}`
    );
  }

  const data = await response.json();

  if (!Array.isArray(data.balls)) {
    throw new Error("Invalid balls API response");
  }

  return data.balls;
}

function connectAndCollect(since, options = {}) {
  const {
    stopAtReplayComplete = false,
    onBall = () => {},
  } = options;

  return new Promise((resolve, reject) => {
    const wsUrl =
      `${API_URL.replace(/^http/, "ws")}/ws` +
      `?matchId=${encodeURIComponent(MATCH_ID)}` +
      `&since=${since}`;

    const ws = new WebSocket(wsUrl);

    const balls = [];
    let replayComplete = false;
    let connected = false;
    let settled = false;

    const timeout = setTimeout(() => {
      if (settled) return;

      settled = true;
      ws.terminate();

      reject(
        new Error("WebSocket connection/replay timed out")
      );
    }, CONNECTION_TIMEOUT_MS);

    function finish(error = null) {
      if (settled) return;

      settled = true;
      clearTimeout(timeout);

      if (error) {
        reject(error);
      } else {
        resolve({
          ws,
          balls,
          replayComplete,
        });
      }
    }

    ws.on("open", () => {
      connected = true;
      console.log(`[WebSocket] Connected since seq ${since}`);
    });

    ws.on("message", (raw) => {
      let message;

      try {
        message = JSON.parse(raw.toString());
      } catch {
        return;
      }

      if (message.type === "error") {
        finish(new Error(message.message));
        return;
      }

      if (message.type === "ball") {
        const seq = Number(message.seq);

        balls.push(seq);
        onBall(seq);

        console.log(`[Ball received] seq=${seq}`);
      }

      if (message.type === "replay_complete") {
        replayComplete = true;

        console.log(
          `[Replay complete] lastSeq=${message.lastSeq}`
        );

        if (stopAtReplayComplete) {
          finish();
        }
      }
    });

    ws.on("error", (error) => {
      if (!connected) {
        finish(error);
      }
    });

    ws.on("close", () => {
      if (!settled && !stopAtReplayComplete) {
        finish();
      }
    });
  });
}

async function waitForInitialBalls(since) {
  return new Promise((resolve, reject) => {
    const wsUrl =
      `${API_URL.replace(/^http/, "ws")}/ws` +
      `?matchId=${encodeURIComponent(MATCH_ID)}` +
      `&since=${since}`;

    const ws = new WebSocket(wsUrl);

    const received = [];
    let settled = false;

    const timeout = setTimeout(() => {
      if (settled) return;

      settled = true;
      ws.terminate();

      reject(
        new Error("Timed out waiting for initial deliveries")
      );
    }, 20000);

    function finish(error = null) {
      if (settled) return;

      settled = true;
      clearTimeout(timeout);

      if (error) {
        reject(error);
      } else {
        ws.close();
        resolve(received);
      }
    }

    ws.on("message", (raw) => {
      let message;

      try {
        message = JSON.parse(raw.toString());
      } catch {
        return;
      }

      if (message.type === "error") {
        finish(new Error(message.message));
        return;
      }

      if (message.type === "ball") {
        received.push(Number(message.seq));

        console.log(
          `[Initial connection] Received seq=${message.seq}`
        );

        if (received.length >= WAIT_FOR_INITIAL_BALLS) {
          finish();
        }
      }
    });

    ws.on("error", (error) => {
      finish(error);
    });
  });
}

async function main() {
  console.log("\nKrikbuzz Live - Reconnection Replay Test\n");

  // 1. Check backend health.
  const health = await fetch(`${API_URL}/api/health`);

  if (!health.ok) {
    throw new Error("Backend health check failed");
  }

  console.log("[1/5] Backend is healthy");

  // 2. Establish an initial sequence checkpoint.
  const existingBalls = await getBallsSince(0);

  const initialSeq = existingBalls.reduce(
    (max, ball) => Math.max(max, Number(ball.seq)),
    0
  );

  console.log(`[2/5] Initial sequence: ${initialSeq}`);

  // 3. Connect and receive at least two new deliveries.
  console.log("[3/5] Connecting initial client...");

  const initialBalls = await waitForInitialBalls(initialSeq);

  const lastReceivedSeq = initialBalls.at(-1);

  if (!lastReceivedSeq) {
    throw new Error("No initial delivery received");
  }

  console.log(
    `[Initial connection] Last received sequence: ${lastReceivedSeq}`
  );

  // 4. Simulate network disconnection.
  console.log(
    `\n[4/5] Client disconnected for ${DISCONNECT_DURATION_MS / 1000} seconds...`
  );

  await sleep(DISCONNECT_DURATION_MS);

  // Fetch the deliveries missed during disconnection.
  const expectedBalls = await getBallsSince(lastReceivedSeq);

  const expectedSequences = expectedBalls.map(
    (ball) => Number(ball.seq)
  );

  console.log(
    `Expected missed deliveries: ${expectedSequences.length}`
  );

  if (expectedSequences.length === 0) {
    throw new Error(
      "No missed deliveries were generated. Retry the test."
    );
  }

  // 5. Reconnect with the last successfully received sequence.
  console.log(
    `\n[5/5] Reconnecting from sequence ${lastReceivedSeq}...`
  );

  const replayResult = await connectAndCollect(
    lastReceivedSeq,
    {
      stopAtReplayComplete: true,
    }
  );

  const actualSequences = replayResult.balls;

  // Every expected delivery must appear in the replay.
  const missing = expectedSequences.filter(
    (seq) => !actualSequences.includes(seq)
  );

  // Replayed deliveries must be strictly increasing.
  const ordered = actualSequences.every(
    (seq, index) =>
      index === 0 || seq > actualSequences[index - 1]
  );

  // No duplicate sequence numbers.
  const unique = new Set(actualSequences).size ===
    actualSequences.length;

  // The expected database deliveries must match the
  // beginning of the replay stream in exact order.
  const expectedPrefixMatches =
    expectedSequences.every(
      (seq, index) => actualSequences[index] === seq
    );

  const passed =
    replayResult.replayComplete &&
    missing.length === 0 &&
    ordered &&
    unique &&
    expectedPrefixMatches;

  console.log("\n========== REPLAY TEST RESULTS ==========\n");

  console.log(`Last sequence before disconnect: ${lastReceivedSeq}`);
  console.log(`Expected missed deliveries: ${expectedSequences.length}`);
  console.log(`Replayed deliveries: ${actualSequences.length}`);
  console.log(`Missing deliveries: ${missing.length}`);
  console.log(`Sequence order correct: ${ordered}`);
  console.log(`No duplicate sequences: ${unique}`);
  console.log(`Replay complete received: ${replayResult.replayComplete}`);
  console.log(`Expected replay prefix matches: ${expectedPrefixMatches}`);

  console.log("\n========================================");

  console.log(
    passed
      ? "PASS: Reconnection replay checks passed."
      : "FAIL: Reconnection replay checks failed."
  );

  if (missing.length > 0) {
    console.log("Missing sequence numbers:", missing);
  }

  if (replayResult.ws.readyState === WebSocket.OPEN) {
    replayResult.ws.close();
  }

  if (!passed) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error("\nREPLAY TEST FAILED:", error.message);
  process.exitCode = 1;
});
