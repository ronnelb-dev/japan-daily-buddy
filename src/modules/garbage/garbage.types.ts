export type {
  CollectionDay,
  GarbageCategory,
  GarbageDataStatus,
  GarbageLocation as GarbageLocationSettings,
  GarbageRule,
} from '@/data/garbage';

export type CollectionStatus = 'Today' | 'Tomorrow' | 'Later this week' | 'No schedule found';

export type NextCollectionDay = {
  status: CollectionStatus;
  dayLabel: string;
  daysUntil: number | null;
};
