export const SUPPORTED_LANGUAGES = [
  'English',
  'हिन्दी',
  'मराठी',
  'Español',
  'Français',
  'العربية',
  'Deutsch',
  '日本語',
] as const;

const MARATHI_MARKERS = [
  'आहे', 'आहेत', 'नाही', 'मला', 'माझ्या', 'तुमची', 'तुमच्या', 'किंमत', 'कसे', 'कधी',
  'कुठे', 'मदत', 'परतावा', 'सांगा', 'पाहिजे', 'करा', 'करता', 'येते', 'काय', 'माहिती',
  'बदल', 'कृपया', 'माझे', 'आमची', 'सेवा', 'खरेदी', 'किंमती', 'संपर्क', 'वेळ',
];

const HINDI_MARKERS = [
  'है', 'हैं', 'नहीं', 'मुझे', 'मेरा', 'मेरी', 'आपकी', 'आपका', 'क्या', 'कैसे', 'कब',
  'कहाँ', 'कीमत', 'मूल्य', 'मदद', 'सहायता', 'बताइए', 'बताएं', 'चाहिए', 'करें', 'करना',
  'कृपया', 'जानकारी', 'रिफंड', 'प्लान', 'सेवा', 'खरीदना', 'संपर्क', 'समय', 'बात',
];

export function detectLanguage(text: string, preferredLanguage?: string): string {
  const sample = text.trim();
  if (!sample) return preferredLanguage || 'English';

  // Arabic script
  if (/[\u0600-\u06FF]/.test(sample)) return 'العربية';
  // Japanese (Hiragana / Katakana / CJK)
  if (/[\u3040-\u30FF]/.test(sample)) return '日本語';
  // Devanagari (distinguish Marathi vs Hindi using common markers)
  if (/[\u0900-\u097F]/.test(sample)) {
    const words = sample.split(/\s+/);
    let mrScore = 0;
    let hiScore = 0;
    for (const w of words) {
      if (MARATHI_MARKERS.some((m) => w.includes(m))) mrScore += 1;
      if (HINDI_MARKERS.some((m) => w.includes(m))) hiScore += 1;
    }
    if (/[ळ]/.test(sample)) mrScore += 2;
    return mrScore > hiScore ? 'मराठी' : 'हिन्दी';
  }

  const lower = sample.toLowerCase();
  if (/\b(hola|gracias|precio|precios|cómo|ayuda|necesito|quiero|reembolso|plan)\b/.test(lower) && /[¿¡áéíóúñ]/.test(lower)) {
    return 'Español';
  }
  if (/\b(bonjour|merci|prix|comment|aide|facture|annuler|remboursement|besoin)\b/.test(lower)) {
    return 'Français';
  }
  if (/\b(hallo|danke|preis|preise|hilfe|rechnung|kündigen|rückerstattung|bitte)\b/.test(lower)) {
    return 'Deutsch';
  }

  return preferredLanguage || 'English';
}

export function normalizeLanguageName(lang?: string): string {
  if (!lang) return 'English';
  const l = lang.trim().toLowerCase();
  if (l === 'hi' || l === 'hindi' || l === 'हिन्दी') return 'हिन्दी';
  if (l === 'mr' || l === 'marathi' || l === 'मराठी') return 'मराठी';
  if (l === 'es' || l === 'spanish' || l === 'español') return 'Español';
  if (l === 'fr' || l === 'french' || l === 'français') return 'Français';
  if (l === 'ar' || l === 'arabic' || l === 'العربية') return 'العربية';
  if (l === 'de' || l === 'german' || l === 'deutsch') return 'Deutsch';
  if (l === 'ja' || l === 'japanese' || l === '日本語') return '日本語';
  if (l === 'en' || l === 'english') return 'English';
  return lang.trim();
}
