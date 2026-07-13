export type ConversationPhraseCategory =
  | 'travel'
  | 'shopping'
  | 'restaurant'
  | 'apartment'
  | 'cityHall'
  | 'emergencyHelp'
  | 'dailyConversation';

export type ConversationPoliteLevel = 'casual' | 'polite';

export type ConversationTone = ConversationPoliteLevel | 'verySimple';

export type ConversationPhrase = {
  id: string;
  situation: string;
  category: ConversationPhraseCategory;
  japanese: string;
  romaji: string;
  englishMeaning: string;
  taglishMeaning?: string;
  politeLevel: ConversationPoliteLevel;
  notes?: string;
};

export type MockConversationHelpRequest = {
  situation: string;
  message: string;
  tone: ConversationTone;
};

export type MockConversationHelpResponse = {
  phrase: ConversationPhrase;
  suggestedReplies: string[];
  source: 'mock';
};

export type ConversationHelpGeminiResponse = {
  japanesePhrase: string;
  romaji: string;
  englishMeaning: string;
  taglishMeaning?: string;
  suggestedReplies: string[];
  usageNotes: string[];
  warnings: string[];
  disclaimer: string;
};
