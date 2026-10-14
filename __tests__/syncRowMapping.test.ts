import { toCloudRow as expenseRow } from '@/services/sync/expenseSyncService';
import { toCloudRow as phraseRow } from '@/services/sync/savedPhraseSyncService';
import { toCloudRow as documentRow } from '@/services/sync/documentSummarySyncService';
import { toCloudRow as groceryRow } from '@/services/sync/groceryScanSyncService';
import { toCloudRow as historyRow } from '@/services/sync/aiHistorySyncService';

jest.mock('@/services/supabase/supabaseClient', () => ({ supabase: null }));
jest.mock('@/services/storage/storage', () => ({ readStoredValue: jest.fn(), writeStoredValue: jest.fn() }));

it('uses local_id while allowing the database to generate every row UUID', () => {
  const source = { id: 'demo-2026-local', createdAt: '2026-10-14T00:00:00Z', updatedAt: '2026-10-14T00:00:00Z' };
  const rows = [
    expenseRow({ ...source, title: 'Food', amountYen: 100, category: 'food', date: '2026-10-14' }, 'user-1'),
    phraseRow({ ...source, sourceModule: 'work', situation: 'Greeting', category: 'greetings',
      japanese: 'こんにちは', romaji: 'Konnichiwa', englishMeaning: 'Hello' }, 'user-1'),
    documentRow({ ...source, documentType: 'bill', inputPreview: 'sample', simpleSummary: 'sample',
      translation: 'sample', importantFields: [], suggestedAction: 'sample', warnings: [],
      disclaimer: 'sample', languageMode: 'english' }, 'user-1'),
    groceryRow({ ...source, inputPreview: 'sample', productType: 'rice', simpleExplanation: 'sample',
      ingredientsSummary: 'sample', allergenWarnings: [], dietaryWarnings: [], expirationInfo: 'sample',
      storageInfo: 'sample', cookingInstructions: 'sample', suggestedAction: 'sample', warnings: [],
      disclaimer: 'sample', languageMode: 'english', concerns: [] }, 'user-1'),
    historyRow({ ...source, sourceModule: 'document', resultSource: 'mock', title: 'sample',
      inputPreview: 'sample', resultPreview: 'sample' }, 'user-1'),
  ];
  for (const row of rows) {
    expect(row).toHaveProperty('local_id', source.id);
    expect(row).not.toHaveProperty('id');
  }
});
