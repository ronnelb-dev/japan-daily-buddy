export const AI_USAGE_LIMITS = {
  textRequestsPerDay: 20,
  imageRequestsPerDay: 5,
} as const;

export const AI_USAGE_LIMIT_REACHED_MESSAGE =
  "You’ve reached today’s Gemini AI limit for this MVP. You can still use mock mode or try again tomorrow.";
