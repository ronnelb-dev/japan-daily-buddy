import { MOCK_CLINIC_PHRASES } from '@/data/mockClinicPhrases';
import { MOCK_CONVERSATION_PHRASES } from '@/data/mockConversationPhrases';
import { MOCK_GROCERY_LABELS } from '@/data/mockGroceryLabels';
import type {
  ClinicPhrase,
  MockClinicPhraseRequest,
  MockClinicPhraseResponse,
} from '@/modules/clinic/clinic.types';
import type {
  ConversationPhrase,
  MockConversationHelpRequest,
  MockConversationHelpResponse,
} from '@/modules/conversation/conversation.types';
import type {
  DocumentAiResult,
  DocumentImportantField,
  DocumentType,
  MockTranslateDocumentRequest,
} from '@/modules/document/document.types';
import type {
  GroceryConcern,
  GroceryLabelAnalysisRequest,
  GroceryLabelAnalysisResult,
} from '@/modules/grocery/grocery.types';

function normalize(value: string) {
  return value.trim().toLowerCase();
}

function createSearchText(...values: string[]) {
  return values.join(' ').trim().toLowerCase();
}

const DOCUMENT_DISCLAIMER =
  'This is only a guide. For legal, immigration, medical, or financial matters, confirm with the proper office or professional.';
const GROCERY_DISCLAIMER =
  'This is only a guide. For serious allergies or medical dietary needs, confirm with the product label, store staff, or a professional.';

export function mockGenerateClinicPhrase(
  request: MockClinicPhraseRequest,
): MockClinicPhraseResponse {
  const situation = normalize(request.situation);
  const phrase =
    MOCK_CLINIC_PHRASES.find((item) => item.id === situation) ??
    MOCK_CLINIC_PHRASES.find((item) => normalize(item.situation).includes(situation)) ??
    MOCK_CLINIC_PHRASES.find((item) => item.category === request.category) ??
    MOCK_CLINIC_PHRASES[0];

  return {
    phrase,
    source: 'mock',
  };
}

export function mockSearchClinicPhrases(query: string): ClinicPhrase[] {
  const normalizedQuery = normalize(query);

  if (!normalizedQuery) return MOCK_CLINIC_PHRASES;

  return MOCK_CLINIC_PHRASES.filter((phrase) => {
    return [
      phrase.situation,
      phrase.japanese,
      phrase.romaji,
      phrase.englishMeaning,
      phrase.taglishMeaning ?? '',
      phrase.category,
      phrase.notes ?? '',
    ]
      .join(' ')
      .toLowerCase()
      .includes(normalizedQuery);
  });
}

export function mockConversationHelp(
  request: MockConversationHelpRequest,
): MockConversationHelpResponse {
  const situation = normalize(request.situation);
  const message = normalize(request.message);
  const searchText = createSearchText(situation, message);
  const wantsCasual = request.tone === 'casual';
  const keywordMatchId = getConversationKeywordMatchId(searchText);

  const phrase =
    MOCK_CONVERSATION_PHRASES.find((item) => item.id === situation) ??
    MOCK_CONVERSATION_PHRASES.find((item) => item.id === keywordMatchId) ??
    MOCK_CONVERSATION_PHRASES.find((item) => {
      const haystack = [
        item.situation,
        item.category,
        item.japanese,
        item.romaji,
        item.englishMeaning,
        item.taglishMeaning ?? '',
        item.notes ?? '',
      ]
        .join(' ')
        .toLowerCase();

      return situation ? haystack.includes(situation) : false;
    }) ??
    MOCK_CONVERSATION_PHRASES.find((item) => {
      const haystack = [
        item.situation,
        item.category,
        item.japanese,
        item.romaji,
        item.englishMeaning,
        item.taglishMeaning ?? '',
        item.notes ?? '',
      ]
        .join(' ')
        .toLowerCase();

      return message ? haystack.includes(message) : false;
    }) ??
    MOCK_CONVERSATION_PHRASES.find((item) =>
      wantsCasual ? item.politeLevel === 'casual' : item.politeLevel === 'polite',
    ) ??
    MOCK_CONVERSATION_PHRASES[0];

  return {
    phrase,
    suggestedReplies: buildSuggestedReplies(request.tone),
    source: 'mock',
  };
}

export function mockSearchConversationPhrases(query: string): ConversationPhrase[] {
  const normalizedQuery = normalize(query);

  if (!normalizedQuery) return MOCK_CONVERSATION_PHRASES;

  return MOCK_CONVERSATION_PHRASES.filter((phrase) => {
    return [
      phrase.situation,
      phrase.category,
      phrase.japanese,
      phrase.romaji,
      phrase.englishMeaning,
      phrase.taglishMeaning ?? '',
      phrase.politeLevel,
      phrase.notes ?? '',
    ]
      .join(' ')
      .toLowerCase()
      .includes(normalizedQuery);
  });
}

function buildSuggestedReplies(tone: MockConversationHelpRequest['tone']) {
  if (tone === 'casual') {
    return ['うん、大丈夫。', 'ありがとう。', 'ちょっと待って。'];
  }

  if (tone === 'verySimple') {
    return ['はい。', 'いいえ。', 'わかりません。'];
  }

  return ['はい、お願いします。', 'ありがとうございます。', 'もう一度お願いします。'];
}

function getConversationKeywordMatchId(searchText: string) {
  if (!searchText) return null;

  const keywordMatches: Array<{ id: string; keywords: string[] }> = [
    {
      id: 'polite-help',
      keywords: ['can you help', 'help me', 'need help', 'tulungan', 'help politely'],
    },
    {
      id: 'do-not-understand',
      keywords: [
        "don't understand",
        'do not understand',
        'dont understand',
        'not understand japanese',
        'nihongo',
        'japanese very well',
      ],
    },
    {
      id: 'speak-slowly',
      keywords: ['speak slowly', 'slowly', 'speak slow', 'ゆっくり', 'yukkuri'],
    },
    {
      id: 'train-station-help',
      keywords: ['train', 'station', 'platform', 'densha'],
    },
    {
      id: 'restaurant-ordering',
      keywords: ['restaurant', 'order', 'ordering', 'menu', 'food'],
    },
    {
      id: 'thanking',
      keywords: ['thank you', 'thanks', 'salamat', 'arigatou'],
    },
    {
      id: 'directions-station',
      keywords: ['direction', 'directions', 'where is', 'how do i get'],
    },
    {
      id: 'convenience-store-bag',
      keywords: ['convenience', 'konbini', 'bag', 'store'],
    },
    {
      id: 'city-hall-residence',
      keywords: ['city hall', 'ward office', 'address registration', 'residence'],
    },
  ];

  return keywordMatches.find((match) =>
    match.keywords.some((keyword) => searchText.includes(keyword)),
  )?.id ?? null;
}

export function mockTranslateDocument(
  request: MockTranslateDocumentRequest,
): DocumentAiResult {
  const text = request.japaneseText.trim();
  const keywordFields = getDocumentKeywordFields(text);
  const typeFields = getDocumentTypeFields(request.documentType);
  const importantFields = [...keywordFields, ...typeFields].slice(0, 5);
  const warnings = getDocumentWarnings(request.documentType, text, request.languageMode);
  const isTaglish = request.languageMode === 'taglish';
  const documentLabel = getDocumentTypeLabel(request.documentType);

  return {
    detectedLanguage: text ? 'Japanese (mock detected)' : 'Unknown',
    simpleSummary: isTaglish
      ? `Mukhang ${documentLabel} ito. May importanteng details na kailangan mong i-check bago kumilos.`
      : `This looks like a ${documentLabel}. It may include details you should check before taking action.`,
    translation: isTaglish
      ? `Mock translation: Ito ay sample explanation ng pasted Japanese text. I-check ang dates, amount, address, at contact details kung meron.`
      : `Mock translation: This is a sample explanation of the pasted Japanese text. Check any dates, amounts, addresses, and contact details if present.`,
    importantFields,
    suggestedAction: getDocumentSuggestedAction(request.documentType, request.languageMode),
    warnings,
    disclaimer: DOCUMENT_DISCLAIMER,
  };
}

function getDocumentTypeLabel(documentType: DocumentType) {
  const labels: Record<DocumentType, string> = {
    cityHall: 'city hall notice',
    apartment: 'apartment letter',
    bill: 'bill or payment notice',
    clinic: 'clinic form',
    work: 'work notice',
    school: 'school notice',
    delivery: 'delivery slip',
    other: 'bank, insurance, or other Japanese document',
  };

  return labels[documentType];
}

function getDocumentSuggestedAction(
  documentType: DocumentType,
  languageMode: MockTranslateDocumentRequest['languageMode'],
) {
  const isTaglish = languageMode === 'taglish';

  const actions: Record<DocumentType, string> = {
    cityHall: isTaglish
      ? 'Dalhin ito sa city/ward office kung hindi malinaw, lalo na kung may deadline.'
      : 'Contact or visit your city/ward office if anything is unclear, especially if there is a deadline.',
    apartment: isTaglish
      ? 'I-confirm ito sa landlord o building manager bago magbayad o pumirma.'
      : 'Confirm this with your landlord or building manager before paying or signing anything.',
    bill: isTaglish
      ? 'I-check ang amount, due date, at payment method bago magbayad.'
      : 'Check the amount, due date, and payment method before paying.',
    clinic: isTaglish
      ? 'Ipakita ito sa clinic staff at magtanong kung may medical terms kang hindi gets.'
      : 'Show this to clinic staff and ask if any medical terms are unclear.',
    work: isTaglish
      ? 'I-confirm sa manager o coworker kung tungkol ito sa schedule, rules, o task.'
      : 'Confirm with your manager or coworker if this relates to schedule, rules, or tasks.',
    school: isTaglish
      ? 'I-check kung may deadline, dadalhing documents, o kailangan pirmahan.'
      : 'Check whether there is a deadline, required document, or signature needed.',
    delivery: isTaglish
      ? 'I-check ang delivery date/time at kung kailangan mag-reschedule.'
      : 'Check the delivery date/time and whether you need to reschedule.',
    other: isTaglish
      ? 'I-check kung bank, insurance, o ibang important notice ito, at mag-confirm sa tamang office kung hindi sure.'
      : 'Check whether this is a bank, insurance, or other important notice, and confirm with the proper office if unsure.',
  };

  return actions[documentType];
}

function getDocumentWarnings(
  documentType: DocumentType,
  text: string,
  languageMode: MockTranslateDocumentRequest['languageMode'],
) {
  const isTaglish = languageMode === 'taglish';
  const warnings: string[] = [];

  if (/[0-9０-９]+円/.test(text) || documentType === 'bill') {
    warnings.push(isTaglish ? 'May possible payment amount. I-check bago magbayad.' : 'Possible payment amount found. Check carefully before paying.');
  }

  if (text.includes('期限') || text.includes('締切') || text.includes('まで')) {
    warnings.push(isTaglish ? 'May possible deadline. Huwag balewalain ang date.' : 'Possible deadline found. Do not ignore the date.');
  }

  if (documentType === 'clinic') {
    warnings.push(isTaglish ? 'Medical guide lang ito. Confirm sa clinic staff.' : 'This is only medical language guidance. Confirm with clinic staff.');
  }

  if (documentType === 'cityHall') {
    warnings.push(isTaglish ? 'City/immigration-related info may be important. Confirm sa proper office.' : 'City or immigration-related information may be important. Confirm with the proper office.');
  }

  if (documentType === 'other') {
    warnings.push(isTaglish ? 'Kung bank o insurance notice ito, confirm sa bank, insurer, o proper office.' : 'If this is a bank or insurance notice, confirm details with the bank, insurer, or proper office.');
  }

  return warnings.length
    ? warnings
    : [isTaglish ? 'Mock result lang ito, hindi official translation.' : 'This is a mock result, not an official translation.'];
}

function getDocumentKeywordFields(text: string): DocumentImportantField[] {
  const fields: DocumentImportantField[] = [];
  const yenMatch = text.match(/[0-9０-９,，]+円/);
  const dateMatch = text.match(/[0-9０-９]{1,4}[年/-][0-9０-９]{1,2}[月/-][0-9０-９]{0,2}日?/);
  const phoneMatch = text.match(/[0-9０-９]{2,4}-[0-9０-９]{2,4}-[0-9０-９]{3,4}/);

  if (dateMatch) {
    fields.push({ label: 'Possible date', value: dateMatch[0] });
  }

  if (yenMatch) {
    fields.push({ label: 'Possible amount', value: yenMatch[0] });
  }

  if (phoneMatch) {
    fields.push({ label: 'Possible phone number', value: phoneMatch[0] });
  }

  return fields;
}

function getDocumentTypeFields(documentType: DocumentType): DocumentImportantField[] {
  const fields: Record<DocumentType, DocumentImportantField[]> = {
    cityHall: [
      { label: 'Office', value: 'City/Ward office (mock)' },
      { label: 'Likely need', value: 'Check deadline or required documents' },
    ],
    apartment: [
      { label: 'Sender', value: 'Landlord / building manager (mock)' },
      { label: 'Likely need', value: 'Confirm rule, fee, or maintenance request' },
    ],
    bill: [
      { label: 'Payment', value: 'Check amount and due date' },
      { label: 'Method', value: 'Convenience store or bank transfer may be possible' },
    ],
    clinic: [
      { label: 'Clinic', value: 'Medical form or notice (mock)' },
      { label: 'Likely need', value: 'Ask staff before signing if unsure' },
    ],
    work: [
      { label: 'Workplace', value: 'Manager or HR notice (mock)' },
      { label: 'Likely need', value: 'Check schedule, task, or rule change' },
    ],
    school: [
      { label: 'School', value: 'School notice (mock)' },
      { label: 'Likely need', value: 'Check deadline, signature, or item to bring' },
    ],
    delivery: [
      { label: 'Delivery', value: 'Delivery slip or notice (mock)' },
      { label: 'Likely need', value: 'Check date/time or redelivery instructions' },
    ],
    other: [
      { label: 'Document type', value: 'Bank, insurance, or other Japanese document' },
      { label: 'Likely need', value: 'Confirm money, policy, account, or deadline details' },
    ],
  };

  return fields[documentType];
}

export function mockAnalyzeGroceryLabel(
  request: GroceryLabelAnalysisRequest,
): GroceryLabelAnalysisResult {
  const text = request.japaneseText.trim();
  const normalizedText = normalize(text);
  const isTaglish = request.languageMode === 'taglish';
  const scenario =
    MOCK_GROCERY_LABELS.find((label) =>
      label.keywords.some((keyword) => normalizedText.includes(normalize(keyword))),
    ) ?? MOCK_GROCERY_LABELS[0];

  const allergenWarnings = mergeUniqueStrings([
    ...scenario.allergenWarnings,
    ...getConcernAllergenWarnings(request.concerns, isTaglish),
    ...getTextAllergenWarnings(text, isTaglish),
  ]);
  const dietaryWarnings = mergeUniqueStrings([
    ...scenario.dietaryWarnings,
    ...getConcernDietaryWarnings(request.concerns, isTaglish),
    ...getTextDietaryWarnings(text, isTaglish),
  ]);
  const warnings = mergeUniqueStrings([
    ...(request.concerns.includes('allergies')
      ? [isTaglish ? 'May allergy concern. Double-check the label with extra care.' : 'Allergy concern selected. Double-check the label with extra care.']
      : []),
    ...(text ? [isTaglish ? 'Mock result lang ito. Basahin pa rin ang actual label.' : 'This is a mock result. Read the actual label too.'] : []),
  ]);

  return {
    productType: scenario.productType,
    ingredientsSummary: isTaglish
      ? `Mock summary: ${scenario.ingredientsSummary} I-check pa rin ang actual Japanese label.`
      : scenario.ingredientsSummary,
    allergenWarnings,
    dietaryWarnings,
    expirationInfo: getConcernText(request.concerns, 'expirationDate')
      ? scenario.expirationInfo
      : `${scenario.expirationInfo} Check this especially if the food is fresh or prepared.`,
    storageInfo: scenario.storageInfo,
    cookingInstructions: getConcernText(request.concerns, 'cookingInstructions')
      ? scenario.cookingInstructions
      : scenario.cookingInstructions,
    simpleExplanation: isTaglish
      ? `Mukhang ${scenario.productType} ito. Mock guide lang ito, kaya basahin pa rin ang allergen at warning labels.`
      : scenario.simpleExplanation,
    suggestedAction: isTaglish
      ? `Kung may allergy o dietary restriction ka, huwag umasa sa mock result lang. ${scenario.suggestedAction}`
      : scenario.suggestedAction,
    warnings,
    disclaimer: GROCERY_DISCLAIMER,
  };
}

function mergeUniqueStrings(values: string[]) {
  return Array.from(new Set(values.map((value) => value.trim()).filter(Boolean)));
}

function getConcernText(concerns: GroceryConcern[], concern: GroceryConcern) {
  return concerns.includes(concern);
}

function getConcernAllergenWarnings(concerns: GroceryConcern[], isTaglish: boolean) {
  const warnings: string[] = [];

  if (getConcernText(concerns, 'allergies')) {
    warnings.push(isTaglish ? 'May allergy concern. Confirm sa allergen box ng label.' : 'Allergy concern selected. Confirm with the allergen box on the label.');
  }

  if (getConcernText(concerns, 'dairy')) {
    warnings.push(isTaglish ? 'I-check ang 乳, 乳成分, 牛乳, cream, o butter.' : 'Check for milk terms such as 乳, 乳成分, 牛乳, cream, or butter.');
  }

  if (getConcernText(concerns, 'seafood')) {
    warnings.push(isTaglish ? 'I-check ang seafood terms gaya ng えび, かに, 魚, o seafood extract.' : 'Check for seafood terms such as えび, かに, fish, or seafood extract.');
  }

  return warnings;
}

function getConcernDietaryWarnings(concerns: GroceryConcern[], isTaglish: boolean) {
  const warnings: string[] = [];

  if (getConcernText(concerns, 'pork')) {
    warnings.push(isTaglish ? 'I-check ang 豚肉, ポーク, ラード, ゼラチン, o meat extract.' : 'Check for pork terms such as 豚肉, ポーク, lard, gelatin, or meat extract.');
  }

  if (getConcernText(concerns, 'alcohol')) {
    warnings.push(isTaglish ? 'I-check ang 酒, みりん, 料理酒, o alcohol flavoring.' : 'Check for 酒, mirin, cooking sake, or alcohol flavoring.');
  }

  if (getConcernText(concerns, 'caffeine')) {
    warnings.push(isTaglish ? 'Kung sensitive ka sa caffeine, i-check ang coffee, tea, matcha, o energy drink terms.' : 'If caffeine-sensitive, check for coffee, tea, matcha, or energy drink terms.');
  }

  if (getConcernText(concerns, 'spicyFood')) {
    warnings.push(isTaglish ? 'I-check ang 辛い, 唐辛子, chili, o spicy seasoning.' : 'Check for 辛い, chili pepper, or spicy seasoning.');
  }

  if (getConcernText(concerns, 'vegetarianConcern')) {
    warnings.push(isTaglish ? 'Vegetarian concern: i-check ang meat, fish, gelatin, dashi, at extract ingredients.' : 'Vegetarian concern: check meat, fish, gelatin, dashi, and extract ingredients.');
  }

  return warnings;
}

function getTextAllergenWarnings(text: string, isTaglish: boolean) {
  const warnings: string[] = [];

  if (/[乳卵小麦落花生えびかに]/.test(text)) {
    warnings.push(isTaglish ? 'May nakita na common allergen term sa pasted text.' : 'A common allergen term may appear in the pasted text.');
  }

  return warnings;
}

function getTextDietaryWarnings(text: string, isTaglish: boolean) {
  const warnings: string[] = [];

  if (text.includes('豚') || text.includes('ポーク')) {
    warnings.push(isTaglish ? 'May possible pork-related ingredient.' : 'Possible pork-related ingredient found.');
  }

  if (text.includes('酒') || text.includes('みりん')) {
    warnings.push(isTaglish ? 'May possible alcohol-based seasoning.' : 'Possible alcohol-based seasoning found.');
  }

  if (text.includes('辛') || text.includes('唐辛子')) {
    warnings.push(isTaglish ? 'May possible spicy ingredient.' : 'Possible spicy ingredient found.');
  }

  return warnings;
}
