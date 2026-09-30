export const COPY = {
  privacy: {
    guestMode: 'You can use Japan Daily Buddy without signing in.',
    localDefault: 'Your profile and saved items stay on this device by default.',
    cloudOptional: 'Cloud backup is optional. Guest mode is always available.',
    cloudUnavailable: 'Online backup is unavailable in this build or configuration. You can continue using local data.',
    signInForBackup: 'Sign in to enable optional cloud backup.',
    sensitiveDefault: 'Sensitive backup is off by default.',
    deleteSeparately: 'You can delete local data and cloud backup data separately.',
    mockMode: 'Mock mode stays on your device.',
    textOnline: 'Gemini sends the text you enter to an online AI service.',
    imageOnline: 'Gemini sends the image you select to an online AI service.',
  },
  ai: {
    mockResult: 'Mock result',
    geminiResult: 'Gemini AI result',
    geminiImageResult: 'Gemini AI image result',
    unavailable: 'Gemini AI is unavailable in this build or configuration. You can continue with mock mode.',
    offline: 'Could not connect right now. Your local data is still safe on this device.',
    tryAgain: 'Something went wrong. Please try again or use mock mode.',
    invalidResult: 'Gemini AI could not understand the result format. Please try again or use mock mode.',
    confirmationText: 'Only the text you entered will be sent online for Gemini AI to review. Please avoid sharing sensitive information.',
    confirmationImage: 'The image you selected will be sent online for Gemini AI to review. Please avoid sharing sensitive documents.',
  },
  disclaimers: {
    document: 'This is a language guide, not legal, immigration, medical, or financial advice. Confirm important details with the proper office or a professional.',
    grocery: 'This is a guide, not an allergy guarantee. Always check the actual label and ask store staff when unsure.',
    clinic: 'This is language help, not medical advice. For urgent or serious symptoms, contact emergency services or a medical professional.',
    work: 'These are language examples, not employment or legal advice. Confirm important rules with your employer or the proper office.',
    emergency: 'For urgent danger, call 110 or 119 and follow local official guidance.',
    garbage: 'These are sample local rules. Confirm collection details with your city or ward office.',
  },
  empty: {
    expenses: 'No expenses yet. Add your first expense to track spending in Japan.',
    phrases: 'No saved phrases yet. Save useful Japanese phrases so you can find them quickly later.',
    aiHistory: 'No AI history yet. Recent AI helper results can appear here.',
    documents: 'No saved document summaries yet. Save a helpful summary to find it here later.',
    groceries: 'No saved grocery scans yet. Save a label explanation to check it again later.',
    address: 'No saved address yet. Save one when you are ready to reuse it in forms or deliveries.',
  },
} as const;

export const COPY_TAGLISH = {
  documentDisclaimer: 'Guide lang ito, hindi legal, immigration, medical, o financial advice. I-confirm ang important details sa tamang office o professional.',
  groceryDisclaimer: 'Guide lang ito, hindi allergy guarantee. Basahin pa rin ang actual label at magtanong sa store staff kung hindi sigurado.',
  clinicDisclaimer: 'Language help lang ito, hindi medical advice. Kung urgent o malala ang symptoms, humingi agad ng medical help.',
  workDisclaimer: 'Language examples lang ito, hindi employment o legal advice. I-confirm ang important rules sa employer o tamang office.',
} as const;
