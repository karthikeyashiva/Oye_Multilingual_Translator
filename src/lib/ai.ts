import type { AIChatMessage, AIAttachment } from './types';
import { generateId } from './storage';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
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

  const response = await fetch(FUNCTION_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      apikey: SUPABASE_ANON_KEY,
    },
    body: JSON.stringify({ messages: apiMessages, context }),
    signal: options?.signal,
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const msg =
      (data && typeof data === 'object' && 'error' in data && String(data.error)) ||
      `AI assistant is unavailable (status ${response.status}). Please try again.`;
    throw new Error(msg);
  }

  if (!data || typeof data.content !== 'string') {
    throw new Error('The AI returned an unexpected response. Please try again.');
  }

  return data.content;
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
