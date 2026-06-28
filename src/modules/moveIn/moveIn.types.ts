export type MoveInTaskCategory =
  | 'cityHall'
  | 'apartment'
  | 'utilities'
  | 'phoneInternet'
  | 'bankMoney'
  | 'dailyLife';

export type MoveInTask = {
  id: string;
  title: string;
  description: string;
  category: MoveInTaskCategory;
};

export type MoveInTaskCategoryDefinition = {
  id: MoveInTaskCategory;
  title: string;
  description: string;
};
