#!/usr/bin/env node
/** Explicit production demo seed. Dry-run by default; never run from `supabase db reset`. */
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const EXPECTED_PROJECT_REF = 'wqwikywhlkcnpwphccqz';
const DEMO_PREFIX = 'demo-2026-';
const DEMO_MARKER = 'jdb-demo-2026';
const TABLES = [
  'profiles', 'user_settings', 'expenses', 'saved_phrases', 'garbage_settings',
  'saved_document_summaries', 'saved_grocery_scans', 'ai_history_previews',
];
const ROW_COUNTS = {
  profiles: 1, user_settings: 1, expenses: 5, saved_phrases: 3,
  garbage_settings: 1, saved_document_summaries: 1, saved_grocery_scans: 1,
  ai_history_previews: 2,
};

function sqlLiteral(value) {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error('Invalid numeric seed value.');
    return String(value);
  }
  if (typeof value === 'object') return `${sqlLiteral(JSON.stringify(value))}::jsonb`;
  return `'${String(value).replaceAll("'", "''")}'`;
}

function makeSeedRows(userId, email, now = new Date()) {
  const timestamp = now.toISOString();
  const dateDaysAgo = (days) => new Date(now.getTime() - days * 86400000).toISOString().slice(0, 10);
  const base = { user_id: userId, created_at: timestamp, updated_at: timestamp };
  const reminderSettings = {
    trashRemindersEnabled: false, moveInRemindersEnabled: false,
    emergencyBagReminderEnabled: false, weeklyExpenseReviewEnabled: false,
    trashReminderEveningTime: '18:00', trashReminderMorningTime: '08:00',
    weeklyExpenseReviewDay: 'Sunday', weeklyExpenseReviewTime: '18:00',
    createdAt: timestamp, updatedAt: timestamp,
  };
  const expense = (name, amount, category, days) => ({
    ...base, local_id: `${DEMO_PREFIX}expense-${category}`, title: `[Demo] ${name}`,
    amount_yen: amount, category, date: dateDaysAgo(days), note: 'Fictional example; replace or delete.',
  });
  const phrase = (id, source, situation, category, japanese, romaji, english, taglish) => ({
    ...base, local_id: `${DEMO_PREFIX}phrase-${id}`, source_module: source,
    situation: `[Demo] ${situation}`, category, japanese, romaji,
    english_meaning: english, taglish_meaning: taglish,
    notes: 'Sample phrase; confirm it fits your situation.', result_source: 'mock',
  });
  return {
    profiles: [{ ...base, email, display_name: 'Demo User (sample)',
      language_preference: 'taglish', beginner_mode: true,
      prefecture: 'Tokyo', city: 'Shinjuku', ward: 'Shinjuku' }],
    user_settings: [{ ...base, language_preference: 'taglish', beginner_mode: true,
      ai_settings: { realAiEnabled: false, provider: 'gemini',
        requireConfirmationBeforeSending: true, createdAt: timestamp,
        updatedAt: timestamp, demoSeed: DEMO_MARKER },
      reminder_settings: reminderSettings, garbage_settings: null }],
    expenses: [
      expense('Groceries', 2400, 'food', 0), expense('Train fare', 220, 'transport', 1),
      expense('Monthly rent', 70000, 'rent', 2), expense('Electricity', 5000, 'utilities', 7),
      expense('Household supplies', 1100, 'shopping', 14),
    ],
    saved_phrases: [
      phrase('work', 'work', 'Greeting coworkers', 'greetings', 'おはようございます。',
        'Ohayou gozaimasu.', 'Good morning.', 'Good morning po.'),
      phrase('conversation', 'conversation', 'Asking for directions', 'travel', '駅はどこですか。',
        'Eki wa doko desu ka.', 'Where is the station?', 'Saan po ang station?'),
      phrase('clinic', 'clinic', 'Can someone speak English?', 'generalHelp', '英語を話せる人はいますか。',
        'Eigo o hanaseru hito wa imasu ka.', 'Is there someone who can speak English?',
        'May marunong bang mag-English?'),
    ],
    garbage_settings: [{ ...base, local_id: `${DEMO_PREFIX}garbage`,
      prefecture: 'Tokyo', city: 'Shinjuku', ward: 'Shinjuku',
      selected_categories: ['burnable', 'plastic'], reminder_enabled: false,
      evening_reminder_time: '18:00', morning_reminder_time: '08:00' }],
    saved_document_summaries: [{ ...base, local_id: `${DEMO_PREFIX}document-bill`,
      document_type: 'bill', input_preview: '[Demo] Fictional electricity bill',
      simple_summary: 'This fictional utility bill shows a sample payment amount.',
      translation: 'Demo bill: amount due ¥5,000. No real account or payment details.',
      important_fields: [{ label: 'Sample amount', value: '¥5,000', explanation: 'Fictional value.' }],
      suggested_action: 'For a real bill, check its issuer, amount, and due date directly.',
      warnings: ['Demo content only. Do not use this to make a payment.'],
      disclaimer: 'Fictional example, not a translation of a real document.',
      language_mode: 'taglish', result_source: 'mock' }],
    saved_grocery_scans: [{ ...base, local_id: `${DEMO_PREFIX}grocery-onigiri`,
      input_preview: '[Demo] おにぎり 鮭 (fictional label)', product_type: 'Onigiri / rice ball',
      simple_explanation: 'Sample rice ball explanation. Ingredients vary by product.',
      ingredients_summary: 'Rice with a possible salmon filling; check the actual package.',
      allergen_warnings: ['May contain fish, soy, wheat, or egg; verify the real label.'],
      dietary_warnings: ['Filling and seasoning vary by brand.'],
      expiration_info: 'Check the date printed on the actual package.',
      storage_info: 'Follow the package storage instructions.',
      cooking_instructions: 'Usually ready to eat; follow the package.',
      suggested_action: 'Read the real allergen list before eating.',
      warnings: ['Demo content only. Never rely on it for allergy decisions.'],
      disclaimer: 'Fictional label example; not a scan of a real product.',
      language_mode: 'taglish', concerns: ['allergies'], result_source: 'mock' }],
    ai_history_previews: [
      { ...base, local_id: `${DEMO_PREFIX}history-document`, source_module: 'document',
        result_source: 'mock', title: '[Demo] Utility bill example',
        input_preview: 'Fictional electricity bill', result_preview: 'Sample bill amount: ¥5,000.',
        saved_result_id: `${DEMO_PREFIX}document-bill`,
        warnings: ['Demo only.'], disclaimer: 'No real document was processed.' },
      { ...base, local_id: `${DEMO_PREFIX}history-grocery`, source_module: 'grocery',
        result_source: 'mock', title: '[Demo] Rice ball label example',
        input_preview: 'Fictional onigiri label', result_preview: 'Check the real package for allergens.',
        saved_result_id: `${DEMO_PREFIX}grocery-onigiri`,
        warnings: ['Demo only.'], disclaimer: 'No real product was scanned.' },
    ],
  };
}

function buildSafetyGuards(userId, email, rows) {
  const id = sqlLiteral(userId);
  return [
    `not exists(select 1 from auth.users where id = ${id}::uuid and lower(email) = lower(${sqlLiteral(email)}))`,
    `exists(select 1 from public.profiles where user_id = ${id}::uuid and display_name is distinct from 'Demo User (sample)')`,
    `exists(select 1 from public.profiles where user_id = ${id}::uuid and not exists(select 1 from public.user_settings where user_id = ${id}::uuid and ai_settings->>'demoSeed' = '${DEMO_MARKER}'))`,
    `exists(select 1 from public.user_settings where user_id = ${id}::uuid and ai_settings->>'demoSeed' is distinct from '${DEMO_MARKER}')`,
    ...TABLES.filter((table) => !['profiles', 'user_settings'].includes(table))
      .map((table) => {
        const knownIds = rows[table].map((row) => sqlLiteral(row.local_id)).join(', ');
        return `exists(select 1 from public.${table} where user_id = ${id}::uuid and (local_id is null or local_id not in (${knownIds})))`;
      }),
  ];
}

function buildPreflightSql(userId, email) {
  const id = sqlLiteral(userId);
  const emailLiteral = sqlLiteral(email);
  const safetyGuards = buildSafetyGuards(userId, email, makeSeedRows(userId, email));
  const counts = TABLES.map((table) =>
    `(select count(*)::int from public.${table} where user_id = ${id}::uuid) as ${table}`,
  );
  const indexCheck = TABLES.filter((table) => !['profiles', 'user_settings'].includes(table))
    .map((table) => `exists(select 1 from pg_indexes where schemaname = 'public' and tablename = '${table}' and indexname = '${table}_user_local_id_key' and indexdef not ilike '% WHERE %')`)
    .join(' and ');
  return `select exists(select 1 from auth.users where id = ${id}::uuid and lower(email) = lower(${emailLiteral})) as account_matches, (${indexCheck}) as upsert_indexes_ready, not (${safetyGuards.join(' or ')}) as safe_to_seed, ${counts.join(', ')};`;
}

function buildApplySql(userId, email, rows) {
  const guards = buildSafetyGuards(userId, email, rows);
  const inserts = TABLES.flatMap((table) => rows[table].map((row) => {
    const columns = Object.keys(row);
    return `insert into public.${table} (${columns.join(', ')}) values (${columns.map((name) => sqlLiteral(row[name])).join(', ')}) on conflict do nothing;`;
  }));
  return `begin;\ndo $$ begin if ${guards.join(' or ')} then raise exception 'Target account does not match or contains non-demo backup data'; end if; end $$;\n${inserts.join('\n')}\ncommit;`;
}

function runQuery(sql) {
  const binary = path.join(__dirname, '..', 'node_modules', '.bin', 'supabase');
  const result = spawnSync(binary, ['db', 'query', '--linked', '--agent', 'no', '--output-format', 'json', sql],
    { cwd: path.join(__dirname, '..'), encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 });
  if (result.status !== 0) throw new Error(result.stderr?.trim() || result.stdout?.trim() || 'Supabase query failed.');
  return result.stdout.trim() ? JSON.parse(result.stdout) : [];
}

function parseArgs(args) {
  const values = {};
  for (let index = 0; index < args.length; index += 1) {
    const key = args[index];
    if (key === '--apply') { values.apply = true; continue; }
    if (!['--project-ref', '--user-id', '--email'].includes(key) || !args[index + 1]) {
      throw new Error('Usage: node scripts/seed-demo-cloud.cjs --project-ref REF --user-id UUID --email EMAIL [--apply]');
    }
    values[key.slice(2)] = args[++index];
  }
  if (values['project-ref'] !== EXPECTED_PROJECT_REF) throw new Error('Project ref does not match the planned production project.');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(values['user-id'] || '')) {
    throw new Error('A valid target user UUID is required.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email || '')) throw new Error('A target account email is required.');
  const linkedRef = fs.readFileSync(path.join(__dirname, '..', 'supabase', '.temp', 'project-ref'), 'utf8').trim();
  if (linkedRef !== EXPECTED_PROJECT_REF) throw new Error('Linked Supabase project does not match the expected ref.');
  return values;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const userId = args['user-id'];
  const before = runQuery(buildPreflightSql(userId, args.email))[0];
  if (!before?.account_matches) throw new Error('Target account UUID and email did not match auth.users.');
  if (!before.upsert_indexes_ready) throw new Error('Apply the sync upsert index migration before seeding.');
  const counts = Object.fromEntries(TABLES.map((table) => [table, Number(before[table])]));
  console.log(JSON.stringify({ projectRef: EXPECTED_PROJECT_REF, userId, existingRows: counts,
    plannedRows: ROW_COUNTS, safeToSeed: before.safe_to_seed,
    mode: args.apply ? 'apply' : 'dry-run' }, null, 2));
  if (!args.apply) return;
  if (!before.safe_to_seed) throw new Error('Target account contains non-demo backup data.');
  runQuery(buildApplySql(userId, args.email, makeSeedRows(userId, args.email)));
  const after = runQuery(buildPreflightSql(userId, args.email))[0];
  for (const table of TABLES) {
    if (Number(after[table]) !== ROW_COUNTS[table]) {
      throw new Error(`Seed verification failed for ${table}: expected ${ROW_COUNTS[table]} rows.`);
    }
  }
  console.log(JSON.stringify({ completed: true,
    rows: Object.fromEntries(TABLES.map((table) => [table, Number(after[table])])) }, null, 2));
}

if (require.main === module) {
  try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}

module.exports = { makeSeedRows, buildPreflightSql, buildApplySql, parseArgs, ROW_COUNTS, TABLES };
