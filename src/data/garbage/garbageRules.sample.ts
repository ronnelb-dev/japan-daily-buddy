import type { GarbageRule } from './garbageRules.types';

const CHECKED_AT = '2026-07-11T00:00:00.000Z';
const SOURCE_URL = 'https://www.city.shinjuku.lg.jp/content/000259263.pdf';
const SOURCE_NAME = 'Shinjuku City sample guide';

export const SAMPLE_GARBAGE_RULES: GarbageRule[] = [
  {
    id: 'sample-burnable',
    prefecture: 'Tokyo',
    city: 'Shinjuku',
    ward: 'Shinjuku',
    category: 'burnable',
    collectionDays: ['Tuesday', 'Friday'],
    collectionTimeNote: 'Put out by the local morning collection time.',
    exampleItems: ['food scraps', 'tissues', 'paper towels', 'wooden chopsticks'],
    prohibitedItems: ['batteries', 'spray cans', 'large metal parts'],
    preparationRules: ['Drain food waste', 'Use a clear or semi-transparent bag'],
    notes: 'Sample guidance only. Burnable trash is collected twice a week in this demo data.',
    warningText: 'Confirm exact bag and time rules with your city or ward before disposal.',
    sourceUrl: SOURCE_URL,
    sourceName: SOURCE_NAME,
    lastCheckedAt: CHECKED_AT,
    dataStatus: 'sample',
  },
  {
    id: 'sample-plastic',
    prefecture: 'Tokyo',
    city: 'Shinjuku',
    ward: 'Shinjuku',
    category: 'plastic',
    collectionDays: ['Monday'],
    collectionTimeNote: 'Morning pickup window only.',
    exampleItems: ['food trays', 'plastic wrappers', 'shampoo refill packs'],
    prohibitedItems: ['dirty food containers', 'mixed trash'],
    preparationRules: ['Rinse lightly when possible', 'Remove obvious food residue'],
    notes: 'Sample guidance only. Plastic packaging should be sorted separately in this demo data.',
    warningText: 'Some wards treat thin plastic and containers differently. Please verify locally.',
    sourceUrl: SOURCE_URL,
    sourceName: SOURCE_NAME,
    lastCheckedAt: CHECKED_AT,
    dataStatus: 'sample',
  },
];

