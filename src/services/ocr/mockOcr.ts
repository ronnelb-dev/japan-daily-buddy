import type { DocumentType } from '@/modules/document/document.types';
import type { GroceryOcrScenario, OcrResult } from '@/services/ocr/ocr.types';

const DOCUMENT_TEXT_BY_TYPE: Partial<Record<DocumentType, string>> = {
  cityHall:
    '令和6年4月10日\n区役所からのお知らせ\n住所登録に関する書類を確認してください。期限までに窓口へお越しください。',
  apartment:
    'マンション管理会社からのお知らせ\n共用部分の点検を行います。4月15日 午前9時から午後12時まで、作業員が建物内に入ります。',
  bill:
    'ご請求金額 8,420円\nお支払期限 令和6年4月30日\n期限までにコンビニエンスストアまたは銀行でお支払いください。',
};

const GENERAL_DOCUMENT_TEXT =
  '日本語のお知らせ\n日付、金額、住所、連絡先、期限などの重要な情報を確認してください。必要な場合は担当窓口へ連絡してください。';

const GROCERY_TEXT_BY_SCENARIO: Record<GroceryOcrScenario, string> = {
  onigiri:
    '名称 おにぎり\n原材料名 米、鮭、海苔、食塩、調味料\nアレルゲン 魚、海苔\n消費期限 本日中\n保存方法 直射日光を避けてください。',
  bento:
    '名称 弁当\n原材料名 ご飯、鶏肉、卵、醤油、野菜\nアレルゲン 小麦、卵、大豆、鶏肉\n消費期限 本日午後8時\n保存方法 10℃以下で保存してください。',
  instantRamen:
    '名称 即席カップめん\n原材料名 油揚げめん、スープ、かやく\nアレルゲン 小麦、大豆、豚肉、鶏肉\n調理方法 熱湯を入れて3分お待ちください。',
  snack:
    '名称 スナック菓子\n原材料名 じゃがいも、植物油、食塩、香辛料\nアレルゲン 乳成分、大豆\n賞味期限 2026年8月\n保存方法 高温多湿を避けて保存してください。',
};

function createMockOcrId(sourceModule: OcrResult['sourceModule']) {
  return `mock-ocr-${sourceModule}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createOcrResult({
  sourceModule,
  imageUri,
  extractedText,
}: {
  sourceModule: OcrResult['sourceModule'];
  imageUri: string;
  extractedText: string;
}): OcrResult {
  return {
    id: createMockOcrId(sourceModule),
    sourceModule,
    imageUri,
    extractedText,
    confidence: 0.86,
    language: 'Japanese (mock OCR)',
    createdAt: new Date().toISOString(),
  };
}

export function mockExtractDocumentText(imageUri: string, documentType?: DocumentType): OcrResult {
  return createOcrResult({
    sourceModule: 'document',
    imageUri,
    extractedText:
      (documentType ? DOCUMENT_TEXT_BY_TYPE[documentType] : undefined) ?? GENERAL_DOCUMENT_TEXT,
  });
}

export function mockExtractGroceryLabelText(
  imageUri: string,
  groceryScenario: GroceryOcrScenario = 'onigiri',
): OcrResult {
  return createOcrResult({
    sourceModule: 'grocery',
    imageUri,
    extractedText: GROCERY_TEXT_BY_SCENARIO[groceryScenario],
  });
}
