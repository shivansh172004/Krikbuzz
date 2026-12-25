import { getRedisClients, isRedisConnected } from "../config/redis.js";

const CHANNEL_PREFIX = "krikbuzz:match:";

export async function publishMatchEvent(matchId, event) {
  if (!isRedisConnected()) {
    return false;
  }

  try {
    const { publisher } = getRedisClients();

    await publisher.publish(
      `${CHANNEL_PREFIX}${matchId}`,
      JSON.stringify(event)
    );

    return true;
  } catch (error) {
    console.error("[Redis] Publish failed:", error.message);
    return false;
  }
}

export async function subscribeToMatchEvents(handler) {
  if (!isRedisConnected()) {
    return false;
  }

  const { subscriber } = getRedisClients();

  await subscriber.pSubscribe(
    `${CHANNEL_PREFIX}*`,
    (message, channel) => {
      try {
        const event = JSON.parse(message);
        const matchId = channel.slice(CHANNEL_PREFIX.length);

        handler(matchId, event);
      } catch (error) {
        console.error("[Redis] Invalid event:", error.message);
      }
    }
  );

  console.log("[Redis] Subscribed to match event channels");

  return true;
}
