export type LanguagePreference = 'en' | 'taglish' | 'jp';

export type UserProfile = {
  displayName: string;
  languagePreference: LanguagePreference;
  prefecture?: string;
  city?: string;
  ward?: string;
  beginnerMode: boolean;
  createdAt: string;
  updatedAt: string;
};
