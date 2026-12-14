import assert from "node:assert/strict";
import test from "node:test";

import {
  isRateLimited,
  recordFailedLogin,
  type RateLimitRecord,
  type RateLimitStore,
} from "../src/lib/auth-rate-limit.ts";

class MemoryRateLimitStore implements RateLimitStore {
  record: RateLimitRecord | null = null;
  throwDuplicateOnce = false;

  findOne() {
    return Promise.resolve(this.record ? { ...this.record } : null);
  }

  findOneAndUpdate(
    filter: Record<string, unknown>,
    update: Record<string, unknown>,
  ) {
    const windowFilter = filter.windowStartedAt as
      Record<string, Date> | undefined;
    if (update.$setOnInsert && !this.record) {
      if (this.throwDuplicateOnce) {
        this.throwDuplicateOnce = false;
        return Promise.reject(
          Object.assign(new Error("duplicate"), { code: 11000 }),
        );
      }
      const insert = update.$setOnInsert as Record<string, unknown>;
      this.record = insert as unknown as RateLimitRecord;
      return Promise.resolve(null);
    }
    if (!this.record) return Promise.resolve(null);
    if (windowFilter?.$lte && this.record.windowStartedAt > windowFilter.$lte)
      return Promise.resolve(null);
    if (windowFilter?.$gt && this.record.windowStartedAt <= windowFilter.$gt)
      return Promise.resolve(null);
    if (update.$set) Object.assign(this.record, update.$set);
    if (update.$inc)
      this.record.attempts += Number(
        (update.$inc as Record<string, number>).attempts || 0,
      );
    return Promise.resolve({ ...this.record });
  }

  updateOne(_filter: Record<string, unknown>, update: Record<string, unknown>) {
    if (this.record && update.$set) Object.assign(this.record, update.$set);
    return Promise.resolve({});
  }

  deleteOne() {
    this.record = null;
    return Promise.resolve({});
  }
}

test("concurrent failures increment one persistent counter atomically", async () => {
  const store = new MemoryRateLimitStore();
  const now = new Date("2026-12-14T12:00:00.000Z");
  await Promise.all(
    Array.from({ length: 10 }, () =>
      recordFailedLogin(store, "client", 900_000, 5, now),
    ),
  );
  assert.equal(store.record?.attempts, 10);
  assert.equal(await isRateLimited(store, "client", now, 900_000), true);
});

test("expired windows reset instead of inheriting the previous block", async () => {
  const store = new MemoryRateLimitStore();
  const old = new Date("2026-12-14T11:00:00.000Z");
  store.record = {
    keyHash: "client",
    windowStartedAt: old,
    attempts: 8,
    blockedUntil: new Date("2026-12-14T11:15:00.000Z"),
  };
  const now = new Date("2026-12-14T12:00:00.000Z");
  await recordFailedLogin(store, "client", 900_000, 5, now);
  assert.equal(store.record?.attempts, 1);
  assert.equal(await isRateLimited(store, "client", now, 900_000), false);
});

test("retries a unique-key conflict during first insertion", async () => {
  const store = new MemoryRateLimitStore();
  store.throwDuplicateOnce = true;
  await recordFailedLogin(store, "client", 900_000, 5, new Date());
  assert.equal(store.record?.attempts, 1);
});
