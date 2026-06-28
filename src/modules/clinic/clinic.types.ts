export type ClinicPhraseCategory =
  | 'symptoms'
  | 'appointment'
  | 'medicine'
  | 'insurance'
  | 'emergency'
  | 'generalHelp';

export type ClinicPhrase = {
  id: string;
  situation: string;
  japanese: string;
  romaji: string;
  englishMeaning: string;
  taglishMeaning?: string;
  category: ClinicPhraseCategory;
  notes?: string;
};

export type MockClinicPhraseRequest = {
  situation: string;
  category?: ClinicPhraseCategory;
};

export type MockClinicPhraseResponse = {
  phrase: ClinicPhrase;
  source: 'mock';
};
