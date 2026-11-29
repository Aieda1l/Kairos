import { afterEach, beforeEach, expect, test } from 'vitest';
import { AbuseStorageUnavailableError, RateLimitedError } from '@/lib/abuse/types';
import { reserveGuestMetadataUnits } from '@/lib/guest/server/metadata-budget';
import { openD1TestDatabase } from '../helpers/d1-test-db';

let fixture: ReturnType<typeof openD1TestDatabase>;
let databaseSeconds: number;

beforeEach(() => {
  fixture = openD1TestDatabase();
  databaseSeconds = 1_700_000_000;
  fixture.sqlite.function('unixepoch', () => databaseSeconds);
});

afterEach(() => fixture.close());

function buckets() {
  return fixture.sqlite.prepare('SELECT * FROM guest_metadata_budget ORDER BY pool').all();
}

test('exhausted bootstrap preserves its own row and the independent source budget', async () => {
  for (let i = 0; i < 4; i++) await reserveGuestMetadataUnits(fixture.db, 'bootstrap', 1);

  const beforeDenial = buckets();
  const changes = fixture.sqlite.prepare('SELECT total_changes() AS count').get();
  await expect(reserveGuestMetadataUnits(fixture.db, 'bootstrap', 1)).rejects.toMatchObject({
    code: 'RATE_LIMITED',
    retryAfterSeconds: 300,
  });
  expect(buckets()).toEqual(beforeDenial);
  expect(fixture.sqlite.prepare('SELECT total_changes() AS count').get()).toEqual(changes);

  for (let i = 0; i < 16; i++) await reserveGuestMetadataUnits(fixture.db, 'source', 1);
  await expect(reserveGuestMetadataUnits(fixture.db, 'source', 1)).rejects.toBeInstanceOf(RateLimitedError);
});

test('refills bootstrap by one row after 300 database seconds', async () => {
  for (let i = 0; i < 4; i++) await reserveGuestMetadataUnits(fixture.db, 'bootstrap', 1);

  databaseSeconds += 299;
  await expect(reserveGuestMetadataUnits(fixture.db, 'bootstrap', 1)).rejects.toBeInstanceOf(RateLimitedError);
  databaseSeconds += 1;
  await expect(reserveGuestMetadataUnits(fixture.db, 'bootstrap', 1)).resolves.toEqual({
    notBeforeMs: 1_700_000_300_000,
    notAfterMs: 1_700_000_330_000,
  });
});

test('refills source by 52 integer credits per elapsed second and caps at 16 rows', async () => {
  for (let i = 0; i < 16; i++) await reserveGuestMetadataUnits(fixture.db, 'source', 1);

  databaseSeconds += 69;
  await expect(reserveGuestMetadataUnits(fixture.db, 'source', 1)).rejects.toBeInstanceOf(RateLimitedError);
  databaseSeconds += 1;
  await expect(reserveGuestMetadataUnits(fixture.db, 'source', 1)).resolves.toEqual({
    notBeforeMs: 1_700_000_070_000,
    notAfterMs: 1_700_000_100_000,
  });
  // 70 seconds yielded 3,640 credits. Spending 3,600 left 40.
  databaseSeconds += 69;
  await expect(reserveGuestMetadataUnits(fixture.db, 'source', 1)).resolves.toBeDefined();

  databaseSeconds += 86_400;
  for (let i = 0; i < 16; i++) await reserveGuestMetadataUnits(fixture.db, 'source', 1);
  await expect(reserveGuestMetadataUnits(fixture.db, 'source', 1)).rejects.toBeInstanceOf(RateLimitedError);
});

test('caps overlapping three-row source reservations without partial debits', async () => {
  const results = await Promise.allSettled(
    Array.from({ length: 25 }, () => reserveGuestMetadataUnits(fixture.db, 'source', 3)),
  );
  expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(5);
  for (const result of results) {
    if (result.status === 'rejected') {
      expect(result.reason).toBeInstanceOf(RateLimitedError);
      expect(result.reason.retryAfterSeconds).toBe(208);
    }
  }
  await reserveGuestMetadataUnits(fixture.db, 'source', 1);
  await expect(reserveGuestMetadataUnits(fixture.db, 'source', 1)).rejects.toBeInstanceOf(RateLimitedError);
  await expect(reserveGuestMetadataUnits(fixture.db, 'bootstrap', 1)).resolves.toBeDefined();
});

test('denies a regressed database clock even with available credits', async () => {
  await reserveGuestMetadataUnits(fixture.db, 'source', 1);
  const beforeDenial = buckets();
  databaseSeconds -= 1;
  await expect(reserveGuestMetadataUnits(fixture.db, 'source', 1)).rejects.toBeInstanceOf(RateLimitedError);
  expect(buckets()).toEqual(beforeDenial);
  databaseSeconds += 1;
  await expect(reserveGuestMetadataUnits(fixture.db, 'source', 1)).resolves.toBeDefined();
});

test('rejects invalid reservations before making a write', async () => {
  await expect(reserveGuestMetadataUnits(fixture.db, 'bootstrap', 3)).rejects.toBeInstanceOf(AbuseStorageUnavailableError);
  await expect(reserveGuestMetadataUnits(fixture.db, 'source', 2 as 1)).rejects.toBeInstanceOf(AbuseStorageUnavailableError);
  await expect(reserveGuestMetadataUnits(fixture.db, 'arbitrary' as 'source', 1)).rejects.toBeInstanceOf(AbuseStorageUnavailableError);
  expect(buckets()).toEqual([]);
});

test('maps a database error to an abuse storage error', async () => {
  fixture.sqlite.exec('DROP TABLE guest_metadata_budget');
  await expect(reserveGuestMetadataUnits(fixture.db, 'source', 1)).rejects.toBeInstanceOf(AbuseStorageUnavailableError);
});
