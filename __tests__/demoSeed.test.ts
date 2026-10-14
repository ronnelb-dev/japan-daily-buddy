const { makeSeedRows, buildPreflightSql, buildApplySql, ROW_COUNTS, TABLES } = require('../scripts/seed-demo-cloud.cjs');

const USER_ID = '11111111-1111-4111-8111-111111111111';
const EMAIL = 'demo@example.com';

it('prepares the agreed fictional rows for one account', () => {
  const rows = makeSeedRows(USER_ID, EMAIL, new Date('2026-10-14T00:00:00Z'));
  for (const table of TABLES) {
    expect(rows[table]).toHaveLength(ROW_COUNTS[table]);
    expect(rows[table].every((row: { user_id: string }) => row.user_id === USER_ID)).toBe(true);
  }
  expect(rows.profiles[0]).toMatchObject({ display_name: 'Demo User (sample)', ward: 'Shinjuku' });
  expect(rows.user_settings[0].ai_settings.realAiEnabled).toBe(false);
  expect(rows.user_settings[0].reminder_settings.trashRemindersEnabled).toBe(false);
  expect(rows.saved_document_summaries[0].warnings[0]).toContain('Demo');
  expect(rows.saved_grocery_scans[0].warnings[0]).toContain('allergy');
  expect(rows.ai_history_previews.map((item: { saved_result_id: string }) => item.saved_result_id)).toEqual([
    'demo-2026-document-bill', 'demo-2026-grocery-onigiri',
  ]);
});

it('generates a guarded, idempotent transaction without supplied UUID row ids', () => {
  const rows = makeSeedRows(USER_ID, EMAIL, new Date('2026-10-14T00:00:00Z'));
  const sql = buildApplySql(USER_ID, EMAIL, rows);
  expect(sql).toContain("raise exception 'Target account does not match or contains non-demo backup data'");
  expect(sql).toContain('on conflict do nothing');
  expect(sql).not.toMatch(/insert into public\.expenses \(id,/);
  expect(sql).toContain('commit;');
  expect(buildPreflightSql(USER_ID, EMAIL)).toContain('upsert_indexes_ready');
  expect(buildPreflightSql(USER_ID, EMAIL)).toContain('safe_to_seed');
  expect(sql).toContain("ai_settings->>'demoSeed'");
});
