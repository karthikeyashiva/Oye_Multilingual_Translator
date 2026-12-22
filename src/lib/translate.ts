export interface TranslateResult {
  translatedText: string;
  detectedSource: string;
}

const TRANSLATE_URL = 'https://translate.googleapis.com/translate_a/single';

export async function translateText(
  text: string,
  source: string,
  target: string
): Promise<TranslateResult> {
  const trimmed = text.trim();
  if (!trimmed) return { translatedText: '', detectedSource: source };
  if (source === target) return { translatedText: text, detectedSource: source };

  const params = new URLSearchParams({
    client: 'gtx',
    sl: source,
    tl: target,
    dt: 't',
    q: trimmed,
  });

  try {
    const response = await fetch(`${TRANSLATE_URL}?${params}`);
    if (!response.ok) throw new Error(`Google Translate returned ${response.status}`);

    const data = await response.json();
    let translatedText = '';
    if (Array.isArray(data[0])) {
      for (const chunk of data[0]) {
        if (chunk && typeof chunk[0] === 'string') translatedText += chunk[0];
      }
    }

    const detectedSource = (data[2] as string) || source;
    if (translatedText) {
      return { translatedText, detectedSource };
    }
  } catch {
    // Try the fallback endpoint below.
  }

  const fallbackSource = source === 'auto' ? 'en' : source;
  const fallbackUrl =
    'https://api.mymemory.translated.net/get?' +
    new URLSearchParams({
      q: trimmed,
      langpair: `${fallbackSource}|${target}`,
    });

  const fallbackResponse = await fetch(fallbackUrl);
  if (!fallbackResponse.ok) {
    throw new Error(`Translation request failed (${fallbackResponse.status}). Please try again.`);
  }

  const fallbackData = await fallbackResponse.json();
  const fallbackText =
    fallbackData?.responseData &&
    typeof fallbackData.responseData.translatedText === 'string'
      ? fallbackData.responseData.translatedText.trim()
      : '';

  if (!fallbackText) {
    throw new Error('No translation was returned. Please try again.');
  }

  return {
    translatedText: fallbackText,
    detectedSource: source === 'auto' ? fallbackSource : source,
  };
}

export async function translateToMany(
  text: string,
  source: string,
  targets: string[]
): Promise<{ target: string; result: TranslateResult | null; error: string | null }[]> {
  const results = await Promise.all(
    targets.map(async (target) => {
      try {
      const result = await translateText(text, source, target);
      return { target, result, error: null };
      } catch (e) {
      return { target, result: null, error: e instanceof Error ? e.message : 'Translation failed' };
      }
    })
  );
  return results;
}

export function detectLanguageScript(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return 'auto';

  // Devanagari (Hindi, Marathi)
  if (/[\u0900-\u097F]/.test(trimmed)) return 'hi';
  // Telugu
  if (/[\u0C00-\u0C7F]/.test(trimmed)) return 'te';
  // Tamil
  if (/[\u0B80-\u0BFF]/.test(trimmed)) return 'ta';
  // Kannada
  if (/[\u0C80-\u0CFF]/.test(trimmed)) return 'kn';
  // Malayalam
  if (/[\u0D00-\u0D7F]/.test(trimmed)) return 'ml';
  // Bengali
  if (/[\u0980-\u09FF]/.test(trimmed)) return 'bn';
  // Gujarati
  if (/[\u0A80-\u0AFF]/.test(trimmed)) return 'gu';
  // Punjabi (Gurmukhi)
  if (/[\u0A00-\u0A7F]/.test(trimmed)) return 'pa';
  // Urdu/Arabic
  if (/[\u0600-\u06FF]/.test(trimmed)) return 'ar';
  // Chinese/CJK
  if (/[\u4E00-\u9FFF]/.test(trimmed)) return 'zh';
  // Japanese (Hiragana/Katakana)
  if (/[\u3040-\u30FF]/.test(trimmed)) return 'ja';
  // Korean (Hangul)
  if (/[\uAC00-\uD7AF]/.test(trimmed)) return 'ko';
  // Thai
  if (/[\u0E00-\u0E7F]/.test(trimmed)) return 'th';
  // Cyrillic (Russian)
  if (/[\u0400-\u04FF]/.test(trimmed)) return 'ru';
  // Greek
  if (/[\u0370-\u03FF]/.test(trimmed)) return 'el';
  // Hebrew
  if (/[\u0590-\u05FF]/.test(trimmed)) return 'he';

  return 'en';
}
