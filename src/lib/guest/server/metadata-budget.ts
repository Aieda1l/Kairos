import 'server-only';

import { AbuseStorageUnavailableError, RateLimitedError } from '@/lib/abuse/types';
import type { D1DatabaseLike } from '@/lib/db/d1/types';

const CREDITS_PER_ROW = 3600;
const BUDGETS = {
  bootstrap: { burst: 4, refillPerSecond: 12 },
  source: { burst: 16, refillPerSecond: 52 },
};
const RESERVATION_LIFETIME_MS = 30_000;

export async function reserveGuestMetadataUnits(
  db: D1DatabaseLike,
  pool: 'bootstrap' | 'source',
  units: 1 | 3,
): Promise<{ notBeforeMs: number; notAfterMs: number }> {
  if ((pool !== 'bootstrap' && pool !== 'source') ||
      (units !== 1 && (pool !== 'source' || units !== 3))) {
    throw new AbuseStorageUnavailableError();
  }
  const { burst, refillPerSecond } = BUDGETS[pool];
  const capacity = burst * CREDITS_PER_ROW;
  const cost = units * CREDITS_PER_ROW;
  let reservation: { updated_at_seconds: number } | null;
  try {
    reservation = await db.prepare(`
      INSERT INTO guest_metadata_budget (pool, credits, updated_at_seconds)
      VALUES (?, ? - ?, CAST(unixepoch() AS INTEGER))
      ON CONFLICT(pool) DO UPDATE SET
        credits = MIN(?, credits + (excluded.updated_at_seconds - updated_at_seconds) * ?) - ?,
        updated_at_seconds = excluded.updated_at_seconds
      WHERE excluded.updated_at_seconds >= updated_at_seconds
        AND MIN(?, credits + (excluded.updated_at_seconds - updated_at_seconds) * ?) >= ?
      RETURNING updated_at_seconds
    `).bind(
      pool, capacity, cost,
      capacity, refillPerSecond, cost,
      capacity, refillPerSecond, cost,
    ).first<{ updated_at_seconds: number }>();
  } catch {
    throw new AbuseStorageUnavailableError();
  }
  if (reservation === null) throw new RateLimitedError(cost / refillPerSecond);

  const seconds = reservation?.updated_at_seconds;
  if (!Number.isSafeInteger(seconds) || seconds < 0) throw new AbuseStorageUnavailableError();
  const notBeforeMs = seconds * 1000;
  const notAfterMs = notBeforeMs + RESERVATION_LIFETIME_MS;
  if (!Number.isSafeInteger(notAfterMs)) throw new AbuseStorageUnavailableError();
  return { notBeforeMs, notAfterMs };
}
