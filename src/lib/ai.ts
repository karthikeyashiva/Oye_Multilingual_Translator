import type { AIChatMessage, AIAttachment } from './types';
import { generateId } from './storage';
import { translateText } from './translate';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
const POLLINATIONS_API_KEY = import.meta.env.VITE_POLLINATIONS_API_KEY || '';
const FUNCTION_URL = `${SUPABASE_URL}/functions/v1/ai-assistant`;

export interface SendAIOptions {
  signal?: AbortSignal;
}

interface ApiMessage {
  role: string;
  content: string;
}

export async function sendAIMessage(
  messages: AIChatMessage[],
  context: string,
  options?: SendAIOptions
): Promise<string> {
  const apiMessages: ApiMessage[] = messages.map((m) => {
    let content = m.content;
    if (m.attachment?.extractedText) {
      const label =
        m.attachment.type === 'image'
          ? 'text extracted from the uploaded image (OCR)'
          : m.attachment.type === 'audio'
            ? 'transcription of the uploaded audio'
            : 'text extracted from the uploaded PDF document';
      content = `${content}\n\n[Attached ${m.attachment.type}: ${m.attachment.name}]\n${label}:\n"""${m.attachment.extractedText}"""`;
    }
    return { role: m.role, content };
  });

  const latestAttachment = [...messages]
    .reverse()
    .find((message) => message.role === 'user' && message.attachment)?.attachment;

  const localResponse = await tryLocalLanguageResponse(apiMessages);
  if (localResponse) return localResponse;

  const localAttachmentResponse = await tryLocalAttachmentResponse(messages, latestAttachment);
  if (localAttachmentResponse) return localAttachmentResponse;

  try {
    return await callPollinationsFallback(apiMessages, context, options?.signal);
  } catch (primaryError) {
    if (
      primaryError instanceof Error &&
      (primaryError.name === 'AbortError' ||
        primaryError.message.includes('busy') ||
        primaryError.message.includes('limit'))
    ) {
      throw primaryError;
    }

    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
      throw primaryError;
    }
  }

  let response: Response;
  try {
    response = await fetch(FUNCTION_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        apikey: SUPABASE_ANON_KEY,
      },
      body: JSON.stringify({
        messages: apiMessages,
        context,
        attachment: latestAttachment
          ? {
              type: latestAttachment.type,
              name: latestAttachment.name,
              dataUrl: latestAttachment.type === 'audio' ? latestAttachment.dataUrl : '',
              mimeType: latestAttachment.mimeType,
            }
          : null,
      }),
      signal: options?.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error;
    return callPollinationsFallback(apiMessages, context, options?.signal);
  }

  const text = await response.text().catch(() => '');
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (!response.ok) {
    const errorData =
      data && typeof data === 'object' && 'error' in data
        ? data.error
        : null;
    const errorMessage =
      typeof errorData === 'string'
        ? errorData
        : errorData && typeof errorData === 'object' && 'message' in errorData &&
            typeof errorData.message === 'string'
          ? errorData.message
          : null;
    const msg =
      errorMessage ||
      `AI assistant is unavailable (status ${response.status}). Please try again.`;
    if (response.status === 400 || response.status === 402 || response.status === 429 || response.status >= 500) {
      return callPollinationsFallback(apiMessages, context, options?.signal);
    }
    throw new Error(msg);
  }

  if (
    !data ||
    typeof data !== 'object' ||
    !('content' in data) ||
    typeof data.content !== 'string'
  ) {
    throw new Error('The AI returned an unexpected response. Please try again.');
  }

  return data.content;
}

async function tryLocalLanguageResponse(
  messages: ApiMessage[]
): Promise<string | null> {
  const latest = [...messages].reverse().find((message) => message.role === 'user');
  if (!latest) return null;

  const request = latest.content.trim();
  const lower = request.toLowerCase();

  const languageMap: Record<string, string> = {
    english: 'en',
    telugu: 'te',
    hindi: 'hi',
    tamil: 'ta',
    kannada: 'kn',
    malayalam: 'ml',
    bengali: 'bn',
    marathi: 'mr',
    gujarati: 'gu',
    punjabi: 'pa',
    urdu: 'ur',
    spanish: 'es',
    french: 'fr',
    german: 'de',
    italian: 'it',
    portuguese: 'pt',
    russian: 'ru',
    japanese: 'ja',
    korean: 'ko',
    chinese: 'zh',
    arabic: 'ar',
  };

  const translateMatch =
    request.match(/(?:translate|translation)\s*[:-]?\s*["“]?(.+?)["”]?\s+(?:to|into)\s+([a-zA-Z]+)/i);
  if (translateMatch) {
    const text = translateMatch[1].trim();
    const languageName = translateMatch[2].toLowerCase();
    const target = languageMap[languageName];
    if (target) {
      try {
        const result = await translateText(text, 'auto', target);
        return `Translation into ${languageName.charAt(0).toUpperCase()}${languageName.slice(1)}:\n\n${result.translatedText}`;
      } catch {
        return null;
      }
    }
  }

  const quotedTranslation =
    request.match(/["“](.+)["”].*\b(?:to|into)\s+([a-zA-Z]+)/i);
  if (quotedTranslation) {
    const [, text, languageNameRaw] = quotedTranslation;
    const languageName = languageNameRaw.toLowerCase();
    const target = languageMap[languageName];
    if (target) {
      try {
        const result = await translateText(text, 'auto', target);
        return `Translation into ${languageName.charAt(0).toUpperCase()}${languageName.slice(1)}:\n\n${result.translatedText}`;
      } catch {
        return null;
      }
    }
  }

  const grammarMatch =
    request.match(/(?:correct|fix)\s+(?:my\s+)?grammar\s*[:-]\s*(.+)/i) ||
    request.match(/(?:correct|fix)\s+(?:this\s+)?sentence\s*[:-]\s*(.+)/i);
  if (grammarMatch) {
    let text = grammarMatch[1].trim();
    const replacements: Record<string, string> = {
      '\\bi are\\b': 'I am',
      '\\bi is\\b': 'I am',
      '\\bhe do not\\b': 'he does not',
      '\\bshe do not\\b': 'she does not',
      '\\bdid not went\\b': 'did not go',
      '\\bmore better\\b': 'better',
      '\\bmost best\\b': 'best',
      '\\ba lot of people is\\b': 'a lot of people are',
    };
    for (const [pattern, replacement] of Object.entries(replacements)) {
      text = text.replace(new RegExp(pattern, 'gi'), replacement);
    }
    return `Corrected sentence:\n\n${text}`;
  }

  if (/^give me a formal/i.test(request) || /\bformal version\b/i.test(request)) {
    const informal = request.match(/(?:of|for)\s+["“]?(.+)["”]?$/i)?.[1];
    if (informal) {
      const formalAlternatives: Record<string, string> = {
        "what's up?": 'How are you?',
        'whats up': 'How are you?',
        'hey': 'Hello',
      };
      return `Formal version:\n\n${formalAlternatives[informal.toLowerCase().trim()] || informal}`;
    }
  }

  const meaningMatch = request.match(/(?:what|what does)\s+["“]?(.+?)["”]?\s+(?:mean|means)/i);
  if (meaningMatch) {
    const word = meaningMatch[1].trim();
    try {
      const response = await fetch(
        `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word.toLowerCase())}`
      );
      if (response.ok) {
        const data = await response.json();
        const definition =
          data?.[0]?.meanings?.[0]?.definitions?.[0]?.definition;
        if (typeof definition === 'string') {
          return `"${word}" means:\n\n${definition}`;
        }
      }
    } catch {
      return null;
    }
  }

  if (lower.includes('how are you') && lower.includes('telugu')) {
    return 'In Telugu, “How are you?” can be translated as:\n\nమీరు ఎలా ఉన్నారు? (Meeru ela unnaru?)';
  }

  return null;
}

async function tryLocalAttachmentResponse(
  messages: AIChatMessage[],
  attachment?: AIAttachment
): Promise<string | null> {
  if (!attachment?.extractedText) return null;

  const latestUser = [...messages].reverse().find((message) => message.role === 'user');
  const request = latestUser?.content.toLowerCase() || '';
  const asksForTranslation =
    /\b(translat(e|ion|ed|ing)|convert)\b/.test(request);

  if (!asksForTranslation) return null;

  const languageMap: Record<string, string> = {
    english: 'en',
    telugu: 'te',
    hindi: 'hi',
    tamil: 'ta',
    kannada: 'kn',
    malayalam: 'ml',
    bengali: 'bn',
    marathi: 'mr',
    gujarati: 'gu',
    punjabi: 'pa',
    urdu: 'ur',
    spanish: 'es',
    french: 'fr',
    german: 'de',
    italian: 'it',
    portuguese: 'pt',
    russian: 'ru',
    japanese: 'ja',
    korean: 'ko',
    chinese: 'zh',
    arabic: 'ar',
  };

  const target =
    Object.entries(languageMap).find(([language]) =>
      request.includes(`to ${language}`) ||
      request.includes(`into ${language}`) ||
      request.includes(`${language} translation`)
    )?.[1] || 'en';

  try {
    const result = await translateText(attachment.extractedText, 'auto', target);
    const languageName =
      Object.entries(languageMap).find(([, code]) => code === target)?.[0] || target;
    return `Here is the translation into ${languageName}:\n\n${result.translatedText}`;
  } catch {
    return null;
  }
}

async function callPollinationsFallback(
  messages: ApiMessage[],
  context: string,
  signal?: AbortSignal
): Promise<string> {
  const systemPrompt = context
    ? `You are oye!, a friendly multilingual language assistant inside a translation app.\n\nCurrent app context: ${context}`
    : 'You are oye!, a friendly multilingual language assistant inside a translation app.';
  const prompt = [
    systemPrompt,
    ...messages.map((message) => `${message.role === 'assistant' ? 'Assistant' : 'User'}: ${message.content}`),
  ].join('\n\n');

  let response: Response;
  try {
    const url = new URL(`https://text.pollinations.ai/${encodeURIComponent(prompt.slice(0, 12000))}`);
    response = await fetch(url.toString(), {
      method: 'GET',
      headers: POLLINATIONS_API_KEY
        ? { Authorization: `Bearer ${POLLINATIONS_API_KEY}` }
        : undefined,
      signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error;
    throw new Error(
      'Could not reach the AI service. Check your internet connection and try again.'
    );
  }

  const text = await response.text().catch(() => '');
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (response.status === 402 || response.status === 429) {
    throw new Error(
      'The AI service is busy or its free usage limit was reached. Wait about 45 seconds and try again.'
    );
  }
  if (!response.ok) {
    const errorData =
      data && typeof data === 'object' && 'error' in data
        ? data.error
        : null;
    const providerMessage =
      typeof errorData === 'string'
        ? errorData
        : errorData && typeof errorData === 'object' && 'message' in errorData &&
            typeof errorData.message === 'string'
          ? errorData.message
          : '';
    if (response.status === 400 || providerMessage.toLowerCase().includes('turnstile')) {
      throw new Error(
        'The AI provider rejected this request. Add a Pollinations API key or retry after the free usage limit resets.'
      );
    }
    throw new Error(
      providerMessage || `AI service error (${response.status}). Please try again.`
    );
  }

  const json = data as
    | { choices?: { message?: { content?: unknown } }[]; content?: unknown }
    | null;
  const content =
    json?.choices?.[0]?.message?.content ??
    json?.content ??
    (text.startsWith('{') ? '' : text);

  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('The AI service did not return a response. Please try again.');
  }

  return content.trim();
}

export function createAIMessage(
  role: 'user' | 'assistant',
  content: string,
  attachment?: AIAttachment
): AIChatMessage {
  return {
    id: generateId(),
    role,
    content,
    timestamp: Date.now(),
    attachment,
  };
}

export function createErrorMessage(content: string): AIChatMessage {
  return {
    id: generateId(),
    role: 'assistant',
    content,
    timestamp: Date.now(),
    error: true,
  };
}
