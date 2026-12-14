export type RateLimitRecord = {
  keyHash: string;
  windowStartedAt: Date;
  attempts: number;
  blockedUntil?: Date | null;
};

type QueryLike<T> = PromiseLike<T> | { lean(): PromiseLike<T> };

export type RateLimitStore = {
  findOne(filter: Record<string, unknown>): QueryLike<RateLimitRecord | null>;
  findOneAndUpdate(
    filter: Record<string, unknown>,
    update: Record<string, unknown>,
    options: Record<string, unknown>,
  ): QueryLike<RateLimitRecord | null>;
  updateOne(
    filter: Record<string, unknown>,
    update: Record<string, unknown>,
  ): QueryLike<unknown>;
  deleteOne(filter: Record<string, unknown>): QueryLike<unknown>;
};

function isDuplicateKeyError(error: unknown) {
  return Boolean(
    error &&
    typeof error === "object" &&
    (error as { code?: number }).code === 11000,
  );
}

async function resolve<T>(query: QueryLike<T>) {
  if (typeof query === "object" && query !== null && "lean" in query) {
    return query.lean();
  }
  return query;
}

export async function isRateLimited(
  store: RateLimitStore,
  keyHash: string,
  now = new Date(),
  windowMs: number,
) {
  const record = await resolve(store.findOne({ keyHash }));
  if (!record) return false;
  const windowExpired =
    now.getTime() - new Date(record.windowStartedAt).getTime() >= windowMs;
  return (
    !windowExpired && Boolean(record.blockedUntil && record.blockedUntil > now)
  );
}

export async function recordFailedLogin(
  store: RateLimitStore,
  keyHash: string,
  windowMs: number,
  maxAttempts: number,
  now = new Date(),
) {
  const expiredBefore = new Date(now.getTime() - windowMs);

  for (let retry = 0; retry < 3; retry += 1) {
    try {
      const existing = await resolve(
        store.findOneAndUpdate(
          { keyHash },
          {
            $setOnInsert: {
              keyHash,
              windowStartedAt: now,
              attempts: 1,
              blockedUntil: null,
            },
          },
          { upsert: true, new: false },
        ),
      );

      if (!existing) {
        return {
          keyHash,
          windowStartedAt: now,
          attempts: 1,
          blockedUntil: null,
        };
      }

      const reset = await resolve(
        store.findOneAndUpdate(
          { keyHash, windowStartedAt: { $lte: expiredBefore } },
          { $set: { windowStartedAt: now, attempts: 1, blockedUntil: null } },
          { new: true },
        ),
      );
      if (reset) return reset;

      const incremented = await resolve(
        store.findOneAndUpdate(
          { keyHash, windowStartedAt: { $gt: expiredBefore } },
          { $inc: { attempts: 1 } },
          { new: true },
        ),
      );
      if (!incremented) continue;

      if (incremented.attempts >= maxAttempts) {
        await resolve(
          store.updateOne(
            {
              keyHash,
              windowStartedAt: incremented.windowStartedAt,
              attempts: { $gte: maxAttempts },
            },
            { $set: { blockedUntil: new Date(now.getTime() + windowMs) } },
          ),
        );
      }
      return incremented;
    } catch (error) {
      if (!isDuplicateKeyError(error) || retry === 2) throw error;
    }
  }

  throw new Error("Não foi possível registrar a tentativa de autenticação");
}

export async function clearFailedLogins(
  store: RateLimitStore,
  keyHash: string,
) {
  await resolve(store.deleteOne({ keyHash }));
}
