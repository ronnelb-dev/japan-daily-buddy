export type GarbageCategory =
  | 'burnable'
  | 'nonBurnable'
  | 'plastic'
  | 'petBottle'
  | 'can'
  | 'bottle'
  | 'paper'
  | 'oversized';

export type CollectionDay =
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday'
  | 'Sunday';

export type GarbageRule = {
  id: string;
  prefecture: string;
  city: string;
  ward: string;
  category: GarbageCategory;
  collectionDays: CollectionDay[];
  exampleItems: string[];
  notes: string;
  warningText?: string;
};

export type GarbageLocationSettings = {
  prefecture: string;
  city: string;
  ward: string;
};

export type CollectionStatus = 'Today' | 'Tomorrow' | 'Later this week' | 'No schedule found';

export type NextCollectionDay = {
  status: CollectionStatus;
  dayLabel: string;
  daysUntil: number | null;
};
