import { createClient } from "redis";

let publisher;
let subscriber;
let redisConnected = false;

export async function connectRedis() {
  if (!process.env.REDIS_URL) {
    throw new Error("REDIS_URL environment variable is missing");
  }

  publisher = createClient({
    url: process.env.REDIS_URL,
    socket: {
      reconnectStrategy: (retries) =>
        Math.min(retries * 1000, 5000),
    },
  });

  subscriber = publisher.duplicate();

  publisher.on("error", (error) => {
    console.error("[Redis Publisher]", error.message);
  });

  subscriber.on("error", (error) => {
    console.error("[Redis Subscriber]", error.message);
  });

  await Promise.all([
    publisher.connect(),
    subscriber.connect(),
  ]);

  redisConnected = true;

  const pong = await publisher.ping();

  console.log("[Redis] Connected successfully:", pong);

  return true;
}

export function getRedisClients() {
  return { publisher, subscriber };
}

export function isRedisConnected() {
  return redisConnected &&
    publisher?.isReady &&
    subscriber?.isReady;
}

export async function disconnectRedis() {
  redisConnected = false;

  await Promise.all(
    [publisher, subscriber]
      .filter((client) => client?.isOpen)
      .map((client) => client.quit())
  );
}
