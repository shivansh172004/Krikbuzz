import WebSocket from "ws";

const API_URL =
  process.env.API_BASE_URL ||
  "https://krikbuzz-live-api-cffv.onrender.com";

const MATCH_ID = "demo";
const CLIENT_COUNT = 50;
const TEST_DURATION_MS = 30000;
const LATENCY_LIMIT_MS = 1000;

const clients = [];
const deliveries = new Map();

let connectionErrors = 0;
let duplicateDeliveries = 0;

const sleep = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

function recordDelivery(clientId, message) {
  if (message.type !== "ball") return;

  const seq = Number(message.seq);

  if (!Number.isSafeInteger(seq)) return;

  if (!deliveries.has(seq)) {
    deliveries.set(seq, {
      receivedBy: new Set(),
      timestamps: [],
    });
  }

  const delivery = deliveries.get(seq);

  if (delivery.receivedBy.has(clientId)) {
    duplicateDeliveries++;
    return;
  }

  delivery.receivedBy.add(clientId);
  delivery.timestamps.push(Date.now());
}

async function getLatestSequence() {
  const response = await fetch(
    `${API_URL}/api/matches/${MATCH_ID}/balls?since=0`
  );

  if (!response.ok) {
    throw new Error(
      `Balls API failed: HTTP ${response.status}`
    );
  }

  const data = await response.json();

  if (!Array.isArray(data.balls)) {
    throw new Error("Invalid balls API response");
  }

  const latest = data.balls.reduce(
    (maximum, ball) =>
      Math.max(maximum, Number(ball.seq)),
    0
  );

  return latest;
}

function connectClient(clientId, since) {
  return new Promise((resolve, reject) => {
    const url =
      `${API_URL.replace(/^http/, "ws")}/ws` +
      `?matchId=${encodeURIComponent(MATCH_ID)}` +
      `&since=${since}`;

    const ws = new WebSocket(url);

    const client = {
      id: clientId,
      ws,
      connected: false,
      receivedSequences: new Set(),
    };

    clients.push(client);

    const timeout = setTimeout(() => {
      if (!client.connected) {
        ws.terminate();
        reject(
          new Error(`Client ${clientId} connection timeout`)
        );
      }
    }, 15000);

    ws.on("open", () => {
      client.connected = true;
      clearTimeout(timeout);
      resolve(client);
    });

    ws.on("message", (raw) => {
      let message;

      try {
        message = JSON.parse(raw.toString());
      } catch {
        return;
      }

      if (message.type === "error") {
        console.error(
          `[Client ${clientId}] Server error:`,
          message.message
        );
        return;
      }

      if (message.type === "ball") {
        const seq = Number(message.seq);

        if (client.receivedSequences.has(seq)) {
          duplicateDeliveries++;
          return;
        }

        client.receivedSequences.add(seq);
        recordDelivery(clientId, message);
      }
    });

    ws.on("error", (error) => {
      connectionErrors++;

      if (!client.connected) {
        clearTimeout(timeout);
        reject(error);
      }
    });

    ws.on("close", () => {
      client.connected = false;
    });
  });
}

function printResults() {
  console.log("\n========== LOAD TEST RESULTS ==========\n");

  const connected = clients.filter(
    (client) => client.connected
  ).length;

  console.log(`Requested clients: ${CLIENT_COUNT}`);
  console.log(`Currently connected: ${connected}`);
  console.log(`Connection errors: ${connectionErrors}`);
  console.log(`Observed deliveries: ${deliveries.size}`);
  console.log(`Duplicate deliveries: ${duplicateDeliveries}`);

  let incompleteDeliveries = 0;
  let maximumFanoutSpread = 0;
  let totalFanoutSpread = 0;
  let measuredDeliveries = 0;

  for (const [seq, delivery] of deliveries) {
    const received = delivery.receivedBy.size;

    if (received !== CLIENT_COUNT) {
      incompleteDeliveries++;

      console.log(
        `Sequence ${seq}: received by ${received}/${CLIENT_COUNT} clients`
      );
    }

    if (delivery.timestamps.length > 1) {
      const spread =
        Math.max(...delivery.timestamps) -
        Math.min(...delivery.timestamps);

      maximumFanoutSpread = Math.max(
        maximumFanoutSpread,
        spread
      );

      totalFanoutSpread += spread;
      measuredDeliveries++;
    }
  }

  const averageFanoutSpread =
    measuredDeliveries > 0
      ? totalFanoutSpread / measuredDeliveries
      : 0;

  console.log("\n---------- DELIVERY METRICS ----------");

  console.log(
    `Incomplete deliveries: ${incompleteDeliveries}`
  );

  console.log(
    `Maximum client arrival spread: ${maximumFanoutSpread} ms`
  );

  console.log(
    `Average client arrival spread: ${averageFanoutSpread.toFixed(2)} ms`
  );

  console.log("\n---------- RESULT ----------");

  const passed =
    connected === CLIENT_COUNT &&
    deliveries.size > 0 &&
    incompleteDeliveries === 0 &&
    duplicateDeliveries === 0 &&
    maximumFanoutSpread < LATENCY_LIMIT_MS;

  console.log(
    passed
      ? "PASS: All observed deliveries reached all 50 clients."
      : "CHECK: One or more load-test conditions were not satisfied."
  );

  console.log(
    "\nNote: Client arrival spread is not absolute server-to-client latency."
  );
  console.log(
    "Reconnect replay and end-to-end latency need separate verification."
  );
}

async function main() {
  console.log("Krikbuzz Live - 50 Client Load Test");
  console.log("Backend:", API_URL);

  // Verify backend health.
  const healthResponse = await fetch(
    `${API_URL}/api/health`
  );

  if (!healthResponse.ok) {
    throw new Error("Backend health check failed");
  }

  console.log("[1/3] Backend health check passed");

  // Get the latest sequence before connecting.
  const latestSeq = await getLatestSequence();

  console.log(
    `[2/3] Latest sequence before test: ${latestSeq}`
  );

  // Connect all clients using the same replay checkpoint.
  console.log(
    `[3/3] Connecting ${CLIENT_COUNT} WebSocket clients...`
  );

  const results = await Promise.allSettled(
    Array.from(
      { length: CLIENT_COUNT },
      (_, index) => connectClient(index + 1, latestSeq)
    )
  );

  const failedConnections = results.filter(
    (result) => result.status === "rejected"
  );

  for (const failure of failedConnections) {
    console.error(
      "[Connection failed]",
      failure.reason?.message
    );
  }

  console.log(
    `${CLIENT_COUNT - failedConnections.length}/${CLIENT_COUNT} clients connected.`
  );

  if (failedConnections.length > 0) {
    console.log(
      "Waiting period will still run so partial results can be inspected."
    );
  }

  console.log(
    `Collecting deliveries for ${TEST_DURATION_MS / 1000} seconds...`
  );

  await sleep(TEST_DURATION_MS);

  printResults();

  // Close all test connections.
  for (const client of clients) {
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.close();
    }
  }

  await sleep(500);
}

main().catch((error) => {
  console.error("\nLOAD TEST FAILED:", error.message);

  for (const client of clients) {
    client.ws.terminate();
  }

  process.exitCode = 1;
});
