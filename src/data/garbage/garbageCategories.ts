import type { GarbageCategory } from './garbageRules.types';

export const GARBAGE_CATEGORY_LABELS: Record<GarbageCategory, string> = {
  burnable: 'Burnable',
  nonBurnable: 'Non-burnable',
  plastic: 'Plastic',
  petBottle: 'PET bottle',
  can: 'Can',
  bottle: 'Bottle',
  paper: 'Paper',
  cardboard: 'Cardboard',
  oversized: 'Oversized',
  hazardous: 'Hazardous',
  recyclable: 'Recyclable',
  other: 'Other',
};

export const GARBAGE_CATEGORY_ORDER: GarbageCategory[] = [
  'burnable',
  'nonBurnable',
  'plastic',
  'petBottle',
  'can',
  'bottle',
  'paper',
  'cardboard',
  'hazardous',
  'recyclable',
  'oversized',
  'other',
];

