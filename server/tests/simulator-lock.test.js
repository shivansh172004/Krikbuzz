
import test from "node:test";
import assert from "node:assert/strict";

import pool from "../src/config/database.js";

const TEST_LOCK_ID = "73482910492832";

test(
  "PostgreSQL simulator lock should allow only one leader",
  async () => {
    const instanceA = await pool.connect();
    const instanceB = await pool.connect();

    let instanceALocked = false;
    let instanceBLocked = false;

    try {
      // Instance A attempts to acquire the lock.
      const firstResult = await instanceA.query(
        "SELECT pg_try_advisory_lock($1::bigint) AS acquired",
        [TEST_LOCK_ID]
      );

      instanceALocked = firstResult.rows[0].acquired;

      assert.equal(
        instanceALocked,
        true,
        "First instance should acquire the lock"
      );

      // Instance B attempts to acquire the same lock.
      const secondResult = await instanceB.query(
        "SELECT pg_try_advisory_lock($1::bigint) AS acquired",
        [TEST_LOCK_ID]
      );

      instanceBLocked = secondResult.rows[0].acquired;

      assert.equal(
        instanceBLocked,
        false,
        "Second instance must not acquire an occupied lock"
      );

      // Instance A releases its lock.
      const releaseResult = await instanceA.query(
        "SELECT pg_advisory_unlock($1::bigint) AS released",
        [TEST_LOCK_ID]
      );

      instanceALocked = false;

      assert.equal(
        releaseResult.rows[0].released,
        true,
        "First instance should release its lock"
      );

      // Instance B retries after A releases the lock.
      const retryResult = await instanceB.query(
        "SELECT pg_try_advisory_lock($1::bigint) AS acquired",
        [TEST_LOCK_ID]
      );

      instanceBLocked = retryResult.rows[0].acquired;

      assert.equal(
        instanceBLocked,
        true,
        "Second instance should acquire the released lock"
      );
    } finally {
      // Ensure the test never leaves its advisory lock behind.
      if (instanceALocked) {
        await instanceA.query(
          "SELECT pg_advisory_unlock($1::bigint)",
          [TEST_LOCK_ID]
        );
      }

      if (instanceBLocked) {
        await instanceB.query(
          "SELECT pg_advisory_unlock($1::bigint)",
          [TEST_LOCK_ID]
        );
      }

      instanceA.release();
      instanceB.release();
    }
  }
);
test.after(async () => { 
  await pool.end();
 }
);