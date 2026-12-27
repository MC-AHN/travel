import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getDailyBackupsToDelete,
  getFullBackupsToDelete
} from './prune-supabase-backups.mjs';

const now = new Date('2026-12-11T00:00:00.000Z');

function backup(name, daysAgo) {
  return {
    Name: name,
    IsDir: false,
    ModTime: new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1000).toISOString()
  };
}

test('keeps four weekly full backups and one monthly backup independently', () => {
  const files = [
    backup('weekly-newest.gpg', 2),
    backup('weekly-2.gpg', 9),
    backup('manual-extra.gpg', 10),
    backup('weekly-4.gpg', 25),
    backup('weekly-old.gpg', 31),
    backup('monthly-newest.gpg', 16),
    backup('monthly-old.gpg', 40)
  ];

  assert.deepEqual(
    getFullBackupsToDelete(files, now).map(file => file.Name).sort(),
    ['monthly-old.gpg', 'weekly-old.gpg']
  );
});

test('includes legacy root full archives in the four-weekly limit', () => {
  const files = [
    backup('weekly-1.gpg', 2),
    backup('2026-12-08T00-00-00Z-supabase.tar.gz.gpg', 5),
    backup('weekly-2.gpg', 9),
    backup('weekly-3.gpg', 18),
    backup('weekly-4.gpg', 26),
    backup('monthly-latest.gpg', 3)
  ];

  assert.deepEqual(
    getFullBackupsToDelete(files, now).map(file => file.Name),
    ['weekly-4.gpg']
  );
});

test('keeps only the seven newest database backups by count', () => {
  const files = Array.from({ length: 10 }, (_value, index) =>
    backup(`daily-${index}.gpg`, index)
  );

  assert.deepEqual(
    getDailyBackupsToDelete(files, now).map(file => file.Name).sort(),
    ['daily-7.gpg', 'daily-8.gpg', 'daily-9.gpg']
  );
});
