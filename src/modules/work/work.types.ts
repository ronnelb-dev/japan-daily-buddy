export type WorkPhraseCategory =
  | 'greetings'
  | 'instructions'
  | 'schedule'
  | 'customerService'
  | 'mistakes'
  | 'sickLeave'
  | 'workplaceManners'
  | 'jobSpecific';

export type WorkPoliteLevel = 'casual' | 'polite' | 'workplace';

export type WorkJobType = 'general' | 'conbini' | 'restaurant' | 'warehouse' | 'office';

export type WorkPhrase = {
  id: string;
  situation: string;
  category: WorkPhraseCategory;
  japanese: string;
  romaji: string;
  englishMeaning: string;
  taglishMeaning?: string;
  politeLevel: WorkPoliteLevel;
  jobType: WorkJobType;
  notes?: string;
};
