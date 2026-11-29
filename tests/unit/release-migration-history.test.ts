import { expect, it } from 'vitest';
import { approvedMigrations, acceptsReleaseMigrationHistory } from '../../scripts/lib/release-state.mjs';

it('permits staging over the existing seven migrations and a repeat deployment', () => {
  expect(approvedMigrations.at(-1)).toBe('0008_guest_metadata_budget.sql');
  const production = approvedMigrations.slice(0, 7);
  for (const phase of ['baseline','staged']) {
    expect(acceptsReleaseMigrationHistory(phase, production)).toBe(true);
    expect(acceptsReleaseMigrationHistory(phase, approvedMigrations)).toBe(true);
  }
});

it('keeps the original bootstrap history valid before migrating and checks exact ordering', () => {
  expect(acceptsReleaseMigrationHistory('baseline', approvedMigrations.slice(0,3))).toBe(true);
  expect(acceptsReleaseMigrationHistory('staged', approvedMigrations.slice(0,6))).toBe(false);
  expect(acceptsReleaseMigrationHistory('staged', [...approvedMigrations].reverse())).toBe(false);
});

it('requires the complete history before promotion', () => {
  expect(acceptsReleaseMigrationHistory('migrated', approvedMigrations.slice(0,7))).toBe(false);
  expect(acceptsReleaseMigrationHistory('migrated', approvedMigrations)).toBe(true);
});
