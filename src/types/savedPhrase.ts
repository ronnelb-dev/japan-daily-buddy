export type SavedPhraseSourceModule = 'clinic' | 'conversation' | 'work';

export type SavedPhrase = {
  id: string;
  sourceModule: SavedPhraseSourceModule;
  situation: string;
  category: string;
  japanese: string;
  romaji: string;
  englishMeaning: string;
  taglishMeaning?: string;
  notes?: string;
  createdAt: string;
};

export type SavePhraseInput = Omit<SavedPhrase, 'id' | 'createdAt'>;
