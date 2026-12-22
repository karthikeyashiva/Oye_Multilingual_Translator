import Tesseract from 'tesseract.js';

export interface OcrProgress {
  status: string;
  progress: number;
}

export async function extractTextFromImage(
  imageFile: File | string,
  lang: string,
  onProgress?: (progress: OcrProgress) => void
): Promise<string> {
  // Map our language codes to Tesseract codes
  const tessLangMap: Record<string, string> = {
    en: 'eng',
    te: 'tel',
    hi: 'hin',
    ta: 'tam',
    kn: 'kan',
    ml: 'mal',
    bn: 'ben',
    mr: 'mar',
    gu: 'guj',
    pa: 'pan',
    ur: 'urd',
    ar: 'ara',
    ru: 'rus',
    ja: 'jpn',
    ko: 'kor',
    zh: 'chi_sim',
    fr: 'fra',
    de: 'deu',
    es: 'spa',
    it: 'ita',
    pt: 'por',
    nl: 'nld',
    tr: 'tur',
    th: 'tha',
    vi: 'vie',
  };

  const tessLang = tessLangMap[lang] || 'eng';

  const result = await Tesseract.recognize(imageFile, tessLang, {
    logger: (m: { status: string; progress: number }) => {
      if (onProgress && m.status && typeof m.progress === 'number') {
        onProgress({ status: m.status, progress: m.progress });
      }
    },
  });

  return (result.data.text || '').trim();
}
