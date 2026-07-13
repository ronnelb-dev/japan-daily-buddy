export type CollectionDay =
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday'
  | 'Sunday';

export type GarbageCategory =
  | 'burnable'
  | 'nonBurnable'
  | 'plastic'
  | 'petBottle'
  | 'can'
  | 'bottle'
  | 'paper'
  | 'cardboard'
  | 'oversized'
  | 'hazardous'
  | 'recyclable'
  | 'other';

export type GarbageDataStatus = 'sample' | 'verified' | 'needsVerification';

export type GarbageRule = {
  id: string;
  prefecture: string;
  city: string;
  ward?: string;
  category: GarbageCategory;
  collectionDays: CollectionDay[];
  collectionTimeNote?: string;
  exampleItems: string[];
  prohibitedItems?: string[];
  preparationRules: string[];
  notes: string;
  warningText?: string;
  sourceUrl: string;
  sourceName: string;
  lastCheckedAt: string;
  dataStatus: GarbageDataStatus;
};

export type GarbageLocation = {
  prefecture: string;
  city: string;
  ward?: string;
};
